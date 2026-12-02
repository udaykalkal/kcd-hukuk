/** The line under the step bar when a step cannot be set from it; nothing when it can. */
export function asamaNotu(g: { kapali: boolean; alanVar: boolean; neden: string }): string | undefined {
  if (g.kapali) return ["Dosya kapandı", g.neden].filter(Boolean).join(" · ");
  return g.alanVar ? undefined : "Bu dosyanın aşaması burada değiştirilemiyor.";
}
