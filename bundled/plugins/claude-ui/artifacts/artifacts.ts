import type { HandedRecord, PrintedLink } from '../../../../src/shared/plugins/contract';

/** A page a session published, as its latest publish left it. */
interface Published {
  url: string;
  title: string;
  seq: number | null;
  source: string;
  at: string;
}

/**
 * A session's artifacts as links, from its calls of the Artifact tool, each by its url as its latest publish left it, the one published last first.
 * The same tool also reads, lists, uploads assets and starts an artifact from a type, so only a call that publishes a page counts, and only once its result came back without an error, with a url and the path it was published from.
 */
export function artifactLinks(records: readonly HandedRecord[]): PrintedLink[] {
  const byUrl = new Map<string, Published>();
  for (const record of records) {
    if (record.kind !== 'tool' || !publishes(record.input)) continue;
    const published = publishedBy(record.result);
    if (published === null) continue;
    // Moved to the end, so the map runs from the artifact published least recently to the one published last.
    byUrl.delete(published.url);
    byUrl.set(published.url, published);
  }
  return [...byUrl.values()].reverse().map((artifact) => ({
    key: artifact.url,
    label: artifact.seq === null ? artifact.title : `${artifact.title} · v${artifact.seq}`,
    opens: { url: artifact.url, editor: { source: artifact.source, at: artifact.at, title: artifact.title, seq: artifact.seq } },
  }));
}

/** Whether an Artifact call's input publishes a page: no action or `publish`, and neither an asset upload nor a start from a type. */
function publishes(input: unknown): boolean {
  if (typeof input !== 'object' || input === null) return false;
  const { action, asset, type_url: typeUrl } = input as { action?: unknown; asset?: unknown; type_url?: unknown };
  return (action === undefined || action === 'publish') && asset !== true && typeUrl === undefined;
}

/** The page a publish's result names, or null where it came back with an error, without a url or path, or with none to go by. */
function publishedBy(result: Extract<HandedRecord, { kind: 'tool' }>['result']): Published | null {
  if (!result || result.error) return null;
  const value = result.value as { url?: unknown; path?: unknown; title?: unknown; seq?: unknown } | null | undefined;
  if (typeof value?.url !== 'string' || typeof value.path !== 'string') return null;
  return {
    url: value.url,
    title: typeof value.title === 'string' && value.title.trim() ? value.title.trim() : value.url,
    seq: typeof value.seq === 'number' ? value.seq : null,
    source: value.path,
    at: result.at,
  };
}
