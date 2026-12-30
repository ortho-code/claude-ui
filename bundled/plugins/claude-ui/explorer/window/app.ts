import { apiHolder } from '@ortho-code/claude-ui-plugin-kit/app/helpers';

/** The API the Explorer was started with, kept for its modules to reach the app through; `app` throws before the Explorer started, which none of its modules reaches, since each runs from `activate` on. */
export const { startedWith, app } = apiHolder('the Explorer');
