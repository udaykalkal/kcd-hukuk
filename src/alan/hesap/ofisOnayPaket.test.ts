import { describe, expect, it } from "vitest";
import { baglam, type SahteSecenek } from "../dosya/sahteDepo";
import { herHesap } from "./herHesap";
import { DEGISEN_GUN_2_22, DEGISEN_HESAPLAR, PAKET_PARCALARI, eksikRakamlar, eskiOnayNedeni, onayKalemleri, onaylandiMi, onaysizParcalar } from "./ofisOnay";
import { ofisOnayTopluDenetle, ofisOnayTopluYaz } from "./ofisOnayToplu";
import { hesapKatalogu } from "./sorguKatalog";
import { sahteTabloSatirlari } from "./sahteTablolar";

const ESKI = { kim: "AY", zaman: "2026-11-26T10:00:00.000Z" };
// a fresh approval: given on or after the latest gate day (2.22), so it counts for every changed calculator
const YENI = { kim: "AY", zaman: `${DEGISEN_GUN_2_22}T10:00:00.000Z` };
const tablolu = (ayar: [string, unknown][] = []): SahteSecenek => ({ ayar: [...Object.entries(sahteTabloSatirlari()).map(([ad, satirlar]) => ({ anahtar: `resmiTablo.${ad}`, deger: JSON.stringify({ v: 1, satirlar, elle: null, gecmis: [] }) })), ...ayar.map(([anahtar, j]) => ({ anahtar, deger: JSON.stringify(j) }))] });

describe("20-K-15: approvals of the packages and of the calculators changed in 2.20", () => {
  it("every one of the 74 calculators and the 3 packages has an approval row", () => {
    const kalemler = onayKalemleri();
    const sayi = herHesap((h) => expect(kalemler.find((k) => k.id === h.id), h.id).toBeDefined()).length;
    expect(sayi).toBe(74);
    for (const p of hesapKatalogu().filter((h) => h.paket)) {
      const k = kalemler.find((x) => x.id === p.id);
      expect(k?.grup).toBe("Paketler");
      expect(k?.parcalar).toEqual(PAKET_PARCALARI[p.id]);
      for (const parca of k?.parcalar ?? []) expect(kalemler.some((x) => x.id === parca), `${p.id} → ${parca}`).toBe(true);
    }
    expect(hesapKatalogu().filter((h) => h.paket)).toHaveLength(3);
  });

  it("an approval from before 2.20 does not count for a changed calculator, for every one of them; a fresh one does", () => {
    const degisen = Object.keys(DEGISEN_HESAPLAR);
    for (const id of ["icra-dosya", "icra-vekalet", "vekalet", "karsi-vekalet", "mahsup", "erteleme", "sermayegider", "miras", "saklipay", "kidem", "ihbar", "iseiade", "kotuniyet"]) expect(degisen, id).toContain(id);
    for (const id of degisen) {
      // 2.22 (R-36): each calculator has its own gate day; a fresh approval is one given on or after it
      const d = DEGISEN_HESAPLAR[id]!;
      const taze = { kim: "AY", zaman: `${d.gun}T10:00:00.000Z` };
      expect(onaylandiMi({ [id]: ESKI }, id), id).toBe(false);
      expect(eskiOnayNedeni({ [id]: ESKI }, id), id).toMatch(new RegExp(`^${d.surum.replace(".", "\\.")}'de hesap değişti: .+`));
      expect(onaylandiMi({ [id]: taze }, id), id).toBe(true);
      expect(eskiOnayNedeni({ [id]: taze }, id)).toBeNull();
    }
    // a calculator that did not change keeps its approval
    herHesap((h) => { if (!degisen.includes(h.id)) expect(onaylandiMi({ [h.id]: ESKI }, h.id), h.id).toBe(true); });
  });

  it("a package is approvable only when each part is approved and the tables of all parts have figures", () => {
    const depo = baglam(tablolu()).depo;
    const bos = baglam({}).depo;
    for (const id of Object.keys(PAKET_PARCALARI)) {
      const k = onayKalemleri().find((x) => x.id === id)!;
      const hepsi = Object.fromEntries((k.parcalar ?? []).map((p) => [p, YENI]));
      // no part approved
      const a = ofisOnayTopluDenetle(depo, [id]);
      expect(a[0]?.durum, id).toBe("bekliyor");
      expect(a[0]?.neden, id).toContain("Önce şu hesapları onaylayın");
      expect(onaysizParcalar(k, hepsi)).toEqual([]);
      // all parts approved, tables entered
      const b = ofisOnayTopluDenetle(baglam(tablolu([["ofisOnay", hepsi]])).depo, [id]);
      expect(b[0]?.durum, id).toBe("onaylanabilir");
      // all parts approved but a table figure missing (when a part needs one)
      if (k.rakam.length > 0) {
        const c = ofisOnayTopluDenetle(baglam({ ayar: [{ anahtar: "ofisOnay", deger: JSON.stringify(hepsi) }] }).depo, [id]);
        expect(c[0]?.durum, id).toBe("bekliyor");
        expect(c[0]?.eksik?.length, id).toBeGreaterThan(0);
      }
      // one part still waits
      const eksikParca = Object.fromEntries(Object.entries(hepsi).slice(1));
      expect(ofisOnayTopluDenetle(baglam(tablolu([["ofisOnay", eksikParca]])).depo, [id])[0]?.durum, id).toBe("bekliyor");
    }
    void bos;
  });

  it("asked together with its parts the package is approved in the same confirmation; the answer lists what waits", () => {
    const g = baglam(tablolu());
    const parcalar = PAKET_PARCALARI["kira-paketi"] ?? [];
    const r = ofisOnayTopluYaz({ ...g, kim: "AY" }, { komutId: "k", idler: ["kira-paketi", ...parcalar, "icra-paketi"] });
    if (r.durum !== "plan") throw new Error(JSON.stringify(r));
    expect(r.etkinlik).toMatch(/\d+ onaylandı · 1 bekliyor/);
    const yaz = r.plan.adimlar.map((a) => (a.tur === "ekle" ? String(a.degerler.deger) : a.tur === "yaz" ? String(a.hucreler.find((h) => h.alan === "deger")?.sonra) : "")).join("|");
    expect(yaz).toContain("kira-paketi");
    expect(yaz).not.toContain('"icra-paketi":');
  });

  it("an old approval of a changed calculator can be given again, with the reason shown", () => {
    const g = baglam(tablolu([["ofisOnay", { mahsup: ESKI }]]));
    const s = ofisOnayTopluDenetle(g.depo, ["mahsup"])[0];
    expect(s?.durum).toBe("onaylanabilir");
    expect(s?.neden).toContain("2.20'de hesap değişti");
  });

  it("the tables a package needs are the tables of its parts", () => {
    const k = onayKalemleri().find((x) => x.id === "icra-paketi")!;
    expect(eksikRakamlar(k, () => false).sort()).toEqual([...new Set(["icra-harclari", "aaut-maktu", "aaut-dilim", "harclar"])].sort());
  });
});
