/**
 * KaTeX macros shared by server-rendered MDX math, the <Step> component and client-side <Tex>.
 * Colour macros wrap their argument in a CSS class so the colour follows the active theme
 * (see src/styles/theme.css and docs/STYLE_GUIDE.md §4). Typography macros set the bold of
 * vectors and matrices, dimension labels, equation numbers and brace notes (STYLE_GUIDE §3).
 */
export const colourMacros: Record<string, string> = {
  '\\Ret': '\\htmlClass{c-return}{#1}',
  '\\Rf': '\\htmlClass{c-rf}{#1}',
  '\\Factor': '\\htmlClass{c-factor}{#1}',
  '\\SDF': '\\htmlClass{c-sdf}{#1}',
  '\\Signal': '\\htmlClass{c-signal}{#1}',
  '\\Data': '\\htmlClass{c-data}{#1}',
  '\\Model': '\\htmlClass{c-model}{#1}',
  '\\Err': '\\htmlClass{c-error}{#1}',
  '\\Prob': '\\htmlClass{c-prob}{#1}',
};

export const typographyMacros: Record<string, string> = {
  // Bold italic for Latin and Greek alike (\mathbf cannot bold Greek letters).
  '\\vv': '\\boldsymbol{#1}',
  '\\mm': '\\boldsymbol{#1}',
  // A dimension written under a symbol: \dims{\mm{X}}{T \times K}.
  '\\dims': '\\underset{\\htmlClass{dims}{#2}}{#1}',
  // Equation number with an anchor: \eqtag{3.4} shows (3.4), and [(3.4)](#eq3.4) links to it.
  '\\eqtag': '\\tag{\\htmlId{eq#1}{#1}}',
  // A brace with a short label in words; wrap it in a colour macro to colour brace and label together.
  '\\undernote': '\\underbrace{#1}_{\\text{#2}}',
  '\\overnote': '\\overbrace{#1}^{\\text{#2}}',
};

export const katexMacros: Record<string, string> = { ...colourMacros, ...typographyMacros };

export const katexOptions = {
  macros: katexMacros,
  trust: (ctx: { command: string }) => ctx.command === '\\htmlClass' || ctx.command === '\\htmlId',
  strict: 'ignore' as const,
  throwOnError: false,
};
