// A plugin that marks a session for a plugin's checks to see among a row's marks: on every session with a part `{ "text": … }`, on its row and a panel's row, its tooltip the text, and a line `Mark: <text>` in its row's tooltip.

export function activate(app) {
  app.marks.register({
    id: 'mark',
    icon: 'note',
    of: (session, { surface }) => {
      const part = app.sessionData.get(session.id);
      if (part === undefined) return null;
      return { mark: surface === 'tab' ? null : { tooltip: part.text }, tooltipLine: `Mark: ${part.text}` };
    },
  });
  return null;
}
