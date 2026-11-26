import type { OturumKaynagi } from "./oturum";

/**
 * Which source the page opens with. The branch on the build mode is folded away in the published build, so the fake
 * office is not in `dist/` (checked by `araclar/boyut.mjs`).
 */
export async function sayfaKaynagi(): Promise<OturumKaynagi> {
  if (import.meta.env.MODE === "sahte") {
    const { sahteKaynakHazir } = await import("./sahteKaynak");
    return sahteKaynakHazir(location.search);
  }
  const { uretimKaynagi } = await import("./uretim");
  return uretimKaynagi();
}
