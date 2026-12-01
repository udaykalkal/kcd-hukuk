import { useEffect, useRef, useState, type RefObject } from "react";
import {
  alintiliAtif,
  atifKontrolu,
  atifiKaydet,
  atifListeMetni,
  atifMetni,
  kaynakcayaEkle,
  ozetliAtif,
  type AtifSonucu,
  type BicimliParagraf,
  type HukukiSoru,
  type OkunanKarar,
  type Taslak,
  type Yon,
} from "../../../alan/belge/sorgular";
import type { IctihatPlug } from "../../../servis/ictihat";
import type { useOturumOpsiyonel } from "../../kancalar";
import type { EmsalEki, SecilenKarar } from "./BelgeIctihat";
import type { Ileti } from "./belgeSekmeler";
import { bulguSatiri } from "./bulguMetni";
import { canliBulgular, dogrulanacakOku } from "./dogrulanacak";
import { emsalDosyayaKaydet } from "./emsalKaydet";
import type { KagitIslemleri } from "./KagitEditor";
import { surumEkle, taslakYaz } from "./taslakDurum";

/** What the lawyer cites: the insertions of decisions, the citation check, and the check before a file leaves. */
export function useBelgeAtif(g: {
  oturum: ReturnType<typeof useOturumOpsiyonel>;
  ictihatPlug: IctihatPlug | null;
  baglandi: boolean;
  taslak: Taslak;
  guncel: () => Taslak;
  kagit: RefObject<KagitIslemleri | null>;
  kim: string;
  simdi: string;
  setIleti: (i: Ileti) => void;
}) {
  const { oturum, ictihatPlug, baglandi, taslak, guncel, kagit, kim, simdi, setIleti } = g;
  // what the lawyer cited is collected at the end of the draft unless they turn it off
  const [kaynakca, setKaynakca] = useState(true);
  const [atifSonuc, setAtifSonuc] = useState<AtifSonucu[] | null>(null);
  const [atifBakiliyor, setAtifBakiliyor] = useState(false);
  const atifSira=useRef(0);
  const atifHatalari = (atifSonuc ?? []).filter((s) => !s.tamam);
  useEffect(()=>setAtifSonuc(null),[taslak.paragraflar,taslak.atiflar]);

  /** The decision goes to the dosya's Emsal list, which is also the office's Emsal library; the legal question is its tag. */
  async function emsalaKaydet(k: SecilenKarar, soru?: HukukiSoru, yon?: Yon) {
    const islem = oturum?.islem;
    if (!islem || !baglandi || !taslak.dosyaNo) return;
    const s = await emsalDosyayaKaydet(islem, taslak.dosyaNo, k, soru, yon);
    if (s) setIleti(s);
  }

  /** One insert into the paper: one undo step, one line in Sürümler, and the decision in the list at the end of the draft. */
  function karariYaz(k: SecilenKarar, par: BicimliParagraf[], ne: string, secenek: { nokta?: { x: number; y: number }; bosluk?: boolean } = {}, emsal: { soru?: HukukiSoru | undefined; yon?: Yon | undefined; ozet?: true } = {}): boolean {
    // the words the search was made from stay: the citation goes in after them
    const sonra = kaynakca ? { sonra: (p: Taslak["paragraflar"], id: () => string) => kaynakcayaEkle(p, k, id) } : {};
    if (!kagit.current?.ekle(par, { ...secenek, secimSonrasi: true, ...sonra })) return false;
    // the same step also keeps the decision in the dosya's Emsal list (one already there is not added twice)
    void emsalaKaydet(k, emsal.soru, emsal.yon);
    // the draft remembers what it cites, for the Atıf kontrolü
    const t = surumEkle(guncel(), kim, `${ne} · ${atifListeMetni(k)}`, simdi);
    taslakYaz({ ...t, atiflar: atifiKaydet(t.atiflar, { ...k, ...(emsal.soru?.soru ? { soru: emsal.soru.soru } : {}), ...(emsal.ozet ? { ozet: true as const } : {}) }) });
    return true;
  }
  /** A decision of the emsal work: the passage copied from its text after the künye, or the lawyer's summary with no quotation marks. */
  const emsalEkle = (k: SecilenKarar, ek: EmsalEki, soru: HukukiSoru | undefined, yon: Yon | undefined): boolean =>
    "alinti" in ek
      ? karariYaz(k, [{ metin: "" }, { metin: alintiliAtif(k, ek.alinti), girinti: 1 }], "Emsal alıntısı eklendi", {}, { soru, yon })
      : karariYaz(k, [{ metin: ozetliAtif(k, ek.ozet) }], "Emsal özeti eklendi", { bosluk: true }, { soru, yon, ozet: true });

  /** "Atıf kontrolü": every decision the draft cites is read again from the case-law server. */
  async function atifKontroluYap(): Promise<AtifSonucu[]> {
    const atiflar = guncel().atiflar ?? [];
    const once=guncel();
    const sira=++atifSira.current;
    setAtifBakiliyor(true);
    const kararlar = new Map<string, OkunanKarar | "yok" | "hata">();
    await Promise.all(
      [...new Set(atiflar.map((a) => a.kimlik))].map(async (id) => {
        const r = await ictihatPlug?.karar(id);
        if (!r) {kararlar.set(id,"hata");return;}
        kararlar.set(id, r.ok ? r.deger : r.kod === "kayit_yok" ? "yok" : "hata");
      }),
    );
    const s = atifKontrolu(atiflar, once.paragraflar, kararlar);
    if(sira===atifSira.current) {setAtifSonuc(once===guncel() ? s : null);setAtifBakiliyor(false);}
    return s;
  }
  /**
   * Before a file leaves (to Drive or the computer) the citations are checked and the red findings of the program's checker are
   * shown; when there is something the lawyer is told and may go on. Nothing is blocked.
   */
  async function atifOnce(ad: string, devam: () => void) {
    const kirmiziTum = canliBulgular(guncel(), dogrulanacakOku(taslak.id)).filter((b) => b.seviye === "hata");
    const kirmiziYaz = (l: typeof kirmiziTum) => (l.length ? `${l.length} kırmızı bulgu var (${bulguSatiri(l[0] as (typeof l)[number])}${l.length > 1 ? " …" : ""})` : "");
    // nothing cited: the file leaves at once
    const once=guncel();
    if (!once.atiflar?.length && !atifKontrolu([],once.paragraflar,new Map()).length) {
      if (!kirmiziTum.length) devam();
      else setIleti({ hata: true, metin: `${kirmiziYaz(kirmiziTum)}; Kontrol sekmesinde işaretli.`, eylem: { ad, yap: devam } });
      return;
    }
    const kotu = (await atifKontroluYap()).filter((s) => !s.tamam).length;
    if (once !== guncel()) {setIleti({hata:true,metin:"Belge değişti. Güncel sürümde kontrolü yeniden çalıştırın."});return;}
    // one notice for a decision that is not among the supplied ones: the citation check already says it, so the checker's `atif` findings are not said again
    const kirmizi = kotu ? kirmiziTum.filter((b) => b.tur !== "atif") : kirmiziTum;
    if (!kotu && !kirmizi.length) devam();
    else setIleti({ hata: true, metin: `${[kotu ? `${kotu} atıf kontrolden geçmedi` : "", kirmiziYaz(kirmizi)].filter(Boolean).join("; ")}; Kontrol sekmesinde işaretli.`, eylem: { ad, yap: () => {if(once===guncel()) devam();else setIleti({hata:true,metin:"Belge değişti. Kontrolü yenileyin."});} } });
  }
  const atifEkle = (k: SecilenKarar, nokta?: { x: number; y: number }) => karariYaz(k, [{ metin: atifMetni(k) }], "İçtihat atfı eklendi", { bosluk: true, ...(nokta ? { nokta } : {}) });
  const alintiEkle = (k: SecilenKarar, secilen: string) => {
    const parca = secilen.replace(/\s+/g, " ").trim();
    if (parca) karariYaz(k, [{ metin: "" }, { metin: `\u201c${parca}\u201d`, girinti: 1 }, { metin: atifMetni(k), girinti: 1 }], "İçtihattan alıntı eklendi");
  };

  return { kaynakca, setKaynakca, atifSonuc, atifBakiliyor, atifHatalari, atifKontroluYap, atifOnce, atifEkle, alintiEkle, emsalEkle };
}
