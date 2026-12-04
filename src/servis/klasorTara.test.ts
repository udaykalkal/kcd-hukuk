import { describe, expect, it } from "vitest";
import type { BelgeOgesi, Oturum } from "../oturum/oturum";
import { dosyaKlasoruBelgeleri } from "./dosyaOzeti";

const dosya = (id: string): BelgeOgesi => ({ id, ad: `${id}.pdf`, tur: "dosya", mime: "application/pdf", boyut: 1, degisti: "2026-11-20T10:00:00Z" });
const klasor = (id: string): BelgeOgesi => ({ id, ad: id, tur: "klasor", mime: "", boyut: 0, degisti: "" });

function oturum(agac: Record<string, BelgeOgesi[]>, bozuk: string[] = []) {
  const listelenen: string[] = [];
  const o: Pick<Oturum, "al" | "belgeListesi"> = {
    al: () => ({ belgeli: true }) as ReturnType<Oturum["al"]>,
    belgeListesi: async (id) => {
      listelenen.push(id);
      if (bozuk.includes(id) || !agac[id]) return { ok: false, kod: "klasor_bulunamadi" };
      return { ok: true, deger: { klasor: { id, ad: id, ust: null, kok: { id: "k", ad: "k", rol: "dosya" as const, buro: "", yazma: true } }, ogeler: agac[id] } };
    },
  };
  return { o, listelenen };
}

describe("2.24: the whole case folder is listed", () => {
  it("ten sub-folders and three levels below: every file is there", async () => {
    const alt = Array.from({ length: 10 }, (_, i) => `alt${i}`);
    const agac: Record<string, BelgeOgesi[]> = { kok: [dosya("ust"), ...alt.map(klasor)] };
    for (const a of alt) agac[a] = [dosya(`d-${a}`)];
    agac["alt9"] = [dosya("d-alt9"), klasor("ikinci")];
    agac["ikinci"] = [dosya("d-ikinci"), klasor("ucuncu")];
    agac["ucuncu"] = [dosya("d-ucuncu")];
    const s = await dosyaKlasoruBelgeleri(oturum(agac).o, "kok");
    expect(s.ok && s.dosyalar.map((d) => d.id).sort()).toEqual(["ust", "d-ikinci", "d-ucuncu", ...alt.map((a) => `d-${a}`)].sort());
    expect(s).not.toHaveProperty("listelenmeyen");
  });

  it("what is not looked into is counted: a folder that cannot be listed, and folders past the limit", async () => {
    const alt = Array.from({ length: 70 }, (_, i) => `alt${i}`);
    const agac: Record<string, BelgeOgesi[]> = { kok: alt.map(klasor) };
    for (const a of alt) agac[a] = [dosya(`d-${a}`)];
    const t = oturum(agac, ["alt3"]);
    const s = await dosyaKlasoruBelgeleri(t.o, "kok");
    // 60 sub-folders are asked; one of them fails
    expect(t.listelenen).toHaveLength(61);
    expect(s).toMatchObject({ ok: true, listelenmeyen: 11 });
    expect(s.ok && s.dosyalar).toHaveLength(59);
  });

  it("a folder met twice (a shortcut back up) is listed once", async () => {
    const t = oturum({ kok: [klasor("a")], a: [dosya("x"), klasor("kok"), klasor("a")] });
    const s = await dosyaKlasoruBelgeleri(t.o, "kok");
    expect(t.listelenen).toEqual(["kok", "a"]);
    expect(s.ok && s.dosyalar.map((d) => d.id)).toEqual(["x"]);
  });
});
