import { readFileSync } from 'node:fs';
import { PLUGIN_RECORDS_VARIABLE, LINKS_FORMAT, type LinksOutput, type RecordsFile } from '@ortho-code/claude-ui-plugin-kit';
import { artifactLinks } from './artifacts';

const file = process.env[PLUGIN_RECORDS_VARIABLE];
if (file === undefined) throw new Error(`${PLUGIN_RECORDS_VARIABLE} is not set: this script is run by the app, which hands it the records.`);
const handed = JSON.parse(readFileSync(file, 'utf8')) as RecordsFile;
const output: LinksOutput = {
  format: LINKS_FORMAT,
  sessions: Object.fromEntries(Object.entries(handed.sessions).map(([session, records]) => [session, artifactLinks(records)])),
};
process.stdout.write(JSON.stringify(output));
