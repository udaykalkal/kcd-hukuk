import { describe, expect, it } from "vitest";
import { CANLI_MASRAF_DEFTERI } from "../../sema/masraf";
import { masrafKopyayaYaz, type MasrafKopya } from "./yaz";

const BASLIK = ["KCD NO", "TARİH", "AÇIKLAMA", "GELİR", "GİDER", "NOT"];

function izgara(): string[][] {
  return [
    [...BASLIK],
    ["X-0001", "01.02.2026", "Harç", "", "150,00", "eski not"],
    ["X-0002", "02.02.2026", "Pul", "", "10,00", "durur"],
  ];
}

function kopya(ad: string, grid: string[][], yazici?: (satir: number, sutun: number, deger: string) => void) {
  const hucreler = grid.map((satir) => [...satir]);
  let yazildi = 0;
  const defter: MasrafKopya = {
    ad,
    oku: () => hucreler.map((satir) => [...satir]),
    yaz(satir, sutun, deger) {
      yazildi += 1;
      if (yazici) yazici(satir, sutun, deger);
      else hucreler[satir]![sutun] = deger;
    },
  };
  return { defter, hucreler, yazilan: () => yazildi };
}

describe("masrafKopyayaYaz", () => {
  it("writes the display text on a copy and reads it back", () => {
    const once = izgara();
    const k = kopya("masraf kopya", once);
    const yanit = masrafKopyayaYaz(k.defter, once, { kayit: "X-0001", alan: "gider", deger: "250.000,00" });
    expect(yanit).toMatchObject({ durum: "yazildi", deger: "250.000,00" });
    expect(k.hucreler[1]![4]).toBe("250.000,00");
    expect(k.hucreler[1]![4]).not.toBe("25000000");
    expect(k.hucreler[1]![5]).toBe("eski not");
    expect(k.hucreler).toHaveLength(3);
    expect(k.hucreler[2]![0]).toBe("X-0002");
  });

  it("writes a date as GG.AA.YYYY", () => {
    const once = izgara();
    const k = kopya("masraf kopya", once);
    const yanit = masrafKopyayaYaz(k.defter, once, { kayit: "X-0001", alan: "tarih", deger: "2026-04-05" });
    expect(yanit).toMatchObject({ durum: "yazildi", deger: "05.04.2026" });
    expect(k.hucreler[1]![1]).toBe("05.04.2026");
  });

  it("writes nothing when the amount has more than two decimals", () => {
    const once = izgara();
    const k = kopya("masraf kopya", once);
    const yanit = masrafKopyayaYaz(k.defter, once, { kayit: "X-0001", alan: "gider", deger: "250.000,001" });
    expect(yanit).toMatchObject({ durum: "reddedildi", kod: "para_ondalik" });
    expect(k.yazilan()).toBe(0);
    expect(k.hucreler[1]![4]).toBe("150,00");
  });

  it("writes nothing when the touched cell changed since the read", () => {
    const once = izgara();
    const k = kopya("masraf kopya", once);
    k.hucreler[1]![4] = "151,00";
    const yanit = masrafKopyayaYaz(k.defter, once, { kayit: "X-0001", alan: "gider", deger: "250.000,00" });
    expect(yanit.durum).toBe("cakisma");
    expect(k.yazilan()).toBe(0);
    expect(k.hucreler[1]![4]).toBe("151,00");
  });

  it("refuses the live ledger and does not touch it", () => {
    const once = izgara();
    const k = kopya(CANLI_MASRAF_DEFTERI, once);
    const yanit = masrafKopyayaYaz(k.defter, once, { kayit: "X-0001", alan: "gider", deger: "250.000,00" });
    expect(yanit).toMatchObject({ durum: "reddedildi", kod: "canli_defter" });
    expect(k.yazilan()).toBe(0);
    expect(k.hucreler[1]![4]).toBe("150,00");
  });

  it("does not say it saved when the read-back differs", () => {
    const once = izgara();
    const k = kopya("masraf kopya", once, (satir, sutun, deger) => {
      k.hucreler[satir]![sutun] = `${deger} `;
    });
    const yanit = masrafKopyayaYaz(k.defter, once, { kayit: "X-0001", alan: "gider", deger: "250.000,00" });
    expect(yanit.durum).not.toBe("yazildi");
  });
});
