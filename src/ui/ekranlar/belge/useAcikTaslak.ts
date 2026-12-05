import { useEffect, useMemo, useRef, type RefObject } from "react";
import { duzMetindenParagraflar, type HukukiSoru, type Taslak, type Yon } from "../../../alan/belge/sorgular";
import type { AcikTaslak } from "../asistan/AsistanKonusma";
import type { EmsalEki, SecilenKarar } from "./BelgeIctihat";
import type { Ileti } from "./belgeSekmeler";
import type { KagitIslemleri } from "./KagitEditor";
import { icerikSurumu, type OneriHedefi } from "./sohbetDurum";
import { surumEkle, taslakMetni, taslakYaz } from "./taslakDurum";

/** The handle the Asistan gets of the open paper: its context, Uygula, Geri al, and the citations of the İçtihat work. */
export function useAcikTaslak(g: {
  guncel: () => Taslak;
  kagit: RefObject<KagitIslemleri | null>;
  kim: string;
  simdi: string;
  /** True while the paper is on screen (always on a page; in the docked view only on its Belge view). */
  gorunur: () => boolean;
  /** Shows a paragraph and puts the caret in it (what "Git" always did). */
  git: (paragrafId: string) => void;
  setIleti: (i: Ileti) => void;
  atifEkle: (k: SecilenKarar) => boolean;
  emsalEkle: (k: SecilenKarar, ek: EmsalEki, soru: HukukiSoru | undefined, yon: Yon | undefined) => boolean;
  onKol: ((kol: AcikTaslak | null) => void) | undefined;
}) {
  const { guncel, kagit, kim, simdi, gorunur, git, setIleti, atifEkle, emsalEkle, onKol } = g;
  /** "Taslağa uygula": an answer of the Agent goes into the paper (over the selection, else at the caret) as one undo step and one line in Sürümler. */
  const sonUygulama = useRef<Taslak["paragraflar"] | null>(null);
  function belgeBaglami() {
    const t = guncel();
    const secim = kagit.current?.hedef();
    if (!secim) return undefined;
    return { ad: t.ad, gorunur: gorunur(), sunuldu: Boolean(t.gonderim), paragraflar: t.paragraflar.map((p) => ({ id: p.id, metin: p.metin })), kayitliSurum: t.surumler[0]?.no ?? 0, metin: taslakMetni(t), secilen: kagit.current?.secilen() ?? "", hedef: { belge: t.id, surum: icerikSurumu(t.paragraflar), secim } };
  }
  function hedefGecerli(hedef: OneriHedefi) {
    const t = guncel();
    return !t.gonderim && hedef.belge === t.id && hedef.surum === icerikSurumu(t.paragraflar);
  }
  const acikTaslak = {
    belge: guncel().id,
    baglam: belgeBaglami,
    git: (id: string): void => git(id),
    uygula(metin: string, hedef?: OneriHedefi): boolean {
      if (!hedef || !hedefGecerli(hedef)) {
        setIleti({ hata: true, metin: "Bu önerinin dayandığı belge değişti. Güncel metin için yeniden öneri isteyin." });
        return false;
      }
      if (!kagit.current?.ekle(duzMetindenParagraflar(metin), { hedef: hedef.secim })) return false;
      sonUygulama.current = guncel().paragraflar;
      taslakYaz(surumEkle(guncel(), kim, "Asistan yanıtı taslağa uygulandı", simdi));
      return true;
    },
    geriAl() {
      if (sonUygulama.current !== guncel().paragraflar) {
        setIleti({ hata: true, metin: "Öneriden sonra belge değişti. Önceki metni Sürümler bölümünden inceleyin." });
        return false;
      }
      kagit.current?.geriAl();
      sonUygulama.current = null;
      taslakYaz(surumEkle(guncel(), kim, "Asistan yanıtı geri alındı", simdi));
      return true;
    },
    yeniden(metin: string): boolean {
      const t = guncel();
      const n = t.paragraflar.length - 1;
      const tumu = { bas: { p: 0, o: 0 }, son: { p: n, o: t.paragraflar[n]?.metin.length ?? 0 } };
      // the text that is about to go is kept as a version of this paper
      if (!t.gonderim) taslakYaz(surumEkle(t, kim, "Yeniden yazılmadan önce", simdi));
      return acikTaslak.uygula(metin, { belge: t.id, surum: icerikSurumu(guncel().paragraflar), secim: tumu });
    },
    atifEkle: (k: SecilenKarar): boolean => atifEkle(k),
    emsalEkle: (k: SecilenKarar, ek: EmsalEki, soru: HukukiSoru | undefined, yon: Yon | undefined): boolean => emsalEkle(k, ek, soru, yon),
  };

  // one handle for the whole life of the window: it always calls the newest closures
  const kolRef = useRef(acikTaslak);
  kolRef.current = acikTaslak;
  const kol = useMemo<AcikTaslak & { git(paragrafId: string): void }>(
    () => ({
      get belge() { return kolRef.current.belge; },
      baglam: () => kolRef.current.baglam(),
      git: (id) => kolRef.current.git(id),
      uygula: (m, h) => kolRef.current.uygula(m, h),
      yeniden: (m) => kolRef.current.yeniden(m),
      geriAl: () => kolRef.current.geriAl(),
      atifEkle: (k) => kolRef.current.atifEkle(k),
      emsalEkle: (k, ek, soru, yon) => kolRef.current.emsalEkle(k, ek, soru, yon),
    }),
    [],
  );
  useEffect(() => {
    onKol?.(kol);
    return () => onKol?.(null);
  }, [onKol, kol]);

  return { acikTaslak };
}
