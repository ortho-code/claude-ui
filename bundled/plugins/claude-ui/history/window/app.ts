import { apiHolder } from '@ortho-code/claude-ui-plugin-kit/app/helpers';
import type { LookKit } from '@ortho-code/claude-ui-plugin-kit/app';

/** The API the history was started with, kept for its modules to reach the app through; `app` throws before it started, which none of its modules reaches, since each runs from `activate` on. */
export const { startedWith, app } = apiHolder('the history');

/** The app's own components, which the history draws with: `look` of the API it was started with. */
export const look = (): LookKit => app().look;
