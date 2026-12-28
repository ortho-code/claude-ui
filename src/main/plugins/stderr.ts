import { LINE_MAX } from '../../shared/helpers/log';

/** What a run wrote on stderr is held to this many lines in the log, so a script that prints its work cannot fill it. */
const LINES_KEPT = 50;

/**
 * The lines of the log for what a script wrote on stderr, blank ones left out and each cut at `LINE_MAX`: its last `LINES_KEPT`, where a failure says itself, after one that says how many came before them.
 * Shared with the plugin kit's run of a script, so a plugin's test reads what the log would.
 */
export function stderrLines(text: string): string[] {
  const lines = text.split(/\r\n|\r|\n/).filter((line) => line.trim() !== '').map((line) => line.slice(0, LINE_MAX));
  const left = lines.length - LINES_KEPT;
  return left > 0 ? [`${left} earlier ${left === 1 ? 'line' : 'lines'} on stderr left out`, ...lines.slice(left)] : lines;
}
