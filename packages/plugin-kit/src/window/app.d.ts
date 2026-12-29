// The app's side of this part (`test/plugin-kit/window/`), which `tsconfig.json`'s `paths` lead to; declared here, so the kit is checked without the app.
declare module '#app/window' {
  export const checks: import('./experimental-interface.js').ExperimentalChecks;
}
