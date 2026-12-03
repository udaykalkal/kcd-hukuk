import { red, tamam } from "../cekirdek/yanit";
import type { TakvimOlay, TakvimPlug } from "./takvim";

export interface SahteTakvim extends TakvimPlug {
  /** A hand edit in Calendar by someone else. */
  elleDegistir(takvim: string, id: string, degisim: Partial<TakvimOlay>): void;
  elleSil(takvim: string, id: string): void;
  /** An event made by hand, with no marker. A test or the fake office may name its id. */
  elleEkle(takvim: string, olay: Omit<TakvimOlay, "id" | "takvim" | "tekrarli"> & { tekrarli?: boolean; id?: string }): string;
  olaylar(takvim: string): TakvimOlay[];
  hataVer(kod: "kota" | "baglanti_yok", n?: number): void;
  /** The name Google would call this calendar. */
  adVer(takvim: string, ad: string): void;
  cagriSayisi(): number;
}

const gunSayisi = (s: string) => s.slice(0, 10);

/** Calendar in memory, with ids, the marker search, and hand edits for the tests and the fake build. */
export function takvimSahte(): SahteTakvim {
  const takvimler = new Map<string, Map<string, TakvimOlay>>();
  let sayac = 0;
  let cagri = 0;
  let hata: { kod: "kota" | "baglanti_yok"; kalan: number } | null = null;
  const adlar = new Map<string, string>();
  const al = (t: string) => {
    let m = takvimler.get(t);
    if (!m) takvimler.set(t, (m = new Map()));
    return m;
  };
  const ariza = () => {
    cagri++;
    if (!hata || hata.kalan <= 0) return null;
    hata.kalan--;
    return red(hata.kod);
  };
  const aralikta = (t: string, bas: string, bit: string) => [...al(t).values()].filter((o) => gunSayisi(o.baslangic) < bit && (o.tumGun ? o.bitis > bas : gunSayisi(o.bitis) >= bas));
  return {
    async listele(t, bas, bit) {
      return ariza() ?? tamam(aralikta(t, bas, bit));
    },
    // the fake holds each occurrence as its own event, so what is seen is what is stored
    async gorunenler(t, bas, bit) {
      return ariza() ?? tamam({ ad: adlar.get(t) ?? "", olaylar: aralikta(t, bas, bit).map((o) => ({ ...o })) });
    },
    adVer: (t, ad) => void adlar.set(t, ad),
    async al(t, id) {
      return ariza() ?? tamam(al(t).get(id) ?? null);
    },
    async bul(t, isaret) {
      return ariza() ?? tamam([...al(t).values()].find((o) => o.aciklama.includes(isaret)) ?? null);
    },
    async olustur(t, girdi, kimlik) {
      const a = ariza();
      if (a) return a;
      // like Calendar: an event with this fixed id answers "already exists" and the caller gets that one's id
      if (kimlik && al(t).has(kimlik)) return tamam(kimlik);
      const id = kimlik ?? `ev_${++sayac}`;
      al(t).set(id, { ...girdi, id, takvim: t, tekrarli: false });
      return tamam(id);
    },
    async guncelle(t, id, girdi) {
      const a = ariza();
      if (a) return a;
      const var_ = al(t).get(id);
      if (!var_) return red("kayit_yok");
      al(t).set(id, { ...var_, ...girdi });
      return tamam(undefined);
    },
    async sil(t, id) {
      const a = ariza();
      if (a) return a;
      al(t).delete(id);
      return tamam(undefined);
    },
    elleDegistir(t, id, d) {
      const var_ = al(t).get(id);
      if (var_) al(t).set(id, { ...var_, ...d });
    },
    elleSil: (t, id) => void al(t).delete(id),
    elleEkle(t, o) {
      const id = o.id ?? `ev_${++sayac}`;
      al(t).set(id, { tekrarli: false, ...o, id, takvim: t });
      return id;
    },
    olaylar: (t) => [...al(t).values()],
    hataVer(kod, n = 1) {
      hata = { kod, kalan: n };
    },
    cagriSayisi: () => cagri,
  };
}
