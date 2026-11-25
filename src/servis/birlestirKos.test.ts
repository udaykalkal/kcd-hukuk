import { describe, expect, it } from "vitest";
import { birlestirmeCiftleri, birlestirmeSecenekleri, dosyaTasinacakSatir } from "../oturum/birlestirVeri";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA } from "../oturum/sahteOfis";
import { sahteOturum } from "../oturum/sahteOturum";
import { baglamaSecenekleri, eslesmemisGirdisi } from "../oturum/eslesmemisVeri";
import { birlestirGeriAl, birlestirOturumu, birlestirKos } from "./birlestirKos";

const MUV = SAHTE_DOSYA.muvekkil ?? "";
const DOSYA = SAHTE_DOSYA.dosya ?? "";
const GELIR = SAHTE_DOSYA.gelir ?? "";

/** M-0001 "Kurgu Ltd" and M-0002 "Kurgu Ltd. Şti." (the same client twice); M-0002 holds `n` dosyalar and two tahsilat rows. */
async function hazir(n: number) {
  const t = sahteOturum({ hizliBekle: true });
  t.sheets.elleYaz(MUV, "MÜVEKKİLLER", 1, 15, "NOTLAR");
  t.sheets.elleYaz(MUV, "MÜVEKKİLLER", 3, 1, "M-0002");
  t.sheets.elleYaz(MUV, "MÜVEKKİLLER", 3, 2, "Kurgu Ltd. Şti.");
  t.sheets.elleYaz(MUV, "MÜVEKKİLLER", 3, 3, "Aktif");
  t.sheets.elleYaz(MUV, "MÜVEKKİLLER", 3, 12, "0212 000 00 00");
  for (let i = 0; i < n; i++) {
    t.sheets.elleYaz(DOSYA, "DAVALAR", i + 4, 1, `D-${String(100 + i).padStart(4, "0")}`);
    t.sheets.elleYaz(DOSYA, "DAVALAR", i + 4, 2, "Kurgu Ltd. Şti.");
    t.sheets.elleYaz(DOSYA, "DAVALAR", i + 4, 3, "M-0002");
    t.sheets.elleYaz(DOSYA, "DAVALAR", i + 4, 4, "Derdest");
  }
  for (let i = 0; i < 2; i++) {
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 1, `T-000${i + 1}`);
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 4, "Kurgu Ltd. Şti.");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 5, "M-0002");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 8, "10,00");
    t.sheets.elleYaz(GELIR, "KCD Tahsilatlar", i + 2, 19, "Tahsil edildi");
  }
  await t.oturum.dosyaSec(SAHTE_BAGLANTI_DOSYASI);
  await t.oturum.baglan();
  await t.oturum.kisiSec("ayse@example.test", "gizli1");
  return t;
}
type Hazir = Awaited<ReturnType<typeof hazir>>;
const kos = (t: Hazir, ek: { durdur?: () => boolean; satir?: number } = {}) => birlestirKos({ oturum: birlestirOturumu(t.oturum), kalan: "M-0001", giden: "M-0002", satirSayisi: ek.satir ?? 47, durdur: ek.durdur ?? (() => false), ilerleme: () => undefined, bekle: async (ms) => t.ileri(ms) });
const davaNolar = (t: Hazir) => t.sheets.hucreler(DOSYA, "DAVALAR").slice(1).map((r) => r[2] ?? "");
const muv = (t: Hazir) => t.sheets.hucreler(MUV, "MÜVEKKİLLER");

