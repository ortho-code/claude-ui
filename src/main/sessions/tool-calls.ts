import * as path from 'node:path';

/** Claude's tools that change a file, each with the input that names it. */
const FILE_TOOLS = new Map([
  ['Edit', 'file_path'],
  ['Write', 'file_path'],
  ['MultiEdit', 'file_path'],
  ['NotebookEdit', 'notebook_path'],
]);

/** A line that may call one of them, before it is parsed. */
export const FILE_TOOL_CALL = new RegExp(`"name":"(?:${[...FILE_TOOLS.keys()].join('|')})"`);

/** Claude's tools that run a shell command, each given as its `command` input. */
const SHELL_TOOLS = ['Bash', 'PowerShell'];

/** A line that may call one of them, before it is parsed. */
export const SHELL_TOOL_CALL = new RegExp(`"name":"(?:${SHELL_TOOLS.join('|')})"`);

/** Claude's tools that read or change one file, each with the input that names it. */
const ONE_FILE_TOOLS = new Map([...FILE_TOOLS, ['Read', 'file_path']]);

function contentOf(event: Record<string, unknown>): unknown[] {
  const content = (event.message as { content?: unknown } | undefined)?.content;
  return Array.isArray(content) ? content : [];
}

/** The tool calls in an assistant record, each by its id, its tool's name and its input. */
export function toolCalls(event: Record<string, unknown>): { id: string; name: string; input: unknown }[] {
  return contentOf(event).flatMap((part: unknown) => {
    if (typeof part !== 'object' || part === null) return [];
    const { type, id, name, input } = part as { type?: unknown; id?: unknown; name?: unknown; input?: unknown };
    return type === 'tool_use' && typeof name === 'string' ? [{ id: typeof id === 'string' ? id : '', name, input }] : [];
  });
}

/** The tool results in a user record, each by the id of the call it answers, '' where it names none, and whether it says the call failed. */
export function toolResults(event: Record<string, unknown>): { id: string; error: boolean }[] {
  return contentOf(event).flatMap((part: unknown) => {
    if (typeof part !== 'object' || part === null) return [];
    const { type, tool_use_id: id, is_error: error } = part as { type?: unknown; tool_use_id?: unknown; is_error?: unknown };
    return type === 'tool_result' ? [{ id: typeof id === 'string' ? id : '', error: error === true }] : [];
  });
}

/** The absolute path of the one file a call of tool `name` reads or changes; null for any other call, and for a relative path, which names no file anyone can find. */
export function fileOfCall(name: string, input: unknown): string | null {
  const field = ONE_FILE_TOOLS.get(name);
  const file = field && typeof input === 'object' && input !== null ? (input as Record<string, unknown>)[field] : undefined;
  return typeof file === 'string' && path.isAbsolute(file) ? file : null;
}

/** An assistant record's calls that read or change one file, each by its call's id, the absolute path it names, and whether it changes that file. */
export function fileToolCalls(event: Record<string, unknown>): { id: string; file: string; change: boolean }[] {
  return toolCalls(event).flatMap(({ id, name, input }) => {
    const file = fileOfCall(name, input);
    return file && id ? [{ id, file, change: FILE_TOOLS.has(name) }] : [];
  });
}

/** The commands an assistant record's shell-tool calls run. */
export function shellCommands(event: Record<string, unknown>): string[] {
  return toolCalls(event).flatMap(({ name, input }) => {
    if (!SHELL_TOOLS.includes(name)) return [];
    const command = (input as { command?: unknown } | undefined)?.command;
    return typeof command === 'string' ? [command] : [];
  });
}

/** The absolute paths an assistant record's file-tool calls change; a relative one names no file anyone can find. */
export function changedFiles(event: Record<string, unknown>): string[] {
  return toolCalls(event).flatMap(({ name, input }) => {
    const file = FILE_TOOLS.has(name) ? fileOfCall(name, input) : null;
    return file ? [file] : [];
  });
}

/** Whether an assistant record calls the tool `name`. */
export function callsTool(event: Record<string, unknown>, name: string): boolean {
  return toolCalls(event).some((call) => call.name === name);
}
