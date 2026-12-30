import type { PanelView } from '@ortho-code/claude-ui-plugin-kit/app';
import { fieldsOf } from '../../../shared/helpers/fields';
import { ICON_NAMES, isIconName } from '../../../shared/helpers/icons';
import { PULL_REQUEST_KIND } from '../../../shared/links/pull-request';
import type { HeldLink } from '@ortho-code/claude-ui-plugin-kit';
import { bareOf } from '../../../shared/plugins/full-names';
import { prGoingNote } from '../deprecated';
import { ID_PATTERN, SLUG_RULE } from '../layout';
import { TONES } from '../../ui/tone';
import { CUTS, DEFAULT_BUTTONS, LIST_FIELDS, LIVE_FIELDS, type DetailPart, type ListAction, type ListDocument, type ListItem, type ListSection, type LiveValue, type RowText, type Verb } from './list-shape';

/**
 * The check of the list document a `list` type's script prints on stdout, read into its shape (list-shape.ts).
 * Pure, and tested per rule.
 *
 * This is half of the contract a shared type is written against (the manifest, types/folder.ts, is the other), so it has a `version`, and the rule every contract here keeps: a field this build does not know is IGNORED, never refused, so a script written for a later build still draws, and a version this build does not read is refused whole.
 * Everything the app draws from it goes in as text, never as markup, and a link has to be http or https: the script may come from anyone.
 * A document that breaks a rule is refused whole, each mistake named by where it is, rather than drawn in part: a list that silently shows less than the script printed is the same lie as an empty queue.
 */

/** The document's `version`: the one shape this build reads. */
const LIST_VERSION = 1;

/** What goes between the parts of a row's `detail` lines when neither the row nor the list says. */
const DEFAULT_SEPARATOR = ' · ';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const HTTP = /^https?:\/\//i;

/** One walk of a document: every problem, by where it is, and the keys met so far. */
class Reader {
  readonly problems: string[] = [];
  /** Whether a row's `session` names its PR by `pr`. */
  namesPr = false;
  private readonly keys = new Set<string>();
  /** The list's separator, which a row without its own takes; set once the document's own field is read, before its sections. */
  separator = DEFAULT_SEPARATOR;

  /** An optional string: null when absent, and a problem when it is anything but a string. */
  text(value: unknown, at: string, required = false): string | null {
    if (value === undefined) {
      if (required) this.problems.push(`${at} is missing.`);
      return null;
    }
    if (typeof value !== 'string') {
      this.problems.push(`${at} is not a string.`);
      return null;
    }
    if (required && value.trim() === '') {
      this.problems.push(`${at} is empty.`);
      return null;
    }
    return value;
  }

  /**
   * A text a row draws (`RowText`): a string, read as `text` reads one, or a list of pieces, never empty, each a string or a live value.
   * A required one is a problem too when its pieces are only strings with nothing but spaces in them.
   */
  shown(value: unknown, at: string, required = false): RowText | null {
    if (!Array.isArray(value)) {
      if (value !== undefined && typeof value !== 'string') {
        this.problems.push(`${at} is not a string or an array.`);
        return null;
      }
      return this.text(value, at, required);
    }
    if (value.length === 0) {
      this.problems.push(`${at} is empty.`);
      return null;
    }
    const pieces = value.map((piece, index) => (typeof piece === 'string' ? piece : this.live(piece, `${at}[${index}]`)));
    if (pieces.some((piece) => piece === null)) return null;
    if (required && pieces.every((piece) => typeof piece === 'string' && piece.trim() === '')) {
      this.problems.push(`${at} is empty.`);
      return null;
    }
    return pieces as (string | LiveValue)[];
  }

  /** One live value in a text's pieces: a session's full id, which of its fields, and what to say without it, never empty, since it stands where the field would. */
  live(raw: unknown, at: string): LiveValue | null {
    if (!isObject(raw)) {
      this.problems.push(`${at} is not a string or an object.`);
      return null;
    }
    const field = fieldsOf(raw, LIST_FIELDS.live);
    const session = this.text(field('session'), `${at}.session`, true);
    const named = field('field');
    if (named === undefined) this.problems.push(`${at}.field is missing.`);
    const which = named === undefined ? null : this.choice(named, `${at}.field`, LIVE_FIELDS);
    const otherwise = this.text(field('else'), `${at}.else`);
    if (otherwise !== null && otherwise.trim() === '') {
      this.problems.push(`${at}.else is empty.`);
      return null;
    }
    return session !== null && which !== null ? { session, field: which, else: otherwise } : null;
  }