describe("birlestirKos: a real session over the made-up office", () => {
  it("merges 45 dosyalar and two tahsilat rows in parts, hides the going record, deletes nothing, and one undo takes the whole run back", async () => {
    const t = await hazir(45);
    const once = { davalar: t.sheets.hucreler(DOSYA, "DAVALAR"), tahsilat: t.sheets.hucreler(GELIR, "KCD Tahsilatlar"), muv: muv(t) };
    expect(birlestirmeCiftleri(t.oturum.al().magaza, "2026-11-23").map((c) => c.anahtar)).toEqual(["M-0001|M-0002"]);
    const s = await kos(t);
    expect(s).toMatchObject({ tamam: true, hata: null, durduruldu: false, beklemede: false });
    expect(s.komutlar).toHaveLength(3);
    // every dosya and tahsilat row names the one that stays, with its name
    expect(davaNolar(t).filter((x) => x === "M-0002")).toEqual([]);
    expect(t.sheets.hucreler(DOSYA, "DAVALAR").slice(3).every((r) => r[1] === "Kurgu Ltd" && r[2] === "M-0001")).toBe(true);
    expect(t.sheets.hucreler(GELIR, "KCD Tahsilatlar").slice(1, 3).map((r) => [r[3], r[4]])).toEqual([["Kurgu Ltd", "M-0001"], ["Kurgu Ltd", "M-0001"]]);
    // the going record is still there, marked, with its note; the staying one took the phone and carries the counts
    const bas = muv(t)[0] ?? [];
    const sat2 = muv(t)[2] ?? [];
    const sat1 = muv(t)[1] ?? [];
    expect(muv(t)).toHaveLength(3);
    expect(sat2[bas.indexOf("DURUM")]).toBe("Birleştirildi");
    expect(String(sat2[bas.indexOf("NOTLAR")])).toMatch(/^→ M-0001 ile birleştirildi \(23\.11\.2026, AY\)$/);
    expect(sat1[bas.indexOf("TELEFON")]).toBe("0212 000 00 00");
    expect(sat1[bas.indexOf("TOPLAM DOSYA")]).toBe("46");
    // the lists and the pickers no longer show it; no pair is offered any more
    const m = t.oturum.al().magaza;
    expect(birlestirmeCiftleri(m, "2026-11-23")).toEqual([]);
    expect(birlestirmeSecenekleri(m, "M-0001").map((x) => x.no)).toEqual([]);
    expect(baglamaSecenekleri(m).map((x) => x.no)).toEqual(["M-0001"]);
    // nothing deleted: no row left any tab
    expect(t.sheets.hucreler(DOSYA, "DAVALAR")).toHaveLength(once.davalar.length);
    // one undo for the whole run
    const geri = await birlestirGeriAl(birlestirOturumu(t.oturum), s.komutlar, async (ms) => t.ileri(ms));
    expect(geri).toEqual({ geriAlinan: 3, hata: null });
    expect(davaNolar(t).filter((x) => x === "M-0002")).toHaveLength(45);
    expect(t.sheets.hucreler(GELIR, "KCD Tahsilatlar").slice(1, 3).map((r) => r[4])).toEqual(["M-0002", "M-0002"]);
    const bas2 = muv(t)[0] ?? [];
    expect(muv(t)[2]?.[bas2.indexOf("DURUM")]).toBe("Aktif");
    expect(muv(t)[1]?.[bas2.indexOf("TELEFON")]).toBe("");
    expect(muv(t)[2]?.[bas2.indexOf("NOTLAR")] ?? "").toBe("");
  });

  it("a refusal stops the run with its words and writes nothing; Durdur stops after the part in hand", async () => {
    const t = await hazir(45);
    const dur = await kos(t, { durdur: () => true });
    expect(dur).toMatchObject({ durduruldu: true, tamam: false, komutlar: [] });
    const ayni = await birlestirKos({ oturum: birlestirOturumu(t.oturum), kalan: "M-0001", giden: "M-0001", satirSayisi: 0, durdur: () => false, ilerleme: () => undefined, bekle: async () => undefined });
    expect(ayni.hata).toMatchObject({ kod: "ayni_kayit" });
    let parca = 0;
    const yarim = await kos(t, { durdur: () => parca++ >= 1 });
    expect(yarim).toMatchObject({ durduruldu: true, tamam: false });
    expect(yarim.komutlar).toHaveLength(1);
    // half way: both clients still work, 25 dosyalar remain on the going one
    expect(davaNolar(t).filter((x) => x === "M-0002")).toHaveLength(25);
    expect(muv(t)[2]?.[(muv(t)[0] ?? []).indexOf("DURUM")]).toBe("Aktif");
  });

  it("Eşleşmemiş never suggests a merged record: it is no longer among the müvekkil the suggestions are made from", async () => {
    const t = await hazir(1);
    const nolar = () => eslesmemisGirdisi(t.oturum.al().magaza as never).muvekkiller.map((x) => x.kayitNo);
    expect(nolar()).toEqual(["M-0001", "M-0002"]);
    const s = await kos(t, { satir: 1 });
    expect(s.tamam).toBe(true);
    expect(nolar()).toEqual(["M-0001"]);
  });

  it("merges two dosyalar of one client the same way: the going one stays in its tab, marked, and one undo takes it back", async () => {
    const t = await hazir(0);
    t.sheets.elleYaz(DOSYA, "DAVALAR", 1, (t.sheets.hucreler(DOSYA, "DAVALAR")[0] ?? []).length + 1, "NOTLAR");
    for (const [i, no] of ["D-0100", "D-0101"].entries()) {
      t.sheets.elleYaz(DOSYA, "DAVALAR", i + 4, 1, no);
      t.sheets.elleYaz(DOSYA, "DAVALAR", i + 4, 2, "Kurgu Ltd");
      t.sheets.elleYaz(DOSYA, "DAVALAR", i + 4, 3, "M-0001");
      t.sheets.elleYaz(DOSYA, "DAVALAR", i + 4, 4, "Derdest");
    }
    await t.oturum.baglan();
    const once = t.sheets.hucreler(DOSYA, "DAVALAR");
    const bas = once[0] ?? [];
    expect(dosyaTasinacakSatir(t.oturum.al().magaza, "D-0101")).toBe(0);
    const s = await birlestirKos({ oturum: birlestirOturumu(t.oturum), tur: "dosya", kalan: "D-0100", giden: "D-0101", satirSayisi: 0, durdur: () => false, ilerleme: () => undefined, bekle: async () => undefined });
    expect(s).toMatchObject({ tamam: true, hata: null });
    const satir = (no: string) => t.sheets.hucreler(DOSYA, "DAVALAR").find((r) => r[0] === no) ?? [];
    expect(satir("D-0101")[bas.indexOf("DURUM")]).toBe("Birleştirildi");
    expect(String(satir("D-0101")[bas.indexOf("NOTLAR")])).toMatch(/^→ D-0100 ile birleştirildi/);
    expect(satir("D-0100")[bas.indexOf("DURUM")]).toBe("Derdest");
    expect(t.sheets.hucreler(DOSYA, "DAVALAR")).toHaveLength(once.length);
    const geri = await birlestirGeriAl(birlestirOturumu(t.oturum), s.komutlar, async (ms) => t.ileri(ms));
    expect(geri).toEqual({ geriAlinan: 1, hata: null });
    expect(satir("D-0101")[bas.indexOf("DURUM")]).toBe("Derdest");
  });
});
