# @claude-ui/plugin-kit

What a claude-ui plugin is written and tested against.

- `@claude-ui/plugin-kit` is the plugin contract: the manifest's shape, what a run is handed and what it prints, with the constants a script reads its variables by, and shapes the app's window and main code share, such as a checkout's changes.
  [Plugins of your own](../../docs/plugins.md) describes it field by field.
- `@claude-ui/plugin-kit/app` is the types of what a plugin's window code is handed, the window API and the panel contract among them, and nothing else, described in [Window code](../../docs/plugins.md#window-code).
- `@claude-ui/plugin-kit/app/helpers` is the app's own helpers a plugin's window code bundles, which hold none of the app's state, among them the run gate a panel runs by and a store; a checkout's changes come through `app.checkouts`.
- `@claude-ui/plugin-kit/main` is the types of what a plugin's main code is handed, with the app's own helpers it bundles, git and a file's diff among them, described in [Main code](../../docs/plugins.md#main-code).
- `@claude-ui/plugin-kit/testing` reads, runs and draws a plugin as the app does, by the app's own code, for a plugin's tests: `readPlugin`, `runPlugin` and `drawnAs`, described in [Testing a plugin](../../docs/plugins.md#testing-a-plugin).
- `@claude-ui/plugin-kit/window` is the app's window, built and headless, for a plugin's window checks, described in [A plugin's window checks](../../docs/plugins.md#a-plugins-window-checks).

A plugin imports this package and nothing else of the app, its script the contract alone, its window code and main code their parts, its tests the testing and window parts too.
The package is not published yet, so only the plugins the app ships can use it; inside the repository its name resolves through `tsconfig.json`'s `paths`, and a plugin's own `tsconfig.json` extends `tsconfig.plugin.json` here, which gives it the same.
