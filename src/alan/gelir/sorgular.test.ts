import { describe, expect, it } from "vitest";
import { bol, oranla, type Kurus } from "../../cekirdek/para";
import { anlasmaListesi, gelirDefteri, odemePlaniOzeti, siradakiTaksit, taksitPlaniKontrol, type GelirVeri } from "./sorgular";

const K = (n: number) => n as Kurus;
const G: GelirVeri = {
  anlasmalar: [{ kayitNo: "A-0201-k1", muvekkilNo: "M-0101", muvekkil: "Ayşe Yılmaz", dosya: "D-0118", tur: "Dosya ücreti", tutar: K(3000000), durum: "Aktif" }],
  taksitler: [
    { anlasma: "A-0201-k1", no: "1", vade: "2026-10-05", tutar: K(1000000), durum: "Ödendi", tahsilat: "T-0650-k1" },
    { anlasma: "A-0201-k1", no: "2", vade: "2026-11-05", tutar: K(1000000), durum: "Bekliyor", tahsilat: "" },
    { anlasma: "A-0201-k1", no: "3", vade: "2026-12-05", tutar: K(1000000), durum: "Bekliyor", tahsilat: "" },
  ],
  tahsilatlar: [{ kayitNo: "T-0650-k1", tarih: "2026-10-05", ay: "Ekim", muvekkilNo: "M-0101", muvekkil: "Ayşe Yılmaz", net: K(1000000), durum: "Geçerli", aciklama: "" }],
};

describe("money", () => {
  it("shares add up to the kuruş", () => {
    expect(bol(K(1000000), 3)).toEqual([333334, 333333, 333333]);
    expect(bol(K(100), 3)).toEqual([34, 33, 33]);
    expect(bol(K(100), 0)).toEqual([]);
  });
  it("a percentage in basis points, rounded half up only at the end", () => {
    expect(oranla(K(1000000), 2000)).toBe(200000);
    expect(oranla(K(1), 5000)).toBe(1);
    expect(oranla(K(1), 4999)).toBe(0);
  });
});

describe("anlasmaListesi and siradakiTaksit", () => {
  it("fixture G: paid, late (05.11 before 20.11), waiting; a third is paid", () => {
    const [a] = anlasmaListesi(G, { muvekkil: "M-0101" }, "2026-11-20");
    expect(a?.taksitler.map((t) => [t.no, t.durum])).toEqual([["1", "Ödendi"], ["2", "Gecikti"], ["3", "Bekliyor"]]);
    expect(a?.odenenOran).toBe(33);
    expect(siradakiTaksit(G, "M-0101", "2026-11-20")).toEqual({ anlasma: "A-0201-k1", no: "2", vade: "2026-11-05", tutar: 1000000 });
  });
  it("a removed agreement is hidden, another client's agreements are not listed", () => {
    expect(anlasmaListesi({ ...G, anlasmalar: [{ ...(G.anlasmalar[0] as GelirVeri["anlasmalar"][number]), durum: "Silindi" }] }, {}, "2026-11-20")).toEqual([]);
    expect(anlasmaListesi(G, { muvekkil: "M-0102" }, "2026-11-20")).toEqual([]);
    expect(siradakiTaksit(G, "M-0102", "2026-11-20")).toBeNull();
  });
  it("a pointer to a tahsilat marks it paid even when DURUM was left", () => {
    const v = { ...G, taksitler: [{ anlasma: "A-0201-k1", no: "1", vade: "2026-10-05", tutar: K(1000000), durum: "Bekliyor", tahsilat: "T-1" }] };
    expect(anlasmaListesi(v, {}, "2026-11-20")[0]?.taksitler[0]?.durum).toBe("Ödendi");
  });
});

