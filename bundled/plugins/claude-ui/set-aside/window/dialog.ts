import type { LookKit } from '@ortho-code/claude-ui-plugin-kit/app';
import { presetMoment, presetWords, setAsideOffers, type Preset } from './choices';
import { dayStart, onDayAt, timeOfDay } from './time';
import './dialog.css';

/**
 * SET ASIDE…: the one dialog that sets sessions aside, from a session's menu, the bar of selecting several and a close's toast.
 * When to come back, from the `choices` option in the order they would come, then Pick a date… and Whenever; and, while the notes plugin is in force, where it stands, which is the session's note, so the line is there to read when the session comes back, after its mark has gone.
 */

/** What the dialog sets aside: what its title names, until when the one session is set aside now, its note, null for several, whose notes it leaves alone, and while notes is not in force; `notesStay` says so for several while notes is. */
export interface SetAsideTarget {
  what: string;
  /** Its present mark's words, "Now set aside until …", or null for a session not set aside, or several. */
  standing: string | null;
  note: string | null;
  notesStay: boolean;
}

/** What Set aside answered: the moment it comes back, null for whenever, and the line as it was left, null where the dialog had none. */
export interface SetAsideAnswer {
  due: number | null;
  note: string | null;
}

/** The choices and the time of day a choice without one comes back at, as the options give them now. */
export interface DialogOptions {
  choices: readonly string[];
  time: string;
}

const MARKUP = `
  <div id="set-aside-dialog" class="dialog wide" role="dialog" aria-modal="true" aria-labelledby="set-aside-title">
    <p id="set-aside-title" class="dialog-title"></p>
    <p id="set-aside-now" class="dialog-detail"></p>
    <div class="dialog-group">
      <span id="set-aside-when" class="dialog-label">When to come back</span>
      <div id="set-aside-choices" role="group" aria-labelledby="set-aside-when"></div>
      <div id="set-aside-pick" hidden>
        <div id="set-aside-calendar"></div>
        <input id="set-aside-time" class="dialog-field" type="time" aria-label="Time" />
      </div>
    </div>
    <div class="dialog-group">
      <label id="set-aside-where" class="dialog-label" for="set-aside-note">Where it stands</label>
      <textarea id="set-aside-note" class="dialog-field note-field" rows="4"></textarea>
      <p id="set-aside-notes-stay" class="dialog-detail">Their notes stay as they are.</p>
    </div>
    <div class="dialog-actions">
      <button id="set-aside-cancel" type="button">Cancel</button>
      <button id="set-aside-ok" type="button" class="primary" disabled>Set aside</button>
    </div>
  </div>`;

/** The dialog's parts, built once. */
interface Parts {
  overlay: HTMLElement;
  title: HTMLElement;
  standing: HTMLElement;
  choices: HTMLElement;
  pick: HTMLElement;
  time: HTMLInputElement;
  note: HTMLTextAreaElement;
  notesStay: HTMLElement;
  where: HTMLElement;
  ok: HTMLButtonElement;
  cancel: HTMLButtonElement;
  calendar: HTMLElement;
}

/** The dialog, built into the window, hidden. */
function build(look: LookKit): Parts {
  const overlay = look.element('div', 'overlay');
  overlay.id = 'set-aside-overlay';
  overlay.hidden = true;
  look.setMarkup(overlay, MARKUP);
  document.body.append(overlay);
  const find = (id: string): HTMLElement => overlay.querySelector<HTMLElement>(`#${id}`)!;
  return {
    overlay,
    title: find('set-aside-title'),
    standing: find('set-aside-now'),
    choices: find('set-aside-choices'),
    pick: find('set-aside-pick'),
    time: find('set-aside-time') as HTMLInputElement,
    note: find('set-aside-note') as HTMLTextAreaElement,
    notesStay: find('set-aside-notes-stay'),
    where: find('set-aside-where'),
    ok: find('set-aside-ok') as HTMLButtonElement,
    cancel: find('set-aside-cancel') as HTMLButtonElement,
    calendar: find('set-aside-calendar'),
  };
}

/** A choice of when to come back, as a pill the date presets wear too. */
function choiceButton(look: LookKit, label: string): HTMLButtonElement {
  const button = look.element('button', 'preset-pill');
  button.type = 'button';
  button.textContent = label;
  button.setAttribute('aria-pressed', 'false');
  return button;
}

