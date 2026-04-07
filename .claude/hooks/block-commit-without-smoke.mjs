#!/usr/bin/env node
// .claude/hooks/block-commit-without-smoke.mjs
//
// PreToolUse hook (matcher: Bash).
// If `.claude/needs-smoke` marker exists AND the agent is about to run
// `git commit`, block with exit 2 + a directive message on stderr.
//
// Exit codes (Claude Code convention):
//   0 → allow
//   2 → block + show stderr to the agent
//
// Escape hatch: the message tells the user how to delete the marker manually
// for legitimate exceptions (e.g., docs-only edit to a controller file).

import { existsSync, readFileSync } from 'node:fs'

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
  if (!/\bgit\s+commit\b/.test(cmd)) process.exit(0)

  const marker = '.claude/needs-smoke'
  if (!existsSync(marker)) process.exit(0)

  const contents = (() => {
    try {
      return readFileSync(marker, 'utf8').trim()
    } catch {
      return '(unreadable)'
    }
  })()

  process.stderr.write(
    [
      '',
      '❌ Controller files were edited but `pnpm smoke` has not been run since.',
      `   Edited: ${contents}`,
      '',
      '   Run smoke first:',
      '     pnpm smoke',
      '',
      '   If you have a justified reason to skip (e.g., docs-only change to',
      '   a controller file), delete the marker manually:',
      '     rm .claude/needs-smoke',
      '',
      '   Reference: CLAUDE.md "Definition of Done", FAILURE_LOG.md FAIL-002',
      ''
    ].join('\n')
  )
  process.exit(2)
} catch {
  process.exit(0)
}
