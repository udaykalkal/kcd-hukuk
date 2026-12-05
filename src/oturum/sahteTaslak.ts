/**
 * The drafts of a case for the tests and the fake build: it keeps the relay's rules (the writer is who is signed in, a
 * save names the version it started from, nothing is removed). `kisi` is who is signed in now.
 */
import { red, tamam } from "../cekirdek/yanit";
import type { TaslakKapisi, UzakTaslak } from "../google/taslak";

export interface SahteTaslak extends TaslakKapisi {
  /** Every record, as the database holds it. */
  kayitlar: Map<string, UzakTaslak>;
  /** True: every call fails as with no network. */
  kopuk: boolean;
  /** How many saves were accepted or refused. */
  yazma: number;
}

export function taslakSahte(kisi: () => string, tohum: readonly UzakTaslak[] = [], simdi: () => Date = () => new Date()): SahteTaslak {
  const kayitlar = new Map<string, UzakTaslak>(tohum.map((t) => [t.id, { ...t }]));
  const o: SahteTaslak = {
    kayitlar,
    kopuk: false,
    yazma: 0,
    async liste() {
      if (o.kopuk) return red("baglanti_yok");
      const ben = kisi().toLowerCase();
      return tamam([...kayitlar.values()].filter((t) => t.sahip === ben || !t.arsiv).map(({ kayit: _k, ...t }) => t));
    },
    async oku(id) {
      if (o.kopuk) return red("baglanti_yok");
      const t = kayitlar.get(id);
      return !t || (t.arsiv && t.sahip !== kisi().toLowerCase()) ? red("taslak_yok") : tamam({ ...t });
    },
    async yaz(id, g) {
      if (o.kopuk) return red("baglanti_yok");
      o.yazma += 1;
      const ben = kisi().toLowerCase();
      const once = kayitlar.get(id);
      if (g.beklenen.toLowerCase() !== ben || (once && once.sahip !== ben)) return red("taslak_baskasinin");
      if (once && once.kayit === g.kayit && once.arsiv === g.arsiv) return tamam({ surum: once.surum, guncel: once.guncel });
      if (once && once.surum !== g.taban) return red("cakisma");
      const yeni: UzakTaslak = { id, sahip: ben, dosyaNo: g.dosyaNo, ad: g.ad, arsiv: g.arsiv, kayit: g.kayit, surum: (once ? once.surum : g.taban) + 1, guncel: simdi().toISOString() };
      kayitlar.set(id, yeni);
      return tamam({ surum: yeni.surum, guncel: yeni.guncel });
    },
  };
  return o;
}
