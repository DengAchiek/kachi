import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

function configuredApiPort() {
  if (process.env.API_PORT) return process.env.API_PORT;
  try {
    const line = readFileSync(new URL('../.env', import.meta.url), 'utf8')
      .split(/\r?\n/)
      .find((entry) => /^\s*API_PORT\s*=/.test(entry));
    const value = line?.match(/^\s*API_PORT\s*=\s*(.*?)\s*$/)?.[1]?.replace(/^(['"])(.*)\1$/, '$2');
    if (value) return value;
  } catch { /* Use the default development port when there is no .env file. */ }
  return '8787';
}

const childEnv = { ...process.env, API_PORT: configuredApiPort() };

const children = [
  spawn(process.execPath, ['--watch', 'server/index.mjs'], {
    stdio: 'inherit',
    env: childEnv,
  }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js', ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: childEnv,
  }),
];

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (!child.killed) child.kill('SIGTERM');
  process.exitCode = code;
}

for (const child of children) {
  child.on('error', (error) => {
    console.error(error);
    stop(1);
  });
  child.on('exit', (code) => {
    if (!stopping && code !== 0) stop(code ?? 1);
  });
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
