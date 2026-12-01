import { describe, expect, it } from "vitest";
import { ARABULUCULUK_ALAN, DAVA_ALAN, ICRA_ALAN, SORUSTURMA_ALAN } from "../../sema/listeler";
import { karsiTarafta } from "../belge/belgeTurleri";
import { dosyaAc, dosyaAlanDuzenle, SIFAT_SECENEKLERI, type DosyaAcGirdi } from "./komut";
import { SEKME, baglam, eklenen, hucreler } from "./sahteDepo";
import type { OfisFotografi } from "./sorgular";
import { dosyaSifati } from "./sorguSifat";

/** Contract C-sifat: the client's side as an optional field of dava and icra files (17-K-07). */
const G = (p: Record<string, unknown>): DosyaAcGirdi => ({ komutId: "k1", tur: "dava", m: "M-0007", mahkeme: "İst. 5. Asliye Ticaret", esas: "2026/77", karsi: "Mavi A.Ş.", ...p }) as unknown as DosyaAcGirdi;
const kod = (r: ReturnType<typeof dosyaAc>) => (r.durum === "reddedildi" ? r.kod : "plan");

describe("the schema", () => {
  it("has the field on dava and icra under the heading the soruşturma file already uses", () => {
    for (const liste of [DAVA_ALAN, ICRA_ALAN, SORUSTURMA_ALAN]) {
      const a = liste.find((x) => x.alan === "sifat");
      expect(a?.basliklar).toEqual(["MÜVEKKİLİN SIFATI"]);
      expect(a?.tur).toBe("secim");
    }
    expect(ARABULUCULUK_ALAN.find((x) => x.alan === "sifat")?.basliklar).toEqual(["ROL"]);
  });

  it("offers the words the engine takes as the side, and only those", () => {
    expect(SIFAT_SECENEKLERI.dava).toEqual(["Davacı", "Davalı", "Müdahil"]);
    expect(SIFAT_SECENEKLERI.icra).toEqual(["Alacaklı", "Borçlu"]);
    expect(SIFAT_SECENEKLERI.sorusturma).toEqual(["Müşteki", "Mağdur", "Suçtan zarar gören", "Şüpheli"]);
    expect(karsiTarafta("Davalı")).toBe(true);
    expect(karsiTarafta("Borçlu")).toBe(true);
    expect(karsiTarafta("Davacı")).toBe(false);
    expect(karsiTarafta("Alacaklı")).toBe(false);
  });
});

describe("dosyaAc with the side", () => {
  it("stores the side on a dava and on an icra file", () => {
    const d = dosyaAc(baglam(), G({ sifat: "Davalı" }));
    expect(d.durum === "plan" && eklenen(d.plan, SEKME.dava)?.degerler.sifat).toBe("Davalı");
    const i = dosyaAc(baglam(), G({ tur: "icra", mahkeme: "İst. 4. İcra", sifat: "Borçlu" }));
    expect(i.durum === "plan" && eklenen(i.plan, SEKME.icra)?.degerler.sifat).toBe("Borçlu");
  });

  it("does not write the field when nothing was said", () => {
    const d = dosyaAc(baglam(), G({}));
    expect(d.durum === "plan" && "sifat" in (eklenen(d.plan, SEKME.dava)?.degerler ?? {})).toBe(false);
  });

  it("refuses a word that is not on the list of that kind", () => {
    expect(kod(dosyaAc(baglam(), G({ sifat: "Borçlu" })))).toBe("gecersiz_secim");
    expect(kod(dosyaAc(baglam(), G({ tur: "icra", mahkeme: "İst. 4. İcra", sifat: "Davalı" })))).toBe("gecersiz_secim");
    expect(kod(dosyaAc(baglam(), G({ sifat: "davalı" })))).toBe("gecersiz_secim");
  });

  it("keeps the soruşturma list as it was", () => {
    expect(kod(dosyaAc(baglam(), G({ tur: "sorusturma", m: "M-0009", mahkeme: "Başsavcılık", sifat: "Davalı" })))).toBe("gecersiz_secim");
    expect(kod(dosyaAc(baglam(), G({ tur: "sorusturma", m: "M-0009", mahkeme: "Başsavcılık", sifat: "Şüpheli" })))).toBe("plan");
  });
});

