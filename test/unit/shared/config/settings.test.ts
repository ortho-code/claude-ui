import { describe, it, expect } from 'vitest';
import { changedSettings, fileChanges, fileEdits, sameValue, saveRefusal, settingProblem, settingsInForce, settingsView, type SettingsFileRead } from '../../../../src/shared/config/settings';
import { NO_PLUGINS } from '../../../../src/shared/plugins/settings';
import { pluginViewFiles } from '../../../../src/shared/views/view';
import { TICKETS, ticketsNeedsYou } from '../../../tickets';
import { bundledViews as appViews } from '../../../renderer/support/views';

/** The tickets fixture's needs-you types these tests change, by their full names. */
const DONE = `${TICKETS}/ticket.done`;
const REVIEW = `${TICKETS}/ticket.review`;
const DROPPED = `${TICKETS}/ticket.dropped`;
const BLOCKED = `${TICKETS}/ticket.blocked`;

const missing: SettingsFileRead = { name: 'settings.json', status: 'missing', error: null, json: null };
const holding = (json: unknown): SettingsFileRead => ({ name: 'settings.json', status: 'read', error: null, json });

describe('the settings in force', () => {
  it('are the defaults without the file', () => {
    const view = settingsView(missing);
    expect(view.launchFlags).toEqual({ value: '', problem: null });
    expect(view.notes).toEqual([]);
    // What was running when the app closed comes back marked as needing you until someone chooses otherwise.
    expect(settingsInForce(view)).toEqual({ launchFlags: '', runningSessionsAtLaunch: 'cold', askBeforeFinishingParent: true, leaveButton: 'stop-close', undoRunning: 'start', setAsideRunning: 'stop-close', setAsideNews: 'show', setAside: ['tomorrow', 'in 1w', 'whenever'], setAsideTime: '09:00', locale: '', strength: ['waiting', 'busy', 'background', 'needs-you', 'ready', 'closed'], looks: {}, needsYou: {}, views: {}, plugins: {}, openers: {}, unavailableItems: 'hide', sessionActions: {} });
  });


  it("take a language of the file in its usual case, the system's unless told otherwise, and leave out one that is no language tag", () => {
    expect(settingsView(holding({ locale: 'en-GB' })).locale).toEqual({ value: 'en-GB', problem: null });
    expect(settingsView(holding({ locale: 'nl-nl' })).locale).toEqual({ value: 'nl-NL', problem: null });
    expect(settingsView(holding({ locale: '' })).locale).toEqual({ value: '', problem: null });
    // `C` is what this machine's `LANG` holds, and `en_GB` how a `LANG` spells a language.
    for (const wrong of ['C', 'en_GB', 'en-GB, nl-NL', ' en-GB', 'x', 31, null]) {
      expect(settingsView(holding({ locale: wrong })).locale).toEqual({ value: '', problem: 'It has to be a language tag such as "en-GB" or "nl-NL", or "" for the system\'s language.' });
    }
  });

  it('take a time of day of the file for a set-aside choice without one, 09:00 unless told otherwise, and leave out one that is no time in 24 hours', () => {
    expect(settingsView(holding({ setAsideTime: '17:30' })).setAsideTime).toEqual({ value: '17:30', problem: null });
    for (const wrong of ['9:00', '24:00', '09:60', '9am', 900, null]) {
      expect(settingsView(holding({ setAsideTime: wrong })).setAsideTime).toEqual({ value: '09:00', problem: 'It has to be a time of day as "HH:MM", in 24 hours, such as "09:00".' });
    }
  });

  it("take the file's set-aside choices, today's three unless told otherwise, and none of a list with one that does not read", () => {
    expect(settingsView(missing).setAside).toEqual({ value: ['tomorrow', 'in 1w', 'whenever'], problem: null });
    expect(settingsView(holding({ setAside: ['in 2h', 'next monday 09:00'] })).setAside).toEqual({ value: ['in 2h', 'next monday 09:00'], problem: null });
    expect(settingsView(holding({ setAside: [] })).setAside).toEqual({ value: [], problem: null });
    expect(settingsView(holding({ setAside: ['in 2h', 'nxt monday'] })).setAside).toEqual({
      value: ['tomorrow', 'in 1w', 'whenever'],
      problem: '"nxt monday" is not a choice the app reads: write "whenever", "in 30m", "in 2h", "in 3d 14:00", "in 1w", "tomorrow 09:00" or "next monday 09:00", a time only where a day is.',
    });
    expect(settingsView(holding({ setAside: 'tomorrow' })).setAside.problem).toBe('It has to be a list of choices, such as ["tomorrow", "in 1w", "whenever"].');
  });

  it('take laterTime, the name the time of day had before it was released, as no setting', () => {
    expect(settingsView(holding({ laterTime: '17:30' })).notes).toEqual(['settings.json: "laterTime" is not a setting the app has.']);
  });

  it('write a list of choices only when it differs from the one in force, item by item', () => {
    const view = settingsView(holding({ setAside: ['in 2h', 'whenever'] }));
    expect(fileChanges(view, { setAside: ['in 2h', 'whenever'] })).toEqual([]);
    expect(fileChanges(view, { setAside: ['whenever', 'in 2h'] })).toEqual([{ key: 'setAside', value: ['whenever', 'in 2h'] }]);
    expect(fileChanges(settingsView(missing), { setAside: ['tomorrow', 'in 1w', 'whenever'] })).toEqual([]);
  });

  it("take a choice of the file for a tab's button, stop then close unless told otherwise, and leave out one that is no choice", () => {
    expect(settingsView(missing).leaveButton.value).toBe('stop-close');
    for (const choice of ['stop-close', 'stop-finish', 'close', 'finish', 'none']) {
      expect(settingsView(holding({ leaveButton: choice })).leaveButton).toEqual({ value: choice, problem: null });
    }
    // The values before the act was called Finished are not read: nothing released had them (decided 2026-11-05).
    for (const wrong of ['stop', 'close-finish', 'stop-archive', 'archive', true, null]) {
      expect(settingsView(holding({ leaveButton: wrong })).leaveButton).toEqual({ value: 'stop-close', problem: 'It has to be one of "stop-close", "stop-finish", "close", "finish", "none".' });
    }
  });

  it('take a choice of the file for what Undo does with a running tab, starting claude again unless told otherwise, and leave out one that is no choice', () => {
    expect(settingsView(missing).undoRunning.value).toBe('start');
    expect(settingsView(holding({ undoRunning: 'cold' })).undoRunning).toEqual({ value: 'cold', problem: null });
    for (const wrong of ['resume', true, null]) {
      expect(settingsView(holding({ undoRunning: wrong })).undoRunning).toEqual({ value: 'start', problem: 'It has to be one of "start", "cold".' });
    }
  });

  it('take a choice of the file for what a menu does with what cannot be done now, leaving it out unless told otherwise, and leave out one that is no choice', () => {
    expect(settingsView(missing).unavailableItems.value).toBe('hide');
    expect(settingsView(holding({ unavailableItems: 'dim' })).unavailableItems).toEqual({ value: 'dim', problem: null });
    for (const wrong of ['grey', false, null]) {
      expect(settingsView(holding({ unavailableItems: wrong })).unavailableItems).toEqual({ value: 'hide', problem: 'It has to be one of "hide", "dim".' });
    }
  });

  it('take a choice of the file for what setting a running session aside does, stopping claude and closing the tab unless told otherwise, and leave out one that is no choice', () => {
    expect(settingsView(missing).setAsideRunning.value).toBe('stop-close');
    for (const choice of ['stop-close', 'stop', 'keep']) {
      expect(settingsView(holding({ setAsideRunning: choice })).setAsideRunning).toEqual({ value: choice, problem: null });
    }
    for (const wrong of ['close', 'pause', true, null]) {
      expect(settingsView(holding({ setAsideRunning: wrong })).setAsideRunning).toEqual({ value: 'stop-close', problem: 'It has to be one of "stop-close", "stop", "keep".' });
    }
  });

  it('take a choice of the file for news on a set-aside session, showing it unless told otherwise, and leave out one that is no choice', () => {
    expect(settingsView(missing).setAsideNews.value).toBe('show');
    for (const choice of ['show', 'wait']) {
      expect(settingsView(holding({ setAsideNews: choice })).setAsideNews).toEqual({ value: choice, problem: null });
    }
    for (const wrong of ['mute', 'all', true, null]) {
      expect(settingsView(holding({ setAsideNews: wrong })).setAsideNews).toEqual({ value: 'show', problem: 'It has to be one of "show", "wait".' });
    }
  });

  it('take a choice of the file for the sessions running at quit, and leave out one that is no choice', () => {
    expect(settingsView(holding({ runningSessionsAtLaunch: 'start' })).runningSessionsAtLaunch).toEqual({ value: 'start', problem: null });
    for (const wrong of ['resume', true, 1, null]) {
      const view = settingsView(holding({ runningSessionsAtLaunch: wrong }));
      expect(view.runningSessionsAtLaunch).toEqual({ value: 'cold', problem: 'It has to be one of "start", "cold".' });
    }
  });

  // The choices from while the setting also said whether they were marked, which a file written then holds; marking is the type's now (decided 2026-11-06).
  it('read "mark", "pause" and "leave" for the sessions running at quit as "cold", and leave the file as it is on a save that keeps it', () => {
    for (const older of ['mark', 'pause', 'leave']) {
      const view = settingsView(holding({ runningSessionsAtLaunch: older }));
      expect(view.runningSessionsAtLaunch).toEqual({ value: 'cold', problem: null });
      expect(fileChanges(view, { runningSessionsAtLaunch: 'cold' })).toEqual([]);
    }
  });


  it('name the setting it replaced as one the app does not have, rather than reading it', () => {
    expect(settingsView(holding({ resumeRunningSessionsOnStartup: false })).notes).toEqual(['settings.json: "resumeRunningSessionsOnStartup" is not a setting the app has.']);
  });

  it('take the file’s value over the default', () => {
    expect(settingsView(holding({ launchFlags: '--mine' })).launchFlags).toEqual({ value: '--mine', problem: null });
  });

  it('leave out a value the file gives that the setting may not hold, and say why', () => {
    const view = settingsView(holding({ launchFlags: '--session-id x' }));
    expect(view.launchFlags).toEqual({ value: '', problem: "--session-id can't be set here — claude-ui gives each session its own id, and claude refuses an id twice." });
    expect(settingsView(holding({ launchFlags: 42 })).launchFlags.problem).toBe('It has to be text: the flags as you would type them.');
  });

  it('name a key that is no setting once, as no setting, however often the file names it', () => {
    const view = settingsView({ ...holding({ foo: 2 }), duplicates: ['foo'] });
    expect(view.notes).toEqual(['settings.json: "foo" is not a setting the app has.']);
  });

  it('name a setting the file names more than once as a note, the last one read', () => {
    const view = settingsView({ ...holding({ askBeforeFinishingParent: false }), duplicates: ['askBeforeFinishingParent'] });
    expect(view.askBeforeFinishingParent.value).toBe(false);
    expect(view.notes).toEqual(['settings.json names "askBeforeFinishingParent" more than once: the last is the one read, and Settings refuses a save that would change it until only one is left.']);
    expect(view.file.duplicates).toEqual(['askBeforeFinishingParent']);
  });

  it('name a setting the app does not have, and a file that holds no object, as notes', () => {
    expect(settingsView(holding({ lanchFlags: '--x' })).notes).toEqual(['settings.json: "lanchFlags" is not a setting the app has.']);
    expect(settingsView(holding([1, 2])).notes).toEqual(['settings.json has to hold one object, { … }, so none of it is used.']);
    expect(settingsView(holding(null)).notes).toEqual(['settings.json has to hold one object, { … }, so none of it is used.']);
  });

  it('keep the last good read of a file that does not parse in force, and say so', () => {
    const broken: SettingsFileRead = { name: 'settings.json', status: 'unparsable', error: 'expected a comma at line 3, column 3', json: { launchFlags: '--before' } };
    const view = settingsView(broken);
    expect(view.launchFlags.value).toBe('--before');
    expect(view.notes).toEqual(['settings.json does not parse: expected a comma at line 3, column 3. The settings it last read stay in force.']);
    expect(view.file).toEqual({ name: 'settings.json', status: 'unparsable', error: 'expected a comma at line 3, column 3', duplicates: [] });
  });

  it('use none of a file that has never parsed', () => {
    const broken: SettingsFileRead = { name: 'settings.json', status: 'unparsable', error: 'expected a value at the end of the file', json: null };
    expect(settingsView(broken).notes).toEqual(['settings.json does not parse: expected a value at the end of the file. None of its settings are used until it does.']);
  });

  it('carry the number of the read that made them, 0 for one made otherwise', () => {
    expect(settingsView(missing).read).toBe(0);
    expect(settingsView(missing, 7).read).toBe(7);
  });
});

