import { useState, type ReactNode } from "react";
import { adayBirlestir, aramaSozuTemizle, atifListeMetni, gorunurAdaylar, ilgiliParca, puanIstemi, puanlariOku, SORU_ISTEMI, sorulariOku, type HukukiSoru } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import { basarisizNotu, type IctihatPlug, type KararOzeti } from "../../../servis/ictihat";
import { FormKarti, FormSatiri, Kapsul, ListeKarti, ListeSatiri } from "../../ds";
import { adayDurumu, emsalYaz, useEmsal, type EmsalAday, type EmsalSonucu } from "./emsalDurum";
import { esZamanliKos } from "../../../cekirdek/esZamanli";
import { emsalSor, type EmsalOturumu } from "./emsalIstek";

/** What the emsal work needs from the window: the draft, its dosya, the names that never go to a search, the session. */
export interface EmsalBaglami {
  taslakId: string;
  /** The draft as it is now. */
  taslak: () => { ad: string; metin: string };
  dosyaNo: string;
  /** The dosya's saved summary, "" when there is none. */
  ozet: string;
  /** The parties' names: no word of them goes into a search. */
  adlar: readonly string[];
  bugun: string;
  oturum: EmsalOturumu;
  /** The request that has the questions stated; the draft's by default. */
  soruIstemi?: string;
}

const ADAY_SAYISI = 30;
const ILK_GORUNEN = 10;
/** This many candidates are opened, so that their scores are made from their own text. */
const METNI_OKUNAN = 6;
const GENIS_NOT = "Bütün sözcükleri birlikte taşıyan karar yok; sözcüklerden herhangi birini taşıyan kararlar gösteriliyor.";
/** The one word of why a candidate is set aside. */
export const ELEME_NEDENI = ["İlgisiz", "Eski", "Zayıf", "Aynısı"] as const;
export const YON_AD = { lehe: "Lehe", aleyhe: "Aleyhe", notr: "Nötr" } as const;
const YON_TON = { lehe: "yaprak", aleyhe: "kiremit", notr: "tas" } as const;
const DURUM_AD = { aday: "", incelendi: "Metin açıldı", eklendi: "Eklendi", elendi: "Elendi" } as const;

/** The künye fields of a search result, for the citation forms. */
export const kunyeGirdisi = (k: KararOzeti) => ({ kimlik: k.kimlik, mahkeme: k.mahkeme, kaynak: k.kaynak, esas: k.esas, karar: k.karar, tarih: k.tarih });

/**
 * "Emsal bul" (§4i A 1–3, 8): the Agent reads the draft and states its legal questions with their search words; the lawyer
 * edits them; each question is searched (about thirty candidates, Yargıtay first) and the candidates are scored by the
 * fixed rubric in one request per question. Contrary decisions are shown with the others.
 */