describe("dosyaAlanDuzenle with the side", () => {
  it("sets it on a dava file in one write of that field only", () => {
    const r = dosyaAlanDuzenle(baglam(), { komutId: "k1", dosya: "D-0118", alan: "sifat", deger: "Davalı" });
    if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ sifat: ["", "Davalı"] });
  });

  it("refuses a word of the other kind and a field that is missing from the file", () => {
    const r = dosyaAlanDuzenle(baglam(), { komutId: "k1", dosya: "D-0118", alan: "sifat", deger: "Alacaklı" });
    expect(r.durum === "reddedildi" && r.kod).toBe("gecersiz_secim");
  });

  it("clearing the side is a change back to 'not said'", () => {
    const b = baglam({ dava: [{ kayit: "D-0118", durum: "Derdest", merci: "X", muvekkilNo: "M-0007", sifat: "Davalı" }] });
    const r = dosyaAlanDuzenle(b, { komutId: "k1", dosya: "D-0118", alan: "sifat", deger: "" });
    if (r.durum !== "plan") throw new Error(`plan beklenirdi: ${r.kod}`);
    expect(hucreler(r.plan, SEKME.dava, "D-0118")).toEqual({ sifat: ["Davalı", ""] });
  });
});

const BOS: OfisFotografi = { davalar: [], icra: [], sorusturma: [], arabuluculuk: [], muvekkiller: [], durusmalar: [], emekli: new Set(), masrafYillari: [], bitenDurusmalar: [] };
const baslik = (liste: readonly { alan: string; basliklar: readonly string[] }[], alanlar: string[]) => alanlar.map((a) => liste.find((x) => x.alan === a)?.basliklar[0] ?? "");

describe("dosyaSifati", () => {
  const dB = baslik(DAVA_ALAN, ["kayit", "durum", "sifat"]);
  const iB = baslik(ICRA_ALAN, ["kayit", "durum", "sifat"]);
  const sB = baslik(SORUSTURMA_ALAN, ["kayit", "durum", "sifat"]);
  const foto: OfisFotografi = {
    ...BOS,
    davalar: [dB, ["D-0001", "Derdest", "Davalı"], ["D-0002", "Derdest", ""], ["D-0003", "Derdest", "Davacı"]],
    icra: [iB, ["D-0010", "Derdest", "Borçlu"]],
    sorusturma: [sB, ["D-0020", "Derdest", "Şüpheli"]],
    emekli: new Set(["D-0003"]),
  };

  it("reads the stored side of a dava, an icra and a soruşturma file", () => {
    expect(dosyaSifati(foto, "D-0001")).toBe("Davalı");
    expect(dosyaSifati(foto, "D-0010")).toBe("Borçlu");
    expect(dosyaSifati(foto, "D-0020")).toBe("Şüpheli");
  });

  it("is empty when not said, unknown, retired or when there is no picture", () => {
    expect(dosyaSifati(foto, "D-0002")).toBe("");
    expect(dosyaSifati(foto, "D-9999")).toBe("");
    expect(dosyaSifati(foto, "D-0003")).toBe("");
    expect(dosyaSifati(foto, "")).toBe("");
    expect(dosyaSifati(null, "D-0001")).toBe("");
  });

  it("reads a file whose table has no such column as 'not said'", () => {
    const eski: OfisFotografi = { ...BOS, davalar: [baslik(DAVA_ALAN, ["kayit", "durum"]), ["D-0001", "Derdest"]] };
    expect(dosyaSifati(eski, "D-0001")).toBe("");
  });

  it("matches the number however it is written", () => {
    expect(dosyaSifati(foto, " d-0001 ")).toBe("Davalı");
  });
});
