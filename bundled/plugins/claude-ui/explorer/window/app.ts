import type { AppApi } from '@claude-ui/plugin-kit/app';

let given: AppApi | null = null;

/** Keep `app`, the API the Explorer was started with, for its modules to reach the app through. */
export function startedWith(app: AppApi): void {
  given = app;
}

/** The API the Explorer was started with; it throws before the Explorer started, which none of its modules reaches, since each runs from `activate` on. */
export function app(): AppApi {
  if (!given) throw new Error('the Explorer is not started');
  return given;
}