describe('what a save writes into the file', () => {
  it('writes a value that differs from the one in force', () => {
    expect(fileChanges(settingsView(holding({ launchFlags: '--mine' })), { launchFlags: '--other' })).toEqual([{ key: 'launchFlags', value: '--other' }]);
    expect(fileChanges(settingsView(missing), { askBeforeFinishingParent: false })).toEqual([{ key: 'askBeforeFinishingParent', value: false }]);
  });

  it('writes the default over another value the file holds, so the line stays', () => {
    expect(fileChanges(settingsView(holding({ askBeforeFinishingParent: false })), { askBeforeFinishingParent: true })).toEqual([{ key: 'askBeforeFinishingParent', value: true }]);
  });

  it('writes nothing for a value already in force, from the file or the default, so no key only repeats the default', () => {
    expect(fileChanges(settingsView(holding({ launchFlags: '--mine' })), { launchFlags: '--mine', runningSessionsAtLaunch: 'cold', askBeforeFinishingParent: true })).toEqual([]);
    expect(fileChanges(settingsView(missing), {})).toEqual([]);
  });

  it('writes over a value the file gives that is not used, even with the default, so the file holds one that is', () => {
    expect(fileChanges(settingsView(holding({ launchFlags: '--session-id x' })), { launchFlags: '' })).toEqual([{ key: 'launchFlags', value: '' }]);
  });

  it('is refused when it would write a setting the file names more than once, and not for one it leaves as it is', () => {
    const view = settingsView({ ...holding({ askBeforeFinishingParent: false, launchFlags: '--mine' }), duplicates: ['askBeforeFinishingParent', 'launchFlags'] });
    expect(saveRefusal(view, { askBeforeFinishingParent: true, launchFlags: '--other' })).toBe('settings.json names "launchFlags" and "askBeforeFinishingParent" more than once, so nothing was saved: leave one of each, then save again.');
    expect(saveRefusal(view, { askBeforeFinishingParent: false, launchFlags: '--mine', runningSessionsAtLaunch: 'start' })).toBeNull();
  });

  it('is refused for a value the setting may not hold', () => {
    expect(settingProblem('launchFlags', '--allowedTools Grep')).toBeNull();
    expect(settingProblem('launchFlags', '--resume x')).toBe("--resume can't be set here — claude-ui decides which session a tab resumes.");
    expect(settingProblem('launchFlags', 7)).toBe('It has to be text: the flags as you would type them.');
  });
});

