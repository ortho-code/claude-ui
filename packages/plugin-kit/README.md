# @ortho-code/claude-ui-plugin-kit

What a claude-ui plugin is written and tested against.

- `@ortho-code/claude-ui-plugin-kit` is the plugin contract: the manifest's shape, what a run is handed and what it prints, with the constants a script reads its variables by, and shapes the app's window and main code share, such as a checkout's changes.
  [Plugins of your own](../../docs/plugins.md) describes it field by field.
- `@ortho-code/claude-ui-plugin-kit/app` is the types of what a plugin's window code is handed, the window API and the panel contract among them, and nothing else, described in [Window code](../../docs/plugins.md#window-code).
- `@ortho-code/claude-ui-plugin-kit/app/helpers` is helpers a plugin's window code bundles, which hold none of the app's state: `apiHolder`, `callsTo`, `eventsFrom` and `createStore`; a checkout's changes come through `app.checkouts`.
- `@ortho-code/claude-ui-plugin-kit/app/helpers/experimental` is helpers for window code that may change in any version, the run gate a panel runs by among them.
- `@ortho-code/claude-ui-plugin-kit/main` is the types of what a plugin's main code is handed, with helpers it bundles, git and a file of the plugin's own among them, described in [Main code](../../docs/plugins.md#main-code).
- `@ortho-code/claude-ui-plugin-kit/main/experimental` is helpers for main code that may change in any version: a file's diff, the bases a checkout's changes are measured from, and what a session's transcript says of its files and its requests.
- `@ortho-code/claude-ui-plugin-kit/testing` reads, runs and draws a plugin as the app does, by the app's own code, for a plugin's tests: `readPlugin`, `runPlugin`, `drawnAs` and `stylesheetProblems`, described in [Testing a plugin](../../docs/plugins.md#testing-a-plugin).
  The kit declares it in `src/testing/interface.ts`, and the app implements it.
- `@ortho-code/claude-ui-plugin-kit/window` is the app's window, built and headless, for a plugin's window checks, with the plugin's main code run on Node, described in [A plugin's window checks](../../docs/plugins.md#a-plugins-window-checks).
  The kit declares it in `src/window/interface.ts`, and the app implements it.
- `@ortho-code/claude-ui-plugin-kit/window/experimental` is that window with more a check can use, which may change in any version: what the window asks main and hears from it, and what the stand-in for main answers the plugins the app ships.

A plugin imports this package and nothing else of the app, its script the contract alone, its window code and main code their parts, its tests the testing and window parts too.
Install it with `npm install --save-dev @ortho-code/claude-ui-plugin-kit@next`.
Inside the app's repository its name resolves through `tsconfig.json`'s `paths`, and a plugin's own `tsconfig.json` extends `tsconfig.plugin.json` here, which gives it the same.
In the package that file is `@ortho-code/claude-ui-plugin-kit/tsconfig.plugin.json`, and `claudeUi` in its `package.json` names the app it was built from and the window API that app has.
The window checks need `@playwright/test` and the browser it asks for: `npx playwright install --only-shell chromium`.
[The sample](sample/acme/todo/README.md) is a whole plugin on the package.
