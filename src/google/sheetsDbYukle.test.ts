import { describe, expect, it } from "vitest";
import type { Getir, GetirYanit } from "./oauth";
import { sheetsDb } from "./sheetsDb";

/** A stand-in for the relay: `ofis` answers the workbook, every other call answers a marker; every request is recorded. */
function sahteAktarici() {
  const giden: string[] = [];
  const getir: Getir = async (adres) => {
    const yol = adres.replace("/aktarici/db/tablo/", "");
    giden.push(yol);
    const govde = yol === "ofis" ? { surum: 3, dosyalar: { d1: dosya }, yok: ["d2"] } : { surum: 3, degerler: [[["relaydan"]]] };
    const y: GetirYanit = { status: 200, json: async () => govde };
    return y;
  };
  return { getir, giden };
}

const dosya = { ad: "D", locale: "tr_TR", saatDilimi: "Europe/Istanbul", sekmeler: [{ sekmeId: 5, ad: "liste", satir: 1000, sutun: 26, degerler: [["A", "B"], ["1", "2", "3"], [], ["", "", "x"]] }] };

describe("sheetsDb: onYukle, the one-request start-up view", () => {
  it("answers bilgi, oku and okuCok from the one request, cut like the relay cuts them; nothing else goes out", async () => {
    const r = sahteAktarici();
    const v = await sheetsDb(r.getir).onYukle!(["d1", "d2"]);
    if (!v.ok) throw new Error("yok");
    expect(r.giden).toEqual(["ofis"]);
    expect(await v.deger.bilgi("d1")).toEqual({ ok: true, deger: { ad: "D", locale: "tr_TR", saatDilimi: "Europe/Istanbul", sekmeler: [{ sekmeId: 5, ad: "liste", satir: 1000, sutun: 26 }] } });
    expect(await v.deger.oku("d1", "'liste'!A1:BZ")).toEqual({ ok: true, deger: [["A", "B"], ["1", "2", "3"], [], ["", "", "x"]] });
    expect(await v.deger.okuCok("d1", ["'liste'!B2:C3", "'liste'"])).toEqual({ ok: true, deger: [[["2", "3"]], [["A", "B"], ["1", "2", "3"], [], ["", "", "x"]]] });
    expect(r.giden).toEqual(["ofis"]);
  });

  it("what the view does not hold (a file the database lacks, an unknown tab) is asked of the relay, and writes go there", async () => {
    const r = sahteAktarici();
    const v = await sheetsDb(r.getir).onYukle!(["d1", "d2"]);
    if (!v.ok) throw new Error("yok");
    expect(await v.deger.oku("d2", "'liste'!A1")).toEqual({ ok: true, deger: [["relaydan"]] });
    expect(await v.deger.oku("d1", "'baska'!A1")).toEqual({ ok: true, deger: [["relaydan"]] });
    await v.deger.yaz("d1", "'liste'!A1", [["y"]]);
    expect(r.giden).toEqual(["ofis", "oku", "oku", "yaz"]);
  });

  it("the plug itself is never answered from the snapshot: a read after the view was made asks the relay", async () => {
    const r = sahteAktarici();
    const p = sheetsDb(r.getir);
    await p.onYukle!(["d1"]);
    await p.oku("d1", "'liste'!A1");
    expect(r.giden.at(-1)).toBe("oku");
  });

  it("the view's own onYukle adds files; a failed one-request read is the relay's error", async () => {
    const r = sahteAktarici();
    const v = await sheetsDb(r.getir).onYukle!(["d1"]);
    if (!v.ok) throw new Error("yok");
    expect((await v.deger.onYukle!(["d1"])).ok).toBe(true);
    expect(r.giden).toEqual(["ofis", "ofis"]);
    const kopuk = sheetsDb(async () => {
      throw new Error("ag");
    });
    expect(await kopuk.onYukle!(["d1"])).toEqual({ ok: false, kod: "baglanti_yok" });
  });
});
