// What a plugin's window code is handed and has the shape of, as types alone: the app hands it the API at run time, the window API's version 1; the helpers it bundles come from `@claude-ui/plugin-kit/app/helpers`.
// The window's own declarations come with them, so a plugin type-checks against them whatever its own tsconfig's libraries.
/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- css.d.ts declares a wildcard module, which only a script can, and a script cannot be imported.
/// <reference path="../../../../src/renderer/css.d.ts" />
// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- a plugin's program holds these types only, so the global it augments comes along by this reference.
/// <reference path="../../../../src/renderer/window.d.ts" />
// Each name is a binding of the kit's own rather than a re-export, so the check of the app's layers sees a plugin reach the kit, not the app's modules behind it.
import type { SessionActionPlace as appSessionActionPlace } from '../../../../src/renderer/rules/session-actions';
import type { MarksApi as appMarksApi, NeedsYouApi as appNeedsYouApi, NeedsYouSettled as appNeedsYouSettled, PluginDataApi as appPluginDataApi, PluginOptionsApi as appPluginOptionsApi, TranscriptReaderApi as appTranscriptReaderApi, SessionDataApi as appSessionDataApi, SessionMark as appSessionMark, SessionMarkSaid as appSessionMarkSaid } from '../../../../src/renderer/panels/plugins/app-api';
import type { HeadingAction as appHeadingAction, HeadingActionPlace as appHeadingActionPlace, SessionHeading as appSessionHeading } from '../../../../src/renderer/panels/plugins/app-api';
import type { LeaveShortcut as appLeaveShortcut, ProjectsApi as appProjectsApi, SessionNeedsYou as appSessionNeedsYou, SessionRunInfo as appSessionRunInfo, StructureApi as appStructureApi, TerminalAreaApi as appTerminalAreaApi } from '../../../../src/renderer/panels/plugins/app-api';
import type { LookDragEnds as appLookDragEnds } from '../../../../src/renderer/panels/plugins/look';
import type { ActionsApi as appActionsApi, SessionAction as appSessionAction, SessionActionContext as appSessionActionContext, SessionActionItem as appSessionActionItem, AppApi as appAppApi, CheckoutsApi as appCheckoutsApi, DrawerApi as appDrawerApi, MainApi as appMainApi, OpenersApi as appOpenersApi, PluginWindowModule as appPluginWindowModule, SessionInfo as appSessionInfo, SessionOnShow as appSessionOnShow, SessionsApi as appSessionsApi, WindowsApi as appWindowsApi } from '../../../../src/renderer/panels/plugins/app-api';
import type { LookDatePicker as appLookDatePicker, LookHeaderTabs as appLookHeaderTabs, LookKeyed as appLookKeyed, LookKit as appLookKit, LookTabBar as appLookTabBar, LookMoment as appLookMoment, TextPrompt as appTextPrompt } from '../../../../src/renderer/panels/plugins/look';
import type { MakeTranscriptReader as appMakeTranscriptReader, TranscriptReader as appSessionView, TranscriptReaderHow as appTranscriptReaderHow, TranscriptReaderPlace as appTranscriptReaderPlace, TranscriptReaderWhere as appTranscriptReaderWhere, SessionSurface as appSessionSurface, DrawerEntry as appDrawerEntry, LinkedSession as appLinkedSession, MountedPanel as appMountedPanel, PanelCode as appPanelCode, PanelData as appPanelData, PanelFolder as appPanelFolder, PluginPanelHost as appPanelHost, Refreshed as appRefreshed, SessionRequest as appSessionRequest, PanelStatus as appPanelStatus, PanelTab as appPanelTab, PanelTabs as appPanelTabs, PanelView as appPanelView, Where as appWhere } from '../../../../src/renderer/panels/contract';
import type { PanelSlot as appPanelSlot } from '../../../../src/renderer/panels/layout';
import type { MenuItem as appMenuItem } from '../../../../src/renderer/ui/menu';
import type { SnapshotLink as appSessionLink, SnapshotReason as appSessionReason } from '../../../../src/renderer/panels/snapshot';
import type { FileComparison as appFileComparison, Openable as appOpenable, PageRef as appPageRef, ShownFile as appShownFile, Spot as appSpot, StepFile as appStepFile } from '../../../../src/shared/opening';
import type { PageFrame as appPageFrame } from '../../../../src/shared/editor/pages';
import type { PluginWindowFrom as appPluginWindowFrom, PluginWindowInfo as appPluginWindowInfo } from '../../../../src/shared/plugins/windows';
import type { BaseCandidate as appBaseCandidate, BaseLayers as appBaseLayers, BaseSource as appBaseSource, DiffBases as appDiffBases, DiffFile as appDiffFile, DiffHunk as appDiffHunk, DiffQuestion as appDiffQuestion, DiffRow as appDiffRow, DiffSummary as appDiffSummary, FileDiff as appFileDiff, FolderEntry as appFolderEntry, FolderListing as appFolderListing, SessionFileDiff as appSessionFileDiff, SessionStart as appSessionStart, TouchedFile as appTouchedFile } from '../../../../src/shared/diff/types';
import type { ChangesRead as appChangesRead } from '../../../../src/shared/checkouts/checkout-reads';
import type { OptionDecl as appOptionDecl } from '../../../../src/shared/plugins/contract';
import type { OptionsDecl as appOptionsDecl } from '../../../../src/shared/options';
import type { Exchange as appExchange, HistorySlice as appHistorySlice, OrderMove as appOrderMove, ReplyPart as appReplyPart, SessionSummary as appSessionSummary } from '../../../../src/shared/types';
import type { Tone as appTone } from '../../../../src/renderer/ui/tone';

