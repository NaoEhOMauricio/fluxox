// Lança o Electron corretamente mesmo dentro do VS Code,
// que define ELECTRON_RUN_AS_NODE=1 no ambiente.
const { spawn } = require('child_process')
const path = require('path')

const electronExe = path.join(__dirname, '../node_modules/electron/dist/electron.exe')

const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE   // sem isso o Electron roda como Node.js puro

const child = spawn(electronExe, ['.'], {
  stdio: 'inherit',
  cwd: path.join(__dirname, '..'),
  env,
})

child.on('close', code => process.exit(code ?? 0))
