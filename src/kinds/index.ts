import { registerKinds } from '../shared/links/registry';
import { artifacts } from './artifacts/kind';
import { github } from './github/kind';

/** Give every process the kinds of link the app ships, in the order the query's help lists them. */
export function registerAppKinds(): void {
  registerKinds([github, artifacts]);
}
