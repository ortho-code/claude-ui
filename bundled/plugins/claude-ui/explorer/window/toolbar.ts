import { SHELL_WRITES } from './notes';
import { BASE_SOURCE_WORDS, basePhrases, QUESTION_NAMES, questionItems } from './questions';
import './toolbar.css';
import type { DiffQuestion, DiffSummary, MenuItem } from '@ortho-code/claude-ui-plugin-kit/app';
import type { ExplorerScope } from './picks';
import { drawCollapseAll, element, layersIcon, menuCaret, mutedText, openMenu, setTooltip, unavailable, wordButton } from './look';

/**
 * The Explorer's row over its list: what it lists, Changed, This session or All files, as a menu that under This session also says whether the files only read are listed; under Changed and All files which question the list answers, as a menu of the three, and what it is measured from.
 */

/** The jump button's label and tooltip. */
const JUMP = 'Jump to a checkout';

/** The scope menu's item that finds the repositories inside the folder again. */
const FIND = 'Find repositories again';

/** The scopes' names. */
const SCOPES: Record<ExplorerScope, string> = { changed: 'Changed', session: 'This session', all: 'All files' };

/** What the scope's menu is told and does: which scope is on show, under This session whether the files only read are listed, and finding the repositories inside the folder again. */
export interface ScopePicks {
  current(): ExplorerScope;
  pick(scope: ExplorerScope): void;
  readShown(): boolean;
  toggleRead(): void;
  /** Find the repositories inside the folder the panel looks in again. */
  find(): void;
}

export class Toolbar {
  readonly el = element('div', 'diff-toolbar');
  /** What the list lists, as a menu of the scopes, drawn as the question's is. */
  private readonly scopeButton = element('button', 'explorer-scope');
  private readonly scopeLabel = element('span');
  private readonly button = element('button', 'diff-question');
  private readonly label = element('span');
  private readonly caret = menuCaret();
  /** What the list is measured from, in `baseWords` while they name Since branched's base, which opens the base picker, and as words only otherwise. */
  private readonly base = element('span', 'diff-base');
  private readonly baseWords = wordButton('diff-base-words');
  /** Folds every root and folder of the list, or opens them all again, drawn as the session list's collapse-all is. */
  private readonly foldButton = element('button', 'icon-btn compact explorer-fold-all');
  /** Jumps to one of the roots, as a project heading's button jumps to one of its groups; hidden below two. */
  private readonly jumpButton = element('button', 'icon-btn compact explorer-jump');

  /**
   * `current` is the panel's question, which a checkout set on its own does not answer; `summary` what it is measured from and counts, null where the toolbar says neither.
   */
  constructor(
    private readonly current: () => DiffQuestion,
    private readonly summary: () => DiffSummary | null,
    private readonly pick: (question: DiffQuestion) => void,
    private readonly jumps: () => MenuItem[],
    private readonly folds: { all(): boolean; any(): boolean; toggle(): void },
    changeBase: () => void,
    private readonly scopes: ScopePicks,
  ) {
    this.scopeButton.type = 'button';
    this.scopeButton.append(this.scopeLabel, menuCaret());
    this.scopeButton.title = 'Pick which files the list shows';
    this.scopeButton.addEventListener('click', () => openMenu(this.scopeButton, this.scopeItems()));
    this.baseWords.addEventListener('click', changeBase);
    this.button.type = 'button';
    this.button.append(this.label, this.caret);
    this.button.title = 'Pick what the list shows';
    this.button.addEventListener('click', () => openMenu(this.button, this.items()));
    this.jumpButton.type = 'button';
    this.jumpButton.innerHTML = layersIcon(14);
    this.jumpButton.setAttribute('aria-label', JUMP);
    setTooltip(this.jumpButton, JUMP);
    // Listed again as the window's state changes while it is open, and closed once there is nowhere else to jump, as a project heading's jump is; a new read of a checkout alone does not list it again.
    this.jumpButton.addEventListener('click', () => openMenu(this.jumpButton, this.jumps(), () => (this.jumps().length < 2 ? null : this.jumps())));
    this.foldButton.type = 'button';
    this.foldButton.addEventListener('click', () => {
      if (!unavailable(this.foldButton)) this.folds.toggle();
    });
    const end = element('span', 'explorer-toolbar-end');
    end.append(this.foldButton, this.jumpButton);
    this.el.append(this.scopeButton, this.button, this.base, end);
    // Labelled from the start, unavailable until the first read gives it a root to fold.
    this.drawFolds();
  }

  draw(): void {
    const scope = this.scopes.current();
    this.scopeLabel.textContent = SCOPES[scope];
    // The question and what it is measured from are Changed's, which All files marks its files by too.
    this.button.hidden = scope === 'session';
    this.base.hidden = scope === 'session';
    const question = this.current();
    this.label.textContent = QUESTION_NAMES[question];
    const summary = this.summary();
    const words = basePhrases(question, summary).map((phrase) => (phrase.muted ? mutedText(phrase.text) : text(phrase.text)));
    if (question === 'since' && summary !== null) {
      this.baseWords.replaceChildren(...words);
      this.baseWords.title = `${summary.base ? `${BASE_SOURCE_WORDS[summary.base.source]} ` : ''}Press to change the base.`;
      this.base.replaceChildren(this.baseWords);
    } else this.base.replaceChildren(...words);
    this.jumpButton.hidden = this.jumps().length < 2;
    this.drawFolds();
  }

  /** The collapse-all as the list's folds now stand: unavailable, with why, while there is nothing to fold. */
  drawFolds(): void {
    drawCollapseAll(this.foldButton, this.folds.all(), this.folds.any() ? null : 'Nothing to collapse.');
  }

  /** The scopes, the one on show ticked; under This session, headed by what it lists and never lists, and then whether the files only read are listed, ticked while they are; last, finding the repositories inside the folder again, which every scope's roots come from. */
  private scopeItems(): MenuItem[] {
    const current = this.scopes.current();
    const scopes = (Object.keys(SCOPES) as ExplorerScope[]).map((scope): MenuItem => ({ label: SCOPES[scope], checked: scope === current, onSelect: () => this.scopes.pick(scope) }));
    const find: MenuItem[] = [{ label: '', separator: true }, { label: FIND, onSelect: () => this.scopes.find() }];
    if (current !== 'session') return [...scopes, ...find];
    return [
      { label: "What claude's file tools read or changed in the session on show.", header: [SHELL_WRITES] },
      ...scopes,
      { label: '', separator: true },
      { label: 'Files only read', checked: this.scopes.readShown(), onSelect: () => this.scopes.toggleRead() },
      ...find,
    ];
  }

  /** The three questions, the panel's ticked, each with the commits it counts where the toolbar counts any. */
  private items(): MenuItem[] {
    const current = this.current();
    return questionItems(this.summary(), (question) => question === current, this.pick);
  }
}

const text = (words: string): Text => document.createTextNode(words);
