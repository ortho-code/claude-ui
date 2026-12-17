// The app's own helpers a plugin's window code bundles, so it runs the same code as the app rather than a copy: the gate a panel runs by and what readies a run from its options, a store, the watch of a working tree, the reads of a checkout's changes, where in a file a link points, the questions a checkout's changes answer, and the holder of its API and the typed calls to its main code.
// They hold no state of the app's, and the build of a shipped plugin's window code refuses the app's store and its components: whatever of the app's state a plugin reads comes through `app` (`@claude-ui/plugin-kit/app` gives its types).
// Each name is a binding of the kit's own rather than a re-export, so the check of the app's layers sees a plugin reach the kit, not the app's modules behind it.
import { CWD_OPTION as appCWD_OPTION, optionsOf as appOptionsOf } from '../../../../../src/renderer/panels/options';
import { NO_CONTEXT as appNO_CONTEXT, prepare as appPrepare, resolveContext as appResolveContext, runKey as appRunKey, RunGate as appRunGate, type Prepared as appPrepared } from '../../../../../src/renderer/panels/run';
import { Driven as appDriven, GateDriver as appGateDriver, type GateDriverHooks as appGateDriverHooks } from '../../../../../src/renderer/panels/gate-driver';
import { createStore as appCreateStore, type Store as appStore } from '../../../../../src/renderer/state/store';
import { POLL_MS as appPOLL_MS, TreeWatch as appTreeWatch, type TreeWatchHooks as appTreeWatchHooks, type Watched as appWatched } from '../../../../../src/shared/checkouts/tree-watch';
import { CheckoutReads as appCheckoutReads } from '../../../../../src/shared/checkouts/checkout-reads';
import { lineOfSpot as appLineOfSpot } from '../../../../../src/shared/spots';
import { DIFF_QUESTIONS as appDIFF_QUESTIONS } from '../../../../../src/shared/diff/types';
import { apiHolder as appApiHolder } from '../../../../../src/renderer/panels/plugins/api-holder';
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
export const POLL_MS = appPOLL_MS;
export const TreeWatch = appTreeWatch;
export type TreeWatch = appTreeWatch;
export type TreeWatchHooks = appTreeWatchHooks;
export const CheckoutReads = appCheckoutReads;
export type CheckoutReads = appCheckoutReads;
export const lineOfSpot = appLineOfSpot;
export const DIFF_QUESTIONS = appDIFF_QUESTIONS;