export function EmsalBul({ plug, baglam, onAc, onAnahtarYok, eylem, bilgi }: { /** The one line before the first press: where the search starts from. */ bilgi?: string; plug: IctihatPlug; baglam: EmsalBaglami; onAc: (a: EmsalAday, soru: HukukiSoru) => void; onAnahtarYok: () => void; eylem?: (a: EmsalAday, soru: HukukiSoru) => ReactNode }) {
  const c = useEmsal(baglam.taslakId);
  const yaz = (f: Parameters<typeof emsalYaz>[1]) => emsalYaz(baglam.taslakId, f);
  const calisiyor = c.asama === "okunuyor" || c.sonuclar.some((s) => s.asama !== "hazir");

  async function sorulariBul() {
    yaz((x) => ({ ...x, asama: "okunuyor", hata: "" }));
    const t = baglam.taslak();
    const y = await emsalSor(
      baglam.oturum,
      { soru: baglam.soruIstemi ?? SORU_ISTEMI, acikBelge: t, ...(baglam.dosyaNo ? { dosya: baglam.dosyaNo } : {}), ...(baglam.ozet ? { ekKaynaklar: [{ ad: "Dava özeti", metin: baglam.ozet }] } : {}) },
      baglam.bugun,
    );
    if (!y.ok) {
      if (y.anahtarYok) onAnahtarYok();
      yaz((x) => ({ ...x, asama: x.sorular.length ? "sorular" : "bos", hata: y.metin }));
      return;
    }
    const sorular = sorulariOku(y.metin).map((s) => ({ ...s, sozler: aramaSozuTemizle(s.sozler, baglam.adlar) })).filter((s) => s.sozler);
    yaz((x) => ({ ...x, asama: "sorular", sorular: sorular.length ? sorular : [{ soru: "", sozler: "" }], hata: sorular.length ? "" : "Asistan taslakta bir hukuki soru bulamadı. Soruyu kendiniz yazın." }));
  }

  async function birSoru(soru: HukukiSoru, i: number) {
    const guncelle = (f: (s: EmsalSonucu) => EmsalSonucu) => yaz((x) => ({ ...x, sonuclar: x.sonuclar.map((s, j) => (j === i ? f(s) : s)) }));
    const q = aramaSozuTemizle(soru.sozler, baglam.adlar);
    const konu=(soru.soru+" "+q).toLocaleLowerCase("tr");
    const oncelik=/anayasa mahkemesi|bireysel başvuru/.test(konu) ? "aym" : /idari|vergi|danıştay|kamulaştırma/.test(konu) ? "danistay" : "yargitay";
    // the Anayasa Mahkemesi is two sources: norm review and individual applications
    const oncelikKaynaklari = oncelik === "aym" ? ["aym_norm", "aym_bb"] : [oncelik];
    const [yargitay, hepsi] = await Promise.all([plug.ara({ q, kaynak: oncelikKaynaklari, limit: ADAY_SAYISI }), plug.ara({ q, limit: ADAY_SAYISI })]);
    if (!hepsi.ok) {
      guncelle((s) => ({ ...s, asama: "hazir", hata: hepsi.kod === "ictihat_uyuyor" ? "Arama hazırlanıyor; birkaç saniye sonra yeniden deneyin." : hataMetni(hepsi.kod, hepsi.p ?? {}) }));
      return;
    }
    let adaylar = adayBirlestir(yargitay.ok ? yargitay.deger : [], hepsi.deger, ADAY_SAYISI,oncelik);
    let genis = "";
    if (!adaylar.length && q.split(/\s+/).filter(Boolean).length > 1) {
      const gevsek = await plug.ara({ q, limit: ADAY_SAYISI, herhangi: true });
      if (gevsek.ok) adaylar = adayBirlestir([], gevsek.deger, ADAY_SAYISI, oncelik);
      if (adaylar.length) genis = GENIS_NOT;
    }
    // R-9: a source that did not answer is said beside the candidates (either of the two searches may have lost one)
    const eksikNot = [genis, basarisizNotu(hepsi.deger) || (yargitay.ok ? basarisizNotu(yargitay.deger) : "")].filter(Boolean).join(" ");
    guncelle((s) => ({ ...s, asama: adaylar.length ? "puanlaniyor" : "hazir", adaylar: adaylar.map((k) => ({ k, durum: "aday" })), ...(eksikNot ? { hata: eksikNot } : {}) }));
    if (!adaylar.length) return;
    const etiket = (n: number) => `A${n + 1}`;
    // the first candidates are opened: their scores come from the part of their own text that touches the question
    const pasajlar = new Map<string, string>();
    await esZamanliKos(adaylar.slice(0, METNI_OKUNAN), 2, async (k) => {
      const r = await plug.karar(k.kimlik);
      if (r.ok && r.deger.metin) pasajlar.set(k.kimlik, ilgiliParca(r.deger.metin, q, soru.soru).metin);
    }).catch(() => undefined);
    const istem = puanIstemi(soru, adaylar.map((k, n) => ({ etiket: etiket(n), kunye: atifListeMetni(k), parca: pasajlar.get(k.kimlik) ?? k.parca })));
    const t = baglam.taslak();
    const y = await emsalSor(
      baglam.oturum,
      { soru: istem.soru, acikBelge: { ad: "Aday kararlar", metin: istem.metin }, ekKaynaklar: [{ ad: `Taslak: ${t.ad}`, metin: t.metin }], ...(baglam.dosyaNo ? { dosya: baglam.dosyaNo } : {}) },
      baglam.bugun,
    );
    if (!y.ok) {
      if (y.anahtarYok) onAnahtarYok();
      guncelle((s) => ({ ...s, asama: "hazir", hata: `Puanlanamadı. ${y.metin}` }));
      return;
    }
    const puanlar = puanlariOku(y.metin, adaylar.map((_, n) => etiket(n)));
    guncelle((s) => ({
      ...s,
      asama: "hazir",
      adaylar: s.adaylar.map((a, n) => {
        const p = puanlar.get(etiket(n));
        return p ? { ...a, puan: p } : a;
      }),
      ...(puanlar.size ? {} : { hata: "Asistan puan vermedi; adaylar puansız gösteriliyor." }),
    }));
  }

  function araVePuanla() {
    const sorular = c.sorular.map((s) => ({ soru: s.soru.trim(), sozler: s.sozler.trim() })).filter((s) => s.soru && s.sozler);
    // the questions fold away while their candidates are shown; "Soruları düzenle" brings them back
    yaz((x) => ({ ...x, asama: "sonuc", sorular, sonuclar: sorular.map((soru) => ({ soru, asama: "araniyor", adaylar: [] })) }));
    // two at a time: the relay answers a third parallel call with "busy", which used to leave questions unscored (E21)
    void esZamanliKos(sorular, 2, (s, i) => birSoru(s, i)).catch(() => undefined);
  }

  const soruDegis = (i: number, alan: keyof HukukiSoru, deger: string) => yaz((x) => ({ ...x, sorular: x.sorular.map((s, j) => (j === i ? { ...s, [alan]: deger } : s)) }));

  return (
    <div className="em">
      <div className="em-bas">
        <button type="button" className={c.asama === "bos" || c.asama === "okunuyor" ? "btn primary" : "btn"} disabled={calisiyor} onClick={() => void sorulariBul()}>{c.asama === "okunuyor" ? "Taslak okunuyor…" : "Emsal bul"}</button>
        {c.asama === "sonuc" ? <button type="button" className="btn" disabled={calisiyor} onClick={() => yaz((x) => ({ ...x, asama: "sorular" }))}>Soruları düzenle</button> : null}
        {c.asama === "bos" || c.asama === "okunuyor" ? <span className="small muted">{bilgi ?? ""}</span> : null}
      </div>
      {c.hata ? <p className="err" role="alert">{c.hata}</p> : null}
      {c.asama === "sorular" ? (
        <FormKarti baslik="Hukuki sorular" etiket="Hukuki sorular">
          {c.sorular.map((s, i) => (
            <FormSatiri key={i}>
              <div className="em-soru">
                <textarea className="textarea" rows={2} aria-label={`${i + 1}. hukuki soru`} placeholder="Hukuki soru" value={s.soru} onChange={(e) => soruDegis(i, "soru", e.target.value)} />
                <input className="input" aria-label={`${i + 1}. sorunun arama sözcükleri`} placeholder="Arama sözcükleri" value={s.sozler} onChange={(e) => soruDegis(i, "sozler", e.target.value)} />
                <button type="button" className="btn ghost sm" aria-label={`Kaldır: ${i + 1}. soru`} onClick={() => yaz((x) => ({ ...x, sorular: x.sorular.filter((_, j) => j !== i) }))}>Kaldır</button>
              </div>
            </FormSatiri>
          ))}
          <FormSatiri>
            <div className="em-bas">
              <button type="button" className="btn primary sm" disabled={calisiyor || !c.sorular.some((s) => s.soru.trim() && s.sozler.trim())} onClick={araVePuanla}>Ara ve puanla</button>
              {c.sorular.length < 4 ? <button type="button" className="btn sm" onClick={() => yaz((x) => ({ ...x, sorular: [...x.sorular, { soru: "", sozler: "" }] }))}>Soru ekle</button> : null}
            </div>
          </FormSatiri>
        </FormKarti>
      ) : null}
      {c.sonuclar.map((s, i) => <SoruSonucu key={`${i}-${s.soru.soru}`} s={s} taslakId={baglam.taslakId} onAc={(a) => onAc(a, s.soru)} {...(eylem ? { eylem: (a: EmsalAday) => eylem(a, s.soru) } : {})} />)}
      {c.sonuclar.length ? <p className="small muted em-not">Puan Asistan’ın tahminidir. Arama ofisin karar setinde yapılır, her kararı kapsamaz; sonraki bir içtihadı birleştirme kararı ya da yasa değişikliği sonucu değiştirebilir. Kararı okumadan dayanmayın.</p> : null}
    </div>
  );
}

