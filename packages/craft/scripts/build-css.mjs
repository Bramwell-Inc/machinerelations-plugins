// Concatenates the source sheets into dist/craft.css (everything) and dist/tokens.css (hooks only),
// so a site imports one file and bundlers never have to resolve @import inside node_modules.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const order = ['tokens', 'article', 'table', 'chart', 'motion'];
const read = (n) => fs.readFileSync(path.join(root, 'css', `${n}.css`), 'utf8').trimEnd() + '\n';
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'craft.css'), `/* @bramwell/craft ${JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version} */\n` + order.map(read).join('\n'));
fs.writeFileSync(path.join(root, 'dist', 'tokens.css'), read('tokens'));
