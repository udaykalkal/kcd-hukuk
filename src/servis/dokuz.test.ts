import { describe, expect, it } from "vitest";
import { baslikNorm } from "../cekirdek/metin";
import { bellekDefter, hucreYaz, kapiSayaci, kapiSifirla } from "../google/kopya";
import { postaGonder } from "../google/sonra";
import { DAVA_ALAN, DURUSMA_ALAN, ICRA_ALAN, MUVEKKIL_ALAN } from "../sema/listeler";
import { GOREV_ALAN, SURE_ALAN, TEBLIGAT_ALAN } from "../sema/kayitlar";
import { kutuKur, oneriKabul, gizliTakvim, sabahTaslagi, ayarGorunur, kabukVar } from "./gelenKutu";
import { digerAdlar, durusmaGorunen, gorevGorunen, sureGorunen, tebligGorunen } from "./goster";
import { dosyaAta, masrafUyari, neviTasi, silindiCizgi } from "./maliDort";
import { ozetGeri, ozetKomut } from "./komut/ozet";
import { sorumluGeri, sorumluKomut } from "./komut/sorumlu";
import { sureGeri, sureKomut } from "./komut/sure";
import { toplantiGeri, toplantiKomut } from "./komut/toplanti";

const LISTELER = [DAVA_ALAN, ICRA_ALAN, DURUSMA_ALAN, MUVEKKIL_ALAN, GOREV_ALAN, SURE_ALAN, TEBLIGAT_ALAN];

describe("D-04a harita", () => {
  it("gives every declared field one heading and round-trips a made-up value", () => {
    for (const liste of LISTELER) {
      const baslik = liste.flatMap((a) => a.basliklar.map((b) => baslikNorm(b)));
      expect(new Set(baslik).size).toBe(baslik.length);
      expect(liste.every((a) => a.alan && a.basliklar.length > 0)).toBe(true);
    }
    expect(ICRA_ALAN.some((a) => a.alan === "alacak")).toBe(true);
    expect(DAVA_ALAN.some((a) => a.alan === "davaDegeri")).toBe(true);
    const d = bellekDefter(false, [{ kayit: "D-0009", hucre: { konu: "" } }]);
    expect(hucreYaz(d, "", "harita", "D-0009", "konu", "k-22").durum).toBe("yazildi");
    expect(d.oku("D-0009", "konu")).toBe("k-22");
    const canli = bellekDefter(true, [{ kayit: "D-0009", hucre: { konu: "" } }]);
    expect(hucreYaz(canli, "", "harita-canli", "D-0009", "konu", "k-22").durum).toBe("reddedildi");
  });
});

describe("D-03 görünür alanlar", () => {
  it("shows the hearing, görev, süre and tebligat lines", () => {
    expect(durusmaGorunen({ dosya: "D-0009", lehe: "Lehe", onceki: "E-0001" })).toBe("D-0009 · Lehe · E-0001");
    expect(gorevGorunen({ atayan: "A1", olusturma: "01.01.2026", tamamlanma: "02.01.2026" })).toContain("A1");
    expect(sureGorunen({ baslangic: "01.02.2026", kaynak: "elle", kim: "A1", neZaman: "02.02.2026" })).toContain("Elle belirlendi");
    expect(tebligGorunen("evet")).toBe("Evraktan kontrol edildi");
    expect(digerAdlar("  ikinci  ")).toBe("ikinci");
  });
});

describe("D-32 dört mali davranış", () => {
  it("moves nevi, names a warning, assigns a dosya, and keeps a retired row", () => {
    const d = bellekDefter(false, [
      { kayit: "X-0001", hucre: { nevi: "Avans", gelir: "10,00", gider: "", dosya: "", muvekkil: "" } },
      { kayit: "X-0002", hucre: { nevi: "Avans", gelir: "10,00", gider: "", dosya: "eski", muvekkil: "" } },
    ]);
    expect(neviTasi(d, "X-0001", "Avans", "Masraf", "10,00", "", "n1").durum).toBe("yazildi");
    expect(d.oku("X-0001", "gider")).toBe("10,00");
    expect(d.oku("X-0001", "gelir")).toBe("");
    d.yaz("X-0002", "dosya", "degisti");
    const ata = dosyaAta(d, [
      { kayit: "X-0001", once: "", muvekkil: "" },
      { kayit: "X-0002", once: "eski", muvekkil: "" },
    ], "D-0009", "M-0001", "ata");
    expect(ata.yazilan).toEqual(["X-0001"]);
    expect(ata.atlanan).toEqual(["X-0002"]);
    expect(d.oku("X-0001", "muvekkil")).toBe("M-0001");
    expect(d.satirSayisi()).toBe(2);
    expect(masrafUyari("tutar_yok")).toContain("Tutar");
    expect(silindiCizgi("Silindi")).toBe(true);
    expect(silindiCizgi("")).toBe(false);
  });
});

