// What a plugin's window code is handed and has the shape of, as types: the app hands it the API at run time.
// Beside them, the app's own helpers a plugin's window code bundles, so it draws on the same code as the app rather than a copy: its store, its watch of a working tree, its reads of a checkout's changes, what a file opened is and where in it a link points, and the picks a diff is drawn by.
// The window's own declarations come with them, so a plugin type-checks against them whatever its own tsconfig's libraries.
/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- css.d.ts declares a wildcard module, which only a script can, and a script cannot be imported.
/// <reference path="../../../../src/renderer/css.d.ts" />
// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- a plugin's program holds these types only, so the global it augments comes along by this reference.
/// <reference path="../../../../src/renderer/window.d.ts" />
// Each name is a binding of the kit's own rather than a re-export, so the check of the app's layers sees a plugin reach the kit, not the app's modules behind it.
import type { AppApi as appAppApi, DrawerApi as appDrawerApi, MainApi as appMainApi, OpenApi as appOpenApi, PluginWindowModule as appPluginWindowModule, SessionInfo as appSessionInfo, SessionOnShow as appSessionOnShow, SessionsApi as appSessionsApi, WindowsApi as appWindowsApi } from '../../../../src/renderer/panels/plugins/app-api';
import type { LookHeaderTabs as appLookHeaderTabs, LookKeyed as appLookKeyed, LookKit as appLookKit } from '../../../../src/renderer/panels/plugins/look';
import type { DrawerEntry as appDrawerEntry, MountedPanel as appMountedPanel, PanelCode as appPanelCode, PanelFolder as appPanelFolder, PanelHost as appPanelHost, PanelStatus as appPanelStatus, PanelTab as appPanelTab, PanelTabs as appPanelTabs, PanelView as appPanelView, Where as appWhere } from '../../../../src/renderer/panels/contract';
import type { PanelSlot as appPanelSlot } from '../../../../src/renderer/panels/layout';
import { CWD_OPTION as appCWD_OPTION, optionsOf as appOptionsOf } from '../../../../src/renderer/panels/options';
import { NO_CONTEXT as appNO_CONTEXT, prepare as appPrepare, resolveContext as appResolveContext, runKey as appRunKey, RunGate as appRunGate, type Prepared as appPrepared } from '../../../../src/renderer/panels/run';
import { Driven as appDriven, GateDriver as appGateDriver, type GateDriverHooks as appGateDriverHooks } from '../../../../src/renderer/panels/gate-driver';
import type { MenuItem as appMenuItem } from '../../../../src/renderer/ui/menu';
import { createStore as appCreateStore, type Store as appStore } from '../../../../src/renderer/state/store';
import { POLL_MS as appPOLL_MS, TreeWatch as appTreeWatch, type TreeWatchHooks as appTreeWatchHooks } from '../../../../src/renderer/panels/tree-watch';
import type { Watched as appWatched } from '../../../../src/renderer/panels/run';
import { keyOf as appKeyOf, pathOf as appPathOf, tabNameOf as appTabNameOf, tabTooltipOf as appTabTooltipOf, type CheckoutFileRef as appCheckoutFileRef, type FileRef as appFileRef, type SessionFileRef as appSessionFileRef, type StepFile as appStepFile } from '../../../../src/shared/editor/refs';
import { lineOfSpot as appLineOfSpot } from '../../../../src/shared/spots';
import { defaultUi as appDefaultUi } from '../../../../src/shared/config/defaults';
import type { Openable as appOpenable, PageRef as appPageRef, Spot as appSpot } from '../../../../src/shared/opening';
import type { PageFrame as appPageFrame } from '../../../../src/shared/editor/pages';
import type { PluginWindowFrom as appPluginWindowFrom, PluginWindowInfo as appPluginWindowInfo } from '../../../../src/shared/plugins/windows';
import type { DetachedFile as appDetachedFile, EditorUi as appEditorUi, EditorWindowOpen as appEditorWindowOpen, EditorWindowSummary as appEditorWindowSummary } from '../../../../src/shared/types';
import type { DiffSummary as appDiffSummary, DiffFile as appDiffFile, DiffHunk as appDiffHunk, DiffQuestion as appDiffQuestion, DiffRow as appDiffRow, DiffView as appDiffView, FileDiff as appFileDiff, SessionFileDiff as appSessionFileDiff, SessionStart as appSessionStart } from '../../../../src/shared/diff/types';
import { CheckoutReads as appCheckoutReads, type ChangesBridge as appChangesBridge, type ChangesRead as appChangesRead } from '../../../../src/renderer/panels/checkout-reads';
import type { FileComparison as appFileComparison, ShownFile as appShownFile } from '../../../../src/shared/opening';