/** The candidates of one question: one card, the best ten first (and the best contrary one), the rest on request. */
function SoruSonucu({ s, taslakId, onAc, eylem }: { s: EmsalSonucu; taslakId: string; onAc: (a: EmsalAday) => void; eylem?: (a: EmsalAday) => ReactNode }) {
  const [hepsi, setHepsi] = useState(false);
  const [eleme, setEleme] = useState<string | null>(null);
  const gorunen = hepsi ? gorunurAdaylar(s.adaylar, s.adaylar.length) : gorunurAdaylar(s.adaylar, ILK_GORUNEN);
  const durum = s.asama === "araniyor" ? "Aranıyor…" : s.asama === "puanlaniyor" ? "Puanlanıyor…" : s.adaylar.length ? `${s.adaylar.length} aday` : undefined;
  return (
    <ListeKarti baslik={s.soru.soru} bilgi={durum} sinif="em-liste">
      {s.hata ? <li className="em-ileti"><p className="err small" role="alert">{s.hata}</p></li> : null}
      {s.asama === "hazir" && !s.hata && s.adaylar.length === 0 ? <li className="em-ileti"><p className="small muted">Bu sözlerle karar bulunamadı. Sözcükleri değiştirip yeniden arayın.</p></li> : null}
      {gorunen.map((a) => {
        const g = kunyeGirdisi(a.k);
        const kunye = atifListeMetni(g);
        return (
          <ListeSatiri
            key={a.k.kimlik}
            ton={a.durum === "elendi" ? "tas" : a.puan ? YON_TON[a.puan.yon] : "gok"}
            sinif={a.durum === "elendi" ? "em-elendi" : undefined}
            baslik={kunye}
            alt={a.puan?.neden || a.k.parca}
            onClick={() => onAc(a)}
            sag={
              a.puan ? (
                <>
                  <Kapsul ton="gok" baslik="Uygunluk: Asistan’ın tahmini">{a.puan.toplam}</Kapsul>
                  <Kapsul ton={YON_TON[a.puan.yon]}>{YON_AD[a.puan.yon]}</Kapsul>
                </>
              ) : undefined
            }
            ek={
              <div className="em-eylem">
                <button type="button" className="btn sm" onClick={() => onAc(a)}>Kararı aç</button>
                {eylem ? eylem(a) : null}
                {a.durum !== "aday" ? <span className="small muted">{DURUM_AD[a.durum]}{a.neden ? ` · ${a.neden}` : ""}</span> : null}
                {a.durum === "elendi" ? (
                  <button type="button" className="btn ghost sm" onClick={() => adayDurumu(taslakId, a.k.kimlik, "aday")}>Geri al</button>
                ) : a.durum !== "eklendi" ? (
                  eleme === a.k.kimlik ? (
                    <span className="em-neden" role="group" aria-label="Neden elendi">
                      {ELEME_NEDENI.map((n) => <button key={n} type="button" className="chip" onClick={() => { adayDurumu(taslakId, a.k.kimlik, "elendi", n); setEleme(null); }}>{n}</button>)}
                    </span>
                  ) : (
                    <button type="button" className="btn ghost sm" aria-label={`Ele: ${kunye}`} onClick={() => setEleme(a.k.kimlik)}>Ele</button>
                  )
                ) : null}
              </div>
            }
          />
        );
      })}
      {!hepsi && gorunen.length < s.adaylar.length ? (
        <li className="em-ileti"><button type="button" className="btn ghost sm" onClick={() => setHepsi(true)}>Tüm adayları göster ({s.adaylar.length})</button></li>
      ) : null}
    </ListeKarti>
  );
}
