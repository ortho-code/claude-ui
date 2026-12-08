// The contract's source stays in the app while the app's main process is compiled by tsc, which keeps a package import as written; this package gives it to plugins by its name.
export * from '../../../src/shared/plugins/contract';