import { DEFAULT_DIFF_PICKS as appDEFAULT_DIFF_PICKS, DIFF_QUESTIONS as appDIFF_QUESTIONS, type BaseCandidate as appBaseCandidate, type BaseLayers as appBaseLayers, type BaseSource as appBaseSource, type DiffBases as appDiffBases, type DiffPicks as appDiffPicks, type ExplorerScope as appExplorerScope, type FolderEntry as appFolderEntry, type FolderListing as appFolderListing, type TouchedFile as appTouchedFile } from '../../../../src/shared/diff/types';
import { foldsFor as appFoldsFor, picksFor as appPicksFor, questionOf as appQuestionOf, scopeOf as appScopeOf, setOnTheirOwn as appSetOnTheirOwn, soundDiffPicks as appSoundDiffPicks, withFolds as appWithFolds, withLookOf as appWithLookOf, withQuestion as appWithQuestion, withReadHidden as appWithReadHidden, withRootQuestion as appWithRootQuestion, withScope as appWithScope } from '../../../../src/shared/diff/picks';
import type { OptionDecl as appOptionDecl } from '../../../../src/shared/plugins/contract';
import type { OptionsDecl as appOptionsDecl } from '../../../../src/shared/options';
import type { SessionSummary as appSessionSummary } from '../../../../src/shared/types';
import type { PanelData as appPanelData } from '../../../../src/renderer/panels/contract';
import type { Tone as appTone } from '../../../../src/renderer/ui/tone';
import type { WorkingTree as appWorkingTree } from '../../../../src/shared/panels';
export type AppApi = appAppApi;
export type DrawerApi = appDrawerApi;
export type MainApi = appMainApi;
export type OpenApi = appOpenApi;
export type PluginWindowModule = appPluginWindowModule;
export type SessionInfo = appSessionInfo;
export type SessionOnShow = appSessionOnShow;
export type SessionsApi = appSessionsApi;
export type WindowsApi = appWindowsApi;
export type LookKit = appLookKit;
export type DrawerEntry = appDrawerEntry;
export type PanelTab = appPanelTab;
export type PanelTabs = appPanelTabs;
// The panel contract, the app's own panel types' and a plugin's alike.
export type PanelCode = appPanelCode;
export type PanelSlot = appPanelSlot;
export type PanelHost = appPanelHost;
export type MountedPanel = appMountedPanel;
export type Where = appWhere;
export type PanelFolder = appPanelFolder;
export type PanelStatus = appPanelStatus;
export type PanelView = appPanelView;
export const optionsOf = appOptionsOf;
// When a panel runs: the gate every panel that runs something goes through, on first being shown, on Refresh and on a change of the session or project it serves, and what readies a run from its options.
export const CWD_OPTION = appCWD_OPTION;
export const NO_CONTEXT = appNO_CONTEXT;
export const prepare = appPrepare;
export type Prepared = appPrepared;
export const resolveContext = appResolveContext;
export const runKey = appRunKey;
export const RunGate = appRunGate;
export type RunGate = appRunGate;
export const GateDriver = appGateDriver;
export type GateDriver = appGateDriver;
export type GateDriverHooks = appGateDriverHooks;
export const Driven = appDriven;
export type Driven = appDriven;
export type MenuItem = appMenuItem;
export const createStore = appCreateStore;
export type Store<S extends object> = appStore<S>;
export const POLL_MS = appPOLL_MS;
export const TreeWatch = appTreeWatch;
export type TreeWatch = appTreeWatch;
export type TreeWatchHooks = appTreeWatchHooks;
export type Watched = appWatched;
export const keyOf = appKeyOf;
export const pathOf = appPathOf;
export const tabNameOf = appTabNameOf;
export const tabTooltipOf = appTabTooltipOf;
export type CheckoutFileRef = appCheckoutFileRef;
export type FileRef = appFileRef;
export type SessionFileRef = appSessionFileRef;
export type StepFile = appStepFile;
export const lineOfSpot = appLineOfSpot;
export const defaultUi = appDefaultUi;
export type PageRef = appPageRef;
export type Openable = appOpenable;
export type Spot = appSpot;
export type PageFrame = appPageFrame;
export type PluginWindowFrom = appPluginWindowFrom;
export type PluginWindowInfo = appPluginWindowInfo;
export type DetachedFile = appDetachedFile;
export type EditorUi = appEditorUi;
export type EditorWindowOpen = appEditorWindowOpen;
export type EditorWindowSummary = appEditorWindowSummary;
export type DiffSummary = appDiffSummary;
export type DiffFile = appDiffFile;
export type DiffHunk = appDiffHunk;
export type DiffQuestion = appDiffQuestion;
export type DiffRow = appDiffRow;
export type DiffView = appDiffView;
export type FileDiff = appFileDiff;
export type SessionFileDiff = appSessionFileDiff;
export type SessionStart = appSessionStart;
export const CheckoutReads = appCheckoutReads;
export type CheckoutReads = appCheckoutReads;
export type ChangesBridge = appChangesBridge;
export type ChangesRead = appChangesRead;
export type FileComparison = appFileComparison;
export type ShownFile = appShownFile;
// What a list of a checkout's files reads and keeps: its questions, its scopes, a folder's listing, a session's files, and the picks of a panel of it.
export const DEFAULT_DIFF_PICKS = appDEFAULT_DIFF_PICKS;
export const DIFF_QUESTIONS = appDIFF_QUESTIONS;
export type BaseCandidate = appBaseCandidate;
export type BaseLayers = appBaseLayers;
export type BaseSource = appBaseSource;
export type DiffBases = appDiffBases;
export type DiffPicks = appDiffPicks;
export type ExplorerScope = appExplorerScope;
export type FolderEntry = appFolderEntry;
export type FolderListing = appFolderListing;
export type TouchedFile = appTouchedFile;
export const foldsFor = appFoldsFor;
export const picksFor = appPicksFor;
export const questionOf = appQuestionOf;
export const scopeOf = appScopeOf;
export const setOnTheirOwn = appSetOnTheirOwn;
export const soundDiffPicks = appSoundDiffPicks;
export const withFolds = appWithFolds;
export const withLookOf = appWithLookOf;
export const withQuestion = appWithQuestion;
export const withReadHidden = appWithReadHidden;
export const withRootQuestion = appWithRootQuestion;
export const withScope = appWithScope;
export type OptionDecl = appOptionDecl;
export type OptionsDecl = appOptionsDecl;
export type SessionSummary = appSessionSummary;
export type PanelData = appPanelData;
// The app's own components come in `app.look`, drawn by the app; these are the shapes of what they draw and are given.
export type LookKeyed<E> = appLookKeyed<E>;
export type LookHeaderTabs = appLookHeaderTabs;
export type Tone = appTone;
export type WorkingTree = appWorkingTree;
