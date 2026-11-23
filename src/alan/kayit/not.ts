import type { RowRef } from "../../cekirdek/kayit";
import { B, T } from "./basliklar";
import { gorevHucreleri } from "./gorev";
import { anlik, dosyaBul, dosyaEtiketi, ekipKisa, isoGun, muvekkilBul, siradakiNo, tcVar } from "./kural";
import { ekle, planKur, reddet, ref, sekme } from "./plan";
import type { KayitDeposu, PlanSonuc } from "./tipler";

export interface NotGirdi {
  komutId: string;
  dosya?: string;
  m?: string;
  metin: string;
  tur?: string;
  geriArama?: { son?: string; sorumlu?: string };
}

/** A note belongs to one kayıt no: a dosya or a müvekkil. Chats are not stored. */
export function notEkle(store: KayitDeposu, girdi: NotGirdi, simdi: Date, kim: string): PlanSonuc {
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
