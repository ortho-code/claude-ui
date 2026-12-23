/** The tab a project switch selects cold where no session of the project runs, a plugin's to answer (`app.terminalArea.returnTo`). */

/** The answer a plugin gave for the cold session a project switch selects, `app.terminalArea.returnTo`; one at a time. */
let returnToAnswer: ((project: string) => string | null) | null = null;

/** Take `answer` as the one a project switch asks; answers the call that gives it back. */
export function answerReturnTo(answer: (project: string) => string | null): () => void {
  returnToAnswer = answer;
  return () => {
    if (returnToAnswer === answer) returnToAnswer = null;
  };
}

/** The session project `root` returns to, as a plugin answers it; null where none answers. */
export function returnToOf(root: string): string | null {
  return returnToAnswer?.(root) ?? null;
}
