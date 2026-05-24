import { rm, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const srcDir = join(process.cwd(), 'release-work', 'core-node', 'src');
const indexPath = join(srcDir, 'index.js');
const cliPath = join(srcDir, 'cli.js');

await rm(cliPath, { force: true });
await rename(indexPath, cliPath);
await writeFile(join(srcDir, 'package.json'), '{\n  "type": "module"\n}\n');
