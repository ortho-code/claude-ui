import type { FileRef } from '../../../../../shared/editor/refs';
import { FileDoc, type Doc, type DocHost } from './doc';
import { SessionDoc } from './session-doc';

/** A new tab showing `ref`, of the kind its ref names. */
export const docFor = (ref: FileRef, host: DocHost): Doc => (ref.kind === 'checkout' ? new FileDoc(ref, host) : new SessionDoc(ref, host));
