// Helpers for window code that may change in any version: when a panel that runs or reads something does so, the questions a checkout's changes answer, and where an ordering move lands.
export { CWD_OPTION, optionsOf } from './options.js';
export { NO_CONTEXT, resolveContext, RunGate, runKey } from './run-gate.js';
export { Driven, GateDriver, type GateDriverHooks } from './gate-driver.js';
export { DIFF_QUESTIONS } from '../../diff.js';
export { moveTarget } from '../../layout.js';
