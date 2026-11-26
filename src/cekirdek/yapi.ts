/**
 * True only in the fake build (`vite build --mode sahte`) and in the tests. The published page is built with
 * `MODE=production`: Vite replaces `import.meta.env.MODE` there, so every branch behind this switch is folded away and the
 * code in it is not in `dist/` (checked by `araclar/boyut.mjs`; security audit M-07). A constant, not a function: the
 * bundler only folds a constant. Tests that need the production value stub the mode and load the module again.
 */
export const SAHTE_YAPI: boolean = import.meta.env.MODE === "sahte" || import.meta.env.MODE === "test";
