import type { KeyboardEvent } from "react";

/**
 * True for an Enter that is meant as Enter. While a character is still being composed (a dead key, an input method, some
 * phone keyboards) Enter only finishes the character; Safari marks that last key with 229 and no flag.
 */
export const enterMi = (e: KeyboardEvent): boolean => e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229;
