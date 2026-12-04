import { registerAppKinds } from '../../../src/kinds';
import { createBridge } from './bridge';

// The script the harness puts in the page before the window's own: bundled on its own, so the window's code is loaded exactly as it ships.
// Its stand-in for main reads the settings as main does, with a registry of its own, so it is given the kinds of link as main's start-up gives them: the app's, then those of the plugins the fixture tells of.
registerAppKinds(window.__claudeUiFixture.pluginLinks.flatMap((report) => report.kinds));
const { api, control } = createBridge(window.__claudeUiFixture);
window.claudeUi = api;
window.__claudeUiTest = control;
