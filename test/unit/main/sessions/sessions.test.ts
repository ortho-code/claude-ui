import { describe, it, expect, beforeAll, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

vi.mock('electron', async () => (await import('./sessions-home')).electronStub);
vi.mock('../../../../src/main/logs/log', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/main/logs/log')>()),
  ...(await import('./sessions-home')).logStub,
}));
vi.mock('node:os', async () => (await import('./sessions-home')).osStub);
// The real reader, with each file it is asked to read written down.
const { summarized } = vi.hoisted(() => ({ summarized: [] as string[] }));
vi.mock('../../../../src/main/sessions/summary', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../../src/main/sessions/summary')>();
  return {
    ...real,
    summarizeFile: (file: string) => {
      summarized.push(file);
      return real.summarizeFile(file);
    },
  };
});

import { findTranscript, listSessions } from '../../../../src/main/sessions/sessions';
import { jsonl, logged, projectsDir, testHome } from './sessions-home';

beforeAll(async () => {
  const dir = path.join(projectsDir, '-tmp-proj');
  await fs.mkdir(dir, { recursive: true });

  // Custom title wins over the AI title.
  await fs.writeFile(
    path.join(dir, 'a.jsonl'),
    jsonl(
      { type: 'user', uuid: 'ua', cwd: '/tmp/projA', message: { content: 'first message A' } },
      { type: 'ai-title', aiTitle: 'AI Title A' },
      { type: 'custom-title', customTitle: 'Custom A' },
    ),
  );

  // No custom title: falls back to the AI title.
  await fs.writeFile(
    path.join(dir, 'b.jsonl'),
    jsonl(
      { type: 'user', uuid: 'ub', cwd: '/tmp/projB', message: { content: 'hi B' } },
      { type: 'ai-title', aiTitle: 'AI Title B' },
    ),
  );

  // Empty stub: no user/assistant message -> dropped.
  await fs.writeFile(path.join(dir, 'c.jsonl'), jsonl({ type: 'ai-title', aiTitle: 'Orphan' }));

  // Worktree path fallback: cwd is gone, but the claude -w layout still identifies the repo.
  await fs.writeFile(
    path.join(dir, 'd.jsonl'),
    jsonl({
      type: 'user',
      uuid: 'ud',
      cwd: `${testHome}/.claude/worktrees/wt1`,
      message: { content: 'wt work' },
    }),
  );

  // Model: keep the LATEST an assistant message reported (a mid-session switch sonnet -> opus).
  await fs.writeFile(
    path.join(dir, 'g.jsonl'),
    jsonl(
      { type: 'user', uuid: 'ug', cwd: '/tmp/projG', message: { content: 'go' } },
      { type: 'assistant', uuid: 'ag1', message: { model: 'claude-sonnet-4-5-20250929', content: 'a' } },
      { type: 'assistant', uuid: 'ag2', message: { model: 'claude-opus-4-20250514', content: 'b' } },
    ),
  );

  // Family: p2 shares p1's first-message uuid (e.g. via --fork-session), so they are siblings.
  const forkBase = [
    { type: 'user', uuid: 'uf', cwd: '/tmp/projF', message: { content: 'orig' } },
    { type: 'assistant', uuid: 'af1', message: { content: 'r1' } },
  ];
  await fs.writeFile(path.join(dir, 'p1.jsonl'), jsonl(...forkBase));
  await fs.writeFile(path.join(dir, 'p2.jsonl'), jsonl(...forkBase, { type: 'assistant', uuid: 'af2', message: { content: 'r2 (fork)' } }));

  // Real compaction: after a structured system/compact_boundary event, the next user/assistant uuid is captured as the post-compaction head.
  await fs.writeFile(
    path.join(dir, 'k.jsonl'),
    jsonl(
      { type: 'user', uuid: 'uk', cwd: '/tmp/projK', message: { content: 'start' } },
      { type: 'system', subtype: 'compact_boundary', uuid: 'kb', compactMetadata: { trigger: 'manual' } },
      { type: 'assistant', uuid: 'khead', message: { content: 'after compaction' } },
    ),
  );

  // Case A: a fork of a COMPACTED session adopts a post-compaction head as its conversationId.
  // q's first message uuid equals k's post-compaction head 'khead', so k and q are one family.
  // The fork copies the parent's boundary event too, so q also claims 'khead' as its OWN head (the real c74279cd shape) — that self-claim must not break the k<->q link.
  await fs.writeFile(
    path.join(dir, 'q.jsonl'),
    jsonl(
      { type: 'system', subtype: 'compact_boundary', uuid: 'qb', compactMetadata: { trigger: 'manual' } },
      { type: 'user', uuid: 'khead', cwd: '/tmp/projK', message: { content: 'fork of compacted' } },
      { type: 'assistant', uuid: 'aq', message: { content: 'carries on' } },
    ),
  );

  // False positive guard: the words appear only in message TEXT, with no real boundary event -> no post-compaction head is captured (the old substring check wrongly flagged this).
  await fs.writeFile(
    path.join(dir, 'm.jsonl'),
    jsonl(
      { type: 'user', uuid: 'um', cwd: '/tmp/projM', message: { content: 'why does compactMetadata match' } },
      { type: 'assistant', uuid: 'am', message: { content: 'we changed the compact_boundary detection' } },
    ),
  );

  // Mid-life worktree entry (claude's EnterWorktree tool): the transcript stays in the original project dir; the last worktree-state event decides where the session lives.
  await fs.writeFile(
    path.join(dir, 'w1.jsonl'),
    jsonl(
      { type: 'user', uuid: 'uw1', cwd: '/tmp/projW', message: { content: 'work' } },
      { type: 'worktree-state', worktreeSession: { originalCwd: '/tmp/projW', preEnterOriginalCwd: '/tmp/projW', worktreePath: `${testHome}/.claude/worktrees/wtg`, worktreeName: 'wtg', hookBased: true } },
    ),
  );
  // ...and one that entered then EXITED (worktreeSession null): back to the original cwd.
  await fs.writeFile(
    path.join(dir, 'w2.jsonl'),
    jsonl(
      { type: 'user', uuid: 'uw2', cwd: '/tmp/projW2', message: { content: 'work' } },
      { type: 'worktree-state', worktreeSession: { originalCwd: '/tmp/projW2', preEnterOriginalCwd: '/tmp/projW2', worktreePath: `${testHome}/.claude/worktrees/wtg2`, worktreeName: 'wtg2', hookBased: true } },
      { type: 'worktree-state', worktreeSession: null },
    ),
  );
  // First cwd in the worktree, and left it on its last line: the real 7e47c698 shape, which carries over another session's worktree entry, all 44 of its enters naming the main checkout as their original cwd.
  await fs.writeFile(
    path.join(dir, 'w3.jsonl'),
    jsonl(
      { type: 'user', uuid: 'uw3', cwd: `${testHome}/.claude/worktrees/wtg3`, message: { content: 'work' } },
      { type: 'worktree-state', worktreeSession: { originalCwd: '/tmp/projW3', worktreePath: `${testHome}/.claude/worktrees/wtg3`, worktreeName: 'wtg3', hookBased: true } },
      { type: 'relocated', relocatedCwd: '/tmp/projW3' },
      { type: 'worktree-state', worktreeSession: null },
    ),
  );
  // Left a worktree, then entered one again: in a worktree now, and nothing to say about the one it left.
  await fs.writeFile(
    path.join(dir, 'w4.jsonl'),
    jsonl(
      { type: 'user', uuid: 'uw4', cwd: '/tmp/projW4', message: { content: 'work' } },
      { type: 'worktree-state', worktreeSession: { originalCwd: '/tmp/projW4', worktreePath: `${testHome}/.claude/worktrees/wtg4a`, worktreeName: 'wtg4a', hookBased: true } },
      { type: 'worktree-state', worktreeSession: null },
      { type: 'worktree-state', worktreeSession: { originalCwd: '/tmp/projW4', worktreePath: `${testHome}/.claude/worktrees/wtg4b`, worktreeName: 'wtg4b', hookBased: true } },
    ),
  );
  // Moved out by claude's ExitWorktree tool mid-session, its call two records after the exit, a thinking-only record between, and the work going on: the real abbb2b3e shape.
  const exitCall = (uuid: string): Record<string, unknown> => ({ type: 'assistant', uuid, message: { content: [{ type: 'tool_use', id: `t-${uuid}`, name: 'ExitWorktree', input: { action: 'keep' } }] } });
  await fs.writeFile(
    path.join(dir, 'w6.jsonl'),
    jsonl(
      { type: 'user', uuid: 'uw6', cwd: '/tmp/projW6', message: { content: 'work' } },
      { type: 'worktree-state', worktreeSession: { originalCwd: '/tmp/projW6', worktreePath: `${testHome}/.claude/worktrees/wtg6`, worktreeName: 'wtg6', hookBased: true } },
      { type: 'relocated', relocatedCwd: '/tmp/projW6' },
      { type: 'worktree-state', worktreeSession: null },
      { type: 'assistant', uuid: 'aw6t', message: { content: [{ type: 'thinking', thinking: '' }] } },
      exitCall('aw6'),
      { type: 'user', uuid: 'uw6b', cwd: '/tmp/projW6', message: { content: 'carry on here' } },
    ),
  );
  // Closed in its worktree, resumed, and asked to leave it then: Claude Code refuses a worktree from an earlier session, so nothing moved, and a call after a later prompt is not the exit's.
  await fs.writeFile(
    path.join(dir, 'w9.jsonl'),
    jsonl(
      { type: 'user', uuid: 'uw9', cwd: '/tmp/projW9', message: { content: 'work' } },
      { type: 'worktree-state', worktreeSession: { originalCwd: '/tmp/projW9', worktreePath: `${testHome}/.claude/worktrees/wtg9`, worktreeName: 'wtg9', hookBased: true } },
      { type: 'relocated', relocatedCwd: '/tmp/projW9' },
      { type: 'worktree-state', worktreeSession: null },
      { type: 'user', uuid: 'uw9b', cwd: '/tmp/projW9', message: { content: 'resumed: leave the worktree' } },
      exitCall('aw9'),
    ),
  );
  // The same move with the call before the exit, should Claude Code write them the other way round.
  await fs.writeFile(
    path.join(dir, 'w7.jsonl'),
    jsonl(
      { type: 'user', uuid: 'uw7', cwd: '/tmp/projW7', message: { content: 'work' } },
      { type: 'worktree-state', worktreeSession: { originalCwd: '/tmp/projW7', worktreePath: `${testHome}/.claude/worktrees/wtg7`, worktreeName: 'wtg7', hookBased: true } },
      exitCall('aw7'),
      { type: 'worktree-state', worktreeSession: null },
    ),
  );
  // Closed in its worktree, which Claude Code also writes as an exit, then resumed later: work after the exit, and no call.
  await fs.writeFile(
    path.join(dir, 'w8.jsonl'),
    jsonl(
      { type: 'user', uuid: 'uw8', cwd: '/tmp/projW8', message: { content: 'work' } },
      { type: 'worktree-state', worktreeSession: { originalCwd: '/tmp/projW8', worktreePath: `${testHome}/.claude/worktrees/wtg8`, worktreeName: 'wtg8', hookBased: true } },
      { type: 'relocated', relocatedCwd: '/tmp/projW8' },
      { type: 'worktree-state', worktreeSession: null },
      { type: 'worktree-state', worktreeSession: null },
      { type: 'user', uuid: 'uw8b', cwd: '/tmp/projW8', message: { content: 'resumed days later' } },
    ),
  );
  // A Bash `cd` into a worktree moves the cwd the records carry and nothing else: no worktree-state, the transcript where it was, a resume in the main checkout.
  await fs.writeFile(
    path.join(dir, 'w5.jsonl'),
    jsonl(
      { type: 'user', uuid: 'uw5', cwd: '/tmp/projW5', message: { content: 'work' } },
      { type: 'user', uuid: 'uw5b', cwd: `${testHome}/.claude/worktrees/wtg5`, message: { content: 'more work' } },
    ),
  );

  // Slash-command starts: the first message is wrapped in command tags; the row should show the command line the user effectively typed, without its slash, not the tag soup.
  // Real shapes: with args, and with an empty args tag.
  await fs.writeFile(
    path.join(dir, 'sc1.jsonl'),
    jsonl({
      type: 'user',
      uuid: 'usc1',
      cwd: '/tmp/projSC',
      message: { content: '<command-message>research</command-message>\n<command-name>/research</command-name>\n<command-args>SC-51053 and the big plan</command-args>' },
    }),
  );
  await fs.writeFile(
    path.join(dir, 'sc2.jsonl'),
    jsonl({
      type: 'user',
      uuid: 'usc2',
      cwd: '/tmp/projSC',
      message: { content: '<command-message>compact</command-message>\n<command-name>/compact</command-name>\n<command-args></command-args>' },
    }),
  );

  // A session that starts with a command claude runs itself: its caveat, the command, and its output are not a prompt, so the first message is the first prompt after them.
  // The caveat event still anchors the conversationId (identity must not move).
  // The shape claude 2.1.302 writes: the command `<command-name>` first, hanging off the caveat.
  await fs.writeFile(
    path.join(dir, 'sc3.jsonl'),
    jsonl(
      { type: 'user', uuid: 'ucv', isMeta: true, cwd: '/tmp/projSC', message: { content: '<local-command-caveat>The command below was run directly in Claude Code, not sent to you as a request, and its output goes straight to the user.</local-command-caveat>' } },
      { type: 'user', uuid: 'ucm', parentUuid: 'ucv', cwd: '/tmp/projSC', message: { content: '<command-name>/model</command-name>\n            <command-message>model</command-message>\n            <command-args>opus</command-args>' } },
      { type: 'user', uuid: 'ust', parentUuid: 'ucm', cwd: '/tmp/projSC', message: { content: '<local-command-stdout>Set model to Opus 5</local-command-stdout>' } },
      { type: 'user', uuid: 'upr', parentUuid: 'ust', cwd: '/tmp/projSC', message: { content: 'why is the build slow?' } },
    ),
  );

  // A session `/clear` started in a named one, renamed before anything was typed: claude copies the name to the top, and writes the `/clear`, the `/rename` and the reminder about it, none of them a prompt (shapes from claude 2.1.302).
  await fs.writeFile(
    path.join(dir, 'cl1.jsonl'),
    jsonl(
      { type: 'custom-title', customTitle: 'Claude setup', sessionId: 'cl1' },
      { type: 'user', uuid: 'clv', isMeta: true, cwd: '/tmp/projSC', message: { content: '<local-command-caveat>The command below was run directly in Claude Code, not sent to you as a request, and its output goes straight to the user.</local-command-caveat>' } },
      { type: 'user', uuid: 'clc', parentUuid: 'clv', cwd: '/tmp/projSC', message: { content: '<command-name>/clear</command-name>\n            <command-message>clear</command-message>\n            <command-args></command-args>' } },
      { type: 'system', subtype: 'local_command', uuid: 'cls', parentUuid: 'clc', content: '<local-command-stdout></local-command-stdout>' },
      { type: 'custom-title', customTitle: 'hook rules', sessionId: 'cl1' },
      { type: 'system', subtype: 'local_command', uuid: 'clr', parentUuid: 'cls', content: '<command-name>/rename</command-name>\n            <command-message>rename</command-message>\n            <command-args>hook rules</command-args>' },
      { type: 'user', uuid: 'clm', parentUuid: 'clr', isMeta: true, cwd: '/tmp/projSC', message: { content: '<system-reminder>\nThe user named this session "hook rules". This may indicate the session\'s focus or intent.\n</system-reminder>' } },
    ),
  );

  // The PRs a transcript links: Claude Code writes the same record again through a session, a second PR after a first, and the reader keeps a record it can use.
  // Every record sits after the first message, where the reader no longer parses an ordinary line.
  const link = (prNumber: unknown, prRepository: unknown = 'ScientaNL/demo', prUrl: unknown = `https://github.com/ScientaNL/demo/pull/${String(prNumber)}`) => ({ type: 'pr-link', sessionId: 'pr', prNumber, prRepository, prUrl, timestamp: '2026-01-01T00:00:00.000Z' });
  await fs.writeFile(
    path.join(dir, 'pr.jsonl'),
    jsonl(
      { type: 'user', uuid: 'upr', cwd: '/tmp/projPR', message: { content: 'open a PR' } },
      { type: 'assistant', uuid: 'apr', message: { content: 'opened' } },
      link(12),
      link(12),
      link(7),
      // Records the reader cannot use, each skipped.
      link('5'),
      link(0),
      link(3.5),
      link(9, ''),
      link(9, 'ScientaNL/demo', 'javascript:alert(1)'),
      link(9, 'ScientaNL/demo', 42),
    ),
  );

  // The PRs claude posted a review or comment on, beside Claude Code's records: one PR spelt with other capitals there, a post on another PR, a read that posts nothing, and a PowerShell call.
  const shell = (name: string, command: string, timestamp?: string) => ({ type: 'assistant', ...(timestamp ? { timestamp } : {}), message: { content: [{ type: 'tool_use', id: `t${command.length}`, name, input: { command } }] } });
  await fs.writeFile(
    path.join(dir, 'posted.jsonl'),
    jsonl(
      { type: 'user', uuid: 'upo', cwd: '/tmp/projPO', message: { content: 'review it' } },
      { type: 'assistant', uuid: 'apo', message: { content: 'reviewing' } },
      shell('Bash', 'gh api --paginate repos/ScientaNL/demo/pulls/40/comments'),
      shell('Bash', 'gh pr review 7 --repo ScientaNL/Demo --approve'),
      link(7),
      link(12),
      shell('Bash', "gh api repos/other/repo/pulls/30/comments -f body='a note'"),
      shell('PowerShell', 'gh pr comment https://github.com/other/repo/pull/50 --body done'),
      // PRs opened in the browser to be created: a branch tried twice, kept at its later try, another branch, and one in a record with no time, which cannot say what came after it.
      shell('Bash', 'gh pr create --web --repo ScientaNL/demo --head me:fix', '2026-01-03T09:00:00.000Z'),
      shell('Bash', 'gh pr create -w -R ScientaNL/demo -H other', '2026-01-03T09:05:00.000Z'),
      shell('Bash', 'gh pr create  --web --repo ScientaNL/demo --head me:fix', '2026-01-03T09:10:00.000Z'),
      shell('Bash', 'gh pr create --web --repo ScientaNL/demo --head untimed'),
      // Reviews posted through GraphQL, which name the review only by its id: one posted twice, kept at its later post, and one in a record with no time.
      shell('Bash', "gh api graphql -f query='mutation($r:ID!){submitPullRequestReview(input:{pullRequestReviewId:$r,event:COMMENT}){clientMutationId}}' -f r=PRR_kwDOAAAAAAAAAAAAone", '2026-01-03T10:00:00.000Z'),
      shell('Bash', "gh api graphql -f query='mutation($r:ID!){addPullRequestReviewThread(input:{pullRequestReviewId:$r,path:\"a\",line:1,body:\"b\"}){thread{id}}}' -f r=PRR_kwDOAAAAAAAAAAAAone", '2026-01-03T10:05:00.000Z'),
      shell('Bash', "gh api graphql -f query='mutation($r:ID!){submitPullRequestReview(input:{pullRequestReviewId:$r,event:COMMENT}){clientMutationId}}' -f r=PRR_kwDOAAAAAAAAAAAAtwo"),
      // Comments posted by an issue's number, which may be a PR's: one posted twice, kept at its later post, and one in a record with no time.
      shell('Bash', 'gh api repos/ScientaNL/demo/issues/60/comments -f body=first', '2026-01-03T11:00:00.000Z'),
      shell('Bash', 'gh issue comment 60 --repo ScientaNL/Demo --body second', '2026-01-03T11:05:00.000Z'),
      shell('Bash', 'gh issue comment 61 --repo ScientaNL/demo --body untimed'),
    ),
  );

  // The artifacts a session published: one published twice, kept at its second publish; and calls that publish nothing, fail, or whose result cannot be told apart.
  const call = (id: string, input: Record<string, unknown>) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name: 'Artifact', input }] } });
  const result = (id: string, toolUseResult: unknown, extra: Record<string, unknown>[] = [], isError = false) => ({
    type: 'user',
    timestamp: `2026-02-0${id.length}T09:00:00.000Z`,
    message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: isError, content: 'done' }, ...extra] },
    toolUseResult,
  });
  const page = (url: string, title: string, seq?: number) => ({ url: `https://claude.ai/artifact/${url}`, path: `${testHome}/pad/${url}.html`, title, ...(seq === undefined ? {} : { seq }) });
  await fs.mkdir(path.join(testHome, 'pad'), { recursive: true });
  await fs.writeFile(path.join(testHome, 'pad', 'one.html'), '<title>First Mockup</title>');
  await fs.writeFile(
    path.join(dir, 'art.jsonl'),
    jsonl(
      { type: 'user', uuid: 'uart', cwd: '/tmp/projArt', message: { content: 'mock it up' } },
      { type: 'assistant', uuid: 'aart', message: { content: 'drawing' } },
      call('p1', { file_path: '/tmp/pad/one.html' }),
      result('p1', page('one', 'First Mockup', 1)),
      call('p22', { file_path: '/tmp/pad/two.html', action: 'publish' }),
      result('p22', page('two', 'Early Page')),
      call('p333', { file_path: '/tmp/pad/one.html' }),
      result('p333', page('one', 'First Mockup Again', 2)),
      // A read, an asset upload and a start from a type: results with a url, none of them a publish of a page.
      call('r1', { action: 'read', url: 'https://claude.ai/artifact/read' }),
      result('r1', page('read', 'Read Only')),
      call('a1', { file_path: '/tmp/pad/x.png', asset: true, url: 'https://claude.ai/artifact/asset' }),
      result('a1', page('asset', 'Asset')),
      call('t1', { type_url: 'https://claude.ai/artifact/type', title: 'Typed' }),
      result('t1', page('typed', 'Typed')),
      // A publish that failed, and one answered in a record answering another call too.
      call('e1', { file_path: '/tmp/pad/err.html' }),
      result('e1', page('err', 'Failed'), [], true),
      call('m1', { file_path: '/tmp/pad/multi.html' }),
      result('m1', page('multi', 'Ambiguous'), [{ type: 'tool_result', tool_use_id: 'other', content: 'x' }]),
      // A replayed request, which Claude Code writes as a record of its own type.
      call('b1', { file_path: '/tmp/pad/blob.html' }),
      { ...result('b1', page('blob', 'Replayed')), type: 'api-request-blob' },
    ),
  );

  // lastActivity comes from the last MESSAGE, so a later system event (a background/Remote Control touch) must not push it forward.
  await fs.writeFile(
    path.join(dir, 't.jsonl'),
    jsonl(
      { type: 'user', uuid: 'ut', cwd: '/tmp/projT', message: { content: 'hi' }, timestamp: '2026-01-01T00:00:00.000Z' },
      { type: 'assistant', uuid: 'at', message: { content: 'yo' }, timestamp: '2026-01-02T00:00:00.000Z' },
      { type: 'system', subtype: 'informational', content: 'Remote Control disconnected', timestamp: '2026-06-01T00:00:00.000Z' },
    ),
  );
});

