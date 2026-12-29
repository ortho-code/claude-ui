// The app's side of this part (`test/plugin-kit/testing/`), which `tsconfig.json`'s `paths` lead to; declared here, so the kit is checked without the app.
declare module '#app/testing' {
  export const testing: import('./interface.js').PluginTesting;
}
