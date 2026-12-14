// Builds headless structural stylesheets into dist/base.css, dist/craft.css (alias for backwards compatibility),
// and dist/tokens.css (non-opinionated custom property declarations).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const read = (n) => fs.readFileSync(path.join(root, 'css', `${n}.css`), 'utf8').trimEnd() + '\n';

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const banner = `/* @bramwell/craft ${version} — headless structural base */\n`;
const tokens = read('tokens');
const base = read('base');

fs.writeFileSync(path.join(root, 'dist', 'tokens.css'), banner + tokens);
fs.writeFileSync(path.join(root, 'dist', 'base.css'), banner + base);
fs.writeFileSync(path.join(root, 'dist', 'craft.css'), banner + tokens + '\n' + base);
