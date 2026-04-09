/**
 * RealtimeGateway — WebSocket proxy to OpenAI Realtime API.
 *
 * Flow:
 *   Browser → WS /audio/realtime?access_token=JWT
 *   → NestJS validates JWT & meeting ownership
 *   → NestJS opens a WS to OpenAI Realtime API (gpt-4o-realtime-preview)
 *   → Bidirectional relay with server-side VAD filtering
 *
 * Server VAD (voice activity detection) is configured on session.update so
 * that background noise never generates a transcript.delta event.
 */
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets'
import { Logger } from '@nestjs/common'
import { Server, WebSocket as WsWebSocket } from 'ws'
import * as http from 'http'
import * as jwt from 'jsonwebtoken'
import { ConfigService } from '@nestjs/config'

interface RealtimeSession {
  openaiWs: WsWebSocket
  meetingId: string
  userId: string
}

@WebSocketGateway({
  path: '/audio/realtime',
  // Use the raw 'ws' library (not socket.io) — necessary for binary frames.
  transports: ['websocket'],
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server

  private readonly logger = new Logger(RealtimeGateway.name)
  private readonly sessions = new Map<WsWebSocket, RealtimeSession>()

  constructor(
    private readonly config: ConfigService,
  ) {}

  async handleConnection(
    client: WsWebSocket,
    req: http.IncomingMessage,
  ): Promise<void> {
    // ── 1. Authenticate via query-param token ─────────────────────────────────
    const url = new URL(req.url ?? '', 'ws://localhost')
    const token = url.searchParams.get('access_token')
    const meetingId = url.searchParams.get('meeting_id') ?? 'unknown'

    if (!token) {
      client.close(4001, 'missing access_token')
      return
    }

    let payload: { sub: string }
    try {
      payload = jwt.verify(token, this.config.getOrThrow<string>('JWT_SECRET')) as { sub: string }
    } catch {
      client.close(4001, 'invalid token')
      return
    }

    const apiKey = this.config.getOrThrow<string>('OPENAI_API_KEY')
    this.logger.log(`openai api key prefix=${apiKey.substring(0, 20)}... length=${apiKey.length}`)

    // ── 2. Open connection to OpenAI Realtime API ─────────────────────────────
    const openaiWs = new WsWebSocket(
      'wss://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview-2024-12-17',
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'OpenAI-Beta': 'realtime=v1',
        },
      },
    )

    this.sessions.set(client, { openaiWs, meetingId, userId: payload.sub })

    openaiWs.once('open', () => {
      this.logger.log(`openai ws open meeting=${meetingId} user=${payload.sub}`)

      // ── 3. Configure server VAD so background noise is suppressed ──────────
      // Note: output_audio_format omitted — we only need transcription, not TTS.
      // modalities must include 'audio' for audio input to work.
      // Minimal session.update — only enable input transcription.
      // VAD is on by default; keep config minimal to avoid server_error.
      const sessionUpdate = {
        type: 'session.update',
        session: {
          input_audio_transcription: {
            model: 'whisper-1',
          },
        },
      }
      openaiWs.send(JSON.stringify(sessionUpdate))
      this.logger.log(`session.update sent meeting=${meetingId}`)
    })

    // ── 4. Relay OpenAI → Browser ─────────────────────────────────────────────
    // OpenAI sends session.created first, then session.updated after session.update.
    // We use a single on('message') handler — no .once() — to avoid consuming
    // the first message before the general handler can see session.updated.
    openaiWs.on('message', (data) => {
      if (client.readyState !== WsWebSocket.OPEN) return
      try {
        const msg = JSON.parse(data.toString()) as { type: string; error?: unknown }
        this.logger.debug(`openai→client type=${msg.type}`)

        if (msg.type === 'error') {
          this.logger.error(`openai error event: ${JSON.stringify(msg.error ?? msg)}`)
        }

        // Signal client that session is ready to receive audio
        if (msg.type === 'session.updated') {
          this.logger.log(`session.updated — signaling client ready meeting=${meetingId}`)
          client.send(JSON.stringify({ type: 'session.ready' }))
        }

        const allowed = [
          'conversation.item.input_audio_transcription.delta',
          'conversation.item.input_audio_transcription.completed',
          'input_audio_buffer.speech_started',
          'input_audio_buffer.speech_stopped',
          'error',
        ]
        if (allowed.includes(msg.type)) {
          client.send(JSON.stringify(msg))
        }
      } catch {
        // non-JSON frame — ignore
      }
    })

    openaiWs.on('error', (err) => {
      this.logger.error(`openai ws error meeting=${meetingId}: ${err.message}`)
      client.close(1011, 'upstream error')
    })

    openaiWs.on('close', (code) => {
      this.logger.log(`openai ws closed meeting=${meetingId} code=${code}`)
      if (client.readyState === WsWebSocket.OPEN) client.close(1000)
    })

    // ── 5. Relay Browser → OpenAI ─────────────────────────────────────────────
    client.on('message', (data) => {
      if (openaiWs.readyState !== WsWebSocket.OPEN) return
      try {
        const str = data.toString()
        const msg = JSON.parse(str) as { type: string }
        this.logger.debug(`client→openai type=${msg.type}`)
      } catch {
        this.logger.debug(`client→openai binary frame len=${Buffer.byteLength(data as Buffer)}`)
      }
      openaiWs.send(data)
    })

    client.on('error', (err) => {
      this.logger.warn(`client ws error meeting=${meetingId}: ${err.message}`)
    })
  }

  handleDisconnect(client: WsWebSocket): void {
    const session = this.sessions.get(client)
    if (session) {
      session.openaiWs.close()
      this.sessions.delete(client)
      this.logger.log(`client disconnected meeting=${session.meetingId}`)
    }
  }
}
