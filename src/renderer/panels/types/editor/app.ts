import type { AppApi } from '@claude-ui/plugin-kit/app';

let given: AppApi | null = null;

/** Keep `app`, the API the Editor was started with, for its modules to reach the app through. */
export function startedWith(app: AppApi): void {
  given = app;
}

/** The API the Editor was started with; it throws before the Editor started, which neither its modules nor the Explorer reach, since the window starts the Editor before it draws any panel. */
export function app(): AppApi {
  if (!given) throw new Error('the Editor is not started');
  return given;
}
