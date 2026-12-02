// GitHub Pages returns 404.html for unknown URLs. Serving a copy of the
// built index.html lets the React Router SPA handle deep links and refreshes.
import { copyFile } from 'node:fs/promises';

const dist = new URL('../dist/', import.meta.url);

await copyFile(new URL('index.html', dist), new URL('404.html', dist));
console.log('Created dist/404.html for SPA deep links');