// The window API.
export type AppApi = appAppApi;
export type CheckoutsApi = appCheckoutsApi;
export type DrawerApi = appDrawerApi;
export type MainApi = appMainApi;
export type OpenersApi = appOpenersApi;
export type PluginWindowModule = appPluginWindowModule;
export type SessionInfo = appSessionInfo;
export type SessionOnShow = appSessionOnShow;
export type SessionsApi = appSessionsApi;
export type SessionRunInfo = appSessionRunInfo;
export type SessionNeedsYou = appSessionNeedsYou;
export type SessionReason = appSessionReason;
export type SessionLink = appSessionLink;
export type ProjectsApi = appProjectsApi;
export type StructureApi = appStructureApi;
export type TerminalAreaApi = appTerminalAreaApi;
export type LeaveShortcut = appLeaveShortcut;
export type LookDragEnds = appLookDragEnds;
export type WindowsApi = appWindowsApi;
export type PluginOptionsApi = appPluginOptionsApi;
export type NeedsYouApi = appNeedsYouApi;
export type NeedsYouSettled = appNeedsYouSettled;
// Items of a plugin's own in a session's menu.
export type ActionsApi = appActionsApi;
export type SessionDataApi = appSessionDataApi;
export type PluginDataApi = appPluginDataApi;
export type HeadingAction = appHeadingAction;
export type HeadingActionPlace = appHeadingActionPlace;
export type SessionHeading = appSessionHeading;
/** Where an ordering move sends a thing among its own: the ends, or one step either way. */
export type OrderMove = appOrderMove;
export type MarksApi = appMarksApi;
export type SessionMark = appSessionMark;
export type SessionMarkSaid = appSessionMarkSaid;
export type SessionAction = appSessionAction;
export type SessionActionContext = appSessionActionContext;
export type SessionActionItem = appSessionActionItem;
export type SessionActionPlace = appSessionActionPlace;
export type SessionSurface = appSessionSurface;
export type DrawerEntry = appDrawerEntry;
export type PluginWindowFrom = appPluginWindowFrom;
export type PluginWindowInfo = appPluginWindowInfo;
export type PageFrame = appPageFrame;
// A view of the session on show of a plugin's own, which the terminal area places.
export type TranscriptReaderApi = appTranscriptReaderApi;
export type TranscriptReader = appSessionView;
export type TranscriptReaderPlace = appTranscriptReaderPlace;
export type TranscriptReaderWhere = appTranscriptReaderWhere;
export type TranscriptReaderHow = appTranscriptReaderHow;
export type MakeTranscriptReader = appMakeTranscriptReader;
// The panel contract, the app's own panel types' and a plugin's alike.
export type PanelCode = appPanelCode<appPanelHost>;
export type PanelSlot = appPanelSlot;
export type PanelHost = appPanelHost;
export type PanelData = appPanelData;
export type MountedPanel = appMountedPanel;
export type Where = appWhere;
export type PanelFolder = appPanelFolder;
export type PanelStatus = appPanelStatus;
export type PanelView = appPanelView;
export type PanelTab = appPanelTab;
export type PanelTabs = appPanelTabs;
export type Refreshed = appRefreshed;
export type SessionRequest = appSessionRequest;
export type LinkedSession = appLinkedSession;
export type OptionDecl = appOptionDecl;
export type OptionsDecl = appOptionsDecl;
// The app's own components come in `app.look`, drawn by the app; these are the shapes of what they draw and are given.
export type LookKit = appLookKit;
export type LookTabBar = appLookTabBar;
export type LookMoment = appLookMoment;
export type LookKeyed<E> = appLookKeyed<E>;
export type LookHeaderTabs = appLookHeaderTabs;
export type TextPrompt = appTextPrompt;
export type LookDatePicker = appLookDatePicker;
export type MenuItem = appMenuItem;
export type Tone = appTone;
// What is opened, and how a list of a checkout's files compares one.
export type Openable = appOpenable;
export type PageRef = appPageRef;
export type Spot = appSpot;
export type StepFile = appStepFile;
export type FileComparison = appFileComparison;
export type ShownFile = appShownFile;
// A session's requests and claude's replies, as the kit's `readHistory` gives them to main code.
export type Exchange = appExchange;
export type ReplyPart = appReplyPart;
export type HistorySlice = appHistorySlice;
// What a list of a checkout's files reads: a checkout's changes, its bases, a folder's listing and a session's files.
export type SessionSummary = appSessionSummary;
export type ChangesRead = appChangesRead;
export type DiffSummary = appDiffSummary;
export type DiffFile = appDiffFile;
export type DiffHunk = appDiffHunk;
export type DiffQuestion = appDiffQuestion;
export type DiffRow = appDiffRow;
export type FileDiff = appFileDiff;
export type SessionFileDiff = appSessionFileDiff;
export type SessionStart = appSessionStart;
export type BaseCandidate = appBaseCandidate;
export type BaseLayers = appBaseLayers;
export type BaseSource = appBaseSource;
export type DiffBases = appDiffBases;
export type FolderEntry = appFolderEntry;
export type FolderListing = appFolderListing;
export type TouchedFile = appTouchedFile;