describe('the strength order', () => {
  const mine = ['waiting', 'back-to-work', 'busy', 'background', 'needs-you', 'ready', 'closed'];

  it("is the file's where it reads, checked against the categories where they are given", () => {
    expect(settingsView(holding({ strength: mine }), 0, ticketsNeedsYou()).strength).toEqual({ value: mine, problem: null });
    expect(settingsView(holding({ strength: mine }), 0).strength).toEqual({ value: mine, problem: null });
  });

  it('keeps the default, the whole list unused, for a list with a mistake, saying why', () => {
    expect(settingsView(holding({ strength: ['waiting'] }), 0, ticketsNeedsYou()).strength).toEqual({
      value: ['waiting', 'busy', 'background', 'needs-you', 'ready', 'closed'],
      problem: 'It has to name "busy", "background", "ready", "closed", "needs-you" too: every status and "needs-you" once.',
    });
  });

  it('names an entry no category in force has on its own, the rest of the list used, so a category of a plugin switched off costs no other place', () => {
    const naming = ['waiting', 'ticket-triage', ...mine.slice(1)];
    const view = settingsView(holding({ strength: naming }), 0, ticketsNeedsYou());
    expect(view.strength).toEqual({ value: naming, problem: null });
    expect(view.idProblems.strength).toEqual(['"ticket-triage" is no needs-you category in force, so it places nothing until one has that id']);
  });
});

