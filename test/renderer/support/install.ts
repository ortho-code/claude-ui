import { registerAppKinds } from '../../../src/kinds';
import { registerMarkNames } from '../../../src/shared/plugins/marks';
import { registerSessionFields } from '../../../src/shared/plugins/session-fields';
import { registerSessionSorts } from '../../../src/shared/plugins/session-sorts';
import { createBridge } from './bridge';

// The script the harness puts in the page before the window's own: bundled on its own, so the window's code is loaded exactly as it ships.
// Its stand-in for main reads the settings as main does, with a registry of its own, so it is given the kinds of link as main's start-up gives them: the app's, then those of the plugins the fixture tells of; the session fields they declare, which a view's queries may name; and the marks their manifests list, which a view's `hides` may name.
registerAppKinds(window.__claudeUiFixture.pluginLinks.flatMap((report) => report.kinds));
registerSessionFields(window.__claudeUiFixture.sessionFields);
registerSessionSorts(window.__claudeUiFixture.sessionSorts);
registerMarkNames(window.__claudeUiFixture.pluginWindows.flatMap((plugin) => plugin.marks.map((id) => `${plugin.name}/${id}`)));
const { api, control } = createBridge(window.__claudeUiFixture);
window.claudeUi = api;
window.__claudeUiTest = control;