  /** One of a field's words, such as a tone or a cut: the first of them when absent, and when it is not one of them, which is a problem too. */
  choice<T extends string>(value: unknown, at: string, words: readonly T[]): T {
    if (value === undefined) return words[0]!;
    if (words.includes(value as T)) return value as T;
    this.problems.push(`${at} ${JSON.stringify(value)} is not one of ${words.join(', ')}.`);
    return words[0]!;
  }

  /** An optional whole number, 0 or more, such as the badge: null when absent, and a problem when it is anything else. */
  count(value: unknown, at: string): number | null {
    if (value === undefined) return null;
    if (typeof value === 'number' && Number.isInteger(value) && value >= 0) return value;
    this.problems.push(`${at} is not a whole number, 0 or more.`);
    return null;
  }

  flag(value: unknown, at: string): boolean {
    if (value === undefined) return false;
    if (typeof value !== 'boolean') this.problems.push(`${at} is not true or false.`);
    return value === true;
  }

  list(value: unknown, at: string, required: boolean): unknown[] {
    if (value === undefined) {
      if (required) this.problems.push(`${at} is missing.`);
      return [];
    }
    if (!Array.isArray(value)) {
      this.problems.push(`${at} is not an array.`);
      return [];
    }
    return value;
  }

  /** A row's lines under its first: an array of lines, each a non-empty array of parts, which a flat array of parts is not. */
  detail(value: unknown, at: string): DetailPart[][] {
    return this.list(value, at, false).map((line, index) => this.line(line, `${at}[${index}]`));
  }

  line(raw: unknown, at: string): DetailPart[] {
    if (!Array.isArray(raw)) {
      this.problems.push(`${at} is not a line, which is an array of parts.`);
      return [];
    }
    if (raw.length === 0) this.problems.push(`${at} is empty.`);
    return raw.map((part, index) => this.part(part, `${at}[${index}]`)).filter((part) => part !== null);
  }

  /** A part of a line: a string, which is its text alone, or an object with its text and what else it says. */
  part(raw: unknown, at: string): DetailPart | null {
    if (typeof raw === 'string') {
      const text = this.text(raw, at, true);
      return text !== null ? { text, press: null, tooltip: null, tone: 'normal' } : null;
    }
    if (!isObject(raw)) {
      this.problems.push(`${at} is not a string or an object.`);
      return null;
    }
    const field = fieldsOf(raw, LIST_FIELDS.part);
    const text = this.shown(field('text'), `${at}.text`, true);
    const press = this.press(field('press'), at);
    const tooltip = this.shown(field('tooltip'), `${at}.tooltip`);
    const tone = this.choice(field('tone'), `${at}.tone`, TONES);
    return text !== null ? { text, press, tooltip, tone } : null;
  }

  /** An `open-url` press's link: a problem, and null, when it is empty or not http or https, since the app opens it in the browser. */
  link(value: unknown, at: string): string | null {
    const href = this.text(value, at, true);
    if (href !== null && !HTTP.test(href)) {
      this.problems.push(`${at} "${href}" is not an http or https link.`);
      return null;
    }
    return href;
  }

  /** A `session`'s `pr`, read until a later release as a link of the pull-requests plugin's kind, which the plugins printing PRs are handed: null when absent, undefined, and a problem, when it is no http or https link. */
  pullRequest(raw: unknown, at: string): HeldLink | null | undefined {
    if (raw === undefined) return null;
    this.namesPr = true;
    const url = this.link(raw, at);
    return url === null ? undefined : { kind: PULL_REQUEST_KIND, url };
  }

  /** A `session`'s link to hold it to: null when absent, undefined, and a problem, when it is no object of a kind and an http or https link. */
  heldLink(raw: unknown, at: string): HeldLink | null | undefined {
    if (raw === undefined) return null;
    if (!isObject(raw)) {
      this.problems.push(`${at} is not an object of a kind and a url.`);
      return undefined;
    }
    const linkField = fieldsOf(raw, LIST_FIELDS.link);
    const kind = this.text(linkField('kind'), `${at}.kind`, true);
    const url = this.link(linkField('url'), `${at}.url`);
    if (kind !== null && bareOf(kind) === null) {
      this.problems.push(`${at}.kind "${kind}" is not a kind's full name, <vendor>/<name>/<id>, its plugin's name before its own id.`);
      return undefined;
    }
    if (kind === null || url === null) return undefined;
    return { kind, url };
  }

