import { describe, expect, it } from "vitest";
import { emsalListesi, emsalOku, gundemIlgili, gundemSirala, type EmsalSatir } from "./sorgular";

const DOSYALAR = [
  { kayitNo: "D-0118", konu: "Kira alacağı", tur: "dava", durum: "Derdest" },
  { kayitNo: "D-0120", tur: "icra", durum: "Derdest" },
  { kayitNo: "D-0121", konu: "Kira", tur: "dava", durum: "Kapandı" },
];

describe("gundemIlgili", () => {
  it("matches an open file by a folded subject word and ignores a closed file", () => {
    expect(gundemIlgili({ konular: ["kira"] }, DOSYALAR)).toEqual(["D-0118"]);
    expect(gundemIlgili({ konular: ["vergi"] }, DOSYALAR)).toEqual([]);
    expect(gundemIlgili({ konular: ["", "KİRA"] }, DOSYALAR)).toEqual(["D-0118"]);
    expect(gundemIlgili({ konular: [] }, DOSYALAR)).toEqual([]);
    expect(gundemIlgili({ konular: ["icra"] }, DOSYALAR)).toEqual(["D-0120"]);
    expect(gundemIlgili({ konular: ["kira"] }, [DOSYALAR[2]!])).toEqual([]);
  });
});

describe("gundemSirala", () => {
  const m = (id: string, baslik: string, bolum: "Yargı" | "Yürütme ve idare" = "Yürütme ve idare") => ({ id, baslik, bolum });
  const gun = [
    m("a", "Üniversitesi Önlisans ve Lisans Eğitim-Öğretim Yönetmeliği"),
    m("b", "Hukuk Muhakemeleri Kanununda Değişiklik Yapılmasına Dair Kanun"),
    m("c", "Anayasa Mahkemesinin 2025/12 Esas Sayılı Kararı", "Yargı"),
    m("d", "İcra ve İflas Kanunu Uygulama Tebliği"),
  ];
  it("court decisions first, then the laws the office works with; everything else is not relevant", () => {
    expect(gundemSirala(gun).map((x) => [x.madde.id, x.ilgili])).toEqual([["c", true], ["b", true], ["d", true], ["a", false]]);
  });
  it("nothing matching gives no relevant item", () => {
    expect(gundemSirala([gun[0]!]).some((x) => x.ilgili)).toBe(false);
    expect(gundemSirala([])).toEqual([]);
  });
});

const EMSALLER: EmsalSatir[] = [
  { kayitNo: "EM-0001-k2", dosya: "D-0118", dosyaEtiketi: "D-0118", kunye: "Yargıtay 3. HD 2024/1 E.", yon: "Lehe" },
  { kayitNo: "EM-0002-k7", dosya: "D-0120", dosyaEtiketi: "D-0120", kunye: "Yargıtay 9. HD 2023/5 E.", yon: "Aleyhe" },
];

describe("emsalListesi", () => {
  it("lists newest first and filters by direction or a folded search", () => {
    expect(emsalListesi(EMSALLER).map((s) => s.kayitNo)).toEqual(["EM-0002-k7", "EM-0001-k2"]);
    expect(emsalListesi(EMSALLER, { yon: "Lehe" }).map((s) => s.kayitNo)).toEqual(["EM-0001-k2"]);
    expect(emsalListesi(EMSALLER, { arama: "9. hd" }).map((s) => s.kayitNo)).toEqual(["EM-0002-k7"]);
    expect(emsalListesi(EMSALLER, { arama: "yok" })).toEqual([]);
  });

  it("keeps a blank direction out of a direction filter", () => {
    const bos: EmsalSatir = { kayitNo: "EM-0003-k2", dosya: "D-0118", dosyaEtiketi: "D-0118", kunye: "Bir karar", yon: null };
    expect(emsalListesi([bos], { yon: "Lehe" })).toEqual([]);
    expect(emsalListesi([bos], {})[0]?.yon).toBeNull();
  });
});

describe("emsalOku", () => {
  it("reads the office headings and sorts the higher kayıt number first", () => {
    const grid = [
      ["KCD NO", "DOSYA NO", "KÜNYE", "BAĞLANTI", "LEHE / ALEYHE", "NOT"],
      ["EM-0001-k2", "D-0118", "Yargıtay 3. HD 2024/1 E.", "", "Lehe", ""],
      ["EM-0002-k7", "D-0120", "Yargıtay 9. HD 2023/5 E.", "", "Aleyhe", ""],
    ];
    const okunan = emsalOku(grid);
    expect(okunan.durum).toBe("okundu");
    if (okunan.durum !== "okundu") return;
    expect(okunan.satirlar.map((s) => s.kayitNo)).toEqual(["EM-0002-k7", "EM-0001-k2"]);
    expect(emsalListesi(okunan.satirlar, { arama: "9. hd" }).map((s) => s.kayitNo)).toEqual(["EM-0002-k7"]);
  });
});
