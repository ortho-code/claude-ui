import type { ExperimentalApp, ExperimentalBoot } from '@ortho-code/claude-ui-plugin-kit/window/experimental';
import type { Spot } from '@ortho-code/claude-ui-plugin-kit/app';
import type { FileRef } from '../../refs';
import type { DetachedFile, EditorWindowOpen } from '../../window/between-windows';

/** The Editor, as the app names its windows of its own. */
const EDITOR = 'claude-ui/editor';

/** The id main gives the Editor window a check loads. */
const WINDOW_ID = 2;

/** Load an Editor window of its own, opened with `file`. */
export const bootEditorWindow = (app: ExperimentalApp, file: DetachedFile, overrides: Partial<ExperimentalBoot> = {}): Promise<void> =>
  app.bootPluginWindow({ plugin: EDITOR, id: WINDOW_ID, data: { file, keep: true, spot: null, into: 'new' } satisfies EditorWindowOpen }, overrides);

/** In an Editor window: the main window's Editor sends it `file`. */
export const sentToWindow = (app: ExperimentalApp, file: DetachedFile, keep: boolean, spot: Spot | null = null): Promise<number> => app.emit('onPluginWindowMessage', EDITOR, 'main', { kind: 'open', file, keep, spot });

/** In an Editor window: the main window's Editor tells it the other windows. */
export const otherWindows = (app: ExperimentalApp, windows: { id: number; name: string; keys: string[] }[]): Promise<number> => app.emit('onPluginWindowMessage', EDITOR, 'main', { kind: 'windows', windows });

/** In the main window: main lists an Editor window `id`, focused at `focusedAt`, which says it holds `refs`, the last on show. */
export async function windowHolds(app: ExperimentalApp, id: number, refs: FileRef[], focusedAt = 1): Promise<void> {
  await app.emit('onPluginWindowList', EDITOR, [{ id, focusedAt, raisedAt: focusedAt }]);
  await app.emit('onPluginWindowMessage', EDITOR, id, { kind: 'tabs', refs, shown: refs.at(-1) ?? null });
}

/** In the main window: Editor window `from` puts `ref` back. */
export const putBack = (app: ExperimentalApp, ref: FileRef, from = 3): Promise<number> => app.emit('onPluginWindowMessage', EDITOR, from, { kind: 'back', ref });

/** What the Editor's code here sent its code elsewhere, of `kind`, in order. */
async function sentOf(app: ExperimentalApp, kind: string): Promise<{ to: unknown; message: Record<string, unknown> }[]> {
  return (await app.calls('sendPluginWindow'))
    .filter(([plugin, , message]) => plugin === EDITOR && (message as { kind: string }).kind === kind)
    .map(([, to, message]) => ({ to, message: message as Record<string, unknown> }));
}

/** In the main window: every file the Editor sent to a window of its own, as `{ file, keep, spot, into }`, a new window's `into` being `new`. */
export async function sentToWindows(app: ExperimentalApp): Promise<EditorWindowOpen[]> {
  const made = (await app.calls('openPluginWindow')).filter(([plugin]) => plugin === EDITOR).map(([, , data]) => ({ ...(data as EditorWindowOpen), into: 'new' as const }));
  const sent = (await sentOf(app, 'open')).map(({ to, message }) => ({ file: message.file, keep: message.keep, spot: message.spot, into: to }) as EditorWindowOpen);
  return [...made, ...sent];
}

/** In an Editor window: the files it moved on to another window, as it asked the main window's Editor. */
export const movedOn = async (app: ExperimentalApp): Promise<EditorWindowOpen[]> => (await sentOf(app, 'to-window')).map(({ message }) => message.open as EditorWindowOpen);

/** In an Editor window: the files it put back. */
export const putBackFrom = async (app: ExperimentalApp): Promise<FileRef[]> => (await sentOf(app, 'back')).map(({ message }) => message.ref as FileRef);

/** In an Editor window: what it last told the main window's Editor it holds, and the one on show. */
export const lastTabs = async (app: ExperimentalApp): Promise<[FileRef[], FileRef | null] | undefined> => {
  const last = (await sentOf(app, 'tabs')).at(-1)?.message;
  return last && [last.refs as FileRef[], last.shown as FileRef | null];
};