describe('the looks', () => {
  const mine = { 'finish-up': { colour: 'green' }, [DONE]: { mark: 'check' } };

  it("are the file's where they read, checked against the categories and types where they are given", () => {
    expect(settingsView(holding({ looks: mine }), 0, ticketsNeedsYou()).looks).toEqual({ value: mine, problem: null });
    expect(settingsView(holding({ looks: { 'ticket.dnoe': { colour: 'green' } } }), 0).looks.problem).toBeNull();
  });

  it('name an id nothing in force has on its own, the other looks used, so a type of a plugin switched off costs no other look', () => {
    const looks = { ...mine, 'ticket.dnoe': { colour: 'green' }, reminders: { looksLike: 'ticket.gone' } };
    const view = settingsView(holding({ looks }), 0, ticketsNeedsYou());
    expect(view.looks).toEqual({ value: looks, problem: null });
    expect(view.idProblems.looks).toEqual([
      '"ticket.dnoe" is neither a status, "needs-you", a category nor a type in force, so its look is not used until one has that id',
      '"reminders" looks like "ticket.gone", which is neither a status, "needs-you", a category nor a type in force, so it takes the rest from "needs-you" until one has that id',
    ]);
  });

  it('keep the default, every look unused, for looks with a mistake, saying why', () => {
    expect(settingsView(holding({ looks: { ...mine, 'your-turn': { colour: 'green' } } }), 0, ticketsNeedsYou()).looks).toEqual({
      value: {},
      problem: '"your-turn" has no look of its own: Your turn\'s types are drawn as "waiting" and "ready".',
    });
    expect(settingsView(holding({ looks: { ready: { colour: 'orange' } } })).looks.problem).toBe(
      '"ready": "colour" has to be one of "rosewater", "flamingo", "pink", "mauve", "red", "maroon", "peach", "yellow", "green", "teal", "sky", "sapphire", "blue", "lavender", "muted", or "#rrggbb".',
    );
  });
});

