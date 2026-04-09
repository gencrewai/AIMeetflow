/**
 * AudioWorklet processor — captures Float32 PCM from the audio graph,
 * converts to Int16 (PCM16 / linear16), and postMessages the raw bytes
 * to the main thread for forwarding to the OpenAI Realtime API.
 *
 * OpenAI Realtime API input_audio_format: 'pcm16' expects:
 *   - 16-bit signed little-endian PCM
 *   - 24 000 Hz sample rate (configured on the AudioContext)
 *   - mono
 */
class AudioCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    // Accumulate samples until we have 4 800 samples (200 ms at 24 kHz)
    // before posting — reduces IPC overhead vs posting every 128-sample block.
    this._buffer = new Float32Array(4800)
    this._offset = 0
  }

  process(inputs) {
    const channel = inputs[0]?.[0]
    if (!channel) return true

    for (let i = 0; i < channel.length; i++) {
      this._buffer[this._offset++] = channel[i]
      if (this._offset >= this._buffer.length) {
        // Convert Float32 → Int16
        const pcm16 = new Int16Array(this._buffer.length)
        for (let j = 0; j < this._buffer.length; j++) {
          const s = Math.max(-1, Math.min(1, this._buffer[j]))
          pcm16[j] = s < 0 ? s * 0x8000 : s * 0x7fff
        }
        this.port.postMessage(pcm16.buffer, [pcm16.buffer])
        this._offset = 0
        // Allocate a fresh buffer after transferring ownership
        this._buffer = new Float32Array(4800)
      }
    }
    return true
  }
}

registerProcessor('audio-capture-processor', AudioCaptureProcessor)
