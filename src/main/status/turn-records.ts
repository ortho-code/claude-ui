/**
 * What a transcript's record says about the work behind a turn: a tool call refused, and background work started or ended.
 */

/**
 * The words a refused tool call's result starts with, written when a permission prompt of the session's own is turned down, with feedback or without (measured on claude 2.1.289); a subagent's prompt gets other words, in its own transcript.
 * Without feedback an interrupt marker follows and the turn ends; with feedback none does, and claude carries on.
 * By claude's source the same words are written for a running tool you interrupt, which the marker follows too.
 */
const REFUSAL = "The user doesn't want to proceed with this tool use.";

export function isRefusal(record: Record<string, unknown>): boolean {
  if (record.type !== 'user') return false;
  const content = (record.message as { content?: unknown } | undefined)?.content;
  return Array.isArray(content) && (content as ({ type?: unknown; content?: unknown } | null)[]).some((block) => block?.type === 'tool_result' && typeof block.content === 'string' && block.content.startsWith(REFUSAL));
}

/** The statuses claude's notice of a piece of background work gives an end, out of the four its own instructions name; `blocked`, the fourth, does not say the work has ended, so it is not counted. */
const ENDED_TASK = new Set(['completed', 'failed', 'killed']);

/**
 * The id of the background work a record says has ended, or null.
 * Claude queues a `<task-notification>` naming the work's id and how it ended, and for work stopped from its task list that queued notice is all there is: no turn starts and no hook fires (measured on claude 2.1.289 for a shell and a monitor; a subagent stopped that way starts a turn).
 * The id is the one `Stop` lists the work under.
 */
export function endedTaskId(record: Record<string, unknown>): string | null {
  if (record.type !== 'queue-operation' || record.operation !== 'enqueue' || typeof record.content !== 'string') return null;
  if (!record.content.startsWith('<task-notification>')) return null;
  const id = /<task-id>([^<]+)<\/task-id>/.exec(record.content)?.[1];
  const status = /<status>([^<]+)<\/status>/.exec(record.content)?.[1];
  return id && status && ENDED_TASK.has(status) ? id : null;
}

/**
 * The background work a record says was started, by the id and the type `Stop` lists it under, or null.
 * Three kinds are read, each from its tool result in the shape claude 2.1.289 was measured to write, and named as its `Stop` named it: a shell (`backgroundTaskId`), a subagent sent off in the background (`isAsync` and `status: "async_launched"`, its id `agentId`), and a monitor on a command (`taskId` with `timeoutMs` and `persistent`, listed as a `shell`).
 * Other tools' results carry a `taskId` too, a workflow's and a remote agent's among them, which is why a monitor is known by all three of its fields; no other kind was measured, so none is read.
 * A monitor on a websocket writes the same result, by claude's source, and its `Stop` calls it a `monitor`: it is read as a shell, so only the tooltip's count of it is off, since the result alone cannot tell the two apart.
 */
export function startedTask(record: Record<string, unknown>): { id: string; type: string } | null {
  if (record.type !== 'user') return null;
  const result = record.toolUseResult as Record<string, unknown> | null | undefined;
  if (!result || typeof result !== 'object') return null;
  if (typeof result.backgroundTaskId === 'string') return { id: result.backgroundTaskId, type: 'shell' };
  if (result.isAsync === true && result.status === 'async_launched' && typeof result.agentId === 'string') return { id: result.agentId, type: 'subagent' };
  if (typeof result.taskId === 'string' && typeof result.timeoutMs === 'number' && typeof result.persistent === 'boolean') return { id: result.taskId, type: 'shell' };
  return null;
}
