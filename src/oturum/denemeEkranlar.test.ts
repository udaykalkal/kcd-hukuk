import { describe, expect, it } from "vitest";
import { ara } from "../alan/ara/sorgular";
import { turTanimiAl } from "../sema/tur";
import { tabloKur, type Magaza } from "./baglan";
import { belgeGorunumu } from "./belgeVeri";
import { bugunVeriKur } from "./bugunVeri";
import { denemeGizle } from "./deneme";
import { eslesmemisGirdisi, eslesmemisListesi } from "./eslesmemisVeri";
import { maliGirdisi } from "./maliPano";
import { gelirVeriKur, masrafVeriKur, muvekkilSecenekleri } from "./maliVeri";
import { ofisFotografi } from "./ortak";
import { kur } from "./sahteKur";

/** Adds one row to a tab of the store, in the raw grid AND in the parsed records (the tab is read again from the grid). */
function ekle(m: Magaza, rol: string, tur: string, satir: Record<string, string>): void {
  const d = m.dosyalar[rol];
  const i = d?.tablolar.findIndex((t) => t.sekme.tur === tur && t.ham) ?? -1;
  const t = d?.tablolar[i];
  const tanim = turTanimiAl(rol, tur);
  if (!d || !t?.ham || !tanim) throw new Error(`fixture ${rol} ${tur}`);
  const baslik = t.ham[t.sekme.baslikSatiri - 1] ?? [];
  const yeni = baslik.map((h) => {
    const a = tanim.alanlar.find((x) => x.basliklar.includes(String(h)));
    return a ? (satir[a.alan] ?? "") : "";
  });
  d.tablolar[i] = tabloKur(rol, t.sekme, t.baslik ?? "", [...t.ham, yeni]);
}

/** The fake office plus one test dosya D-9001 (büro KCD), its müvekkil M-9001, a hearing, a toplantı, a tahsilat and a belge tied to it. */
async function denemeli(goster: boolean): Promise<Magaza> {
  const { o } = await kur();
  const m = structuredClone(o.al().magaza as Magaza);
  ekle(m, "dosya", "DAVALAR", { kayit: "D-9001", muvekkilNo: "M-9001", muvekkil: "Zdn Müvekkil", konu: "Program denemesi", buro: "KCD", durum: "Derdest" });
  ekle(m, "muvekkil", "MUVEKKILLER", { kayit: "M-9001", ad: "Zdn Müvekkil", durum: "Aktif" });
  ekle(m, "durusma", "DURUSMALAR", { kayit: "H-9001", dosya: "D-9001", tarih: "30.11.2026", saat: "10:00", mahkeme: "Zdn Mahkemesi", davaci: "Zdn Müvekkil" });
  ekle(m, "uygulama", "GOREVLER", { kayit: "G-9001", dosyaNo: "D-9001", gorev: "Zdn toplantısı", son: "30.11.2026", durum: "Açık" });
  ekle(m, "gelir", "TAHSILAT", { kayit: "T-9001", dosyaNo: "D-9001", muvekkilNo: "M-9001", muvekkil: "Zdn Müvekkil", net: "1000", tarih: "20.11.2026" });
  ekle(m, "uygulama", "BELGE_KAYITLARI", { kayit: "B-9001", dosyaNo: "D-9001", ad: "Zdn dilekçesi" });
  if (goster && m.baglanti) m.baglanti.ayarlar.denemeKayitlariGoster = true;
  return m;
}

/** Everything a screen builds from the store, as text: the screen-data builders and the ⌘K index. */
function ekranlar(m: Magaza): Record<string, string> {
  const g = denemeGizle(m) as Magaza;
  const f = ofisFotografi(g);
  const izgara = f ? { ...f, emekli: [...f.emekli] } : null;
  const belgeler = belgeGorunumu(g, [], "AD");
  return {
    izgara: JSON.stringify(izgara),
    bugun: JSON.stringify(bugunVeriKur(g, { kim: "AD", bekleyen: [], pasifler: [] })),
    gelir: JSON.stringify(gelirVeriKur(g)),
    masraf: JSON.stringify(masrafVeriKur(g)),
    mali: JSON.stringify(maliGirdisi(g)),
    eslesmemis: JSON.stringify([eslesmemisGirdisi(g), eslesmemisListesi(g)]),
    muvekkiller: JSON.stringify(muvekkilSecenekleri(g)),
    belgeler: JSON.stringify(belgeler),
    ara: JSON.stringify(izgara ? ara({ izgara, belgeler: belgeler?.satirlar ?? [], bugun: "2026-11-25" }, "Zdn") : null),
  };
}

describe("deneme kayıtları hiçbir ekran verisinde görünmez", () => {
  it("D-9001, M-9001 and everything tied to them are in none of the screen data", async () => {
    const m = await denemeli(false);
    for (const [ad, metin] of Object.entries(ekranlar(m))) {
      expect(metin, ad).not.toMatch(/9001|Zdn/);
    }
  });
  it("with the setting on they appear", async () => {
    const m = await denemeli(true);
    const e = ekranlar(m);
    for (const ad of ["izgara", "bugun", "gelir", "mali", "muvekkiller", "belgeler", "ara"]) expect(e[ad], ad).toMatch(/9001|Zdn/);
  });
});
