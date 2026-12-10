import { FileDoc, type Doc, type DocHost } from './doc';
import { PageDoc } from '../page/doc';
import { SessionDoc } from './session-doc';
import type { FileRef } from '@claude-ui/plugin-kit/app';

/** A new tab showing `ref`, of the kind its ref names. */
export function docFor(ref: FileRef, host: DocHost): Doc {
  if (ref.kind === 'checkout') return new FileDoc(ref, host);
  if (ref.kind === 'page') return new PageDoc(ref, host);
  return new SessionDoc(ref, host);
}