describe("gelirDefteri", () => {
  const D: GelirVeri = { ...G, tahsilatlar: [...G.tahsilatlar, { kayitNo: "T-2", tarih: "2026-11-03", ay: "Kasım", muvekkilNo: "", muvekkil: "Can", net: K(500000), durum: "Geçerli", aciklama: "" }, { kayitNo: "T-3", tarih: "2026-11-04", ay: "Kasım", muvekkilNo: "M-0102", muvekkil: "Silinen", net: K(700000), durum: "Silindi", aciklama: "" }] };
  it("removed rows are shown but not counted; unlinked ones can be filtered", () => {
    const d = gelirDefteri(D, {});
    expect(d.satirlar.map((s) => [s.kayitNo, s.silindi])).toEqual([["T-3", true], ["T-2", false], ["T-0650-k1", false]]);
    expect([d.sayi, d.toplam]).toEqual([2, 1500000]);
    expect(gelirDefteri(D, { baglanmamis: true }).satirlar.map((s) => s.kayitNo)).toEqual(["T-2"]);
    expect(gelirDefteri(D, { ay: "2026-10" }).toplam).toBe(1000000);
    expect(gelirDefteri(D, { ara: "can" }).sayi).toBe(1);
  });
});

describe("plans", () => {
  it("ÖDEME PLANI", () => {
    expect(odemePlaniOzeti(G.taksitler)).toBe("3 taksit · 05.10.2026");
    expect(odemePlaniOzeti([{ vade: "2026-12-01" }])).toBe("01.12.2026");
    expect(odemePlaniOzeti([])).toBe("");
  });
  it.each([
    ["three thirds", [{ vade: "2026-12-01", tutar: 1000000 }, { vade: "2027-01-01", tutar: 1000000 }, { vade: "2027-02-01", tutar: 1000000 }], 3000000, null],
    ["one kuruş short", [{ vade: "2026-12-01", tutar: 1000000 }, { vade: "2027-01-01", tutar: 1000000 }, { vade: "2027-02-01", tutar: 999999 }], 3000000, "taksit_toplami_tutmuyor"],
    ["an empty list", [], 100, "taksit_listesi_bos"],
    ["a date that does not exist", [{ vade: "2026-13-01", tutar: 100 }], 100, "vade_gecersiz"],
    ["a fractional amount", [{ vade: "2026-12-01", tutar: 100.5 }], 100, "tutar_kurus_degil"],
    ["a zero amount", [{ vade: "2026-12-01", tutar: 0 }], 0, "tutar_gecersiz"],
    ["the same number twice", [{ no: "2", vade: "2026-12-01", tutar: 50 }, { no: "t2", vade: "2027-01-01", tutar: 50 }], 100, "taksit_no_tekrar"],
  ])("%s", (_ad, liste, tutar, beklenen) => {
    expect(taksitPlaniKontrol(liste, K(tutar))).toBe(beklenen);
  });
});

describe("cancelled money is counted nowhere (publish 1.26)", () => {
  const T = G.tahsilatlar[0] as GelirVeri["tahsilatlar"][number];
  it("a cancelled or refunded collection is shown but not added", () => {
    const d = gelirDefteri({ ...G, tahsilatlar: [T, { ...T, kayitNo: "T-2", durum: "İptal" }, { ...T, kayitNo: "T-3", durum: "İade" }] }, {});
    expect([d.toplam, d.sayi, d.satirlar.length]).toEqual([1000000, 1, 3]);
  });
  it("a cancelled agreement and a cancelled instalment are not awaited", () => {
    const iptal = { ...G, anlasmalar: [{ ...(G.anlasmalar[0] as GelirVeri["anlasmalar"][number]), durum: "İptal" }] };
    expect(anlasmaListesi(iptal, {}, "2026-11-20")).toEqual([]);
    const biri = { ...G, taksitler: G.taksitler.map((t) => (t.no === "2" ? { ...t, durum: "İptal" } : t)) };
    expect(anlasmaListesi(biri, {}, "2026-11-20")[0]?.taksitler.map((t) => t.no)).toEqual(["1", "3"]);
    expect(siradakiTaksit(biri, "M-0101", "2026-11-20")?.no).toBe("3");
  });
});