describe('listSessions', () => {
  it('summarizes titles, conversation key and first message', async () => {
    const sessions = await listSessions();
    const byId = new Map(sessions.map((s) => [s.id, s]));

    expect(byId.get('a')?.title).toBe('Custom A');
    expect(byId.get('a')?.conversationId).toBe('ua');
    expect(byId.get('a')?.firstMessage).toBe('first message A');

    expect(byId.get('b')?.title).toBe('AI Title B');
  });

  it('reads the PRs a transcript links, each once, in the order first linked, and skips a record it cannot use', async () => {
    const sessions = await listSessions();
    expect(sessions.find((s) => s.id === 'pr')?.prs).toEqual([
      { repository: 'ScientaNL/demo', number: 12, url: 'https://github.com/ScientaNL/demo/pull/12' },
      { repository: 'ScientaNL/demo', number: 7, url: 'https://github.com/ScientaNL/demo/pull/7' },
    ]);
    expect(sessions.find((s) => s.id === 'a')?.prs).toEqual([]);
  });

  it('reads the artifacts a session published, each once at its latest publish, the one published last first, and whether its source is gone', async () => {
    const sessions = await listSessions();
    expect(sessions.find((s) => s.id === 'art')?.artifacts).toEqual([
      { url: 'https://claude.ai/artifact/one', title: 'First Mockup Again', seq: 2, source: `${testHome}/pad/one.html`, at: '2026-02-04T09:00:00.000Z', gone: false },
      { url: 'https://claude.ai/artifact/two', title: 'Early Page', seq: null, source: `${testHome}/pad/two.html`, at: '2026-02-03T09:00:00.000Z', gone: true },
    ]);
    expect(sessions.find((s) => s.id === 'a')?.artifacts).toEqual([]);
  });

  it('links the PRs claude posted a review or comment on beside Claude Code’s, each once whatever its capitals, in the order first linked', async () => {
    const sessions = await listSessions();
    expect(sessions.find((s) => s.id === 'posted')?.prs).toEqual([
      { repository: 'ScientaNL/Demo', number: 7, url: 'https://github.com/ScientaNL/Demo/pull/7' },
      { repository: 'ScientaNL/demo', number: 12, url: 'https://github.com/ScientaNL/demo/pull/12' },
      { repository: 'other/repo', number: 30, url: 'https://github.com/other/repo/pull/30' },
      { repository: 'other/repo', number: 50, url: 'https://github.com/other/repo/pull/50' },
    ]);
  });

  it('reads the PRs opened in the browser to be created, each branch once at its latest try, and none in a record with no time', async () => {
    const sessions = await listSessions();
    expect(sessions.find((s) => s.id === 'posted')?.prCreates).toEqual([
      { repository: 'ScientaNL/demo', head: 'other', at: '2026-01-03T09:05:00.000Z' },
      { repository: 'ScientaNL/demo', head: 'me:fix', at: '2026-01-03T09:10:00.000Z' },
    ]);
    expect(sessions.find((s) => s.id === 'pr')?.prCreates).toEqual([]);
  });

  it('reads the ids a review or comment posted through GraphQL names, each once at its latest post, and none in a record with no time', async () => {
    const sessions = await listSessions();
    expect(sessions.find((s) => s.id === 'posted')?.postedNodes).toEqual([{ node: 'PRR_kwDOAAAAAAAAAAAAone', at: '2026-01-03T10:05:00.000Z' }]);
    expect(sessions.find((s) => s.id === 'pr')?.postedNodes).toEqual([]);
  });

  it('reads the numbers a comment was posted on, each once at its latest post whatever its capitals, and none in a record with no time', async () => {
    const sessions = await listSessions();
    expect(sessions.find((s) => s.id === 'posted')?.postedNumbers).toEqual([{ repository: 'ScientaNL/Demo', number: 60, at: '2026-01-03T11:05:00.000Z' }]);
    expect(sessions.find((s) => s.id === 'pr')?.postedNumbers).toEqual([]);
  });

  it('keeps the latest model reported across the transcript', async () => {
    const sessions = await listSessions();
    expect(sessions.find((s) => s.id === 'g')?.model).toBe('claude-opus-4-20250514');
  });

  it('drops empty stubs (no user/assistant message)', async () => {
    const sessions = await listSessions();
    expect(sessions.some((s) => s.id === 'c')).toBe(false);
  });

  it('marks files sharing a first-message uuid as siblings', async () => {
    const sessions = await listSessions();
    const p1 = sessions.find((s) => s.id === 'p1');
    const p2 = sessions.find((s) => s.id === 'p2');
    expect(p1?.isSibling).toBe(true);
    expect(p1?.siblingIds).toEqual(['p2']);
    expect(p2?.isSibling).toBe(true);
    expect(p2?.siblingIds).toEqual(['p1']);
  });

  it('leaves a lone session unmarked', async () => {
    const a = (await listSessions()).find((s) => s.id === 'a');
    expect(a?.isSibling).toBe(false);
    expect(a?.siblingIds).toEqual([]);
  });

  it('captures the post-compaction head after a real compaction boundary', async () => {
    const sessions = await listSessions();
    expect(sessions.find((s) => s.id === 'k')?.postCompactHeads).toEqual(['khead']);
  });

  it('links a fork of a compacted session to it as a sibling (case A)', async () => {
    // q's conversationId equals k's post-compaction head, so they group despite different keys.
    const sessions = await listSessions();
    const k = sessions.find((s) => s.id === 'k');
    const q = sessions.find((s) => s.id === 'q');
    expect(k?.isSibling).toBe(true);
    expect(k?.siblingIds).toEqual(['q']);
    expect(q?.isSibling).toBe(true);
    expect(q?.siblingIds).toEqual(['k']);
  });

  it('does not flag compaction when the words appear only in message text', async () => {
    const sessions = await listSessions();
    expect(sessions.find((s) => s.id === 'm')?.postCompactHeads).toEqual([]);
  });

  it('renders a slash-command first message as the typed command line, without its slash', async () => {
    const sessions = await listSessions();
    expect(sessions.find((s) => s.id === 'sc1')?.firstMessage).toBe('research SC-51053 and the big plan');
    expect(sessions.find((s) => s.id === 'sc2')?.firstMessage).toBe('compact'); // empty args tag
  });

  it('skips a command claude runs itself when picking the first message, without moving identity', async () => {
    const sc3 = (await listSessions()).find((s) => s.id === 'sc3');
    expect(sc3?.firstMessage).toBe('why is the build slow?');
    expect(sc3?.conversationId).toBe('ucv'); // still anchored on the first user event
  });

  it('gives a cleared session no first message until something is typed in it, and keeps the name claude gave it', async () => {
    const cl1 = (await listSessions()).find((s) => s.id === 'cl1');
    expect(cl1?.firstMessage).toBe('');
    expect(cl1?.title).toBe('hook rules');
  });

  it('takes lastActivity from the last message, ignoring later system events', async () => {
    const t = (await listSessions()).find((s) => s.id === 't');
    expect(t?.lastActivity).toBe('2026-01-02T00:00:00.000Z'); // last MESSAGE, not the later system event
  });

  it('attributes a removed worktree to its repo via the .claude/worktrees path', async () => {
    const sessions = await listSessions();
    const d = sessions.find((s) => s.id === 'd');
    expect(d?.worktree).toBe('wt1');
    expect(d?.repoRoot).toBe(testHome);
    expect(d?.isRepo).toBe(true);
  });

  it('moves a session into the worktree it entered mid-life (last worktree-state wins)', async () => {
    const w1 = (await listSessions()).find((s) => s.id === 'w1');
    expect(w1?.cwd).toBe(`${testHome}/.claude/worktrees/wtg`);
    expect(w1?.worktree).toBe('wtg');
    expect(w1?.repoRoot).toBe(testHome);
    expect(w1?.isRepo).toBe(true);
  });

  it('drops a session back to its original cwd after it exited the worktree, and keeps the worktree it left', async () => {
    const w2 = (await listSessions()).find((s) => s.id === 'w2');
    expect(w2?.cwd).toBe('/tmp/projW2');
    expect(w2?.worktree).toBe('');
    expect(w2?.leftWorktree).toBe('wtg2');
    expect(w2?.repoRoot).toBe('/tmp/projW2');
  });

  it('keeps the worktree a session left, even one whose first cwd was in it', async () => {
    const w3 = (await listSessions()).find((s) => s.id === 'w3');
    expect(w3?.cwd).toBe('/tmp/projW3');
    expect(w3?.repoRoot).toBe('/tmp/projW3');
    expect(w3?.worktree).toBe('');
    expect(w3?.leftWorktree).toBe('wtg3');
  });

  it('tells a session moved out of its worktree by the ExitWorktree tool from one closed in it, the call before or after the exit', async () => {
    const sessions = await listSessions();
    const left = (id: string): [string | undefined, boolean | undefined] => {
      const s = sessions.find((x) => x.id === id);
      return [s?.leftWorktree, s?.movedOutOfWorktree];
    };
    expect(left('w6')).toEqual(['wtg6', true]);
    expect(left('w7')).toEqual(['wtg7', true]);
    // Closed there: at the end of the file, or resumed after it.
    expect(left('w3')).toEqual(['wtg3', false]);
    expect(left('w8')).toEqual(['wtg8', false]);
    // A call after a later prompt is not the exit's.
    expect(left('w9')).toEqual(['wtg9', false]);
    // Never left one.
    expect(left('w1')).toEqual(['', false]);
  });

  it('says nothing about a worktree left behind once the session is in one again', async () => {
    const w4 = (await listSessions()).find((s) => s.id === 'w4');
    expect(w4?.worktree).toBe('wtg4b');
    expect(w4?.leftWorktree).toBe('');
  });

  it('counts no worktree for a session that only moved into one with a cd', async () => {
    const w5 = (await listSessions()).find((s) => s.id === 'w5');
    expect(w5?.cwd).toBe('/tmp/projW5');
    expect(w5?.worktree).toBe('');
    expect(w5?.leftWorktree).toBe('');
  });

  it('has no worktree left behind for a session still in one, or never in one', async () => {
    const sessions = await listSessions();
    expect(sessions.find((s) => s.id === 'w1')?.leftWorktree).toBe('');
    expect(sessions.find((s) => s.id === 'a')?.leftWorktree).toBe('');
  });

  it('uses the cwd as the group root when it is not a git repo', async () => {
    const sessions = await listSessions();
    const a = sessions.find((s) => s.id === 'a');
    expect(a?.repoRoot).toBe('/tmp/projA');
    expect(a?.worktree).toBe('');
    expect(a?.isRepo).toBe(false);
  });

  it('re-reads a file after it changes (mtime+size cache invalidation)', async () => {
    const file = path.join(projectsDir, '-tmp-proj', 'e.jsonl');
    const write = (title: string) =>
      fs.writeFile(
        file,
        jsonl(
          { type: 'user', uuid: 'ue', cwd: '/tmp/projE', message: { content: 'e' } },
          { type: 'custom-title', customTitle: title },
        ),
      );
    await write('First');
    expect((await listSessions()).find((s) => s.id === 'e')?.title).toBe('First');
    // Rewrite with different content (size changes) — the cached summary must not be reused.
    await write('Second');
    expect((await listSessions()).find((s) => s.id === 'e')?.title).toBe('Second');
  });

  it('reads a transcript once for listings asked while its read is under way, and gives each of them its summary', async () => {
    const file = path.join(projectsDir, '-tmp-proj', 'h.jsonl');
    await fs.writeFile(file, jsonl({ type: 'user', uuid: 'uh', cwd: '/tmp/projH', message: { content: 'h' } }, { type: 'custom-title', customTitle: 'Shared' }));
    const before = summarized.filter((read) => read === file).length;
    const [first, second] = await Promise.all([listSessions(), listSessions()]);
    expect(summarized.filter((read) => read === file).length - before).toBe(1);
    expect(first.find((s) => s.id === 'h')?.title).toBe('Shared');
    expect(second.find((s) => s.id === 'h')?.title).toBe('Shared');
  });

  it('lists every other project when one project folder cannot be read, and logs which', async () => {
    const unreadable = path.join(projectsDir, '-tmp-unreadable');
    await fs.mkdir(unreadable);
    await fs.writeFile(path.join(unreadable, 'u.jsonl'), jsonl({ type: 'user', uuid: 'uu', cwd: '/tmp/projU', message: { content: 'u' } }));
    await fs.chmod(unreadable, 0o000);
    try {
      const sessions = await listSessions();
      expect(sessions.find((s) => s.id === 'a')?.title).toBe('Custom A');
      expect(sessions.some((s) => s.id === 'u')).toBe(false);
      expect(logged.some((line) => line.startsWith('warn sessions') && line.includes(unreadable))).toBe(true);
    } finally {
      await fs.chmod(unreadable, 0o755);
      await fs.rm(unreadable, { recursive: true });
    }
  });
});

