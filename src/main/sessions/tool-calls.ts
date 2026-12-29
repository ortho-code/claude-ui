import { FILE_TOOLS, fileOfCall, toolCalls } from '../kit';

/** A line that may call a tool that changes a file, before it is parsed. */
export const FILE_TOOL_CALL = new RegExp(`"name":"(?:${[...FILE_TOOLS.keys()].join('|')})"`);

/** Claude's tools that run a shell command, each given as its `command` input. */
const SHELL_TOOLS = ['Bash', 'PowerShell'];

/** A line that may call one of them, before it is parsed. */
export const SHELL_TOOL_CALL = new RegExp(`"name":"(?:${SHELL_TOOLS.join('|')})"`);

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
