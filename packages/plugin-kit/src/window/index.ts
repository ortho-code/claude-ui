/**
 * THE PLUGIN KIT'S WINDOW: the app's window, built and headless, with a stand-in for its main process, for a plugin's own window checks, which import this file and the rest of the kit and nothing else of the app.
 * A check boots it with its plugins in use and what their runs printed, and tells it of each next run as main does.
 */
import { checks } from '#app/window';
import type { CheckTest, PluginApp, WindowChecks } from './interface.js';

export { expect } from '@playwright/test';
export type { CheckLayout, CheckMain, CheckRow, CheckSession, CheckSettings, CheckTest, Finders, LayoutNode, Look, PluginApp, PluginBoot, WindowChecks } from './interface.js';

export const test: CheckTest<PluginApp> = checks.test;

export const HOME: WindowChecks['HOME'] = checks.HOME;
export const PROJECT: WindowChecks['PROJECT'] = checks.PROJECT;
export const OTHER: WindowChecks['OTHER'] = checks.OTHER;
export const session: WindowChecks['session'] = checks.session;
export const withLayout: WindowChecks['withLayout'] = checks.withLayout;
export const settingsFileWith: WindowChecks['settingsFileWith'] = checks.settingsFileWith;
export const pickView: WindowChecks['pickView'] = checks.pickView;
export const chooseProject: WindowChecks['chooseProject'] = checks.chooseProject;
export const openSettings: WindowChecks['openSettings'] = checks.openSettings;
export const clickAcross: WindowChecks['clickAcross'] = checks.clickAcross;
export const allowClipboard: WindowChecks['allowClipboard'] = checks.allowClipboard;
export const clipboardText: WindowChecks['clipboardText'] = checks.clipboardText;
export const lookOf: WindowChecks['lookOf'] = checks.lookOf;
export const token: WindowChecks['token'] = checks.token;
export const markerPlugin: WindowChecks['markerPlugin'] = checks.markerPlugin;
export const listPlugin: WindowChecks['listPlugin'] = checks.listPlugin;
export const withList: WindowChecks['withList'] = checks.withList;
export const rows: WindowChecks['rows'] = checks.rows;
export const row: WindowChecks['row'] = checks.row;
export const rowMark: WindowChecks['rowMark'] = checks.rowMark;
export const titlesIn: WindowChecks['titlesIn'] = checks.titlesIn;
export const project: WindowChecks['project'] = checks.project;
export const projectHeading: WindowChecks['projectHeading'] = checks.projectHeading;
export const group: WindowChecks['group'] = checks.group;
export const groupHeading: WindowChecks['groupHeading'] = checks.groupHeading;
export const groupHeadings: WindowChecks['groupHeadings'] = checks.groupHeadings;
export const tabs: WindowChecks['tabs'] = checks.tabs;
export const tab: WindowChecks['tab'] = checks.tab;
export const tabLabels: WindowChecks['tabLabels'] = checks.tabLabels;
export const tabLabel: WindowChecks['tabLabel'] = checks.tabLabel;
export const tabLabelsIn: WindowChecks['tabLabelsIn'] = checks.tabLabelsIn;
export const tabBarRows: WindowChecks['tabBarRows'] = checks.tabBarRows;
export const tabBarFold: WindowChecks['tabBarFold'] = checks.tabBarFold;
export const tabBarProjects: WindowChecks['tabBarProjects'] = checks.tabBarProjects;
export const tabBarProject: WindowChecks['tabBarProject'] = checks.tabBarProject;
export const tabBarProjectRow: WindowChecks['tabBarProjectRow'] = checks.tabBarProjectRow;
export const tabBarGroups: WindowChecks['tabBarGroups'] = checks.tabBarGroups;
export const tabBarGroup: WindowChecks['tabBarGroup'] = checks.tabBarGroup;
export const tabBarGroupRow: WindowChecks['tabBarGroupRow'] = checks.tabBarGroupRow;
export const menuItem: WindowChecks['menuItem'] = checks.menuItem;
export const toastButton: WindowChecks['toastButton'] = checks.toastButton;
export const viewMenu: WindowChecks['viewMenu'] = checks.viewMenu;
export const panelRow: WindowChecks['panelRow'] = checks.panelRow;
export const railItem: WindowChecks['railItem'] = checks.railItem;
