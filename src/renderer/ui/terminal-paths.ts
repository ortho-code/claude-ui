import type { Spot } from '@ortho-code/claude-ui-plugin-kit';
import type { IDisposable, ILink, Terminal } from '@xterm/xterm';
import { cellText, pathsIn } from '../rules/paths-in';
import { showLinkTarget } from './terminal';
import { hideTooltip } from './tooltip';

/**
 * Hand every link a program sends `term` (OSC 8) to `open`, with `web` to call for one that is no file, where the terminal's own links open only web addresses.
 * xterm passes on a link that is not a web address only when asked to (`allowNonHttpProtocols`), and then underlines every such link, a `mailto:` one included; `web` sends a link to the handler before, whose refusal says only web addresses open.
 */
export function sentLinks(term: Terminal, open: (link: string, web: () => void) => void): void {
  const before = term.options.linkHandler;
  if (!before) return;
  term.options.linkHandler = {
    ...before,
    allowNonHttpProtocols: true,
    activate: (event, uri, range) => open(uri, () => before.activate(event, uri, range)),
  };
}

/** Where a press on a path link puts the Editor, said in its tooltip. */
function placeSaid(spot: Spot | null): string {
  if (spot === null) return '';
  return 'line' in spot ? `, at line ${spot.line}` : `, at heading #${spot.heading}`;
}

/** How long main's answer about a path is kept, since xterm asks again for each line the mouse crosses. */
const RESOLVED_MS = 5_000;

/**
 * Make the file paths `term` prints links: over a line, its pieces that read as paths (`pathsIn`) are resolved by main from `folder()`, and those naming a file on disk are links, a press calling `open` with the file's absolute path and the spot after it.
 * A path broken over two rows is two pieces, since a program such as claude ends its lines itself and the terminal cannot tell they belong together.
 */
export function filePathLinks(term: Terminal, folder: () => string, open: (path: string, spot: Spot | null) => void): IDisposable {
  const resolved = new Map<string, { at: number; path: Promise<string | null> }>();
  const resolve = (dir: string, candidates: string[]): Promise<(string | null)[]> => {
    const now = Date.now();
    for (const [known, { at }] of resolved) if (at < now - RESOLVED_MS) resolved.delete(known);
    const key = (candidate: string): string => `${dir}\0${candidate}`;
    const asked = candidates.filter((candidate) => (resolved.get(key(candidate))?.at ?? -Infinity) < now - RESOLVED_MS);
    const answer = asked.length ? window.claudeUi.resolvePaths(dir, asked) : Promise.resolve([]);
    asked.forEach((candidate, at) =>
      resolved.set(key(candidate), {
        at: now,
        path: answer.then(
          (paths) => paths[at] ?? null,
          () => null,
        ),
      }),
    );
    return Promise.all(candidates.map((candidate) => resolved.get(key(candidate))?.path ?? Promise.resolve(null)));
  };
  return term.registerLinkProvider({
    provideLinks(row, callback) {
      const line = term.buffer.active.getLine(row - 1);
      const { text, cells } = line
        ? cellText(term.cols, (x) => {
            const cell = line.getCell(x);
            return { chars: cell?.getChars() ?? '', width: cell?.getWidth() ?? 1 };
          })
        : { text: '', cells: [] };
      const matches = pathsIn(text);
      if (!matches.length) {
        callback(undefined);
        return;
      }
      void resolve(
        folder(),
        matches.map((match) => match.path),
      ).then((paths) => {
        const links = matches.flatMap((match, at): ILink[] => {
          const path = paths[at];
          if (!path) return [];
          const tip = `Open in the Editor${placeSaid(match.spot)}`;
          return [
            {
              range: { start: { x: cells[match.start]! + 1, y: row }, end: { x: cells[match.end - 1]! + 1, y: row } },
              text: text.slice(match.start, match.end),
              activate: () => open(path, match.spot),
              hover: (event) => showLinkTarget(term, event, tip),
              leave: hideTooltip,
            },
          ];
        });
        callback(links.length ? links : undefined);
      });
    },
  });
}
