import { registerAppKinds } from '../../../src/kinds';
import { createBridge } from './bridge';

// The script the harness puts in the page before the window's own: bundled on its own, so the window's code is loaded exactly as it ships.
// Its stand-in for main reads the settings as main does, with a registry of its own, so it is given the kinds of link as main's start-up gives them.
registerAppKinds();
const { api, control } = createBridge(window.__claudeUiFixture);
window.claudeUi = api;
window.__claudeUiTest = control;
