import 'reflect-metadata'
// Load apps/api/.env into process.env before any other code runs.
// pnpm does not auto-load .env (verified 2026-04-15). AppModule's ConfigModule
// is configured with ignoreEnvFile:true, so this is the only place env values
// enter the process. dotenv default override:false is fine here because
// process.env is still empty at this point.
// Also note: Nest's ConfigModule runs too late for env validation — it's
// instantiated after NestFactory, which runs after EnvSchema.safeParse below.
import 'dotenv/config'

// ─────────────────────────────────────────────────────────────────────────────
// Sanitize process.env BEFORE NestFactory / ConfigModule / PrismaClient run.
//
// Background: pnpm (verified empirically — 2026-04-07) injects raw .env line
// values into the spawned child process's environment WITHOUT stripping
// surrounding quotes. So an .env line `DATABASE_URL="postgresql://..."`
// becomes process.env.DATABASE_URL = `"postgresql://..."` (literal quotes
// included). PrismaClient then rejects it because it doesn't start with
// `postgresql://`.
//
// dotenv (used by @nestjs/config) WOULD strip those quotes — but its default
// `override: false` prevents it from fixing values that are already set.
//
// Fix: walk every key in process.env once, at the absolute earliest point in
// the bootstrap sequence, and strip matching surrounding double or single
// quotes. Idempotent (no quotes → no change).
// ─────────────────────────────────────────────────────────────────────────────
for (const key of Object.keys(process.env)) {
  const v = process.env[key]
  if (typeof v !== 'string' || v.length < 2) continue
  const first = v.charAt(0)
  const last = v.charAt(v.length - 1)
  if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
    process.env[key] = v.slice(1, -1)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Fail-fast env validation. Runs after the sanitize loop above and BEFORE
// NestFactory.create — so a misconfigured env produces a clear, directive
// error message instead of an opaque PrismaClient / @nestjs/config failure
// 5 stack frames deep at boot.
//
// `passthrough()` lets other modules add their own keys without updating this
// schema. We only enforce the keys this app actually depends on at boot.
//
// See FAILURE_LOG.md FAIL-001 and AI_AGENT_FAILURE_CASEBOOK.md Lesson 3.
// ─────────────────────────────────────────────────────────────────────────────
import { z } from 'zod'

const EnvSchema = z
  .object({
    DATABASE_URL: z
      .string()
      .regex(
        /^postgres(ql)?:\/\//,
        'must start with postgresql:// or postgres:// (see FAILURE_LOG.md FAIL-001)'
      ),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 chars (HS256 minimum)'),
    REDIS_URL: z.string().regex(/^redis:\/\//, 'must start with redis://'),
    OPENAI_REALTIME_TRANSCRIBE_MODEL: z.string().optional(),
    CORS_ORIGIN: z.string().url().optional(),
    PORT: z.coerce.number().int().positive().optional(),
    NODE_ENV: z.enum(['development', 'test', 'production']).optional()
  })
  .passthrough()

const envParse = EnvSchema.safeParse(process.env)
if (!envParse.success) {
  // Logger isn't bootstrapped yet, and this MUST surface before NestFactory.
  // eslint-disable-next-line no-console
  console.error('[boot] env validation failed:')
  for (const issue of envParse.error.issues) {
    // eslint-disable-next-line no-console
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`)
  }
  process.exit(1)
}

import { NestFactory } from '@nestjs/core'
import { Logger, ValidationPipe } from '@nestjs/common'
import { ExpressAdapter, NestExpressApplication } from '@nestjs/platform-express'
import { WsAdapter } from '@nestjs/platform-ws'
import express from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { AppModule } from './app.module'
import { HttpExceptionFilter } from './common/filters/http-exception.filter'

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap')
  const server = express()
  const isProduction = process.env.NODE_ENV === 'production'
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    new ExpressAdapter(server),
    {
      logger: isProduction
        ? ['error', 'warn', 'log']
        : ['log', 'warn', 'error', 'debug', 'verbose']
    }
  )

  // JSON / form body: 1 MB ceiling for normal API calls.
  // Audio proxy upload (/audio/:id/upload) receives raw binary — we attach a
  // larger raw body parser BEFORE the JSON parser so it takes precedence on
  // that route. Express router matches first-registered middleware per path.
  const audioUploadLimitMb = Number(process.env.UPLOAD_MAX_SIZE_MB ?? 500)
  app.use(
    /^\/audio\/[^/]+\/upload$/,
    express.raw({ type: '*/*', limit: `${audioUploadLimitMb}mb` })
  )
  app.use(express.json({ limit: '1mb' }))
  app.use(express.urlencoded({ extended: true, limit: '1mb' }))

  // Security: helmet sets sane HTTP headers (CSP, HSTS, X-Frame-Options, etc.)
  app.use(helmet())

  // Refresh-token cookie parser (httpOnly Secure SameSite=Lax)
  app.use(cookieParser())

  // Global validation pipe for class-validator DTOs.
  // Zod-validated routes use the per-route ZodValidationPipe instead.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true
    })
  )

  // Global exception filter — normalizes every error to `{ code, message }`
  // so the frontend can surface stage-specific failure reasons (presign /
  // upload / transcribe) to the user. See Phase A / upload visibility work.
  app.useGlobalFilters(new HttpExceptionFilter())

  // CORS — allow web app with credentials so refresh cookie can flow
  const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:3030'
  app.enableCors({
    origin: corsOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })

  // WebSocket adapter — required for @WebSocketGateway with the raw ws library.
  // Must be installed AFTER enableCors() so the HTTP upgrade handshake
  // inherits the same CORS origin setting.
  app.useWebSocketAdapter(new WsAdapter(app))

  const port = Number(process.env.PORT ?? 4030)
  await app.listen(port)
  logger.log(`meetflow api listening on http://localhost:${port}`)
  logger.log(`CORS origin: ${corsOrigin}`)
}

bootstrap().catch((err: unknown) => {
  // Use Logger so output is structured (no console.* per 02-code Hard Bans)
  const logger = new Logger('Bootstrap')
  logger.error('Failed to bootstrap meetflow api', err instanceof Error ? err.stack : String(err))
  process.exit(1)
})
