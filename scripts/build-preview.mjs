// Builds dist/wiki-style-preview.html: a gallery of every interface element, drawn with the real style sheet, with controls a designer can
// change (colours, type, corner radius, spacing) and a note box for each section. Publish it as a Claude artifact. Run with:
//   npm run build:preview
import fs from 'node:fs/promises';
import path from 'node:path';
import { here } from '../config.js';

const read = (...parts) => fs.readFile(path.join(here, ...parts), 'utf8');
const landingPicture = (await fs.readFile(path.join(here, 'landing-bg.webp'))).toString('base64');
const appCss = (await read('styles.css'))
  .replace(/\/\* FONTS-START[\s\S]*?\/\* FONTS-END \*\/\n*/, '')
  .replace('url("landing-bg.webp")', () => 'url("data:image/webp;base64,' + landingPicture + '")');
const previewCss = await read('preview', 'gallery.css');
const body = await read('preview', 'gallery.html');
const script = (await read('preview', 'gallery.js')).replace(/<\/(script)/gi, '<\\/$1');

const html = [
  '<title>Wiki Style Preview</title>',
  '<meta name="claude:viewport-fit-sides" content="cover">',
  '<link rel="preconnect" href="https://fonts.googleapis.com">',
  '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
  '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Source+Serif+4:wght@500;600&display=swap" rel="stylesheet">',
  '<style>\n' + appCss + '\n</style>',
  '<style>\n' + previewCss + '\n</style>',
  body,
  '<script>\n' + script + '\n</script>'
].join('\n');

await fs.mkdir(path.join(here, 'dist'), { recursive: true });
await fs.writeFile(path.join(here, 'dist', 'wiki-style-preview.html'), html);
console.log('Wrote dist/wiki-style-preview.html (' + Math.round(html.length / 1024) + ' KB)');
