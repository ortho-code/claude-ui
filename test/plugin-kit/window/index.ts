import path from 'node:path';
import type { ExperimentalChecks } from '../../../packages/plugin-kit/src/window/experimental-interface';
import { defaultUi } from '../../../src/shared/config/defaults';
import { here, there, keptChanges, OTHER, railItem } from '../../renderer/panels/layout/layout';
import { arranged } from '../../renderer/support/arranged';
import { allowClipboard, clipboardText } from '../../renderer/support/clipboard';
import { exitLater } from '../../renderer/support/clock';
import { file, fileDiff, sessionFile, summary } from '../../renderer/support/diffs';
import { DIMMED, HOME, LISTS, listsViews, PROJECT, session, settingsFileWith } from '../../renderer/support/fixture';
import { goLive } from '../../renderer/support/live';
import { lookOf, token } from '../../renderer/support/looks';
import { clickAcross } from '../../renderer/support/press';
import { openSettings } from '../../renderer/support/settings';
import * as find from '../../renderer/support/window';
import { standInsDir } from '#app/files';
import { readPlugin } from '../testing/read';
import { test } from './boot';

const { chooseProject, group, groupHeading, groupHeadings, historyAtTop, historyFold, menuItem, pickView, project, projectHeading, row, rowMark, rows, tab, tabBarFold, tabBarGroup, tabBarGroupRow, tabBarGroups, tabBarProject, tabBarProjectRow, tabBarProjects, tabBarRows, tabLabel, tabLabels, tabLabelsIn, tabs, titlesIn, toastButton, viewMenu, panelRow } = find;

/** The panel type of the stand-in plugin with a list panel. */
const LIST_TYPE = 'acme/list/rows';

/** The app's side of the plugin kit's window part, which the kit imports as `#app/window`: the helpers the app's own window checks use. */
export const checks: ExperimentalChecks = {
  test,
  HOME, PROJECT, OTHER, session, settingsFileWith, pickView, chooseProject, openSettings, clickAcross, allowClipboard, clipboardText, lookOf, token, rows, row, rowMark, titlesIn, project, projectHeading, group, groupHeading, groupHeadings, tabs, tab, tabLabels, tabLabel, tabLabelsIn, tabBarRows, tabBarFold, tabBarProjects, tabBarProject, tabBarProjectRow, tabBarGroups, tabBarGroup, tabBarGroupRow, menuItem, toastButton, viewMenu, panelRow, railItem, here, defaultUi, DIMMED, goLive, exitLater, keptChanges, historyAtTop, historyFold, summary, file, fileDiff, sessionFile,
  withLayout: (json, nodes) => ({ sessions: [here, there], projectOrder: [PROJECT, OTHER], layout: { json, ...(nodes === undefined ? {} : { nodes }) } }),
  startingOn: (view) => ({ pluginViews: listsViews(), layout: { json: null, nodes: { sessions: { view: `${LISTS}/${view}` } } } }),
  opened: (app, thing) => app.emit('onOpenInMainWindow', thing),
  markerPlugin: () => readPlugin(path.join(standInsDir, 'acme/marker')),
  listPlugin: () => readPlugin(path.join(standInsDir, 'acme/list')),
  shelvesPlugin: () => readPlugin(path.join(standInsDir, 'acme/shelves')),
  threadsPlugin: () => readPlugin(path.join(standInsDir, 'acme/threads')),
  arranged,
  withList: (rows) => ({
    layout: {
      json: {
        version: 2,
        root: {
          id: 'window',
          columns: [
            { id: 'sidebar', size: '320px', panels: [{ id: 'sessions', type: 'sessions' }] },
            { id: 'claude', panels: [{ id: 'cli', type: 'claude' }] },
            { id: 'right', size: '360px', panels: [{ id: 'rows', type: LIST_TYPE }] },
          ],
        },
      },
    },
    printed: { [LIST_TYPE]: { version: 1, sections: [{ items: rows.map((row, at) => ({ key: String(at), ...row })) }] } },
  }),
};
