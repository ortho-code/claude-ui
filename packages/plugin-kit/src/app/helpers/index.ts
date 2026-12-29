// The app's own helpers a plugin's window code bundles, so it runs the same code as the app rather than a copy: the gate a panel runs by and what readies a run from its options, a store, a tab bar's order, where in a file a link points, the questions a checkout's changes answer, and the holder of its API and the typed calls to its main code.
// They hold no state of the app's, and the build of a shipped plugin's window code refuses the app's store and its components: whatever of the app's state a plugin reads comes through `app` (`@claude-ui/plugin-kit/app` gives its types).
// Each name is a binding of the kit's own rather than a re-export, so the check of the app's layers sees a plugin reach the kit, not the app's modules behind it.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- a plugin's program holds these helpers' modules, so the global they read comes along by this reference.
/// <reference path="../../../../../src/renderer/window.d.ts" />
import { CWD_OPTION as appCWD_OPTION, optionsOf as appOptionsOf } from '../../../../../src/renderer/panels/options';
import { NO_CONTEXT as appNO_CONTEXT, prepare as appPrepare, resolveContext as appResolveContext, runKey as appRunKey, RunGate as appRunGate, type Prepared as appPrepared } from '../../../../../src/renderer/panels/run';
import { Driven as appDriven, GateDriver as appGateDriver, type GateDriverHooks as appGateDriverHooks } from '../../../../../src/renderer/panels/gate-driver';
import { createStore as appCreateStore, type Store as appStore } from '../../../../../src/renderer/state/store';
import type { Watched as appWatched } from '../../../../../src/shared/checkouts/tree-watch';
import { lineOfSpot as appLineOfSpot } from '../../../../../src/shared/spots';
import { DIFF_QUESTIONS as appDIFF_QUESTIONS } from '../../../../../src/shared/diff/questions';
import { apiHolder as appApiHolder } from '../../../../../src/renderer/panels/plugins/api-holder';
import { moveTarget as appMoveTarget } from '../../../../../src/shared/sessions/grouping';
import { orderAsTabs as appOrderAsTabs, reorderWithinGroup as appReorderWithinGroup, type TabCluster as appTabCluster } from '../../../../../src/renderer/rules/tab-order';
import { callsTo as appCallsTo, eventsFrom as appEventsFrom, type Named as appNamed } from '../../../../../src/shared/plugins/main-protocol';

// The API `activate` was handed, kept for the plugin's modules, and its main code called and heard by the names its own declaration of them gives.
export const apiHolder = appApiHolder;
export const callsTo = appCallsTo;
export const eventsFrom = appEventsFrom;
export type Named<C> = appNamed<C>;

// When a panel runs: the gate every panel that runs something goes through, on first being shown, on Refresh and on a change of the session or project it serves, and what readies a run from its options.
export const optionsOf = appOptionsOf;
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
export type Watched = appWatched;
export const createStore = appCreateStore;
export type Store<S extends object> = appStore<S>;
export const lineOfSpot = appLineOfSpot;
export const DIFF_QUESTIONS = appDIFF_QUESTIONS;
// Where an ordering move lands, as the app's own moves of its projects step.
export const moveTarget = appMoveTarget;
// A tab bar's order, as the app's own: its tabs clustered by project and group in the order the list uses, and a tab moved inside its own cluster.
export const orderAsTabs = appOrderAsTabs;
export const reorderWithinGroup = appReorderWithinGroup;
export type TabCluster<T> = appTabCluster<T>;
