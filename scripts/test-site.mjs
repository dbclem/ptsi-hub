import { spawnSync } from 'node:child_process'
import os from 'node:os'

const mode = process.argv[2] === 'dev' ? 'dev' : 'preview'
const env = { ...process.env, VITE_TEST_MODE: 'true' }
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx'

function getLocalLanIp() {
  const nets = os.networkInterfaces()
  for (const entries of Object.values(nets)) {
    for (const net of entries || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address
      }
    }
  }
  return null
}

function run(cmd, args) {
  const result = spawnSync(cmd, args, {
    stdio: 'inherit',
    env,
    shell: process.platform === 'win32'
  })
  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}

const lanIp = getLocalLanIp()
console.log('\n=== PTSI-Hub · MODE TEST PRIVÉ (branche dev) ===')
if (lanIp) {
  const port = mode === 'dev' ? 5173 : 4173
  console.log(`PC        : http://localhost:${port}/`)
  console.log(`Téléphone : http://${lanIp}:${port}/  (même Wi-Fi uniquement)\n`)
}

if (mode === 'dev') {
  run(npxCmd, ['vitepress', 'dev', 'docs', '--host'])
} else {
  run(npmCmd, ['run', 'check'])
  run(npmCmd, ['run', 'docs:build'])
  run(npxCmd, ['vitepress', 'preview', 'docs', '--host'])
}
