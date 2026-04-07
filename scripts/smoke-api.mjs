#!/usr/bin/env node
// scripts/smoke-api.mjs
//
// End-to-end smoke test for meetflow API.
//
// Why this exists: tsc passing ≠ boot passing ≠ happy-path passing.
// FAIL-001 (env quoting) and FAIL-002 (@UsePipes scope) both slipped past
// "tsc + lint clean" because no actual HTTP request was ever made against
// the new code. This script makes 6 sequential calls that exercise:
//   - boot itself (FAIL-001 catch)
//   - auth signup/login (FAIL-001 + new key validation)
//   - the meetings happy-path (FAIL-002 catch)
//
// Stack: Pure Node 20+ ESM. Uses globalThis.fetch. Zero external deps.
// Runs identically on Windows, macOS, Linux, and CI — no bash/grep/curl.
//
// Usage:
//   pnpm smoke                      # from repo root
//   pnpm smoke --base http://...    # override base URL
//   API_BASE=http://... pnpm smoke  # via env
//
// Exit codes:
//   0 — all 6 steps passed
//   1 — any step failed (which step is printed to stdout)
//
// References:
//   FAILURE_LOG.md FAIL-001, FAIL-002
//   docs/guide/AI_AGENT_FAILURE_CASEBOOK.md Lesson 1
//   CLAUDE.md 04-workflow "Definition of Done"

const DEFAULT_BASE = 'http://localhost:4030'

// ---- arg parsing (no commander, no yargs) ---------------------------------

function parseArgs(argv) {
  const out = { base: process.env.API_BASE ?? DEFAULT_BASE }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--base' && argv[i + 1]) {
      out.base = argv[i + 1]
      i++
    }
  }
  return out
}

const { base: API_BASE } = parseArgs(process.argv.slice(2))

// ---- step runner ----------------------------------------------------------

let stepIndex = 0
async function step(name, fn) {
  stepIndex++
  const label = `[${stepIndex}/6] ${name}`
  process.stdout.write(`${label} ... `)
  try {
    const result = await fn()
    process.stdout.write('OK\n')
    return result
  } catch (err) {
    process.stdout.write('FAIL\n')
    process.stderr.write(`\n  ${label} failed:\n`)
    if (err && typeof err === 'object' && 'status' in err) {
      // HttpError shape from `request()` below
      const e = /** @type {{status:number, body:string, url:string, method:string}} */ (err)
      process.stderr.write(`    method: ${e.method}\n`)
      process.stderr.write(`    url:    ${e.url}\n`)
      process.stderr.write(`    status: ${e.status}\n`)
      process.stderr.write(`    body:   ${truncate(e.body, 500)}\n`)
    } else if (err && typeof err === 'object' && 'cause' in err && err.cause) {
      // fetch network error (ECONNREFUSED, ENOTFOUND, etc.)
      process.stderr.write(`    network error: ${String(err.message)}\n`)
      process.stderr.write(`    cause:         ${String(err.cause?.code ?? err.cause)}\n`)
      process.stderr.write(`    hint:          API may not be running. Try \`pnpm dev\` in apps/api first.\n`)
    } else {
      process.stderr.write(`    ${String(err?.message ?? err)}\n`)
    }
    process.stderr.write('\n')
    process.exit(1)
  }
}

function truncate(s, n) {
  if (typeof s !== 'string') return String(s)
  return s.length > n ? `${s.slice(0, n)}…[${s.length - n} more chars]` : s
}

// ---- HTTP helper ----------------------------------------------------------

/**
 * @param {string} method
 * @param {string} path
 * @param {object} [opts]
 * @param {object|null} [opts.body]
 * @param {string} [opts.token]
 * @param {number[]} [opts.expect]
 */
async function request(method, path, opts = {}) {
  const url = `${API_BASE}${path}`
  const headers = { Accept: 'application/json' }
  if (opts.body !== undefined && opts.body !== null) {
    headers['Content-Type'] = 'application/json'
  }
  if (opts.token) {
    headers['Authorization'] = `Bearer ${opts.token}`
  }
  const init = { method, headers }
  if (opts.body !== undefined && opts.body !== null) {
    init.body = JSON.stringify(opts.body)
  }

  const res = await fetch(url, init)
  const text = await res.text()
  const expect = opts.expect ?? [200, 201, 204]

  if (!expect.includes(res.status)) {
    const err = new Error(`unexpected status ${res.status}`)
    Object.assign(err, { status: res.status, body: text, url, method })
    throw err
  }

  if (text.length === 0) return null
  try {
    return JSON.parse(text)
  } catch {
    const err = new Error(`response was not JSON: ${truncate(text, 200)}`)
    Object.assign(err, { status: res.status, body: text, url, method })
    throw err
  }
}

// ---- main -----------------------------------------------------------------

async function main() {
  process.stdout.write(`smoke: API_BASE=${API_BASE}\n\n`)

  const ts = Date.now()
  const email = `smoke+${ts}@example.test`
  const password = 'SmokeTest123!'
  const name = 'smoke'

  // Step 1 — boot ping. Catches FAIL-001 class issues (process can't even start).
  await step('GET /health', async () => {
    const body = await request('GET', '/health')
    if (!body || body.status !== 'ok') {
      throw new Error(`unexpected health body: ${JSON.stringify(body)}`)
    }
  })

  // Step 2 — signup. Exercises method-level @UsePipes path on AuthController.
  await step('POST /auth/signup', async () => {
    const body = await request('POST', '/auth/signup', {
      body: { email, password, name },
      expect: [201]
    })
    if (!body?.user?.id) {
      throw new Error(`signup response missing user.id: ${JSON.stringify(body)}`)
    }
  })

  // Step 3 — login. Extracts access token via JSON parse (no grep/cut needed).
  const token = await step('POST /auth/login', async () => {
    const body = await request('POST', '/auth/login', {
      body: { email, password },
      expect: [200]
    })
    const t = body?.tokens?.access_token
    if (typeof t !== 'string' || t.length === 0) {
      throw new Error(`login response missing tokens.access_token: ${JSON.stringify(body)}`)
    }
    return t
  })

  // Step 4 — POST /meetings. THE step that would have caught FAIL-002.
  // Sends a real authenticated body and expects parameter-level pipe to handle it.
  const meetingId = await step('POST /meetings', async () => {
    const body = await request('POST', '/meetings', {
      token,
      body: { title: `smoke ${ts}`, language: 'ko' },
      expect: [201]
    })
    if (!body?.id) {
      throw new Error(`meeting response missing id: ${JSON.stringify(body)}`)
    }
    return body.id
  })

  // Step 5 — list. Verifies the meeting we just created is reachable.
  await step('GET /meetings', async () => {
    const body = await request('GET', '/meetings', { token, expect: [200] })
    if (!Array.isArray(body)) {
      throw new Error(`meetings list not an array: ${JSON.stringify(body)}`)
    }
    if (!body.some((m) => m?.id === meetingId)) {
      throw new Error(`created meeting ${meetingId} not in list (got ${body.length} items)`)
    }
  })

  // Step 6 — delete. Cleanup so smoke remains idempotent across runs.
  await step(`DELETE /meetings/${meetingId.slice(0, 8)}…`, async () => {
    await request('DELETE', `/meetings/${meetingId}`, { token, expect: [204] })
  })

  process.stdout.write('\nsmoke: PASS — all 6 steps green\n')
  process.exit(0)
}

main().catch((err) => {
  // Should be unreachable — step() handles failures and exits.
  process.stderr.write(`\nunexpected error: ${err?.stack ?? err}\n`)
  process.exit(1)
})
