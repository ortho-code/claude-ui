import type { SessionArtifact } from '../../shared/types';

/** The name of Claude Code's tool that publishes, reads and lists artifacts. */
const ARTIFACT_TOOL = 'Artifact';

/** A line that may call it, before it is parsed. */
export const ARTIFACT_CALL = `"name":"${ARTIFACT_TOOL}"`;

/**
 * The artifacts a transcript records the session publishing, read record by record, each by its url, as its latest publish left it.
 * The same tool also reads, lists, uploads assets and starts an artifact from a type, so only a call that publishes a page counts, and only once its result came back with a url and the path it was published from.
 * Claude Code puts one `toolUseResult` on a record, so a record answering several calls cannot say which of them it describes, and says nothing.
 */
export class TranscriptArtifacts {
  /** Calls that publish whose result has not come yet, by the call's id. */
  private readonly pending = new Set<string>();
  private readonly byUrl = new Map<string, SessionArtifact>();

  /** Whether `line`, a user record before it is parsed, may answer a publish still waiting for its result. */
  awaited(line: string): boolean {
    for (const id of this.pending) if (line.includes(id)) return true;
    return false;
  }

  /** An assistant record: the calls in it that publish a page. */
  called(event: Record<string, unknown>): void {
    for (const part of contentOf(event)) {
      const { type, id, name, input } = part as { type?: unknown; id?: unknown; name?: unknown; input?: unknown };
      if (type === 'tool_use' && name === ARTIFACT_TOOL && typeof id === 'string' && publishes(input)) this.pending.add(id);
    }
  }

  /** A user record: a publish it answers, when it answers that one call alone and without an error. */
  answered(event: Record<string, unknown>): void {
    const results = contentOf(event).filter((part) => (part as { type?: unknown } | null)?.type === 'tool_result') as { tool_use_id?: unknown; is_error?: unknown }[];
    const answers = results.filter((result) => typeof result.tool_use_id === 'string' && this.pending.delete(result.tool_use_id));
    if (answers.length === 0 || results.length !== 1 || results[0]!.is_error === true) return;
    const published = event.toolUseResult as { url?: unknown; path?: unknown; title?: unknown; seq?: unknown } | null | undefined;
    if (typeof published?.url !== 'string' || typeof published.path !== 'string') return;
    // Moved to the end, so the map runs from the artifact published least recently to the one published last.
    this.byUrl.delete(published.url);
    this.byUrl.set(published.url, {
      url: published.url,
      title: typeof published.title === 'string' && published.title.trim() ? published.title.trim() : published.url,
      seq: typeof published.seq === 'number' ? published.seq : null,
      source: published.path,
      at: typeof event.timestamp === 'string' ? event.timestamp : '',
      // Asked on every listing (`listSessions`), since the file can go without the transcript changing.
      gone: false,
    });
  }

  /** The artifacts, the one published last first. */
  get all(): SessionArtifact[] {
    return [...this.byUrl.values()].reverse();
  }
}

/** Whether an Artifact call's input publishes a page: no action or `publish`, and neither an asset upload nor a start from a type. */
function publishes(input: unknown): boolean {
  if (typeof input !== 'object' || input === null) return false;
  const { action, asset, type_url: typeUrl } = input as { action?: unknown; asset?: unknown; type_url?: unknown };
  return (action === undefined || action === 'publish') && asset !== true && typeUrl === undefined;
}

function contentOf(event: Record<string, unknown>): unknown[] {
  const content = (event.message as { content?: unknown } | undefined)?.content;
  return Array.isArray(content) ? content : [];
}
