import { describe, expect, it } from "vitest";
import type { Rol } from "../../../oturum/asistanModeller";
import { adayEkle, adayKaldir, adayTasi, adayUcretiDegistir, ayarMetni, rolKimligiUret, rolKoy, rolSil, rolUcreti } from "./rolDuzenle";

const A = { saglayici: "anthropic", model: "claude-haiku-4-5", ucretli: true } as const;
const B = { saglayici: "groq", model: "llama-3", ucretli: false } as const;
const rol = (id: string, adaylar: Rol["adaylar"] = [A]): Rol => ({ id, ad: id, varsayilanEfor: "low", adaylar });

describe("19-UB-06/07 role editing (pure)", () => {
  it("a new model starts Ücretli and goes last; a repeat or a ninth is refused", () => {
    expect(adayEkle([A], { saglayici: "groq", model: "x" })).toEqual([A, { saglayici: "groq", model: "x", ucretli: true }]);
    expect(adayEkle([A], A)).toEqual([A]);
    const sekiz = Array.from({ length: 8 }, (_, i) => ({ saglayici: "groq" as const, model: `m${i}`, ucretli: true }));
    expect(adayEkle(sekiz, { saglayici: "groq", model: "dokuz" })).toHaveLength(8);
  });
  it("moves, removes and flips free/paid without touching the others", () => {
    expect(adayTasi([A, B], 1, 0)).toEqual([B, A]);
    expect(adayTasi([A, B], 0, 5)).toEqual([A, B]);
    expect(adayKaldir([A, B], 0)).toEqual([B]);
    expect(adayUcretiDegistir([A, B], 1)[1]?.ucretli).toBe(true);
    expect(adayUcretiDegistir([A, B], 1)[0]).toEqual(A);
  });
  it("names the cost of a role: Ücretsiz only when every model is free", () => {
    expect(rolUcreti({ adaylar: [B] })).toBe("Ücretsiz");
    expect(rolUcreti({ adaylar: [A] })).toBe("Ücretli");
    expect(rolUcreti({ adaylar: [A, B] })).toBe("Karma");
  });
  it("makes an id from the name without accents and keeps it unique", () => {
    expect(rolKimligiUret("Ayrıntılı İş", [])).toBe("ayrintili-is");
    expect(rolKimligiUret("Hızlı", [rol("hizli")])).toBe("hizli-2");
    expect(rolKimligiUret("???", [])).toBe("rol");
  });
  it("puts a role in its place, or last when new, and removes by id", () => {
    const r = [rol("a"), rol("b")];
    expect(rolKoy(r, { ...rol("a"), ad: "Yeni" })[0]?.ad).toBe("Yeni");
    expect(rolKoy(r, rol("c")).map((x) => x.id)).toEqual(["a", "b", "c"]);
    expect(rolSil(r, "a").map((x) => x.id)).toEqual(["b"]);
  });
  it("writes the roles and mirrors hizli and ayrintili for the picker that still reads the old pair", () => {
    const m = JSON.parse(ayarMetni([rol("hizli"), rol("derin")], (a) => (a.saglayici === "anthropic" ? "ofis:1" : ""))) as Record<string, unknown>;
    expect(m.hizli).toEqual({ anahtar: "ofis:1", model: "claude-haiku-4-5" });
    expect(m.ayrintili).toBeUndefined();
    expect((m.roller as unknown[]).length).toBe(2);
    expect(JSON.parse(ayarMetni([rol("hizli")], () => "")).hizli).toBeUndefined();
  });
});
