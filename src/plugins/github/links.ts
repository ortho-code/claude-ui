import { readFileSync } from 'node:fs';
import { PLUGIN_RECORDS_VARIABLE, PLUGIN_VERSION, type LinksOutput, type RecordsFile } from '../../shared/plugins/contract';
import { sessionLinks } from './session-links';

const file = process.env[PLUGIN_RECORDS_VARIABLE];
if (file === undefined) throw new Error(`${PLUGIN_RECORDS_VARIABLE} is not set: this script is run by the app, which hands it the records.`);
const handed = JSON.parse(readFileSync(file, 'utf8')) as RecordsFile;
const output: LinksOutput = {
  version: PLUGIN_VERSION,
  sessions: Object.fromEntries(Object.entries(handed.sessions).map(([session, records]) => [session, sessionLinks(records, handed.held[session] ?? [])])),
};
process.stdout.write(JSON.stringify(output));
