const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const dbPath = path.resolve(__dirname, '..', 'storage', 'mongodb-data');
fs.mkdirSync(dbPath, { recursive: true });

const cachedBin = path.resolve(
  __dirname,
  '..',
  '..',
  'server',
  'node_modules',
  '.cache',
  'mongodb-memory-server',
  'mongod-x64-win32-7.0.24.exe'
);

const bin = fs.existsSync(cachedBin) ? cachedBin : 'mongod';
console.log(`Starting MongoDB (${bin}) with dbPath=${dbPath} on 127.0.0.1:27017...`);

const child = spawn(bin, ['--dbpath', dbPath, '--port', '27017', '--bind_ip', '127.0.0.1'], {
  stdio: 'inherit',
});

child.on('exit', (code) => {
  console.log(`MongoDB exited with code ${code}`);
  process.exit(code || 0);
});

process.on('SIGINT', () => child.kill('SIGINT'));
process.on('SIGTERM', () => child.kill('SIGTERM'));
