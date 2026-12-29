# acme/todo

A sample plugin on the plugin kit: a todo list whose items each name a session.
It is what the packed kit is tried with in a folder outside the repository, and a start for a plugin of your own with a links script, window code and main code.

- `main.ts`, its main code, keeps the list in a file in the plugin's data folder.
- `links.ts`, its links script, links each session to its item.
- `window.ts`, its window code, adds **Add to your todo list…** to a session's menu, and marks a session with an item; a press on the mark opens the item's page, and **Copy todo item** copies it; `marks.css`, built into `window.css`, colours the mark.
- `todo.ts` holds what the three share.

`npm run check` type-checks it, builds it, and runs its unit tests and its window checks, which need a browser: `npx playwright install --only-shell chromium`.
The app names a plugin after its two folders, so it is developed in a folder `acme/todo/` as well.
