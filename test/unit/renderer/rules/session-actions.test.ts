import { describe, expect, it } from 'vitest';
import { arrangedPlaces, emptyPlaces, namesMatchingNothing, placedBefore, type ActionPlaces, type ArrangedPlace } from '../../../../src/renderer/rules/session-actions';

/** Places holding an item per name given, each labelled by its name. */
function placesWith(names: Partial<Record<keyof ActionPlaces, string[]>>): ActionPlaces {
  const places = emptyPlaces();
  for (const [place, given] of Object.entries(names) as [keyof ActionPlaces, string[]][]) places[place] = given.map((name) => ({ name, item: { label: name } }));
  return places;
}

/** Each place as `id: names`, with `|` above a place that has a rule, so an arrangement reads in one line. */
const shape = (arranged: readonly ArrangedPlace[]): string[] => arranged.map((place) => `${place.rule ? '|' : ''}${place.id}: ${place.items.map((named) => named.name).join(' ')}`);

const places = placesWith({ open: ['open', 'fork'], linked: ['siblings', 'acme/tickets'], organise: ['pin', 'note'], copy: ['acme/ids/copy'], leave: ['stop', 'finish'] });

describe('a session’s actions as sessionActions reshapes them', () => {
  it('are in the app’s places, a rule above leave alone, without the setting', () => {
    expect(shape(arrangedPlaces(places, {}))).toEqual(['open: open fork', 'linked: siblings acme/tickets', 'organise: pin note', 'copy: acme/ids/copy', '|leave: stop finish']);
  });

  it('come in the order its places give, a place of the app’s it leaves out after them in the app’s order', () => {
    expect(shape(arrangedPlaces(places, { places: [{ id: 'leave' }, { id: 'organise' }] }))).toEqual(['|leave: stop finish', 'organise: pin note', 'open: open fork', 'linked: siblings acme/tickets', 'copy: acme/ids/copy']);
  });

  it('move an item a place names into it, in the order named, a place of yours among them', () => {
    expect(shape(arrangedPlaces(places, { places: [{ id: 'mine', items: ['note', 'fork'] }] }))).toEqual(['mine: note fork', 'open: open', 'linked: siblings acme/tickets', 'organise: pin', 'copy: acme/ids/copy', '|leave: stop finish']);
  });

  it('put a place’s own items no place names at its *, and after the items it names without one', () => {
    expect(shape(arrangedPlaces(places, { places: [{ id: 'organise', items: ['*', 'fork'] }, { id: 'leave', items: ['finish'] }] })).slice(0, 2)).toEqual(['organise: pin note fork', '|leave: finish stop']);
  });

  it('keep both items of one name, such as a kind whose id is an app item’s name, and move and hide them together', () => {
    const shared = placesWith({ open: ['open'], linked: ['scheduled', 'acme-scheduled'], leave: ['stop'] });
    shared.linked[1].name = 'scheduled';
    expect(shape(arrangedPlaces(shared, {}))).toEqual(['open: open', 'linked: scheduled scheduled', 'organise: ', 'copy: ', '|leave: stop']);
    expect(shape(arrangedPlaces(shared, { places: [{ id: 'mine', items: ['scheduled'] }] }))[0]).toBe('mine: scheduled scheduled');
    expect(shape(arrangedPlaces(shared, { hidden: ['scheduled'] }))[1]).toBe('linked: ');
  });

  it('give an item named in two places to the first', () => {
    expect(shape(arrangedPlaces(places, { places: [{ id: 'a', items: ['pin'] }, { id: 'b', items: ['pin', 'note'] }] })).slice(0, 2)).toEqual(['a: pin', 'b: note']);
  });

  it('leave out only what hidden names, wherever a place names it', () => {
    const arranged = arrangedPlaces(places, { places: [{ id: 'mine', items: ['pin'] }], hidden: ['pin', 'siblings'] });
    expect(shape(arranged)).toEqual(['mine: ', 'open: open fork', 'linked: acme/tickets', 'organise: note', 'copy: acme/ids/copy', '|leave: stop finish']);
  });

  it('keep an action the setting does not name, such as one a plugin installed later adds, in the place it declares', () => {
    const later = placesWith({ ...{ open: ['open', 'fork'], organise: ['pin', 'note', 'acme/later/flag'], leave: ['stop'] } });
    expect(shape(arrangedPlaces(later, { places: [{ id: 'organise', items: ['note'] }] }))).toEqual(['organise: note pin acme/later/flag', 'open: open fork', 'linked: ', 'copy: ', '|leave: stop']);
  });

  it('draw a rule above a place whose rule is true, and none above leave where its rule is false', () => {
    expect(shape(arrangedPlaces(places, { places: [{ id: 'copy', rule: true }, { id: 'leave', rule: false }] })).slice(0, 2)).toEqual(['|copy: acme/ids/copy', 'leave: stop finish']);
  });

  it('skip a name that matches no item, and the names it gives that match nothing are listed once each', () => {
    const setting = { places: [{ id: 'mine', items: ['acme/gone/x', 'fork', '*'] }], hidden: ['acme/gone/x', 'nothing'] };
    expect(shape(arrangedPlaces(places, setting))[0]).toBe('mine: fork');
    expect(namesMatchingNothing(setting, new Set(['fork', 'pin']))).toEqual(['acme/gone/x', 'nothing']);
  });
});

describe('placedBefore', () => {
  const named = (name: string, before?: string[]) => ({ name, ...(before === undefined ? {} : { before }) });
  const names = (items: readonly { name: string }[]): string[] => items.map((item) => item.name);

  it('moves an item to just before the first of its names that is there', () => {
    expect(names(placedBefore([named('a'), named('b'), named('c'), named('x', ['gone', 'b', 'a'])]))).toEqual(['a', 'x', 'b', 'c']);
  });

  it('leaves an item none of whose names is there where it was', () => {
    expect(names(placedBefore([named('a'), named('x', ['gone']), named('b')]))).toEqual(['a', 'x', 'b']);
  });

  it('places each against the order as the ones before it left it, so a later one can name one already moved', () => {
    expect(names(placedBefore([named('a'), named('m'), named('n', ['m']), named('s', ['n'])]))).toEqual(['a', 's', 'n', 'm']);
  });
});
