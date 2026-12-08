import type { HandedRecord, RecordFilter } from '../../shared/plugins/contract';
import { toolCalls, toolResults } from './tool-calls';

/**
 * The records each plugin asks for, read from a transcript as the listing reads it, so no plugin reads a transcript itself.
 * A line is parsed only when a filter's cheap test on the raw line passes, as the listing's own reads are.
 */

/** Each plugin's filters, by its name. */
export type RecordFilters = ReadonlyMap<string, readonly RecordFilter[]>;

let filters: RecordFilters = new Map();
let signature = '';

/** The filters of every plugin there is, from now on: what the next read of each transcript collects. */
export function setRecordFilters(byPlugin: RecordFilters): void {
  filters = byPlugin;
  signature = byPlugin.size === 0 ? '' : JSON.stringify([...byPlugin].sort(([a], [b]) => a.localeCompare(b)));
}

/** What the filters are, as a key a cached read is kept by: empty with no plugin, so a read made before any plugin is still good while there is none. */
export function recordsSignature(): string {
  return signature;
}

/** A text as it appears inside a JSON string on the raw line. */
const asInJson = (text: string): string => JSON.stringify(text).slice(1, -1);

type ToolFilter = Extract<RecordFilter, { tool: string }>;
type TypeFilter = Extract<RecordFilter, { record: string }>;

const toolFilters = (list: readonly RecordFilter[]): ToolFilter[] => list.filter((filter): filter is ToolFilter => 'tool' in filter);
const typeFilters = (list: readonly RecordFilter[]): TypeFilter[] => list.filter((filter): filter is TypeFilter => 'record' in filter);

/** The texts a raw line has to hold all of to be a record `filter` asks for. */
const lineTests = (filter: TypeFilter): string[] => [`"type":"${asInJson(filter.record)}"`, ...(filter.contains === undefined ? [] : [asInJson(filter.contains)])];

/** One transcript's records for every plugin, read record by record. */
export class PluginRecords {
  private readonly byPlugin = new Map<string, HandedRecord[]>();
  /** Calls whose result a filter asked for and that has not come yet, by the call's id: the records handed for it, one per plugin. */
  private readonly pending = new Map<string, Extract<HandedRecord, { kind: 'tool' }>[]>();
  private readonly recordTests: string[][];
  private readonly toolTests: string[];

  constructor(private readonly filtersByPlugin: RecordFilters = filters) {
    const all = [...filtersByPlugin.values()].flat();
    this.recordTests = typeFilters(all).map(lineTests);
    this.toolTests = toolFilters(all).map((filter) => `"name":"${asInJson(filter.tool)}"`);
  }

  /** Whether `line`, before it is parsed, may be a record a filter asks for, or the result of a call one is waiting for. */
  wants(line: string, isUser: boolean, isAssistant: boolean): boolean {
    if (this.recordTests.some((tests) => tests.every((test) => line.includes(test)))) return true;
    if (isAssistant && this.toolTests.some((test) => line.includes(test))) return true;
    if (isUser) for (const id of this.pending.keys()) if (line.includes(id)) return true;
    return false;
  }

  /** A parsed record, in transcript order. */
  record(event: Record<string, unknown>): void {
    let text: string | undefined;
    const holds = (contains: string): boolean => (text ??= JSON.stringify(event)).includes(asInJson(contains));
    for (const [plugin, list] of this.filtersByPlugin) {
      if (typeFilters(list).some((filter) => filter.record === event.type && (filter.contains === undefined || holds(filter.contains)))) this.add(plugin, { kind: 'record', record: event });
    }
    // Only claude's own records: a transcript's `api-request-blob` records replay earlier calls, with no timestamp.
    if (event.type === 'assistant') this.called(event);
    if (event.type === 'user') this.answered(event);
  }

  /** Each plugin's records, in transcript order; a plugin with none is left out. */
  get all(): Record<string, HandedRecord[]> {
    return Object.fromEntries(this.byPlugin);
  }

  private add(plugin: string, handed: HandedRecord): void {
    const list = this.byPlugin.get(plugin);
    if (list) list.push(handed);
    else this.byPlugin.set(plugin, [handed]);
  }

  private called(event: Record<string, unknown>): void {
    const at = typeof event.timestamp === 'string' ? event.timestamp : '';
    for (const { id, name, input } of toolCalls(event)) {
      if (id === '') continue;
      const inputText = JSON.stringify(input ?? null);
      for (const [plugin, list] of this.filtersByPlugin) {
        const matching = toolFilters(list).filter((filter) => filter.tool === name && (filter.contains === undefined || inputText.includes(asInJson(filter.contains))));
        if (matching.length === 0) continue;
        const asks = matching.some((filter) => filter.results === true);
        const handed: Extract<HandedRecord, { kind: 'tool' }> = { kind: 'tool', tool: name, id, at, input, ...(asks ? { result: null } : {}) };
        this.add(plugin, handed);
        if (asks) this.pending.set(id, [...(this.pending.get(id) ?? []), handed]);
      }
    }
  }

  private answered(event: Record<string, unknown>): void {
    const results = toolResults(event);
    const at = typeof event.timestamp === 'string' ? event.timestamp : '';
    for (const { id, error } of results) {
      const waiting = this.pending.get(id);
      if (!waiting) continue;
      this.pending.delete(id);
      // One `toolUseResult` per record, so a record answering several calls cannot say which it describes.
      if (results.length !== 1) continue;
      for (const handed of waiting) handed.result = { error, value: event.toolUseResult, at };
    }
  }
}
