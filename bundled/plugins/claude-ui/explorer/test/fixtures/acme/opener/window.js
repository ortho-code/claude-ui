// A stand-in opener of files, in place of the Editor in the Explorer's checks: it writes down each file it is asked to open, says it shows that file, and shows another when a check tells it to, as an opener stepping through a list would.
export function activate(app) {
  const page = globalThis;
  const opened = [];
  page.__opened = opened;
  app.openers.register('file', (file) => {
    opened.push(file);
    app.openers.setShown({ path: file.path, root: file.diff ? file.diff.root : null });
  });
  page.__showing = (path, root) => app.openers.setShown(path === null ? null : { path, root });
}
