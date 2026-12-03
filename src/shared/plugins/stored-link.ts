import type { PrintedLink } from './contract';

/** A link as the app keeps it from a plugin's run: what the run printed, its kind named and each field it left out at its default. */
export type StoredLink = Required<PrintedLink>;
