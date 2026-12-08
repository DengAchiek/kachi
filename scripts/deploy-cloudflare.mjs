import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

if (!process.env.VITE_SITE_URL) {
  console.warn('VITE_SITE_URL is unset; this build will use the example canonical URL. Set it and redeploy after you know the public address.');
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, env: process.env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run('npm', ['run', 'build']);
run(process.execPath, [path.join(root, 'node_modules/wrangler/bin/wrangler.js'), 'deploy']);
