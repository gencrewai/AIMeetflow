#!/usr/bin/env node
// .claude/hooks/require-smoke-after-controller-edit.mjs
//
// PostToolUse hook (matcher: Edit|Write).
// When a *.controller.ts file is edited or created, drop a marker file
// at .claude/needs-smoke. The marker is consumed by:
//   - block-commit-without-smoke.mjs (PreToolUse Bash) → blocks `git commit`
//   - clear-needs-smoke-after-smoke.mjs (PostToolUse Bash) → cleared by `pnpm smoke`
//
// Hooks must NEVER false-positive block. Any parse error, schema mismatch, or
// unexpected input → silent exit 0.
//
// References:
//   FAILURE_LOG.md FAIL-002 (the bug this hook would have caught)
//   docs/guide/AI_AGENT_FAILURE_CASEBOOK.md Lesson 1
//   CLAUDE.md "Definition of Done"

import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

async function readStdin() {
  const chunks = []
  for await (const chunk of process.stdin) chunks.push(chunk)
  return Buffer.concat(chunks).toString('utf8')
}

try {
  const raw = await readStdin()
  if (!raw.trim()) process.exit(0)

  const payload = JSON.parse(raw)
  const toolName = payload?.tool_name
  if (toolName !== 'Edit' && toolName !== 'Write') process.exit(0)

  const filePath = payload?.tool_input?.file_path
  if (typeof filePath !== 'string') process.exit(0)
  if (!filePath.endsWith('.controller.ts')) process.exit(0)

  const marker = '.claude/needs-smoke'
  mkdirSync(dirname(marker), { recursive: true })
  const stamp = new Date().toISOString()
  writeFileSync(marker, `controller-edited:${filePath}:${stamp}\n`, { flag: 'a' })
  process.exit(0)
} catch {
  // Hooks must never block on their own bugs.
  process.exit(0)
}