describe("C-3a ve D-50 ve D-57", () => {
  it("keeps calendar proposals until they are accepted, and remembers kalsın", () => {
    const oneri = [
      { id: "a", tur: "tasindi" as const, kayit: "E-0001" },
      { id: "b", tur: "silindi" as const, kayit: "E-0002" },
      { id: "c", tur: "yeni" as const, kayit: "E-0003" },
    ];
    expect(kutuKur(oneri, ["b"]).map((o) => o.id)).toEqual(["a", "c"]);
    const d = bellekDefter(false, [{ kayit: "E-0001", hucre: { takvim: "" } }]);
    expect(d.oku("E-0001", "takvim")).toBe("");
    expect(oneriKabul(d, oneri[0]!, "", "ok1", "t-1").durum).toBe("yazildi");
    expect(d.oku("E-0001", "takvim")).toBe("t-1");
  });

  it("hides a calendar, drafts once, and does not offer a send path or a row delete", () => {
    expect(gizliTakvim([{ takvim: "gizli", kayit: "E-1" }, { takvim: "acik", kayit: "E-2" }], ["gizli"])).toEqual([{ takvim: "acik", kayit: "E-2" }]);
    expect(sabahTaslagi("2026-11-22", "", true)?.tur).toBe("taslak");
    expect(sabahTaslagi("2026-11-22", "2026-11-22", true)).toBeNull();
    expect(postaGonder().durum).toBe("reddedildi");
    expect(ayarGorunur("E-posta gönderim yolu")).toBe(false);
    expect(kabukVar("satir-sil")).toBe(false);
    expect(kabukVar("pin-giris")).toBe(false);
  });
});

describe("F-01 sayaç", () => {
  it("counts through the gate and does not call a frozen tool", () => {
    kapiSifirla();
    const d = bellekDefter(false, [{ kayit: "D-0009", hucre: { konu: "" } }]);
    const arac = {};
    Object.defineProperty(arac, "cagri", { value: () => { throw new Error("cagrildi"); }, writable: false });
    hucreYaz(d, "", "f01", "D-0009", "konu", "tasindi");
    expect(kapiSayaci()).toBe(1);
    expect(d.oku("D-0009", "konu")).toBe("tasindi");
  });
});

describe("C-3 komut dosyaları", () => {
  const komutlar = [
    { yaz: sorumluKomut, geri: sorumluGeri, alan: "sorumlu" },
    { yaz: ozetKomut, geri: ozetGeri, alan: "ozet" },
    { yaz: sureKomut, geri: sureGeri, alan: "sonGun" },
    { yaz: toplantiKomut, geri: toplantiGeri, alan: "konu" },
  ];

  it("runs the six cases on each command", () => {
    for (const k of komutlar) {
      const d = bellekDefter(false, [{ kayit: "D-0009", hucre: { [k.alan]: "eski" } }]);
      const canli = bellekDefter(true, [{ kayit: "D-0009", hucre: { [k.alan]: "eski" } }]);
      expect(k.yaz(d, "eski", `bos-${k.alan}`, "D-0009", " ").durum).toBe("reddedildi");
      expect(k.yaz(canli, "eski", `canli-${k.alan}`, "D-0009", "yeni").durum).toBe("reddedildi");
      expect(k.yaz(d, "eski", `ok-${k.alan}`, "D-0009", "yeni").durum).toBe("yazildi");
      expect(d.oku("D-0009", k.alan)).toBe("yeni");
      expect(k.yaz(d, "eski", `ok-${k.alan}`, "D-0009", "yeni").durum).toBe("yazildi");
      d.yaz("D-0009", k.alan, "baska");
      expect(k.yaz(d, "yeni", `cak-${k.alan}`, "D-0009", "uc").durum).toBe("cakisma");
      expect(d.oku("D-0009", k.alan)).toBe("baska");
      d.yaz("D-0009", k.alan, "yeni");
      expect(k.geri(d, `ok-${k.alan}`, "D-0009", "yeni", "eski").durum).toBe("yazildi");
      expect(d.oku("D-0009", k.alan)).toBe("eski");
    }
  });
});
