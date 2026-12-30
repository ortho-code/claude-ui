import type { AppApi } from '@ortho-code/claude-ui-plugin-kit/app';
import { activateTabs } from './window/tabs';

/** The tabs' window code, loaded as the window starts, since the launch puts back the open tabs and the terminal area's strip draws their bar. */
export function activate(app: AppApi): void {
  activateTabs(app);
}
