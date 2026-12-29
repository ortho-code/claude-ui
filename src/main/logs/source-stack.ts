import { readFileSync } from 'node:fs';
import { SourceMap, type SourceMapPayload } from 'node:module';

/**
 * A stack with each place in the built `file` named as the source it was built from, `src/main/logs/log.ts:12:3`, by the source map beside that file; any other line as it is, and the whole stack where there is no map to read.
 * MEASURED on Electron 43: Node's own way, `process.setSourceMapsEnabled`, finds no map for a file inside an app's archive, where an installed app runs from.
 */
export function sourceStack(stack: string, file: string): string {
  if (!stack.includes(`${file}:`)) return stack;
  let map: SourceMap;
  try {
    map = new SourceMap(JSON.parse(readFileSync(`${file}.map`, 'utf8')) as SourceMapPayload);
  } catch {
    return stack;
  }
  // Each piece after the first starts with a line and a column in the built file.
  const [before = '', ...places] = stack.split(`${file}:`);
  return before + places.map((rest) => rest.replace(/^(\d+):(\d+)/, (at, line: string, column: string) => sourcePlace(map, Number(line), Number(column)) ?? `${file}:${at}`)).join('');
}

/** The source file, line and column built into this place, or null where the map knows none. */
function sourcePlace(map: SourceMap, line: number, column: number): string | null {
  const origin = map.findOrigin(line, column);
  if (!('fileName' in origin)) return null;
  // The map names a source from the built file's own folder, `../../src/main/logs/log.ts`.
  return `${origin.fileName.replace(/^(\.\.\/)+/, '')}:${origin.lineNumber}:${origin.columnNumber}`;
}
