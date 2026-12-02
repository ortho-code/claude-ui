import type { FileRef } from '../../../../../shared/editor/refs';
import { FileDoc, type Doc, type DocHost } from './doc';
import { ArtifactDoc } from '../artifact/doc';
import { SessionDoc } from './session-doc';

/** A new tab showing `ref`, of the kind its ref names. */
export function docFor(ref: FileRef, host: DocHost): Doc {
  if (ref.kind === 'checkout') return new FileDoc(ref, host);
  if (ref.kind === 'artifact') return new ArtifactDoc(ref, host);
  return new SessionDoc(ref, host);
}
