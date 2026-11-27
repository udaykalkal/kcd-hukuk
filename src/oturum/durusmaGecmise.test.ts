import { describe, expect, it } from "vitest";
import { gelenKutusu } from "../alan/bugun/sorgular";
import { sonucsuzDurusmalar } from "../alan/takvim/sorgular";
import { takvimSahte, type SahteTakvim } from "../google/takvim.sahte";
import { bugunVeriKur } from "./bugunVeri";
import { SAHTE_DOSYA } from "./sahteOfis";
import { kur, type Kurulum } from "./sahteKur";

/** Moving a hearing to a day before today (a mistyped year) is saved only after "Yine de kaydet". */
const DUR = SAHTE_DOSYA.durusma as string;
const SIMDI = new Date("2026-11-23T07:00:00Z");
const TAKVIMLER = ["kcdgorev@group.calendar.example.test", "kcd.durusma@example.test", "ayh@group.calendar.example.test"];

const sutun = (k: Kurulum, ad: string): string[] => {
  const g = k.sheets.hucreler(DUR, "DURUŞMALAR") as string[][];
  const b = g.findIndex((r) => r.includes(ad));
  return g.slice(b + 1).map((r) => String(r[(g[b] ?? []).indexOf(ad)] ?? ""));
};
const girdiler = (tk: SahteTakvim, no: string) => TAKVIMLER.flatMap((id) => tk.olaylar(id)).filter((o) => o.aciklama.includes(`KCD-ID: ${no}/m-durusma`));

async function hazir() {
  const tk = takvimSahte();
  const k = await kur({}, undefined, { takvim: tk });
  expect((await k.o.komut("durusmaEkle", { komutId: "d1", dosya: "D-0119", tarih: "2026-12-07", saat: "10:30" })).yanit.durum).toBe("yazildi");
  const no = sutun(k, "KCD NO")[sutun(k, "DOSYA KCD NO").lastIndexOf("D-0119")] ?? "";
  const tarih = () => sutun(k, "TARİH")[sutun(k, "KCD NO").indexOf(no)];
  return { k, tk, no, tarih };
}

describe("moving a hearing to a day before today", () => {
  it.each(["2026-11-16", "2025-12-08"])("%s is refused with a plain reason until it is confirmed", async (gun) => {
    const { k, tk, no, tarih } = await hazir();
    const y = await k.o.komut("durusmaTasi", { komutId: "d2", kayitNo: no, tarih: gun });
    expect(y.yanit).toMatchObject({ durum: "reddedildi", kod: "durusma_olagan_disi" });
    if (y.yanit.durum === "reddedildi") expect(y.yanit.p?.neden).toContain("yeni gün bugünden önce");
    expect(tarih()).toBe("07.12.2026");
    expect(girdiler(tk, no)[0]?.baslangic).toBe("2026-12-07T10:30:00");
  });

  it("once confirmed, the calendar entry follows the new day, the hearing waits for its result, and undo brings both back", async () => {
    const { k, tk, no, tarih } = await hazir();
    expect((await k.o.komut("durusmaTasi", { komutId: "d2", kayitNo: no, tarih: "2026-11-16", kuskuOnay: true })).yanit.durum).toBe("yazildi");
    expect(tarih()).toBe("16.11.2026");
    expect(girdiler(tk, no).map((o) => o.baslangic)).toEqual(["2026-11-16T10:30:00"]);
    const m = k.o.al().magaza;
    if (!m) throw new Error("magaza");
    const v = bugunVeriKur(m, { kim: "AY", bekleyen: [], pasifler: [] });
    expect(gelenKutusu(v, { simdi: SIMDI, filtre: "herkes" }).map((x) => x.id)).toContain(`sonuc:${no}`);
    expect(sonucsuzDurusmalar(v, { simdi: SIMDI }).yeni.map((x) => x.kayitNo)).toContain(no);
    expect((await k.o.geriAl("d2")).durum).toBe("yazildi");
    expect(girdiler(tk, no).map((o) => o.baslangic)).toEqual(["2026-12-07T10:30:00"]);
  });

  it("a calendar that could not be reached at the move is brought up to date at the next try", async () => {
    const { k, tk, no } = await hazir();
    tk.hataVer("baglanti_yok", 1000);
    await k.o.komut("durusmaTasi", { komutId: "d2", kayitNo: no, tarih: "2026-11-16", kuskuOnay: true });
    tk.hataVer("baglanti_yok", 0);
    await k.o.takvimiOnar();
    expect(girdiler(tk, no).map((o) => o.baslangic)).toEqual(["2026-11-16T10:30:00"]);
  });

  it("no entry is made for it when there was none", async () => {
    const { k, tk, no } = await hazir();
    for (const t of TAKVIMLER) for (const o of tk.olaylar(t)) if (o.aciklama.includes(no)) tk.elleSil(t, o.id);
    await k.o.komut("durusmaTasi", { komutId: "d2", kayitNo: no, tarih: "2026-11-16", kuskuOnay: true });
    expect(girdiler(tk, no)).toEqual([]);
  });

  it("an entry that already stands in the past is left alone as history", async () => {
    const { k, tk, no } = await hazir();
    await k.o.komut("durusmaTasi", { komutId: "d2", kayitNo: no, tarih: "2026-11-16", kuskuOnay: true });
    expect((await k.o.komut("durusmaAlanDuzenle", { komutId: "d3", kayitNo: no, alanlar: { yer: "Başka Mahkeme" } })).yanit.durum).toBe("yazildi");
    expect(girdiler(tk, no).map((o) => o.yer)).not.toContain("Başka Mahkeme");
  });

  it("an ordinary move ahead asks nothing", async () => {
    const { k, no } = await hazir();
    expect((await k.o.komut("durusmaTasi", { komutId: "d2", kayitNo: no, tarih: "2026-12-14" })).yanit.durum).toBe("yazildi");
  });
});
