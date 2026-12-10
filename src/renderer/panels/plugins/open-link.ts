import { linkedFile } from '../../rules/paths-in';
import { showToast } from '../../ui/toast';
import { open } from './openers';

/**
 * OPEN A LINK pressed in a terminal or a reply: one naming a file (`linkedFile`) opens it, a relative path read from `folder`, at the spot its fragment names, and one naming no file there says so; any other link, a web address among them, goes to `web`.
 */
export function openLink(link: string, folder: string, web: (link: string) => void): void {
  const linked = linkedFile(link);
  if (!linked) {
    web(link);
    return;
  }
  void window.claudeUi.resolvePaths(folder, [linked.path]).then(([path]) => {
    if (path) open({ kind: 'file', path, keep: false, spot: linked.spot, session: null });
    else showToast(`Couldn't open ${link}: no file there`);
  });
}
