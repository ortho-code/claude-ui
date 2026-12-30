# Build and checks

## Build

Two TypeScript projects, because the two sides need different module systems:

- `tsconfig.main.json` — main and preload.
  `NodeNext` module and resolution, checked as CommonJS (the package has no `"type": "module"`), which is what runs, so `require` and `__dirname` work.
- `tsconfig.renderer.json` — renderer.
  `ESNext` module with `bundler` resolution and the DOM libs.

TypeScript 7 removed the old `moduleResolution: "node"`, so both projects use the newer values above.
`src/shared` holds types and pure helpers, and each side has its own copy built in, so no module is shared at runtime.
The renderer's project compiles all of it without Node's types, so a module there that reached for Node fails the build even when the renderer never imports it.
Both projects only check: esbuild writes what runs.
It builds main into `dist/main/main.js`, with a file of its own for each piece that runs as a process or a worker, the plugins' host, their worker and the `claude-ui` command (`scripts/build-main.mjs`, [decided 2026-12-29](../decisions/0432-main-is-built-into-one-file.md)), and leaves the packages in `dependencies` outside, loaded from `node_modules`.
So a module of main's does not run from its own folder, and the paths of built files are named in one module, `src/main/built-files.ts`: the linter refuses `__dirname` elsewhere in `src/`, but in the host's own entry, and the main build refuses that module in the other files it writes.
The preload is built into one file too (`scripts/build-preload.mjs`), every module of the app's it imports built into it, since a window's preload runs sandboxed, where it can load Electron's own modules alone; a test holds it to that.
After building main and the preload, `npm run build:main` writes the id of that build beside main, a hash of every file in `dist/main` and `dist/preload`, which names the build whose session reads are kept ([Reading sessions](sessions.md#reading-sessions)).
esbuild bundles the renderer from two entries, each with its page and stylesheet: `renderer.ts` for the main window, and `plugin-window.ts` for a plugin's window of its own, which starts that plugin's window code, with the plugins it requires, and nothing else, the Editor's among them.

**`typescript` in `package.json` is TypeScript 6, and `tsc` is TypeScript 7.**
TypeScript 7 has no JavaScript API yet, and typescript-eslint, which lints with the compiler's own type information, cannot run without one.
So the `typescript` name holds `@typescript/typescript6`, the package Microsoft publishes for tools in this position, and the compiler the build runs is installed as `@typescript/native`, which is what provides the `tsc` command.
The alias goes once typescript-eslint's supported TypeScript range includes 7.

Each plugin the app ships, in `bundled/plugins/<vendor>/<name>/` beside what else the app ships as a person's own files would be, is a project of its own: a `package.json` named `@<vendor>/<name>` with its version and description, both the same as its `plugin.json`'s ([decided 2026-12-28](../decisions/0424-a-manifest-carries-the-plugins-own-version.md)), a `LICENSE`, a `README.md` and a `CHANGELOG.md`, and for one with a script a `tsconfig.json` on the plugin kit's base, `packages/plugin-kit/tsconfig.plugin.json`, which gives it the kit's package name; `test/unit/plugin-projects.test.ts` holds every plugin to that, and `test/text/release.test.ts` its version in both files to the app's.
The plugin build type-checks each plugin's script by its own tsconfig (`scripts/each-plugin.mjs`, which runs a command in every plugin's folder), while a plugin's tests are type-checked with the app's tests by `tsconfig.test.json`, since behind the kit's testing and window parts they import is the app's own code, and esbuild bundles each shipped one's `links.ts` with the plugin contract into a single CommonJS `links.js` beside its manifest in `dist/plugins/<vendor>/<name>/`, after clearing `dist/plugins/` so a plugin moved or dropped leaves nothing behind, so a bundled plugin's script needs nothing outside its folder, as a person's own plugin cannot.
The build ships every plugin in `bundled/plugins/`: its manifest, panel type, needs-you files and views copied, and its script, window code and main code bundled where it has them, so one without any, as `pull-requests` and `views` are, ships as its files alone.

The plugin kit has a project of its own, `packages/plugin-kit/tsconfig.kit.json`, which the plugin build type-checks and the linter reads, without the app: the kit declares its testing and window parts, and the app implements them in `test/plugin-kit/`, which the kit imports as `#app/testing` and `#app/window` ([decided 2026-12-29](../decisions/0437-the-plugin-kit-declares-its-testing-part-and-the-app-implements-it.md)).
Its `rootDir` is the kit's own source, so an import of the app's `src/` or `test/` from the kit fails that check ([decided 2026-12-29](../decisions/0438-the-plugin-kit-declares-its-window-part-and-imports-nothing-of-the-app.md)).

A further project, `tsconfig.test.json`, covers the test files, which are in no build project.
The linter reads it, because a type-aware rule needs a project for every file it reads, and `npm test` type-checks it before running anything, because vitest strips a test's types without checking them.
It lets an import name a `.ts` file, which Node needs to run a script under `test/` straight from its source, as `npm run comments:prove` does with the comment walker it shares with the prose rule.

`noUncheckedIndexedAccess` is on, so an index into an array or a record reads as possibly missing, and the code says why it is not: a check, or a `!` where the lines just before guarantee it.
The test project turns it off: a test that indexes past the end fails anyway, and the source files it pulls in are checked with it on by the build projects.

**Prose is one sentence per line**, in a comment or in a doc: no sentence goes on in the next line, so the raw text reads as the rendered one does, and no line holds two, so an edit changes only the lines of the sentences it touches.
A test reads every comment and doc paragraph in the TypeScript, JavaScript, CSS, YAML, shell, TOML and markdown files git does not ignore, a new one not yet added included, and fails on a wrapped line or a line of two sentences, naming it (`test/text/prose.test.ts`); what it leaves out (a fence, a table, a tag, an indented sample, and for wrapping a list and a comment after code) is spelled out in it.
Another reads every link in those markdown files and fails on one that leads to no file, or into a markdown file to no heading, by the anchors GitHub gives headings (`test/text/links.test.ts`).
A third holds what a release reads to one version: `package.json` and both places in `package-lock.json`, each shipped plugin's `package.json` and `plugin.json` ([decided 2026-12-09](../decisions/0331-the-shipped-plugins-carry-the-apps-version.md)), `## Unreleased` first in the changelog with that version's section below it, and that section found and holding entries when `release.yml`'s own extraction program runs on it (`test/text/release.test.ts`).
A fourth keeps the app's own tests and the plugin kit off the plugins the app ships: none names one by its `<vendor>/<name>`, in a path too, nor gives one of its needs-you types or a kind of link it declares as a string or in a query, but the files it lists with why, so the app's tests drive a plugin's part through a fixture plugin of tickets, `test/fixtures/plugins/acme/tickets/`, and each shipped plugin's behaviour is held by its own tests (`test/text/shipped-plugins.test.ts`).
The same check keeps the app's own code under `src/` off them, but the files a list of its own names with why, each reading what an older build wrote or standing in for a plugin until the feature it serves is one, so a feature the app ships as a plugin stays one any plugin could replace.
A change meant to touch only comments is proved to with `npm run comments:prove [-- <ref>]` (`test/tools/comments-only.ts`): every file changed since the ref, HEAD unless named, must be the same as it was there once its comments are dropped (TypeScript and JavaScript printed back from their parse and compared token by token, CSS with its comments taken out, markdown rendered), and a file of another kind, a new one, a deleted one or a renamed one fails it.
A directive comment is not dropped, since the tool that reads it takes it as code: ESLint's, TypeScript's, esbuild's annotations (`@__PURE__` and its kind, anywhere in a comment) and the legal comments it keeps in the bundle, and Vitest's environment, must each stay as they were, between the same two tokens and the same line breaks from each; one about its own line, an `eslint-disable-line`, keeps that line too, and one about the line below it, such as a `@ts-expect-error`, everything up to the next line that is neither blank nor a `//` comment.
Passing it is still no reason to skip the linter, whose rules read other comments too (§ Which checks a change needs).

**A file has a size** ([decided 2026-11-11](../decisions/0203-a-file-past-its-size-is-split-or-says-why-not.md)): the linter fails a source file of more than 400 lines of code and a test file of more than 700, blank lines and comments not counted (`max-lines` in `eslint.config.mjs`).
One past it is split along the areas it serves, or carries the reason it belongs together at its top, after an `eslint-disable max-lines --`.
A source function has a size too ([decided 2026-11-11](../decisions/0207-a-function-past-its-size-is-split-or-says-why-not.md)): more than 80 lines of code fails, and one past it is split along the steps it takes, or says why it belongs together above it, after an `eslint-disable-next-line max-lines-per-function --`; a test is left out, since a `describe` holds all its tests in one function.
A test file past it is split by the module or behaviour it covers, never trimmed: no test is dropped or merged into another to make it fit.
Every suppression gives its reason that way (`test/text/suppressions.test.ts`), and no source file is named for no concept, such as `logic` or `utils` (`test/unit/names.test.ts`).
A name of several words separates them with a dash, `terminal-shell.ts` ([decided 2026-11-11](../decisions/0204-a-file-name-of-several-words-is-kebab-case.md)); the same test file refuses a capital or an underscore in any file or folder name under `src/` and `test/`, and words run together are for review to catch.

**Nothing goes unused and nothing is copied** ([decided 2026-11-11](../decisions/0205-fallow-gates-ci-for-unused-and-copied-code.md)): `npm run fallow` fails on a file, export or dependency that nothing uses, on a block of code that appears twice, and on an import across the layers ([Processes](processes.md#processes)), and CI runs it after the linter.
It is fallow, set up in `.fallowrc.jsonc`, with the reason for each setting beside it; it follows calls through types, from the TypeScript projects listed there.
Something kept on purpose says so in a `fallow-ignore` comment with its reason, as an `eslint-disable` does.

## The plugin kit's package

`npm run test:kit` builds the plugin kit's package, packs it, and tries it as somebody without this repository uses it ([decided 2026-12-29](../decisions/0440-the-plugin-kit-is-packed-with-the-apps-window-and-tried-outside-the-repository.md)); everything it writes is in `release/plugin-kit/`, and nothing is published.

- `scripts/build-kit.mjs` builds the kit's entries in one esbuild run, whose shared modules are files of their own, so the window part knows a plugin the testing part read; the app's side (`test/plugin-kit/`) is built in, and finds the app's files through `#app/files`, which is `test/app-files.ts` in the repository and `test/plugin-kit/package-files.ts` in the package.
  It adds the types, what `npm run build` wrote of the window, the shipped plugins and the worker, and the licences of the packages built in.
- `scripts/pack-kit.mjs` runs `npm pack`, and fails when the pack misses a file the repository says it should hold, or holds a path of this checkout.
- `scripts/try-kit.mjs` copies the sample plugin (`packages/plugin-kit/sample/acme/todo/`) to a new folder, installs the pack there, never as a link, and type-checks, builds and tests the sample.

CI does the first two beside the unit tests and the third in a job of its own, which has the pack and the sample and no checkout.

The kit has not been published yet; once it has, every release of the app publishes it too, with a version of its own ([decided 2026-12-30](../decisions/0442-every-release-publishes-the-plugin-kit.md)).
`test/text/release.test.ts` holds that version to a section in the kit's changelog once npm may publish it, and to what each shipped plugin that depends on the kit names.

## The window's checks

Every test is under `test/`, so `src/` is only what ships.
`npm test` is the unit tests: vitest, in `test/unit/`, which mirrors `src/` folder for folder, fast enough to run all the time.
A plugin the app ships carries its own tests in its folder's `test/` (`bundled/plugins/<vendor>/<name>/test/`), so it is a whole thing with them ([decided 2026-12-07](../decisions/0324-a-plugin-carries-its-own-tests.md)): vitest runs them with the others, `tsconfig.test.json` type-checks them and the plugin build leaves them out, and they import only their plugin and the plugin kit by its package name, the contract (`@ortho-code/claude-ui-plugin-kit`) and its testing part (`@ortho-code/claude-ui-plugin-kit/testing`, declared in `packages/plugin-kit/`), which does what the app does with a plugin and is in no build of the app ([decided 2026-12-09](../decisions/0329-a-plugin-is-written-against-the-plugin-kit-package.md)); a check of a plugin against the app's own code stays in `test/unit/plugins/<name>/`.
The tools the checks are made with have theirs in `test/unit/tools/`, such as the style compare's reading of a capture.
It also runs the rules every comment and doc keeps, in `test/text/`, which test no module and so mirror nothing; `npm run test:text` runs them alone, in seconds.
`npm run test:renderer` checks the window itself: it builds, then Playwright loads the built `dist/renderer` in a headless Chromium, a fresh page per check, with nothing on screen and no main process (`test/renderer/`).
It runs two projects: `app`, the app's own checks, and `plugins`, each shipped plugin's in its folder's `test/window/`, which boot the same window through the plugin kit's window part (`@ortho-code/claude-ui-plugin-kit/window`, and `…/window/experimental` for what may change in any version) with their plugins in force and what their runs printed; `--project` runs one.
It is kept out of `npm test` so that one stays fast; CI runs both, and a failed check leaves a trace to download from the run.
On CI the window's checks run as four shards on four runners side by side, beside a job for the linter, fallow, the build, the unit tests and the plugin kit's pack, and each shard uses a worker per CPU, where elsewhere they take half the CPUs ([decided 2026-12-01](../decisions/0287-ci-runs-the-window-checks-in-four-shards.md)).
A release runs CI's own workflow on its tag before building anything (`release.yml` calls `ci.yml`), so a tag on a commit that fails a check is never built.
The page is served by answering its requests from `dist/renderer` on a made-up origin rather than from a server, because module scripts do not load from `file://`.

The checks are filed the way the window is made of panels: a panel type's under `test/renderer/panels/types/<type>/` (the `claude` panel's split into `terminals/`, `tab-bar/`, which keeps the checks of a press on a tab, and `history/`), a shipped plugin's under its own folder's `test/window/`, as the tab bar's are the tabs plugin's, the layout tree's under `panels/layout/`, anything that is not a panel under its own name (`settings/`), and what they all use under `support/`.
It is the unit tests' rule too — a test is found where the thing it tests lives — applied to what the checks test, which is the window as its panels draw it rather than one module.
A check boots the window with the app's own view, Everything, alone, so the app's checks hold the session list without leaning on the views a plugin ships; one that needs a narrower list starts on a view of the fixture plugin `acme/lists` (`startingOn` in `test/renderer/support/fixture.ts`): the sessions not finished, the finished ones, those not finished drawn flat, or a view in two sections.
Nor does it lean on the plugins the app ships for groups and nested sessions: only the Editor, the Explorer, the history and the tabs are in use without a check asking, and one that needs a grouping or a nesting arranges it on the plugin kit's stand-ins `acme/shelves` and `acme/threads` (`onStandIns` in `test/renderer/plugins/stand-ins.ts`, `arranged` in the kit), while the groups and the parents plugins' own checks boot those plugins, as does the app's one check of the shipped plugins' order, `shipped-order.spec.ts` ([decided 2026-12-29](../decisions/0441-a-check-names-the-grouping-and-the-nesting-it-needs.md)).
The built-ins are filed the same way, since each is a type drawn by its own modules ([§ The app's own surfaces are panels](panels.md#the-apps-own-surfaces-are-panels)).

`window.claudeUi` is a stand-in (`test/renderer/support/bridge.ts`) typed as the bridge, `ClaudeUiApi`: a call added, renamed or reshaped fails the type check there, instead of leaving a check passing against an API the app no longer has.
It answers from a fixture of plain data (`fixture.ts`), by default a first run with one session and no layout file, and records every call, so a check can assert on what the window sent.
A plugin's main code runs as in the app, by the app's own relay and in its own worker, on the Node that runs the checks (`test/renderer/support/plugin-mains.ts`): the page hands that process each message for it, since a worker of the page's has nothing of Node's, and a check fails when it stops or logs an error while the check runs, which the window would only note ([decided 2026-12-29](../decisions/0439-the-window-checks-run-a-plugins-main-code-on-node.md)).
The Editor's, the Explorer's and the history's are the stand-in's own answers instead, from the fixture's tables.
A call it does not model rejects with its own name, and every check fails on anything thrown or logged as an error in the page, so a check that strays onto unmodelled ground fails loudly rather than running on an answer nobody held against main.
The stand-in also writes such a call down, and the check fails on it at the end whether or not anything was thrown, since the window catches some refusals and turns them into a toast, as a delete's does; a check of its own, expected to fail, holds that gate (`test/renderer/harness/`).
A check that needs such a call models it there, from what main does: where main's answer involves no decision of its own, as a plain answer, and where it does, through main's own function moved into `src/shared` for both (`readFrom` for the history's later reads, `defaultUi` for a first run, `settingsView`, `settingProblem` and `fileChanges` for the settings over the fixture's `settings.json`, `resolvePathIn` and `pathProblem` for a path option's check, with a table of what is on disk in place of main's look at it, which counts the folders the listing names and the one the folder picker answers as there unless it says otherwise, and which also answers whether a start's folder is there, refused as main refuses it, `finishedFrom`, `clearedFinished`, `markedWithHistory`, `settledNeedsYou` and `withText` for a session's marks and `purgedSession` for all a delete forgets, and `grouping.ts`'s rules and `withText` again for where sessions sit — a project's name, its place and the seeding of it, and its groups — and `withLink` for a session a panel's row started, kept in the fixture so a later read sees the change), so that no rule of main's is kept in two places.
A rule that needs Node is handed what it needs, since the page has no Node: `resolvePathIn` takes the `join` and `resolve` it calls, main hands in Node's `path`, and the stand-in a copy (`support/posix.ts`) that a unit test holds to Node over a fixed table and a few thousand generated paths, so Node decides main's paths and the copy is test code.

A check gets no retries: one that passes on a second try is a flake, and a gate that retries it away teaches everybody to ignore it.
The checks run in one time zone wherever they run, the page and the checks' own code alike (`playwright.config.ts`), since a day is the local day and a check's "today" otherwise fell on two days in some zones; it is not UTC, where local time and UTC are the same and code that reads one for the other could never show.

**`test/renderer/styles/` is a tool rather than a check, for moving CSS without changing what anything looks like.**
It is skipped unless `STYLE_SNAPSHOT` names a folder; then it puts the window in a set of states and writes every element's computed style there, one file per state, at rest and with `:hover` and `:focus-visible` forced on each control, with a picture of each state beside it, so that a capture before a change and one after can be compared (`npm run styles:compare -- <before> <after>`).
It exists because a stylesheet split across files is read in another order, and two rules of equal specificity then swap winners with nothing in the CSS's own diff to show it.
The picture is for what styles cannot say: which of two overlapping elements paints on top, which follows from their order in the page; a picture alone would miss every hover, everything off screen, and which property changed.
Forced states go through the DevTools protocol rather than the mouse, since a real hover runs the page's handlers, and a submenu opening would change what is captured; two captures of one build are identical, which is what makes an empty comparison mean something.
A jump's flash is let end before a state is captured: it takes itself off on a timer the capture cannot hold, so a capture that caught it depended on how fast it ran, and once in about ten it did not.
A hidden tooltip is taken out for the same reason: a slow run can show and hide one between two steps, leaving behind a hidden `#tooltip` that a fast run never made, while a shown one is captured, and a state of its own holds one up.
The known exceptions are a few anti-aliased corners one shade apart from one run to the next; for the first found, the Settings button's, that is Chromium's drawing (below).
That one is two pixels of `busy.png` (x 122, y 38-39), in between one capture in six and one in three: the bottom-left corner of the Settings button's border, which sits at a fractional position (x 120.6).
Of three captures taken on 2026-10-14, one differed from the other two by the same two pixels in `loupe.png`, beside two at x 160 at the same height, the bottom-left corner of the header button after it; and another by five pixels down the left edge of a tab's top-left corner in `history.png` (x 331, y 10-14) and one beside them (x 332, y 10); neither looked into further.
Two captures of one build have also differed by 18 pixels of `settings.png`, one shade apart, at the Settings button's border (x 122-152, y 12-40), one capture in four on 2026-10-15 and again on 2026-10-26; not looked into further.
The Settings button's corner is none of the window's doing: the layout and every computed style are the same either way, no tooltip is up, removing every animation or switching the raster path (`--disable-gpu`, `--disable-gpu-rasterization`) leaves it, and with the button moved to a whole pixel it goes (measured 2026-10-01).
The comparison lists them, as it lists every pixel that differs, rather than excusing them, and one capture alone is no baseline, so a change is compared against two of the build before it.
The comparison sorts each state's lines, and takes a map of the classes a change renames (`{ "old": "new" }`), applied to the before-capture's element keys only, so a pure rename compares empty.

## The performance checks

`npm run test:perf` holds the window to its performance budgets: it builds, then Playwright loads the built `dist/renderer` on the window checks' own harness and stand-in (`test/perf/`), with a list of 1,000 sessions, and times what the list does.
Each check runs twice, as two Playwright projects: at the machine's own speed, and with Chromium's CPU slowed four times over, which stands in for a slower laptop.
A key in the query field is timed to the second frame after it (`query-field.spec.ts`); a status change, twenty at once, and a session renamed in the listing are timed by their longest task, the longest the window went without a turn for anything else (`live-updates.spec.ts`), and so is the minute's clock, over a real minute, since faking the page's clock would also fake the time the checks read.
Every check prints a line per event with its median, its 95th percentile and its budget, or that it is reported only, so a pass also says by how much, and holds the 95th percentile to the budget where there is one; a listing change and the minute's clock are reported only, and so are a status change and twenty at once when slowed ([decided 2026-12-02](../decisions/0294-a-slowed-live-update-is-measured-not-held.md)).

It runs on its own, never in `npm test`, `npm run test:renderer` or CI ([decided 2026-11-18](../decisions/0235-the-performance-checks-run-on-their-own.md)): a timing on a shared runner flakes, and a gate made to pass there with retries or wide margins would hold nothing.
So it runs one check at a time, and reads the machine's load once it has measured: above half the cores, its report ends with a line saying so, and so does the failure of each budget it holds, since the slowed runs suffer most; a failure is still a failure rather than skipped, so a real slowdown is never hidden.
It does not cover main's answers, which the stand-in gives, or Electron's own window.

### The budgets

Each holds at 1,000 sessions, about one and a half times the list the budgets were set on, so they still hold as the list grows, and at the machine's speed; a key in the query field is held slowed four times too, since the app runs on laptops slower than the one it is built on, and the rest are measured slowed where the table says so.

| What | Budget | Held by | Last measured, 95th percentile, at its speed / slowed |
|---|---|---|---|
| A key in the query field | its frame within 50 ms, 200 ms slowed | `query-field.spec.ts` | keeping rows 32 / 199 ms; dropping rows 33 / 230; bringing rows back 85 / 379 |
| A status change, and twenty at once | no task longer than a frame, 16 ms, at its speed, and 8 ms of script is what the design leaves for it; slowed, measured, not held | `live-updates.spec.ts` | 5.8 / 103 ms; 3.9 / 29 |
| A session's listing changing | measured, not held | `live-updates.spec.ts` | 34 / 168 ms |
| The minute's clock | measured, not held | `live-updates.spec.ts` | 34 / 193 ms, one sample |
| Evaluating a view's query, sets and sort, without the page | 5 ms | `query-evaluate.spec.ts` | |
| A plugin that adds links to sessions | runs at most once a minute, at most two at once, cut off after 60 s with its last links kept | nothing yet | |
| The sessions file a panel's run is given | at most 1 MB and 10 ms to build | nothing yet | |

Last measured 2026-11-19, at a load of about 10 on 24 cores; the slowed runs' 95th percentiles vary most from run to run, and quieter runs that day measured bringing rows back at 167 ms and a status change at 24.

## Which checks a change needs

Every commit runs the fast checks itself, through a [pre-commit](https://pre-commit.com) hook that `mise install` installs along with pre-commit, shared by every worktree of the clone and skipped in one whose branch has no config yet: `.pre-commit-config.yaml` lists them, each with the files that start it ([decided 2026-11-25](../decisions/0273-every-commit-runs-the-fast-checks.md)).
On the staged files it checks YAML, TOML and JSON, merge conflict markers, large files, final newlines and line endings, and the workflows with actionlint; it runs ESLint on the staged scripts, and on every file when the linter's config, a tsconfig or `package.json` changes; and it runs the build, the tests' type-check and fallow on a change to the code, a tsconfig or `package.json`, and every unit test and text rule on any change to text.
That takes about forty seconds, and `pre-commit run` runs it on what is staged without committing.
All the unit tests run rather than a choice of them, since some read a doc rather than import a module, and a choice by imports would miss those.

Beyond that, a change needs only the checks below, and the window's checks only as far as a change can reach them ([decided 2026-10-29](../decisions/0136-a-commit-runs-only-the-checks-that-can-reach-it.md)):

| What changed | Beyond the hook |
|---|---|
| `src/main` other than the modules the window's checks run (below), `src/preload`, `bundled/plugins/`, `test/unit`, `test/text`, `test/tools`, `scripts/`, docs | nothing |
| Only comments in scripts, which `npm run comments:prove` passes | nothing |
| `src/renderer`, `src/kinds`, `test/renderer`, `assets/`, `bundled/` other than `bundled/plugins/`, the modules of `src/main` the window's checks run (below) | the window checks that find the labels, ids, class names and selectors it touches, with `npm run build` first |
| `src/shared`, the store, the layout tree, a renderer module or stylesheet many others draw on, `test/renderer/support/`, `package.json`, `package-lock.json`, a `tsconfig*.json`, a tool's config, `mise.toml` | the whole of `npm run test:renderer` |
| `packages/plugin-kit/`, `test/plugin-kit/`, `test/app-files.ts`, the kit's three scripts, or a dependency built into the window | `npm run test:kit` (§ The plugin kit's package), with what the other rows ask |
| `test/perf`, or how the session list draws, or when the store tells its readers | `npm run test:perf` (§ The performance checks) |

A change across rows runs what each of its rows lists, once, when the change is complete; the whole of `npm run test:renderer` takes about two and a half minutes.

A comment still reaches the linter (one that fills an empty block, a `// falls through`, a `@deprecated` tag), the compiler (what a `@ts-expect-error` covers) and the text rules (a wrapped line), but not the window: once the proof passes, the bundled code is the same, its directives included, and only the source map beside it differs.
A comment change the proof fails, a directive's among them, is a change to code, and goes by the row of its folder.
So does a stylesheet's comment: the proof takes every `/* … */` out as a space, which is wrong between two selectors, where a comment leaves them joined, and inside a string, where it is no comment at all.
Main and the preload reach the window's checks through the build, which the hook runs, and directly in these modules of `src/main`: `config/jsonc.ts`, by which the stand-in reads the needs-you rules and the view the app ships as its own; `plugins/page-links.ts`, `plugins/delivery.ts`, `plugins/output.ts`, `plugins/stderr.ts`, `plugins/plugin-types.ts` and `config/type-read.ts`, by which a plugin is read and run for a check; and `plugins/host-relay.ts` and `plugins/plugin-worker.ts`, by which its main code is, in the built `plugins/worker-entry.ts`.
Otherwise the checks load the built renderer, with a stand-in for the bridge, and import nothing but `src/shared`, `src/kinds`, `src/renderer`, the shipped plugins and the plugin kit.
`src/shared` is built into main and into the window alike, so it runs everything.
A workflow, `electron-builder.yml` and the shell script in `build/` are read here only by the text rules, for their comments, and the macOS entitlements file by nothing; CI's next run, or a release, is where they are tried.

CI runs the linter, fallow, the build, `npm test`, the plugin kit's try-out and the window's checks on every push to `main` and every pull request, whatever changed, so a commit that ran too few of those is still caught, after the push rather than before it; the hook's checks of files and workflows, `npm run comments:prove` and the performance checks run only here.
While working on one thing, run only its file: `npx vitest run <file>`, or `npm run build` and then `npx playwright test -c test/renderer <file>`; the choice above is for the commit.
