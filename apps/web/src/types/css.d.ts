// Plain stylesheets imported for their side effect (app/layout.tsx). TypeScript 7 checks such imports by default
// (noUncheckedSideEffectImports) and finds no declaration for a .css file without this.
declare module "*.css";
