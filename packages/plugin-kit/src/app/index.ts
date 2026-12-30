// What a plugin's window code is handed and has the shape of, as types alone: the app hands it the API at run time, the window API's version 1; the helpers it bundles come from `@ortho-code/claude-ui-plugin-kit/app/helpers`.
// The window's own declarations come with them, so a plugin type-checks against them whatever its own tsconfig's libraries.
// Kept in the package's declarations, from which the compiler otherwise leaves a reference out.
/// <reference lib="dom" preserve="true" />
/// <reference lib="dom.iterable" preserve="true" />
// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- css.d.ts declares a wildcard module, which only a script can, and a script cannot be imported.
/// <reference path="./css.d.ts" preserve="true" />
export type * from './api.js';
export type * from './panel.js';
export type * from './look.js';
export type * from './menu.js';
export type * from './tab.js';
export type { DiffQuestion, FolderEntry, FolderListing, BaseSource, DiffBases, BaseLayers, DiffFile, DiffSummary, ChangesRead, DiffRow, DiffHunk, FileDiff, SessionStart, TouchedFile, SessionFileDiff, BaseCandidate } from '../diff.js';
export type { Exchange, ReplyPart, HistorySlice } from '../history.js';
export type { OrderMove } from '../layout.js';
export type { Spot, PageRef, FileComparison, StepFile, Openable, ShownFile, PageFrame } from '../opening.js';
export type { SessionReason, SessionLink } from '../sessions.js';
export type { PluginWindowFrom, PluginWindowInfo } from '../windows.js';
export type { OptionDecl, OptionsDecl } from '../contract.js';
