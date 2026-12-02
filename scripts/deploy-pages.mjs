// Manual fallback for deploying the built site to the gh-pages branch.
// Usage: npm run deploy  (builds first, then publishes dist/)
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');

const remote = execFileSync('git', ['remote', 'get-url', 'origin'], {
  cwd: root,
  encoding: 'utf8',
}).trim();

const work = await mkdtemp(join(tmpdir(), 'nobat-pages-'));
const git = (args) => execFileSync('git', args, { cwd: work, stdio: 'inherit' });

try {
  await cp(dist, work, { recursive: true });
  await writeFile(join(work, '.nojekyll'), '');
  git(['init', '-b', 'gh-pages']);
  git(['add', '-A']);
  git([
    '-c', 'user.name=github-actions[bot]',
    '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com',
    'commit', '-m', 'Deploy site to GitHub Pages',
  ]);
  git(['push', '-f', remote, 'gh-pages']);
  console.log('Published dist/ to the gh-pages branch.');
} finally {
  await rm(work, { recursive: true, force: true });
}
