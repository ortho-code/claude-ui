/** How soon after the last time something of a plugin's going wrong counts as again, for its window code's throws, its main code's stops and their host's stops alike. */
export const AGAIN_MS = 60_000;

/** Whether what went wrong `now` did so within `AGAIN_MS` after `before`, when it last did; undefined for never. */
export const isAgain = (before: number | undefined, now: number): boolean => before !== undefined && now - before <= AGAIN_MS;
