import { cp, mkdir, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const webFiles = [
  'index.html', 'manifest.json', 'data.json', 'service-worker.js',
  'assets', 'css', 'js', 'templates', 'vendor',
];

await rm(output, { recursive: true, force: true });
await mkdir(output);
await Promise.all(webFiles.map(file => cp(
  new URL(file, root), new URL(file, output), { recursive: true },
)));