describe('needsYou', () => {
  const bundled = ticketsNeedsYou();
  const typeOf = (view: ReturnType<typeof settingsView>, id: string) => view.needsYouRegistry?.types.find((type) => type.id === id);

  it('is nothing changed without the file, the categories and types in force the ones the app ships', () => {
    const view = settingsView(missing, 0, bundled);
    expect(view.needsYou).toEqual({ value: {}, problem: null });
    expect(view.needsYouRegistry).toEqual(bundled);
  });

  it('switches off and changes what the app ships by id, the rest as it ships', () => {
    const view = settingsView(holding({ needsYou: { [DONE]: { enabled: false }, [REVIEW]: { roles: ['owner', 'watcher'] } } }), 0, bundled);
    expect(view.needsYou.problem).toBeNull();
    expect(typeOf(view, DONE)?.enabled).toBe(false);
    expect(typeOf(view, REVIEW)?.roles).toEqual(['owner', 'watcher']);
    expect(typeOf(view, DROPPED)).toEqual(bundled.types.find((type) => type.id === DROPPED));
  });

  it('leaves out each entry with a mistake, saying why, and uses the others', () => {
    const needsYou = { [DONE]: { enabled: false }, [`${TICKETS}/ticket.don`]: { enabled: false }, [BLOCKED]: { when: `${TICKETS}/ticket.state:sideways` }, [DROPPED]: { roles: ['boss'] } };
    const view = settingsView(holding({ needsYou }), 0, bundled);
    expect(view.needsYou).toEqual({ value: needsYou, problem: null });
    expect(view.idProblems.needsYou).toEqual([
      `"${TICKETS}/ticket.don": nothing the app ships has the id "${TICKETS}/ticket.don"`,
      `"${DROPPED}": "roles" names "boss", which is not one of "owner", "watcher"`,
      expect.stringMatching(new RegExp(`^"${BLOCKED.replaceAll('.', '\\.')}": "when" does not read: `)),
    ]);
    expect(typeOf(view, DONE)?.enabled).toBe(false);
    for (const id of [BLOCKED, DROPPED]) expect(typeOf(view, id)).toEqual(bundled.types.find((type) => type.id === id));
    expect(view.idChanges.needsYou).toEqual({ [DONE]: ['enabled'] });
  });

  it('has to be an object, checked so without what the app ships, as for a save, and leaves out on its own an entry that holds no object', () => {
    expect(settingProblem('needsYou', ['ticket.done'])).toBe('It has to be an object of ids, each an object of the fields it changes, such as { "<type id>": { "enabled": false } }.');
    expect(settingProblem('needsYou', { 'ticket.nothing': { enabled: false } })).toBeNull();
    expect(settingsView(holding({ needsYou: { 'ticket.nothing': { enabled: false } } })).needsYouRegistry).toBeNull();
    const view = settingsView(holding({ needsYou: { [DONE]: false, [DROPPED]: { enabled: false } } }), 0, bundled);
    expect(view.needsYou.problem).toBeNull();
    expect(view.idProblems.needsYou).toEqual([`"${DONE}": holds no object`]);
    expect(typeOf(view, DROPPED)?.enabled).toBe(false);
  });

  it('is what the strength order and the looks are checked against: a category it moves or switches off is still one', () => {
    const view = settingsView(holding({ needsYou: { 'finish-up': { enabled: false } }, strength: ['waiting', 'finish-up', 'busy', 'background', 'needs-you', 'ready', 'closed'] }), 0, bundled);
    expect(view.strength.problem).toBeNull();
    expect(view.needsYouRegistry?.categories.find((category) => category.id === 'finish-up')?.enabled).toBe(false);
  });
});

