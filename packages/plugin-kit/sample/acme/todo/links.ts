import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { LINKS_FORMAT, PLUGIN_DATA_VARIABLE, type LinksOutput } from '@ortho-code/claude-ui-plugin-kit';
import { itemsOf, LIST_FILE, pageOf } from './todo.js';

const file = path.join(process.env[PLUGIN_DATA_VARIABLE] ?? '', LIST_FILE);
const items = existsSync(file) ? itemsOf(JSON.parse(readFileSync(file, 'utf8'))) : [];
const output: LinksOutput = {
  format: LINKS_FORMAT,
  sessions: Object.fromEntries(items.map(({ title, session }) => [session, [{ key: title, label: title, opens: { url: pageOf(title) } }]])),
};
process.stdout.write(JSON.stringify(output));
