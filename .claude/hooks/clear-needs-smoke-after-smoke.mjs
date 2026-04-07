#!/usr/bin/env node
// .claude/hooks/clear-needs-smoke-after-smoke.mjs
//
// PostToolUse hook (matcher: Bash).
// When `pnpm smoke` (or an equivalent direct invocation of smoke-api) was
// just run, clear the `.claude/needs-smoke` marker.
//
// Trade-off: PostToolUse fires after the command runs but does not surface
// the command's exit status. So the marker may be cleared even if smoke
// failed. This is intentional — the agent (or human) reads smoke's output
// directly. Re-introducing failure tracking here would duplicate that
// responsibility and complicate the hook.

import { existsSync, unlinkSync } from 'node:fs'

async function readStdin() {
  const chunks = []
  for await (const chunk of process.stdin) chunks.push(chunk)
  return Buffer.concat(chunks).toString('utf8')
}

try {
  const raw = await readStdin()
  if (!raw.trim()) process.exit(0)

  const payload = JSON.parse(raw)
  if (payload?.tool_name !== 'Bash') process.exit(0)

  const cmd = payload?.tool_input?.command
  if (typeof cmd !== 'string') process.exit(0)

  const isSmoke = /\bpnpm\s+(?:run\s+)?smoke\b/.test(cmd) || /\bnode\s+[^\n]*smoke-api/.test(cmd)
  if (!isSmoke) process.exit(0)

  const marker = '.claude/needs-smoke'
  if (existsSync(marker)) {
    try {
      unlinkSync(marker)
    } catch {
      // ignore — next commit will surface stale marker, not our problem here
    }
  }
  process.exit(0)
} catch {
  process.exit(0)
}
