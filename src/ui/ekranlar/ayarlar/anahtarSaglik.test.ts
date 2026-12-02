import { describe, expect, it } from "vitest";
import type { Rol } from "../../../oturum/asistanModeller";
import type { AnahtarOzeti } from "../../../oturum/oturum";
import type { AnahtarSaglik } from "../../../oturum/oturum";
import { anahtarSagligi, hizmetRolleri, reddedilenRoller, saglikMetni } from "./anahtarSaglik";

const anahtar = (saglayici: string, saglik?: AnahtarSaglik | null): AnahtarOzeti => ({ id: saglayici, ad: "", saglayici, model: "", son4: "1234", tarih: "2026-11-24", ...(saglik !== undefined ? { saglik } : {}) });
const rol = (id: string, ...saglayicilar: string[]): Rol => ({ id, ad: id, varsayilanEfor: "low", adaylar: saglayicilar.map((s) => ({ saglayici: s as "groq", model: "m", ucretli: true })) });

describe("key health on the settings screen", () => {
  it("reads the relay's state, or null when it says nothing", () => {
    expect(anahtarSagligi(anahtar("groq", { durum: "reddedildi", zaman: "2026-11-24T10:30:00Z" }))?.durum).toBe("reddedildi");
    expect(anahtarSagligi(anahtar("groq"))).toBeNull();
    expect(anahtarSagligi(anahtar("groq", null))).toBeNull();
  });
  it("says the state in a short word and the time as 24.11.2026 13:30 (Istanbul)", () => {
    expect(saglikMetni({ durum: "calisiyor", zaman: "2026-11-24T10:30:00Z" })).toEqual({ ad: "Çalışıyor", ton: "yaprak", zaman: "24.11.2026 13:30" });
    expect(saglikMetni(null).ad).toBe("Henüz denenmedi");
    expect(saglikMetni({ durum: "limit_dolu", zaman: "" }).ad).toBe("Sınır doldu");
  });
  it("names the roles a key serves by its provider", () => {
    expect(hizmetRolleri(anahtar("groq"), [rol("a", "groq"), rol("b", "openai"), rol("c", "openai", "groq")]).map((r) => r.id)).toEqual(["a", "c"]);
  });
  it("lists a role only when every key it could use is refused", () => {
    const red: AnahtarSaglik = { durum: "reddedildi", zaman: "" };
    const iyi: AnahtarSaglik = { durum: "calisiyor", zaman: "" };
    expect(reddedilenRoller([rol("a", "groq")], [anahtar("groq", red)]).map((r) => r.id)).toEqual(["a"]);
    expect(reddedilenRoller([rol("a", "groq", "openai")], [anahtar("groq", red), anahtar("openai", iyi)])).toEqual([]);
    expect(reddedilenRoller([rol("a", "groq")], [anahtar("groq", red), anahtar("groq", iyi)])).toEqual([]);
    expect(reddedilenRoller([rol("a", "groq")], [])).toEqual([]);
    expect(reddedilenRoller([rol("a", "groq")], [anahtar("groq")])).toEqual([]);
  });
});
