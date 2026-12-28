/* global window, document -- a plugin's window code runs in the window, where both are given */
// A plugin with window code only, loaded as the window starts, that draws a strip of its own of the sessions held in the terminal area, with what a tab bar draws a tab with, read through the window API alone: each entry its session's dot, its marks, its title, its project's name and the group it is drawn in, and the strip what the strongest of them that asks for you is.
// It draws into `#acme-strip`, at the end of the page, and again whenever what it reads may have changed.

export function activate(app) {
  const strip = document.createElement('div');
  strip.id = 'acme-strip';
  document.body.append(strip);
  /** Each entry's parts by session id, built once, so a press on a dot survives a draw. */
  const entries = new Map();
  const entryOf = (id) => {
    if (!entries.has(id)) {
      const el = document.createElement('div');
      el.className = 'acme-strip-entry';
      const dot = document.createElement('span');
      const marks = document.createElement('span');
      marks.className = 'acme-strip-marks';
      const label = document.createElement('span');
      label.className = 'acme-strip-label';
      el.append(dot, marks, label);
      entries.set(id, { el, marks, label, drawDot: app.look.sessionDot(dot, () => id) });
    }
    return entries.get(id);
  };
  const draw = () => {
    const runs = app.terminalArea.runs();
    const drawn = runs.map((run) => {
      const info = app.sessions.byId(run.id);
      const entry = entryOf(run.id);
      entry.el.dataset.id = run.id;
      entry.el.dataset.cold = String(run.cold);
      entry.el.dataset.status = String(info?.status ?? null);
      entry.el.dataset.read = String(info?.read ?? false);
      entry.el.dataset.project = info?.projectName ?? '';
      entry.el.dataset.projectGone = String(app.projects.gone(info?.repoRoot ?? ''));
      entry.el.dataset.group = String(app.structure.groupOf(run.id));
      entry.el.dataset.siblings = String(info?.siblings ?? 0);
      entry.el.dataset.worktree = info?.worktree ? info.worktree.tooltip : '';
      entry.el.dataset.notLeft = String(run.notLeft);
      entry.label.textContent = info?.title ?? run.id;
      entry.drawDot(run.id);
      entry.marks.hidden = !app.look.sessionMarks(entry.marks, run.id, 'tab');
      return entry.el;
    });
    strip.replaceChildren(...drawn);
    const asking = app.sessions.asking(runs.map((run) => run.id));
    strip.dataset.asking = asking ? `${asking.nudge}: ${asking.words}` : '';
    strip.dataset.projects = app.projects.order().map((root) => app.projects.name(root)).join(', ');
    strip.dataset.onShow = String(app.projects.shown());
    strip.dataset.groups = app.projects
      .order()
      .flatMap((root) => app.structure.groups(root).map((group) => group.name))
      .join(', ');
  };
  app.terminalArea.watch(draw);
  app.sessions.watch(['statuses', 'sessions', 'marks'], draw);
  app.projects.watch(draw);
  app.structure.watch(draw);
  draw();
  // Asked for by a check, as `window.acmeStripBar` before the window loads: a bar of its own in the terminal area's strip, in place of the app's, a tab per held session built with the app's tab.
  if (window.acmeStripBar) barOf(app);
  // Asked for by a check, as `window.acmeStripHold` before the window loads: sessions the plugin holds in the terminal area, cold, as a plugin's tabs would.
  if (window.acmeStripHold) app.terminalArea.hold(window.acmeStripHold);
  return null;
}

/** A bar of the plugin's own in the terminal area's strip: a tab per session held, its dot, its name, its menu and its button, which leaves as `window.acmeStripChoice` names it, by default as the setting's default, stop then close. */
function barOf(app) {
  const choice = window.acmeStripChoice ?? 'stop-close';
  const bar = document.createElement('div');
  bar.id = 'acme-bar';
  const edge = document.createElement('div');
  edge.id = 'acme-bar-edge';
  app.terminalArea.setBar({ el: bar, edge });
  const tabs = new Map();
  const tabOf = (id) => {
    if (!tabs.has(id)) {
      const els = app.look.tabBar.sessionTab({
        select: () => app.sessions.open(id),
        press: () => app.terminalArea.pressTabButton(id, choice),
        menu: () => app.sessions.menuItems(id, 'tab'),
        kebabLabel: 'Session options',
      });
      els.el.dataset.id = id;
      const dot = document.createElement('span');
      tabs.set(id, { els, dot, drawDot: app.look.sessionDot(dot, () => id) });
    }
    return tabs.get(id);
  };
  const draw = () => {
    const onShow = app.sessions.shown()?.id ?? null;
    bar.replaceChildren(
      ...app.terminalArea.runs().map((run) => {
        const { els, dot, drawDot } = tabOf(run.id);
        drawDot(run.id);
        const button = app.terminalArea.tabButton(run.id, choice);
        app.look.tabBar.drawSessionTab(els, { active: run.id === onShow, cold: run.cold, text: app.sessions.byId(run.id)?.title ?? run.id, tooltip: null, button: button && { mark: button.mark, tooltip: button.tooltip, disabled: button.disabled }, lead: [dot] });
        return els.el;
      }),
    );
  };
  app.terminalArea.watch(draw);
  app.sessions.watch(['statuses', 'sessions', 'shown'], draw);
  draw();
}