  /**
   * The one verb of an action or a press, by the verb's field: undefined when it names none this build has, which is a later build's and is left out as any field it does not know; null when what it names is a mistake, which is a problem too.
   * Two verbs this build has on one object is a mistake, since which one a press does would be a guess.
   */
  verb(raw: Record<string, unknown>, at: string): Verb | null | undefined {
    const field = fieldsOf(raw, LIST_FIELDS.verb);
    const named = LIST_FIELDS.verb.filter((name) => field(name) !== undefined);
    if (named.length === 0) return undefined;
    if (named.length > 1) {
      this.problems.push(`${at} has ${named.join(' and ')}, and a press does one.`);
      return null;
    }
    const name = named[0]!;
    const value = field(name);
    const where = `${at}.${name}`;
    switch (name) {
      case 'session': {
        if (!isObject(value)) {
          this.problems.push(`${where} is not an object.`);
          return null;
        }
        const sessionField = fieldsOf(value, LIST_FIELDS.session);
        const prompt = this.text(sessionField('prompt'), `${where}.prompt`, true);
        const sessionName = this.text(sessionField('name'), `${where}.name`);
        const pr = this.pullRequest(sessionField('pr'), `${where}.pr`);
        const link = this.heldLink(sessionField('link'), `${where}.link`);
        return prompt !== null && pr !== undefined && link !== undefined ? { verb: 'session', prompt, name: sessionName, links: [pr, link].filter((held) => held !== null) } : null;
      }
      case 'open-session': {
        const id = this.text(value, where, true);
        return id !== null ? { verb: 'open-session', id } : null;
      }
      case 'open-url': {
        const url = this.link(value, where);
        return url !== null ? { verb: 'open-url', url } : null;
      }
      case 'copy': {
        // A string is the text alone, as a part's string is its text alone.
        if (typeof value === 'string') {
          const text = this.text(value, where, true);
          return text !== null ? { verb: 'copy', text, confirm: null } : null;
        }
        if (!isObject(value)) {
          this.problems.push(`${where} is not a string or an object.`);
          return null;
        }
        const copyField = fieldsOf(value, LIST_FIELDS.copy);
        const text = this.text(copyField('text'), `${where}.text`, true);
        // Never empty: every copy says so, since the OS gives no sign of one, and an empty one would say nothing.
        const confirm = this.text(copyField('confirm'), `${where}.confirm`);
        if (confirm !== null && confirm.trim() === '') {
          this.problems.push(`${where}.confirm is empty.`);
          return null;
        }
        return text !== null ? { verb: 'copy', text, confirm } : null;
      }
    }
  }

  /** What a press on a row or a part asks for: null for none, and for a `press` naming no verb this build has, so the press does what one without it does. */
  press(press: unknown, at: string): Verb | null {
    if (press === undefined) return null;
    if (!isObject(press)) {
      this.problems.push(`${at}.press is not an object.`);
      return null;
    }
    return this.verb(press, `${at}.press`) ?? null;
  }

  action(raw: unknown, at: string): ListAction | null {
    if (!isObject(raw)) {
      this.problems.push(`${at} is not an object.`);
      return null;
    }
    const field = fieldsOf(raw, LIST_FIELDS.action);
    const label = this.text(field('label'), `${at}.label`, true);
    // An action of no verb this build has is a later build's, and is left out like any field it does not know.
    const does = this.verb(raw, at);
    return label !== null && does ? { label, does } : null;
  }

  item(raw: unknown, at: string): ListItem | null {
    if (!isObject(raw)) {
      this.problems.push(`${at} is not an object.`);
      return null;
    }
    const field = fieldsOf(raw, LIST_FIELDS.item);
    const key = this.text(field('key'), `${at}.key`, true);
    if (key !== null) {
      if (this.keys.has(key)) this.problems.push(`${at}.key "${key}" is already used by another item.`);
      this.keys.add(key);
    }
    const session = field('session') === undefined ? null : this.text(field('session'), `${at}.session`, true);
    const lead = this.shown(field('lead'), `${at}.lead`);
    const leadTone = this.choice(field('leadTone'), `${at}.leadTone`, TONES);
    const text = this.shown(field('text'), `${at}.text`, true);
    const cut = this.choice(field('cut'), `${at}.cut`, CUTS);
    const trail = this.shown(field('trail'), `${at}.trail`);
    const tooltip = this.shown(field('tooltip'), `${at}.tooltip`);
    const detail = this.detail(field('detail'), `${at}.detail`);
    const separator = this.text(field('separator'), `${at}.separator`) ?? this.separator;
    const press = this.press(field('press'), at);
    const tone = this.choice(field('tone'), `${at}.tone`, TONES);
    const actions = this.list(field('actions'), `${at}.actions`, false)
      .map((action, index) => this.action(action, `${at}.actions[${index}]`))
      .filter((action) => action !== null);
    // Rows under this one, read as rows are, so a key is unique across every level and a mistake is named by its whole path.
    const children = this.list(field('children'), `${at}.children`, false)
      .map((child, index) => this.item(child, `${at}.children[${index}]`))
      .filter((child) => child !== null);
    const shut = this.flag(field('shut'), `${at}.shut`);
    if (shut && children.length === 0) this.problems.push(`${at}.shut needs children, which are what it folds.`);
    return key !== null && text !== null ? { key, session, lead, leadTone, text, cut, trail, tooltip, detail, separator, press, tone, actions, children, shut } : null;
  }

