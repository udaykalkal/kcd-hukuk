import type { RowRef } from "../../cekirdek/kayit";
import { B, T } from "./basliklar";
import { gorevHucreleri } from "./gorev";
import { anlik, dosyaBul, dosyaEtiketi, ekipKisa, isoGun, kayitNo, muvekkilBul, notBul, siradakiNo, tcVar } from "./kural";
import { ekle, hucre, planKur, reddet, ref, sekme, sil, yaz } from "./plan";
import type { Hucre, KayitDeposu, PlanSonuc } from "./tipler";
import { girdiYaz } from "../yazim";

export interface NotGirdi {
  komutId: string;
  dosya?: string;
  m?: string;
  metin: string;
  tur?: string;
  geriArama?: { son?: string; sorumlu?: string };
}

/** The short names of the active team, for the writing rules. */
const ekipKisalari = (store: KayitDeposu): { kisa: string; ad: string }[] => store.ekip.filter((e) => e.aktif).map((e) => ({ kisa: e.kisa, ad: e.ad ?? "" }));

/** A note belongs to one kayıt no: a dosya or a müvekkil. Chats are not stored. */
export function notEkle(store: KayitDeposu, girilen: NotGirdi, simdi: Date, kim: string): PlanSonuc {
  // what was typed is stored in the one written form (docs/VERITABANI.md §8.2b)
  const girdi = girdiYaz(girilen, "not", { metin: "not" }, ekipKisalari(store));
  const dosya = (girdi.dosya ?? "").trim();
  const m = (girdi.m ?? "").trim();
  if ((dosya === "") === (m === "")) return reddet("tek_baglanti");
  const bag = dosya ? dosyaBul(store, dosya) : undefined;
  const kisi = m ? muvekkilBul(store, m) : undefined;
  if (dosya && !bag) return reddet("kayit_yok", "dosya");
  if (m && !kisi) return reddet("kayit_yok", "m");
  const metin = girdi.metin.trim();
  if (!metin) return reddet("zorunlu_alan", "metin");
  if (tcVar(metin)) return reddet("tc_kimlik_yasak", "metin");
  const tur = (girdi.tur ?? "").trim();
  if (tur && tcVar(tur)) return reddet("tc_kimlik_yasak", "tur");
  let geriGun: string | null = null;
  if (girdi.geriArama && "son" in girdi.geriArama) {
    const t = isoGun(girdi.geriArama.son ?? "");
    if (!t) return reddet("gecersiz_tarih", "geriArama.son");
    geriGun = t;
  }
  let sorumlu = kim;
  if (girdi.geriArama) {
    const bulunan = ekipKisa(store, girdi.geriArama.sorumlu?.trim() ? girdi.geriArama.sorumlu : kim);
    if (!bulunan) return reddet("gecersiz_secim", "sorumlu");
    sorumlu = bulunan;
  }
  const an = anlik(simdi);
  const kayit = bag?.kayitNo ?? kisi?.kayitNo;
  if (!kayit) return reddet("tek_baglanti");
  const ad = bag ? dosyaEtiketi(bag) : (kisi?.ad ?? "");
  const no = siradakiNo(store, "N");
  const adimlar = [
    ekle(sekme(store.uygulamaId, store.sekmeId.not, T.not), no, {
      [store.noBaslik]: no,
      [B.tarih]: an.yazi,
      [B.kim]: kim,
      [B.kayit]: kayit,
      [B.kayitAdi]: ad || null,
      [B.not]: metin,
      [B.tur]: tur || "not",
    }),
  ];
  const kirli: RowRef[] = [];
  if (girdi.geriArama) {
    const gno = siradakiNo(store, "G");
    adimlar.push(
      ekle(
        sekme(store.uygulamaId, store.sekmeId.gorev, T.gorev),
        gno,
        gorevHucreleri({
          noBaslik: store.noBaslik,
          kayitNo: gno,
          is: "Müvekkili geri ara",
          son: geriGun,
          saat: null,
          dosyaNo: bag ? bag.kayitNo : null,
          dosya: bag ? dosyaEtiketi(bag) || null : null,
          muvekkilNo: bag ? bag.muvekkilNo : null,
          sorumlu,
          atayan: kim,
          olusturma: an.gun,
          kaynak: "Müvekkil aradı",
          not: null,
          bitis: null,
          tur: "Geri dönüş",
          belge: null,
          takvim: null,
        }),
      ),
    );
    if (geriGun) kirli.push(ref(store.uygulamaId, store.sekmeId.gorev, gno));
  }
  return planKur({ komutId: girdi.komutId, ad: "notEkle", kim, at: an.yazi, adimlar, kirli });
}

/** The words of a note are corrected in place; who wrote it, when and where it belongs stay as they were. */
export function notDuzenle(store: KayitDeposu, girilen: { komutId: string; not: string; metin: string }, simdi: Date, kim: string): PlanSonuc {
  const girdi = girdiYaz(girilen, "not", { metin: "not" }, ekipKisalari(store));
  const n = notBul(store, girdi.not);
  if (!n) return reddet("kayit_yok");
  const metin = girdi.metin.trim();
  if (!metin) return reddet("zorunlu_alan", "metin");
  if (tcVar(metin)) return reddet("tc_kimlik_yasak", "metin");
  const hucreler: Hucre[] = [];
  hucre(hucreler, B.not, n.metin, metin);
  if (hucreler.length === 0) return reddet("degisiklik_yok");
  const r = ref(store.uygulamaId, store.sekmeId.not, kayitNo(n.kayitNo));
  return planKur({ komutId: girdi.komutId, ad: "notDuzenle", kim, at: anlik(simdi).yazi, adimlar: [yaz(r, hucreler)], kirli: [] });
}

/** "Kaldır" on a note: a copy goes to SİLİNENLER with who, when and why; the row is not deleted and its number is retired. */
export function notKaldir(store: KayitDeposu, girdi: { komutId: string; not: string; neden?: string }, simdi: Date, kim: string): PlanSonuc {
  const n = notBul(store, girdi.not);
  if (!n) return reddet("kayit_yok");
  const neden = (girdi.neden ?? "").trim() || "Kaldırıldı";
  const r = ref(store.uygulamaId, store.sekmeId.not, kayitNo(n.kayitNo));
  return planKur({ komutId: girdi.komutId, ad: "notKaldir", kim, at: anlik(simdi).yazi, adimlar: [sil(r, neden)], kirli: [] });
}
