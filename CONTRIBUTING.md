# Contributing

How to run claude-ui from source, and where things are.
What the app holds to, and what a change is checked against, is in [docs/principles.md](docs/principles.md); how it is built is in [docs/architecture](docs/architecture/README.md), a file per area.

## Run from source

- Linux or macOS, or Windows through WSL 2 with WSLg, where the app and `claude` both run inside the Linux distribution.
- Node and [pre-commit](https://pre-commit.com), managed by [mise](https://mise.jdx.dev).
  Run `mise install` once; installing pre-commit also installs the git hook that runs the fast checks on every commit, and where pre-commit was installed already, `pre-commit install --allow-missing-config` does.
- A C toolchain for the native terminal module: `sudo apt-get install build-essential` on Debian or Ubuntu, `xcode-select --install` on macOS.

```bash
mise install
npm install
npm run rebuild   # build node-pty against Electron's ABI
npm start
```

`npm start` builds and launches the app.
It runs with `--no-sandbox`, which WSL requires.
Its window title says `dev` and the checkout's branch, or its commit when HEAD is detached, read once when the window first opens, so a run from a worktree can be told apart from one from the main checkout.

`npm test` runs the unit tests, and `npm run test:renderer` checks the window itself in a headless browser, which `npx playwright install --only-shell chromium` fetches the first time.
The commit hook runs the unit tests and the other fast checks itself; which window checks a change needs beyond them is in [the architecture notes](docs/architecture/build-and-checks.md#which-checks-a-change-needs).

To produce installable builds: `npm run dist:linux`, and `npm run dist:mac` on a Mac.
Artifacts land in `release/`.
Tagging a version runs CI's checks on it, then builds both on CI and publishes them as a release.

### Working on the app from inside it

Restarting the app ends every session running in it, so a change you are testing should not restart the window you work in.
Two scripts keep them apart, on Linux and WSL only:

- `scripts/claude-ui-dev.sh` runs the app you work in from a clone of this checkout's local `main`, beside it as `<checkout>-daily`, or wherever `CLAUDE_UI_DAILY` says.
  Each run moves the clone to `main`, installs dependencies when `package-lock.json` changed, builds, and only then swaps the running app for the new build, so a failed build leaves your app running, though the clone's files are already the new ones.
  The swap ends the sessions in that window, but only when you run it; it is safe to run from a terminal inside the app.
- `scripts/claude-ui-preview.sh` builds the checkout you run it in, or the one you name, and opens it in a second window on a fresh copy of your settings and layout and none of your other data, so restarting it ends none of your sessions.
  Running it again closes that checkout's previous preview first.

Link them onto your `PATH` once, and they run from any folder:

```bash
ln -s "$PWD/scripts/claude-ui-dev.sh" ~/.local/bin/claude-ui-dev
ln -s "$PWD/scripts/claude-ui-preview.sh" ~/.local/bin/claude-ui-preview
```

`claude-ui-dev` refuses to start while the app runs from anywhere else on the same data, a build you installed included, so quit that one first; the first run then makes the clone.
Both scripts follow the app's startup until its window is up, and the dev one also writes everything to `~/.cache/claude-ui-daily/refresh.log`.

## Project layout

- `src/main` — the Electron main process: `main.ts` starts the app and `paths.ts` decides where its data lives; the rest is by area, the same areas as the architecture notes: `sessions/` (reading Claude Code's sessions, the app's metadata about them), `status/` (the status hooks and the needs-you types), `pty/` (the pseudo-terminals claude and the shells run in), `panels/`, `plugins/` (reading and running plugins and keeping their data), `command/` (answering the `claude-ui` command), `checkouts/` (a checkout's changes, read once for every window), `runs/` (running a panel's command or a plugin's script), `config/` (the config folder and settings), `logs/` (the log and the usage record), `window/`, `platform/`, `views/` (the view the app ships as its own), `kit.ts` (the plugin kit's helpers main runs too, such as git and a checkout's changes), and `files/` (how the app writes its own files).
- `src/preload` — the bridge the renderer uses to reach the main process.
- `src/renderer` — the window UI: `renderer.ts` starts it, `plugin-window.ts` a plugin's window of its own, `ui/` holds the building blocks every surface draws (menus, tooltips, the terminal view, a tab), `dialogs/` the dialogs and Settings, `status/` a session's dots and marks, `links/` how each kind's links are read and drawn, `window/` the window's own parts, and `rules/` the pure rules the rest asks; everything in those folders sits below the panels and never imports from them.
- `src/renderer/state` — the store the window's surfaces share, and what more than one of them reads from it.
- `src/renderer/panels` — the layout tree and the panel types: `panels/types/sessions` (the sidebar), `panels/types/claude` (the Claude tabs), and the others.
- `src/shared` — what both sides use: `types.ts` and `panels.ts` at its root, which every side reads, then `sessions/`, `status/`, `config/`, `views/`, `plugins/`, `links/`, `checkouts/` and `diff/` by area, as in `src/main`, `query/` for the session list's query language, `editor/` for what the Editor opens, and `helpers/` for small pure helpers; main's rules the window's checks answer with live here too.
- `src/kinds` — the registration of the plugins' kinds of link, for every process (`index.ts`) and for the window (`window.ts`, `in-window.ts`, `plugins.ts`); only the start-ups import it.
- `packages/plugin-kit` — what a plugin is written and tested against, imported by its package name `@ortho-code/claude-ui-plugin-kit`, by the app too: the contract, under `app` the types of what window code is handed and the helpers it bundles, under `main` the helpers main code bundles, and under `testing` the tools a plugin's tests use to read, run and draw a plugin as the app does; `sample/` holds a plugin outside the app, which `npm run test:kit` tries the packed kit with.
- `bundled/` — what the app ships written as a person's own files would be: needs-you types in `needs-you/`, views in `views/`, and the plugins it ships in `plugins/<vendor>/<name>/`, each a project of its own with its `package.json`, licence, readme, changelog and tests in its `test/`.
- `scripts/each-plugin.mjs` — runs a command in every shipped plugin's folder, as the plugin build does to type-check each.
- `test/` — the tests: unit tests in `test/unit/`, mirroring `src/`, the rules every comment and doc keeps in `test/text/`, the window's checks in `test/renderer/`, filed by the panel or surface they check, and the app's side of the plugin kit in `test/plugin-kit/`.
- `docs/` — architecture and design notes.