  /** One of the list's views: an id a layout entry can name and a script can be given, a label and an icon from the app's set; an id used before is a problem, as an item's key is. */
  view(raw: unknown, at: string, ids: Set<string>): PanelView | null {
    if (!isObject(raw)) {
      this.problems.push(`${at} is not an object.`);
      return null;
    }
    const field = fieldsOf(raw, LIST_FIELDS.view);
    let id = this.text(field('id'), `${at}.id`, true);
    if (id !== null && !ID_PATTERN.test(id)) {
      this.problems.push(`${at}.id "${id}" is not a slug (${SLUG_RULE}).`);
      id = null;
    } else if (id !== null && ids.has(id)) this.problems.push(`${at}.id "${id}" is already used by another view.`);
    if (id !== null) ids.add(id);
    const label = this.text(field('label'), `${at}.label`, true);
    const icon = field('icon');
    if (icon === undefined) this.problems.push(`${at}.icon is missing.`);
    else if (!isIconName(icon)) this.problems.push(`${at}.icon ${JSON.stringify(icon)} is not an icon this build has (it has: ${ICON_NAMES.join(', ')}).`);
    return id !== null && label !== null && isIconName(icon) ? { id, label, icon } : null;
  }

  section(raw: unknown, at: string): ListSection | null {
    if (!isObject(raw)) {
      this.problems.push(`${at} is not an object.`);
      return null;
    }
    const field = fieldsOf(raw, LIST_FIELDS.section);
    const title = this.text(field('title'), `${at}.title`);
    const shut = this.flag(field('shut'), `${at}.shut`);
    if (shut && title === null) this.problems.push(`${at}.shut needs a title, which is what stays when it folds.`);
    const tooltip = this.text(field('tooltip'), `${at}.tooltip`);
    if (tooltip !== null && title === null) this.problems.push(`${at}.tooltip needs a title, which is what it shows over.`);
    const empty = this.text(field('empty'), `${at}.empty`);
    const items = this.list(field('items'), `${at}.items`, true)
      .map((item, index) => this.item(item, `${at}.items[${index}]`))
      .filter((item) => item !== null);
    return { title, shut, tooltip, empty, items };
  }
}

/** What a run printed, as a list or as every reason it is not one. */
export type ListRead = { doc: ListDocument; problems: [] } | { doc: null; problems: string[] };

export function readListDocument(stdout: string): ListRead {
  if (stdout.trim() === '') return { doc: null, problems: ['It printed nothing.'] };
  let json: unknown;
  try {
    json = JSON.parse(stdout);
  } catch (error) {
    return { doc: null, problems: [`What it printed is not JSON: ${(error as Error).message}.`] };
  }
  if (!isObject(json)) return { doc: null, problems: ['What it printed is not a JSON object.'] };
  const field = fieldsOf(json, LIST_FIELDS.document);
  const version = field('version');
  if (version === undefined) return { doc: null, problems: [`version is missing (this build reads ${LIST_VERSION}).`] };
  if (version !== LIST_VERSION) return { doc: null, problems: [`version ${JSON.stringify(version)} is not one this build reads (it reads ${LIST_VERSION}).`] };

  const reader = new Reader();
  const badge = reader.count(field('badge'), 'badge');
  const viewIds = new Set<string>();
  const views = reader
    .list(field('views'), 'views', false)
    .map((view, index) => reader.view(view, `views[${index}]`, viewIds))
    .filter((view) => view !== null);
  const compact = reader.flag(field('compact'), 'compact');
  reader.separator = reader.text(field('separator'), 'separator') ?? DEFAULT_SEPARATOR;
  const buttons = reader.count(field('buttons'), 'buttons') ?? DEFAULT_BUTTONS;
  const sections = reader
    .list(field('sections'), 'sections', true)
    .map((section, index) => reader.section(section, `sections[${index}]`))
    .filter((section) => section !== null);
  const notes = reader
    .list(field('notes'), 'notes', false)
    .map((note, index) => reader.text(note, `notes[${index}]`))
    .filter((note) => note !== null);
  if (reader.problems.length > 0) return { doc: null, problems: reader.problems };
  return { doc: { badge, views, compact, buttons, sections, notes: reader.namesPr ? [...notes, prGoingNote(PULL_REQUEST_KIND)] : notes }, problems: [] };
}
