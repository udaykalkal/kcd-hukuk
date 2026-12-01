import { describe, expect, it } from "vitest";
import { dosyaAltSatiri } from "../../../alan/dosya/sorguListe";
import { bilgiBolumleri } from "./bilgiBolumleri";

const tum = (tur: Parameters<typeof bilgiBolumleri>[0], satir: Record<string, string>) =>
  bilgiBolumleri(tur, satir).flatMap((b) => b.alanlar).filter((a) => a.deger);

describe("2.10 the subject is shown (icra and arabuluculuk have two fields)", () => {
  it("an icra file shows Konu (konuMetni) and Takip türü (konu)", () => {
    const a = tum("icra", { konu: "İlamsız takip", konuMetni: "Kira alacağı, 3 aylık" });
    expect(a.find((x) => x.etiket === "Konu")?.deger).toBe("Kira alacağı, 3 aylık");
    expect(a.find((x) => x.etiket === "Takip türü")?.deger).toBe("İlamsız takip");
  });
  it("an arabuluculuk file shows Konu and Uyuşmazlık türü", () => {
    const a = tum("arabuluculuk", { konu: "İşçi alacağı", konuMetni: "Fazla mesai" });
    expect(a.find((x) => x.etiket === "Konu")?.deger).toBe("Fazla mesai");
    expect(a.find((x) => x.etiket === "Uyuşmazlık türü")?.deger).toBe("İşçi alacağı");
  });
  it("a dava file has the one subject, no type line", () => {
    const a = tum("dava", { konu: "Alacak" });
    expect(a.find((x) => x.etiket === "Konu")?.deger).toBe("Alacak");
    expect(a.some((x) => /türü/.test(x.etiket))).toBe(false);
  });
  it("the list row's second line carries both fields of an icra file", () => {
    expect(dosyaAltSatiri({ merci: "", esas: "", konu: "İlamsız takip", konuMetni: "Kira alacağı" })).toEqual(["İlamsız takip", "Kira alacağı"]);
    expect(dosyaAltSatiri({ merci: "", esas: "", konu: "Alacak" })).toEqual(["Alacak"]);
  });
});

import { eslesir } from "../../../alan/dosya/sorguListe";
describe("2.10 the list search finds the subject text", () => {
  it("an icra row is found by the words of its konuMetni", () => {
    expect(eslesir({ kayit: "I-1", konu: "İlamsız takip", konuMetni: "Kira alacağı" }, "kira")).toBe(true);
  });
});
