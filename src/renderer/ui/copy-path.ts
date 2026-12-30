import type { MenuItem } from '@ortho-code/claude-ui-plugin-kit/app';
import { onWsl } from './platform';
import { copyText, showToast } from './toast';

/** What every menu of the app's own that copies a path offers: Copy path, and under WSL Copy Windows path after it, the path as a Windows program reaches it. */
export function copyPathItems(path: string): MenuItem[] {
  const items: MenuItem[] = [{ label: 'Copy path', onSelect: () => void copyText(path, 'Path copied.') }];
  if (onWsl()) items.push({ label: 'Copy Windows path', onSelect: () => void copyWindowsPath(path) });
  return items;
}

async function copyWindowsPath(path: string): Promise<void> {
  const turned = await window.claudeUi.windowsPath(path);
  if (turned === null) showToast("Couldn't turn this path into a Windows path.");
  else await copyText(turned, 'Windows path copied.');
}