/** The dialog, built once in the window on its first opening, with what it is opened by. */
export function setAsideDialog(look: LookKit): (target: SetAsideTarget, options: DialogOptions) => Promise<SetAsideAnswer | null> {
  const parts = build(look);
  const { overlay, title, standing, choices, pick, time, note, notesStay, where, ok, cancel } = parts;
  /** What is chosen: a preset, worked out again at the press, Pick a date…, or nothing yet. */
  let chosen: Preset | 'pick' | null = null;
  let pickedDay: Date | null = null;
  /** Set aside while a choice is made, and with Pick a date… a day picked and a time that reads. */
  const fillOk = (): void => {
    ok.disabled = chosen === null || (chosen === 'pick' && (pickedDay === null || timeOfDay(time.value) === null));
  };
  const dayPicker = look.datePicker(parts.calendar, (day) => {
    pickedDay = day;
    fillOk();
  });
  time.addEventListener('input', fillOk);

  /**
   * Ask when to come back and where it stands; the answer on Set aside or Ctrl+Enter, null on Cancel or Esc.
   * The choices are named by their moments as the dialog opens, and a preset's moment is worked out again at the press, so "in 2h" counts from it; nothing is chosen at the start, an existing mark included, so Set aside always means a choice made here.
   */
  return (target, { choices: presets, time: timeOfChoice }) => {
    const opened = Date.now();
    title.textContent = `Set aside: ${target.what}`;
    standing.textContent = target.standing ?? '';
    standing.hidden = target.standing === null;
    chosen = null;
    pickedDay = null;
    pick.hidden = true;
    time.value = timeOfChoice;
    // Pick a date… starts tomorrow: a time later today is what a choice such as "in 2h" is for.
    dayPicker.reset(new Date(dayStart(opened, 1)));
    // Dated choices first, then Pick a date…, and Whenever last where the options have it, so a day is what comes to hand first, since an undated mark brings nothing back by itself.
    const offers = setAsideOffers(presets, opened, timeOfChoice);
    const buttons: [HTMLButtonElement, Preset | 'pick'][] = [
      ...offers.filter((offer) => offer.due !== null).map(({ preset, due }): [HTMLButtonElement, Preset] => [choiceButton(look, `${presetWords(preset)} (${look.momentInLanguage(due!)})`), preset]),
      [choiceButton(look, 'Pick a date…'), 'pick'],
      ...offers.filter((offer) => offer.due === null).map(({ preset }): [HTMLButtonElement, Preset] => [choiceButton(look, presetWords(preset)), preset]),
    ];
    choices.replaceChildren(...buttons.map(([button]) => button));
    const withNote = target.note !== null;
    note.hidden = !withNote;
    notesStay.hidden = !target.notesStay;
    where.hidden = !withNote && !target.notesStay;
    note.value = target.note ?? '';
    fillOk();
    overlay.hidden = false;
    // The line takes the keys, its caret at the end, as Edit note… has it; without one, the first choice.
    if (withNote) {
      note.focus();
      note.setSelectionRange(note.value.length, note.value.length);
    } else buttons[0]![0].focus();
    return look.runModal<SetAsideAnswer | null>(overlay, null, (finish) => {
      const submit = (): void => {
        if (ok.disabled || chosen === null) return;
        const due = chosen === 'pick' ? onDayAt(pickedDay!.getTime(), time.value) : presetMoment(chosen, Date.now(), timeOfChoice);
        finish({ due, note: withNote ? note.value : null });
      };
      return [
        ...buttons.map(([button, choice]) =>
          look.listen(button, 'click', () => {
            chosen = choice;
            for (const [other] of buttons) {
              other.classList.toggle('active', other === button);
              other.setAttribute('aria-pressed', String(other === button));
            }
            pick.hidden = choice !== 'pick';
            fillOk();
          }),
        ),
        look.listen(ok, 'click', submit),
        look.listen(cancel, 'click', () => finish(null)),
        // Ctrl/Cmd+Enter sets aside from anywhere in the dialog, as it saves a note; a plain Enter is the line's newline.
        look.listen(overlay, 'keydown', (event) => {
          if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
          event.preventDefault();
          submit();
        }),
      ];
    });
  };
}
