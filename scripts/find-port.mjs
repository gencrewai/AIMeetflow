// scripts/find-port.mjs
// Auto port discovery wrapper for Vite dev server.
// Used by apps/web package.json scripts (Wave 2) — keeps the dev server alive
// even when the configured port is occupied by another local project.
//
// Usage in apps/web/package.json:
//   "scripts": { "dev": "node ../../scripts/find-port.mjs" }
//
// Override the starting port via the PORT environment variable (default 3030).
import { createServer } from 'node:net'
import { spawn } from 'node:child_process'

const START_PORT = parseInt(process.env.PORT || '3030')
const MAX_TRY = 10

function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = createServer()
    server.once('error', () => resolve(false))
    server.once('listening', () => { server.close(); resolve(true) })
    server.listen(port, '0.0.0.0')
  })
}

async function findAvailablePort(startPort) {
  for (let port = startPort; port < startPort + MAX_TRY; port++) {
    if (await isPortAvailable(port)) return port
  }
  throw new Error(`All ports ${startPort}-${startPort + MAX_TRY - 1} are in use.`)
}

const port = await findAvailablePort(START_PORT)
if (port !== START_PORT) {
  console.log(`[find-port] Port ${START_PORT} in use -> auto-switching to port ${port}.`)
}

// Default: Vite. Wave 2 may swap this for another framework if needed.
const child = spawn('vite', ['--port', String(port)], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, PORT: String(port) },
})
child.on('exit', (code) => process.exit(code ?? 0))
