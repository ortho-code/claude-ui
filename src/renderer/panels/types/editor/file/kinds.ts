import type { FileRef } from '../../../../../shared/editor/refs';
import { FileDoc, type Doc, type DocHost } from './doc';
import { PageDoc } from '../page/doc';
import { SessionDoc } from './session-doc';

/** A new tab showing `ref`, of the kind its ref names. */
export function docFor(ref: FileRef, host: DocHost): Doc {
  if (ref.kind === 'checkout') return new FileDoc(ref, host);
  if (ref.kind === 'page') return new PageDoc(ref, host);
  return new SessionDoc(ref, host);
}
