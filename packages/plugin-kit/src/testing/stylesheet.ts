/**
 * A PLUGIN'S STYLESHEET DRAWS ONLY IN TOKENS, the app's and its own, so a look of the app's reaches what it draws: no colour written out, and no font family but through a token.
 */

/** A colour written out in a declaration's value: a hex colour, or a colour function, in any case. */
const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/gi;

/** The values any property takes from elsewhere: the parent's, the property's start, or the browser's. */
const CSS_WIDE = ['inherit', 'initial', 'unset', 'revert'];

/** What in `css` draws outside the tokens, one sentence each, by its line; empty for a stylesheet that draws only in tokens. */
export function stylesheetProblems(css: string): string[] {
  const problems: string[] = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
  text.split('\n').forEach((line, at) => {
    // A declaration's value alone, so a selector's `#id` and a `url(#…)` are no colour.
    const value = /^\s*[-\w]+\s*:\s*([^;{]*)/.exec(line)?.[1]?.replace(/url\([^)]*\)/gi, '') ?? '';
    for (const colour of value.match(COLOUR) ?? []) problems.push(`line ${at + 1}: ${colour.endsWith('(') ? `${colour}…)` : colour} is a colour written out; draw with a token, the app's or one of the plugin's own.`);
    const family = /font-family\s*:\s*([^;]+)/.exec(line)?.[1]?.trim();
    // A CSS-wide keyword, such as inherit, takes the font from elsewhere rather than naming one.
    if (family !== undefined && !CSS_WIDE.includes(family) && !family.split(',').every((font) => font.trim().startsWith('var('))) problems.push(`line ${at + 1}: font-family ${family} is a font written out; draw with a token, such as var(--font-mono).`);
  });
  return problems;
}
