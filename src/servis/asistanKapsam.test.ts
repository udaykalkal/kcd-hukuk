import { describe, expect, it } from "vitest";
import { asistanIste } from "./asistanIste";

/** Publish 1.1: the line under an answer says truthfully what the model got: cut documents and ones that did not fit. */
const oturum = (uzunluk: number) => ({
  al: () => ({ magaza: null }),
  belgeMetni: async (id: string) => ({ ok: true, deger: { id, ad: id, metin: "a".repeat(uzunluk), kisaltildi: false } }),
  modelSor: async () => ({ ok: true, deger: { metin: "yanıt", model: "m", iz: "iz" } }),
}) as never;
const belgeler = ["A", "B", "C", "D", "E", "F"].map((ad) => ({ id: ad, ad }));

describe("coverage of an answer", () => {
  // 16-K1-12 (request R1): replaces "names the documents that were cut and the one that did not fit". The first-come budget read
  // two documents and dropped four; the fair budget reads all six, shortened, and the line says so.
  it("reads all six long documents, shortened, and names them; none is left out", async () => {
    const s = await asistanIste(oturum(201_000), { is: "cevap", soru: "Özetle", belgeler }, "2026-11-28");
    if (s.durum !== "yanit") throw new Error(s.durum);
    expect(s.kapsam).toContain("Okunan: 6 belge");
    expect(s.kapsam).toContain("Kısaltıldı: A, B, C, D, E, F");
    expect(s.kapsam).not.toContain("Sığmadığı için okunmadı");
    expect(s.sigmayan).toEqual([]);
    expect(s.okunan.map((b) => [b.id, b.kisaltildi])).toEqual(["A", "B", "C", "D", "E", "F"].map((x) => [x, true]));
  });

  it("says nothing of it when everything fitted", async () => {
    const s = await asistanIste(oturum(100), { is: "cevap", soru: "Özetle", belgeler }, "2026-11-28");
    if (s.durum !== "yanit") throw new Error(s.durum);
    expect(s.kapsam).toContain("Okunan: 6 belge");
    expect(s.kapsam).not.toMatch(/Kısaltıldı|Sığmadığı/);
  });
});