// Runs after the listSessions suite, so it builds on its p1/p2 family fixture.
describe('sibling grouping across refreshes', () => {
  it('extends the family when a new branch joins, and unmarks it when one leaves', async () => {
    // p3 joins the p1/p2 family: same first-message uuid, its own extra message.
    const p3File = path.join(projectsDir, '-tmp-proj', 'p3.jsonl');
    await fs.writeFile(
      p3File,
      jsonl(
        { type: 'user', uuid: 'uf', cwd: '/tmp/projF', message: { content: 'orig' } },
        { type: 'assistant', uuid: 'af1', message: { content: 'r1' } },
        { type: 'assistant', uuid: 'af3', message: { content: 'r3 (another fork)' } },
      ),
    );
    let p1 = (await listSessions()).find((s) => s.id === 'p1');
    expect(p1?.siblingIds.slice().sort()).toEqual(['p2', 'p3']);

    // p3 leaves again: cached summaries must lose the stale mark, not keep it.
    await fs.rm(p3File);
    p1 = (await listSessions()).find((s) => s.id === 'p1');
    expect(p1?.isSibling).toBe(true);
    expect(p1?.siblingIds).toEqual(['p2']);
  });
});

describe('findTranscript', () => {
  it('finds a listed session by its id', async () => {
    await listSessions();
    expect(await findTranscript('a')).toBe(path.join(projectsDir, '-tmp-proj', 'a.jsonl'));
  });

  it('finds one the last listing has not seen yet', async () => {
    const dir = path.join(projectsDir, '-tmp-late');
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'late.jsonl'), jsonl({ type: 'user', uuid: 'ul', cwd: '/tmp/late', message: { content: 'hi' } }));
    expect(await findTranscript('late')).toBe(path.join(dir, 'late.jsonl'));
  });

  it('answers null for no such session, and for anything that is not an id', async () => {
    expect(await findTranscript('nope')).toBeNull();
    expect(await findTranscript('../-tmp-proj/a')).toBeNull();
    expect(await findTranscript('')).toBeNull();
  });
});
