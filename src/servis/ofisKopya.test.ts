import { describe, expect, it } from "vitest";
import { bellekDefter } from "../google/kopya";
import {
  baglantiDosyasi,
  bitenOneri,
  bugunEksik,
  cihazTemizle,
  ciftEsas,
  depoAnahtari,
  ekstreMetni,
  eskiyiSil,
  evrakBildir,
  gelirCifti,
  klasorAdi,
  kaynaktaKisi,
  makbuzDosyasi,
  okunamayanIs,
  ozetYaz,
  sablonGeri,
  sorumluYaz,
  sureHucre,
  surumKiyas,
  toplantiYaz,
  yeniNumara,
  yenidenYaz,
  kiraSuruyor,
} from "./ofisKopya";

function defter() {
  return bellekDefter(false, [
    { kayit: "X-0001", hucre: { sorumlu: "", tahsilat: "", izgara: "", ozet: "", konu: "", sonGun: "" }, bilinmeyen: { sureliIs: "durur" } },
  ]);
}

describe("ofis kopyası", () => {
  it("clears chats and drafts and keeps a gelir row", () => {
    const temiz = cihazTemizle({ sohbet: ["a"], taslak: ["b"], ocr: ["c"], gelir: ["1,00"], gun: "2026-01-01" });
    expect(temiz.sohbet).toEqual([]);
    expect(temiz.taslak).toEqual([]);
    expect(temiz.gelir).toEqual(["1,00"]);
    const eski = eskiyiSil({ sohbet: ["a"], taslak: [], ocr: [], gelir: [], gun: "2026-01-01" }, "2026-03-01");
    expect(eski.sohbet).toEqual([]);
  });

  it("prefixes storage keys and never names a folder undefined", () => {
    expect(depoAnahtari("ray")).toBe("kcd2:ray");
    expect(klasorAdi("D-0001", undefined).includes("undefined")).toBe(false);
  });

  it("writes a gelir pair together or not at all", () => {
    const d = defter();
    expect(gelirCifti(d, "", "", "g1", "X-0001", "10,00", "").durum).toBe("reddedildi");
    expect(d.oku("X-0001", "tahsilat")).toBe("");
    expect(gelirCifti(d, "", "", "g2", "X-0001", "10,00", "10,00").durum).toBe("yazildi");
    expect(d.oku("X-0001", "izgara")).toBe("10,00");
  });

  it("lists evrak and bugün gaps, and does not move a past hearing on connect", () => {
    expect(evrakBildir([{ kayit: "D-0001", kanal: "uets" }])).toEqual([{ kayit: "D-0001" }]);
    expect(bugunEksik({ bildirilmedi: true, klasor: true, siradaki: false })).toEqual(["bildirilmedi", "klasor", "siradaki"]);
    expect(bitenOneri().uygulandi).toBe(false);
  });

  it("covers the copy writes a lawyer can prove without the live file", () => {
    const d = defter();
    expect(sorumluYaz(d, "", "s1", "X-0001", "Büro").durum).toBe("yazildi");
    expect(toplantiYaz(d, "", "t1", "X-0001", "Toplantı").durum).toBe("yazildi");
    expect(sureHucre(d, "", "u1", "X-0001", "22.11.2026").durum).toBe("yazildi");
    expect(d.bilinmeyen("X-0001", "sureliIs")).toBe("durur");
    expect(d.oku("X-0001", "sonGun")).toBe("22.11.2026");
    expect(ozetYaz(d, "", "o1", "X-0001", "Kısa özet").durum).toBe("yazildi");
    expect(ciftEsas(bellekDefter(false, [
      { kayit: "D-1", hucre: { esas: "2026/1" } },
      { kayit: "D-2", hucre: { esas: "2026/1" } },
    ]), ["D-1", "D-2"], "2026/1")).toBe(true);
    expect(makbuzDosyasi(false, "X-0001").durum).toBe("reddedildi");
    expect(makbuzDosyasi(true, "X-0001")).toMatchObject({ durum: "yazildi", ad: "X-0001.pdf" });
    expect(ekstreMetni("2026", [{ kayit: "X-0001", tutar: "10,00" }]).satir).toBe(1);
    expect(sablonGeri(false)).toContain("Geri alınamadı");
    expect(surumKiyas("1", "2")).toBe("yeni");
    expect(kiraSuruyor("2026-01-01", "2026-02-01", true)).toBe("2026-02-01");
    expect(baglantiDosyasi("masraf:2026", "kopya-1")).toMatchObject({ dosyaId: "kopya-1" });
    expect(kaynaktaKisi("a@b.test")).toBe(true);
    expect(kaynaktaKisi("10000000001")).toBe(true);
    expect(okunamayanIs(true).durum).toBe("reddedildi");
    expect(yenidenYaz("Eski", "Yeni").bellek).toBe(true);
    expect(yeniNumara(undefined)).toEqual({ durum: "reddedildi" });
    expect(yeniNumara("D-0009")).toEqual({ durum: "hazir", kayit: "D-0009" });
  });
});