describe('sameValue', () => {
  it('compares a list item by item and an object key by key, in any order, so a save of an object setting as it stands writes nothing', () => {
    expect(sameValue({ 'acme/app': 2, 'acme/web': 1 }, { 'acme/web': 1, 'acme/app': 2 })).toBe(true);
    expect(sameValue({ 'ticket.done': { enabled: false } }, { 'ticket.done': { enabled: true } })).toBe(false);
    expect(sameValue({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(sameValue(['in 2h', 'whenever'], ['whenever', 'in 2h'])).toBe(false);
    const view = settingsView(holding({ plugins: { 'acme/tracker': { enabled: false } }, looks: { ready: { colour: 'teal' } } }));
    expect(fileChanges(view, { plugins: { 'acme/tracker': { enabled: false } }, looks: { ready: { colour: 'teal' } } })).toEqual([]);
    expect(fileChanges(view, { plugins: {} })).toEqual([{ key: 'plugins', value: {} }]);
  });
});

describe('changedSettings', () => {
  it('lists nothing without the file, nor for a file the starter wrote with every default', () => {
    expect(changedSettings(settingsView(missing))).toEqual([]);
    expect(changedSettings(settingsView(holding({ launchFlags: '', setAside: ['tomorrow', 'in 1w', 'whenever'], looks: {}, plugins: {} })))).toEqual([]);
  });

  it('lists each setting that differs from the default with that default, a value read as the default not among them', () => {
    expect(changedSettings(settingsView(holding({ locale: 'nl-NL', leaveButton: 'none', runningSessionsAtLaunch: 'pause', plugins: { 'acme/tracker': { enabled: false } } })))).toEqual([
      { key: 'leaveButton', id: null, value: 'none', fallback: 'stop-close', problem: null },
      { key: 'locale', id: null, value: 'nl-NL', fallback: '', problem: null },
      { key: 'plugins', id: null, value: { 'acme/tracker': { enabled: false } }, fallback: {}, problem: null },
    ]);
  });

  it('lists a value the file gives that is not used, with why, the default in force', () => {
    expect(changedSettings(settingsView(holding({ leaveButton: 'sideways' })))).toEqual([{ key: 'leaveButton', id: null, value: 'stop-close', fallback: 'stop-close', problem: 'It has to be one of "stop-close", "stop-finish", "close", "finish", "none".' }]);
  });

  it('lists needsYou once per id it changes', () => {
    expect(changedSettings(settingsView(holding({ needsYou: { [DONE]: { enabled: false }, [REVIEW]: { roles: ['owner', 'watcher'] } } }), 0, ticketsNeedsYou()))).toEqual([
      { key: 'needsYou', id: DONE, value: { enabled: false }, fallback: null, problem: null },
      { key: 'needsYou', id: REVIEW, value: { roles: ['owner', 'watcher'] }, fallback: null, problem: null },
    ]);
  });

  it('leaves out an id needsYou names to no effect, and an entry Reset emptied', () => {
    const view = settingsView(holding({ needsYou: { [DONE]: {}, [DROPPED]: { enabled: true }, [REVIEW]: { roles: ['owner'], label: 'Ready' } } }), 0, ticketsNeedsYou());
    expect(view.idChanges.needsYou).toEqual({ [REVIEW]: ['label'] });
    expect(changedSettings(view).map((row) => row.id)).toEqual([REVIEW]);
  });
});

describe('views', () => {
  /** A plugin's views: one flat, and one in two sections. */
  const lists = pluginViewFiles('acme/lists', {
    files: [
      { name: 'views/flat.jsonc', json: { id: 'flat', name: 'Flat', query: '-is:finished', groupBy: 'none', sort: 'activity' } },
      {
        name: 'views/split.jsonc',
        json: { id: 'split', name: 'Split', query: '-is:finished', sections: [{ id: 'ready', name: 'Ready to finish', query: 'is:ready-to-finish', sort: 'activity', lines: 'state' }, { id: 'untouched', name: 'Untouched 30+ days', query: 'active:<today-30d', sort: 'activity-oldest', lines: 'time' }] },
      },
    ],
    unread: [],
  });
  const read = (views: unknown): ReturnType<typeof settingsView> => settingsView(holding({ views }), 0, ticketsNeedsYou(), appViews(), { files: [], unread: [] }, { ...NO_PLUGINS, views: lists });
  const unchanged = read({});

  it('are the views the app and the plugins ship with what the file changes of them applied by id, its sections by theirs', () => {
    const view = read({ 'acme/lists/split': { sections: { untouched: { name: 'Untouched 14+ days', query: 'active:<today-14d' } } }, everything: { name: 'All' } });
    expect(view.views.problem).toBeNull();
    const split = view.viewsInForce?.find((one) => one.id === 'acme/lists/split');
    expect(split?.sections?.map((section) => [section.name, section.query])).toEqual([
      ['Ready to finish', 'is:ready-to-finish'],
      ['Untouched 14+ days', 'active:<today-14d'],
    ]);
    expect(view.viewsInForce?.find((one) => one.id === 'everything')?.name).toBe('All');
  });

  it('leave out each entry with a mistake, its view as shipped, saying why, and use the others', () => {
    const view = read({ everything: { name: 'All' }, 'acme/lists/flat': { query: 'is:pin' }, 'acme/lists/split': { name: 'Look back', sections: { nope: { name: 'Nope' } } } });
    expect(view.views.problem).toBeNull();
    expect(view.idProblems.views).toEqual([expect.stringMatching(/^"acme\/lists\/split": section "nope": /), expect.stringMatching(/^"acme\/lists\/flat": "query" does not read: /)]);
    expect(view.viewsInForce?.find((one) => one.id === 'everything')?.name).toBe('All');
    for (const id of ['acme/lists/flat', 'acme/lists/split']) expect(view.viewsInForce?.find((one) => one.id === id)).toEqual(unchanged.viewsInForce?.find((one) => one.id === id));
    expect(changedSettings(view).filter((row) => row.key === 'views').map((row) => row.id)).toEqual(['everything']);
  });

  it('list each id changed once, leaving out one named to no effect, a section too', () => {
    const view = read({ 'acme/lists/flat': { name: 'Flat' }, 'acme/lists/split': { sections: { ready: { name: 'Ready to finish' }, untouched: { name: 'Untouched 14+ days' } } }, everything: {} });
    expect(view.idChanges.views).toEqual({ 'acme/lists/split': ['sections'] });
    expect(changedSettings(view).filter((row) => row.key === 'views').map((row) => row.id)).toEqual(['acme/lists/split']);
  });
});

describe('views of yours', () => {
  const mine = { id: 'pinned', name: 'Pinned', query: 'is:worktree', groupBy: 'none', sort: 'activity' };
  const read = (files: { name: string; json: unknown }[], unread: string[] = []): ReturnType<typeof settingsView> => settingsView(missing, 0, ticketsNeedsYou(), appViews(), { files, unread });

  it('come after the views the app ships, by id, and are listed as yours', () => {
    const view = read([{ name: 'pinned.jsonc', json: mine }]);
    expect(view.viewsInForce?.map((one) => one.id)).toEqual(['everything', 'pinned']);
    expect(view.yourViews).toEqual({ ids: ['pinned'], plugins: {}, problems: [] });
  });

  it('take the views a plugin in force lists after the app’s and yours, by ids its name leads, so one of yours with the same own id stands beside it, and name which plugin each comes from', () => {
    const plugin = pluginViewFiles('acme/tools', { files: [{ name: 'views/pinned.jsonc', json: mine }], unread: [] });
    const view = settingsView(missing, 0, ticketsNeedsYou(), appViews(), { files: [{ name: 'views/pinned.jsonc', json: mine }], unread: [] }, { ...NO_PLUGINS, views: plugin });
    expect(view.viewsInForce?.map((one) => one.id).slice(-2)).toEqual(['pinned', 'acme/tools/pinned']);
    expect(view.yourViews).toEqual({ ids: ['pinned', 'acme/tools/pinned'], plugins: { 'acme/tools/pinned': 'acme/tools' }, problems: [] });
  });

  it('of a plugin are changed by views in settings.json by their full id, field by field, as the app’s are, and an entry for one not in force is left out alone, saying why', () => {
    const plugin = pluginViewFiles('acme/tools', { files: [{ name: 'views/pinned.jsonc', json: mine }], unread: [] });
    const changes = { 'acme/tools/pinned': { name: 'Pins', query: 'is:worktree -is:finished' }, 'acme/gone/old': { name: 'Old' }, everything: { name: 'All' } };
    const view = settingsView(holding({ views: changes }), 0, ticketsNeedsYou(), appViews(), { files: [], unread: [] }, { ...NO_PLUGINS, views: plugin });
    const byId = (id: string) => view.viewsInForce?.find((one) => one.id === id);
    expect(byId('acme/tools/pinned')).toMatchObject({ name: 'Pins', query: 'is:worktree -is:finished', groupBy: 'none' });
    expect(byId('everything')?.name).toBe('All');
    expect(view.viewsInForce?.map((one) => one.id).at(-1)).toBe('acme/tools/pinned');
    expect(view.idChanges.views).toEqual({ 'acme/tools/pinned': ['name', 'query'], everything: ['name'] });
    expect(view.idProblems.views).toEqual(['"acme/gone/old": nothing the app ships has the id "acme/gone/old"']);
  });

  it('in the config folder’s views/ are not changed by views in settings.json, which names them as no view it can change', () => {
    const view = settingsView(holding({ views: { pinned: { name: 'Pins' } } }), 0, ticketsNeedsYou(), appViews(), { files: [{ name: 'views/pinned.jsonc', json: mine }], unread: [] });
    expect(view.viewsInForce?.find((one) => one.id === 'pinned')?.name).toBe('Pinned');
    expect(view.idProblems.views).toEqual(['"pinned": nothing the app ships has the id "pinned"']);
  });

  it('take a plugin’s views in the order its manifest lists them, the plugins by name, and the shipped plugins’ before the app’s own', () => {
    const view = (id: string): { id: string; name: string; query: string; groupBy: string; sort: string } => ({ ...mine, id, name: id });
    const files = (plugin: string, ids: string[]) => pluginViewFiles(plugin, { files: ids.map((id) => ({ name: `views/${id}.jsonc`, json: view(id) })), unread: [] }).files;
    const plugins = { files: [...files('acme/zz', ['zeta', 'alpha']), ...files('acme/aa', ['beta']), ...files('claude-ui/extra', ['last', 'first'])], unread: [] };
    const ids = settingsView(missing, 0, ticketsNeedsYou(), appViews(), { files: [], unread: [] }, { ...NO_PLUGINS, views: plugins }).viewsInForce?.map((one) => one.id);
    expect(ids).toEqual(['claude-ui/extra/last', 'claude-ui/extra/first', 'everything', 'acme/aa/beta', 'acme/zz/zeta', 'acme/zz/alpha']);
  });

  it('name a plugin’s view file by its path in the config folder, one whose id cannot follow the plugin’s name among them', () => {
    const plugin = pluginViewFiles('acme/tools', { files: [{ name: 'wrong.jsonc', json: { ...mine, query: 'is:pin' } }, { name: 'odd.jsonc', json: { ...mine, id: 'Odd One' } }], unread: ['gone.jsonc: it is not there'] });
    const view = settingsView(missing, 0, ticketsNeedsYou(), appViews(), { files: [], unread: [] }, { ...NO_PLUGINS, views: plugin });
    expect(view.yourViews.ids).toEqual([]);
    expect(view.yourViews.problems).toEqual([
      'plugins/acme/tools/gone.jsonc: it is not there',
      expect.stringMatching(/^plugins\/acme\/tools\/odd\.jsonc: "id" "Odd One" is not lowercase letters/),
      expect.stringMatching(/^plugins\/acme\/tools\/wrong\.jsonc: "query" does not read: /),
    ]);
  });

  it('leave out a file with a mistake, one that does not parse, and one with an id the app ships, each named', () => {
    const view = read(
      [
        { name: 'pinned.jsonc', json: mine },
        { name: 'wrong.jsonc', json: { ...mine, id: 'wrong', query: 'is:pin' } },
        { name: 'everything.jsonc', json: { ...mine, id: 'everything' } },
      ],
      ['broken.jsonc: missing a closing brace'],
    );
    expect(view.viewsInForce?.filter((one) => !appViews().some((shipped) => shipped.id === one.id)).map((one) => one.id)).toEqual(['pinned']);
    expect(view.yourViews.ids).toEqual(['pinned']);
    expect(view.yourViews.problems).toEqual([
      'broken.jsonc: missing a closing brace',
      expect.stringMatching(/^wrong\.jsonc: "query" does not read: /),
      'everything.jsonc: the app ships a view with the id "everything"; change that one with "views" in settings.json instead',
    ]);
  });
});

describe('fileEdits', () => {
  it('edits an object setting entry by entry, so the entries left alone keep their text, and any other setting whole', () => {
    const view = settingsView(holding({ needsYou: { [DONE]: { enabled: false }, [DROPPED]: { enabled: false } }, locale: 'nl-NL' }), 0, ticketsNeedsYou());
    expect(fileEdits(view, { needsYou: { [DONE]: {}, [DROPPED]: { enabled: false } }, locale: 'en-GB' })).toEqual([
      { path: ['locale'], value: 'en-GB' },
      { path: ['needsYou', DONE], value: {} },
    ]);
  });

  it('writes a setting whole when the file’s value is not used, since there are no entries of it to keep', () => {
    const view = settingsView(holding({ plugins: { 'acme/tracker': false } }));
    expect(fileEdits(view, { plugins: {} })).toEqual([{ path: ['plugins'], value: {} }]);
  });
});
