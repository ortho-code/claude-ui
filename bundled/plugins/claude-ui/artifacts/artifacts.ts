import type { HandedRecord, PrintedLink } from '@ortho-code/claude-ui-plugin-kit';

type ToolRecord = Extract<HandedRecord, { kind: 'tool' }>;

/** The artifacts MCP server's tool that publishes an artifact from files on disk. */
const PUBLISH_FILES = 'mcp__claude-artifacts__publish_files';

/** A page a session published, as its latest publish left it; `source` is null where no file it was published from is known. */
interface Published {
  url: string;
  title: string;
  seq: number | null;
  source: string | null;
  at: string;
}

/**
 * A session's artifacts as links, from its calls of the Artifact tool and of the artifacts MCP server's `publish_files`, each by its url as its latest publish left it, the one published last first.
 * Only a call that publishes a page counts, and only once its result came back without an error and names the page's url.
 */
export function artifactLinks(records: readonly HandedRecord[]): PrintedLink[] {
  const byUrl = new Map<string, Published>();
  for (const record of records) {
    if (record.kind !== 'tool') continue;
    const published = record.tool === PUBLISH_FILES ? publishedFromFiles(record, byUrl) : publishedByArtifactTool(record);
    if (published === null) continue;
    // Moved to the end, so the map runs from the artifact published least recently to the one published last.
    byUrl.delete(published.url);
    byUrl.set(published.url, published);
  }
  return [...byUrl.values()].reverse().map((artifact) => ({
    key: artifact.url,
    label: artifact.seq === null ? artifact.title : `${artifact.title} · v${artifact.seq}`,
    opens: artifact.source === null ? { url: artifact.url } : { url: artifact.url, page: { source: artifact.source, at: artifact.at, title: artifact.title, seq: artifact.seq } },
  }));
}

/**
 * The page an Artifact call published, or null where it published none.
 * The same tool also reads, lists, uploads assets and starts an artifact from a type, so only a call with no action or `publish`, and neither an asset upload nor a start from a type, publishes, and its result names the page's url and the path it was published from.
 */
function publishedByArtifactTool(record: ToolRecord): Published | null {
  if (!publishes(record.input)) return null;
  const { result } = record;
  if (!result || result.error) return null;
  const value = result.value as { url?: unknown; path?: unknown; title?: unknown; seq?: unknown } | null | undefined;
  if (typeof value?.url !== 'string' || typeof value.path !== 'string') return null;
  return { url: value.url, title: titleOf(value.title, value.url), seq: typeof value.seq === 'number' ? value.seq : null, source: value.path, at: result.at };
}

/** Whether an Artifact call's input publishes a page: no action or `publish`, and neither an asset upload nor a start from a type. */
function publishes(input: unknown): boolean {
  if (typeof input !== 'object' || input === null) return false;
  const { action, asset, type_url: typeUrl } = input as { action?: unknown; asset?: unknown; type_url?: unknown };
  return (action === undefined || action === 'publish') && asset !== true && typeUrl === undefined;
}

/**
 * The page a `publish_files` call published, or null where its result came back with an error or names no url.
 * Its result is text whose first part is the artifact as JSON; the page is the file it served `as` `index.html`, and a republish that served no such file keeps the one it had, as the server keeps every file a republish does not name.
 */
function publishedFromFiles(record: ToolRecord, known: ReadonlyMap<string, Published>): Published | null {
  const { result } = record;
  if (!result || result.error) return null;
  const artifact = firstTextAsJson(result.value) as { url?: unknown; title?: unknown; seq?: unknown } | null;
  if (typeof artifact?.url !== 'string') return null;
  return {
    url: artifact.url,
    title: titleOf(artifact.title, artifact.url),
    seq: typeof artifact.seq === 'number' ? artifact.seq : null,
    source: pageFileOf(record.input) ?? known.get(artifact.url)?.source ?? null,
    at: result.at,
  };
}

/** The JSON a tool result's first text part holds, or null where it holds none. */
function firstTextAsJson(value: unknown): unknown {
  const first: unknown = Array.isArray(value) ? value[0] : undefined;
  const text = (first as { text?: unknown } | undefined)?.text;
  if (typeof text !== 'string') return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** The path of the file a `publish_files` call served as `index.html`, or null where it served none. */
function pageFileOf(input: unknown): string | null {
  const files = (input as { files?: unknown } | null | undefined)?.files;
  if (!Array.isArray(files)) return null;
  const page = (files as { as?: unknown; path?: unknown }[]).find((file) => file.as === 'index.html' && typeof file.path === 'string');
  return (page?.path as string | undefined) ?? null;
}

/** A page's title, or its url where the title is blank or missing. */
function titleOf(title: unknown, url: string): string {
  return typeof title === 'string' && title.trim() ? title.trim() : url;
}
