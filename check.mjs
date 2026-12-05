// Local check for the Pong game: syntax-checks the browser scripts, then runs the smoke test in tests/.
// The smoke test drives game.js in a node:vm sandbox with stubs; no browser, network or analytics is used.
//   node check.mjs
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const steps = [
  ['node', ['--check', join(root, 'game.js')]],
  ['node', ['--check', join(root, 'analytics.js')]],
  ['node', ['--test', join(root, 'tests', 'smoke.test.mjs')]],
];

spawnSync('python', ['lint_log.py'], { stdio: 'inherit', cwd: root });

for (const [cmd, args] of steps) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit', cwd: root });
  if (result.status !== 0) {
    console.error(`check: failed at ${args.join(' ')}`);
    process.exit(result.status ?? 1);
  }
}
console.log('check: pong ok');
