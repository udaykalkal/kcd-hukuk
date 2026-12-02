import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent, type ReactNode } from "react";
import type { TurIs } from "../../../alan/asistan/sorgular";
import { Ikon } from "../../app/Ikon";
import type { BilgisayardanEk } from "./BilgisayardanEk";
import { KOMUTLAR, isAdi, komutAra, komutSuz, komutuCikar, yerTutucu, type Komut, type KomutKimligi } from "./komutlar";

export interface BestecideCip {
  anahtar: string;
  ad: string;
  /** The words for the remove button, "Kaldır: …". */
  kaldirEtiketi: string;
  kaldir: () => void;
}

export interface BestecideEksik {
  metin: string;
  /** The action that fixes it, drawn as one small button; absent when typing fixes it. */
  eylem?: { ad: string; calistir: () => void };
}

export interface BesteciProps {
  yazi: string;
  onYazi: (y: string) => void;
  /** The job of this turn; "sor" is plain writing. */
  is: TurIs;
  onIs: (is: TurIs) => void;
  /** The commands that can run here (the ones that cannot are not listed). */
  komutlar: readonly KomutKimligi[];
  onAyarKomutu: (k: "model" | "maskele" | "yeni") => void;
  /** The kind of report, shown only when the job is "Rapor". */
  rapor: string;
  raporlar: readonly string[];
  onRapor: (r: string) => void;
  /** What will be read besides the text: documents, decisions, a template, computer files, the mask. Each removable. */
  cipler: readonly BestecideCip[];
  ek: BilgisayardanEk;
  /** The lines of the ＋ menu; a line that is absent is not drawn. */
  kaynakMenusu: { dosyadanSec?: () => void; dosyadanSecAd?: string; bilgisayardanEkle: boolean; ictihatEkle?: () => void };
  /** The panel the `/model` command opens, drawn above the text box. */
  panel?: ReactNode;
  onPanelKapat?: () => void;
  eksik: BestecideEksik | null;
  /** A calm note beside the send button that never blocks (a document that will be cut). */
  not?: string | undefined;
  gonderilebilir: boolean;
  gonderiliyor: boolean;
  kapali: boolean;
  gonder: () => void;
  /** The context line above the box. */
  baglam: ReactNode;
  /** What the job proposes to read from the file's folder, drawn under the context line. */
  oneri?: ReactNode;
  /** The quiet suggestion of another job for what is typed; pressing sets the chip. */
  niyet?: { etiket: string; sec: () => void } | undefined;
  /** The privacy line under the box; empty once a conversation exists. */
  gizlilik: string;
  /** The jobs the situation makes most relevant, first first, each with its short reason (from `oneriler`; it only orders the list). */
  siralama?: readonly { is: TurIs; neden: string }[];
  /** Raised each time the box should take the caret at the end of the text. */
  odak: number;
  kutuId?: string;
  etiket: string;
}

/**
 * The one composer of the Asistan: the context line, the chips, the box and exactly three controls: ＋ (sources), / (commands) and
 * send. Plain writing sends as "Sor"; a slash word chooses the job of this one turn and leaves what was typed as it is
 * (02-ASISTAN.md section 3). The composer decides nothing about a job: it draws what `turKur` said, which the parent hands in.
 */
export function Besteci(p: BesteciProps) {
  const kutu = useRef<HTMLTextAreaElement>(null);
  const girdi = useRef<HTMLInputElement>(null);
  const kok = useRef<HTMLDivElement>(null);
  const [imlec, setImlec] = useState(0);
  const [sustu, setSustu] = useState(false);
  const [odakIndeks, setOdakIndeks] = useState(0);
  const [kaynakAcik, setKaynakAcik] = useState(false);
  const [listeZorla, setListeZorla] = useState(false);
  const [dahaFazla, setDahaFazla] = useState(false);

  const anahtar = !sustu ? komutAra(p.yazi, Math.min(imlec, p.yazi.length)) : null;
  const sorgu = anahtar?.sorgu ?? "";
  const kullanilabilir = KOMUTLAR.filter((k) => p.komutlar.includes(k.kimlik));
  const liste = anahtar || listeZorla ? komutSuz(kullanilabilir, sorgu) : [];
  const listeAcik = liste.length > 0 && (anahtar !== null || listeZorla) && !p.kapali;

  useEffect(() => { setOdakIndeks(0); }, [sorgu, listeAcik]);

  useEffect(() => {
    if (p.odak === 0) return;
    const k = kutu.current;
    if (!k) return;
    k.focus();
    k.setSelectionRange(k.value.length, k.value.length);
    // only when the parent asks for the caret
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.odak]);

  // a menu closes when the lawyer presses outside it
  useEffect(() => {
    if (!kaynakAcik && !listeAcik) return;
    const disarida = (e: MouseEvent) => {
      if (kok.current && !kok.current.contains(e.target as Node)) { setKaynakAcik(false); setListeZorla(false); setSustu(true); }
    };
    document.addEventListener("mousedown", disarida);
    return () => document.removeEventListener("mousedown", disarida);
  }, [kaynakAcik, listeAcik]);

  function sec(k: Komut) {
    const bas = anahtar?.bas ?? imlec;
    const son = anahtar?.son ?? imlec;
    const yeni = komutuCikar(p.yazi, bas, son);
    setListeZorla(false);
    setSustu(false);
    if (k.kimlik === "model" || k.kimlik === "maskele" || k.kimlik === "yeni") {
      p.onYazi(yeni);
      p.onAyarKomutu(k.kimlik);
    } else {
      p.onYazi(yeni);
      p.onIs(k.kimlik);
    }
    const konum = Math.min(bas, yeni.length);
    setImlec(konum);
    requestAnimationFrame(() => { kutu.current?.focus(); kutu.current?.setSelectionRange(konum, konum); });
  }

  function tus(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (listeAcik) {
      if (e.key === "ArrowDown") { e.preventDefault(); setOdakIndeks((i) => (i + 1) % liste.length); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setOdakIndeks((i) => (i - 1 + liste.length) % liste.length); return; }
      if ((e.key === "Enter" || e.key === "Tab") && !e.nativeEvent.isComposing) { e.preventDefault(); const k = liste[odakIndeks]; if (k) sec(k); return; }
      if (e.key === "Escape") { e.preventDefault(); setSustu(true); setListeZorla(false); return; }
    }
    if (e.key === "Escape" && kaynakAcik) { setKaynakAcik(false); return; }
    // Enter sends, Shift+Enter starts a new line; an Enter that only finishes composing a letter is left alone
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    if (p.gonderilebilir) p.gonder();
  }

  function yapistir(e: ClipboardEvent<HTMLTextAreaElement>) {
    const dosyalar = Array.from(e.clipboardData.files);
    if (dosyalar.length === 0 || !p.ek.acik) return;
    e.preventDefault();
    void p.ek.al(dosyalar);
  }

  /** The ONE list of the ＋ button: sources first, then the tasks, the most relevant first (at most five, then "Diğer görevler"). */
  const isKomutlari = kullanilabilir.filter((k) => k.kimlik !== "model" && k.kimlik !== "maskele" && k.kimlik !== "yeni");
  const onde = (p.siralama ?? []).flatMap((o) => { const k = isKomutlari.find((x) => x.kimlik === o.is); return k ? [{ k, neden: o.neden }] : []; });
  const gorevler = [...onde, ...isKomutlari.filter((k) => !onde.some((o) => o.k.kimlik === k.kimlik)).map((k) => ({ k, neden: "" })), ...kullanilabilir.filter((k) => !isKomutlari.includes(k)).map((k) => ({ k, neden: "" }))];
  const gorunenGorev = dahaFazla ? gorevler : gorevler.slice(0, 5);
  function gorevSec(k: Komut) {
    setKaynakAcik(false);
    setDahaFazla(false);
    if (k.kimlik === "model" || k.kimlik === "maskele" || k.kimlik === "yeni") p.onAyarKomutu(k.kimlik);
    else p.onIs(k.kimlik);
    requestAnimationFrame(() => kutu.current?.focus());
  }

  const m = p.kaynakMenusu;
  const kaynakSatiri = (ad: string, alt: string | undefined, calistir: () => void) => (
    <button type="button" role="menuitem" className="btn ghost bst-oge" onClick={() => { setKaynakAcik(false); calistir(); }}>
      <span>{ad}</span>{alt ? <span className="bst-oge-alt">{alt}</span> : null}
    </button>
  );

  return (
    <div className="bst-kok" ref={kok}>
      {p.baglam ? <div className="bst-baglam">{p.baglam}</div> : null}
      {p.oneri}
      {p.niyet ? <button type="button" className="btn ghost sm bst-niyet" onClick={p.niyet.sec}>Öneri: {p.niyet.etiket} olarak çalıştır</button> : null}
      <div className="bst-kutu">
        {p.panel ? (
          <div className="bst-panel">
            {p.panel}
            <button type="button" className="btn ghost sm bst-panel-kapat" onClick={p.onPanelKapat}>Tamam</button>
          </div>
        ) : null}
        {p.is !== "sor" || p.cipler.length > 0 || p.ek.ekler.length > 0 ? (
          <div className="bst-cipler">
            {p.is !== "sor" ? (
              <span className="chip">{isAdi(p.is)}<button type="button" className="as2-x" aria-label={`İşi kaldır: ${isAdi(p.is)}`} disabled={p.gonderiliyor} onClick={() => p.onIs("sor")}>×</button></span>
            ) : null}
            {p.is === "rapor" ? (
              <select className="select sm" aria-label="Rapor türü" value={p.rapor} disabled={p.gonderiliyor} onChange={(e) => p.onRapor(e.target.value)}>
                {p.raporlar.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            ) : null}
            {p.cipler.map((c) => (
              <span key={c.anahtar} className="chip">{c.ad}<button type="button" className="as2-x" aria-label={c.kaldirEtiketi} onClick={c.kaldir}>×</button></span>
            ))}
            {p.ek.ekler.map((e) => (
              <span key={e.ad} className="chip"><span>{e.ad}</span><button type="button" className="as2-x" aria-label={`Eki kaldır: ${e.ad}`} onClick={() => p.ek.kaldir(e.ad)}>×</button></span>
            ))}
          </div>
        ) : null}
        {p.ek.hatalar.length > 0 ? <p className="err small" role="alert">{p.ek.hatalar.join(" ")}</p> : null}
        <textarea
          ref={kutu}
          id={p.kutuId}
          className="textarea bst-yazi"
          aria-label={p.etiket}
          rows={2}
          placeholder={p.kapali && !p.gonderiliyor ? "Bu açılışta soru gitmez" : yerTutucu(p.is)}
          value={p.yazi}
          disabled={p.kapali}
          onChange={(e) => { p.onYazi(e.target.value); setImlec(e.target.selectionStart); setSustu(false); setListeZorla(false); }}
          onSelect={(e) => setImlec(e.currentTarget.selectionStart)}
          onKeyDown={tus}
          onPaste={yapistir}
        />
        {listeAcik ? (
          <ul className="bst-komutlar" role="listbox" aria-label="Görevler">
            {liste.map((k, i) => (
              <li key={k.kimlik} role="option" aria-selected={i === odakIndeks} className={i === odakIndeks ? "bst-komut on" : "bst-komut"} onMouseDown={(e) => { e.preventDefault(); sec(k); }} onMouseEnter={() => setOdakIndeks(i)}>
                <span className="bst-komut-ad">{k.baslik}</span>
                <span className="bst-komut-yaz">/{k.ad}</span>
                <span className="bst-komut-alt">{k.aciklama}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {kaynakAcik ? (
          <div className="bst-menu" role="menu" aria-label="Kaynak ekle">
            {m.dosyadanSec ? kaynakSatiri(m.dosyadanSecAd ?? "Dosyadan seç", undefined, m.dosyadanSec) : null}
            {m.bilgisayardanEkle ? kaynakSatiri("Bilgisayardan ekle", undefined, () => girdi.current?.click()) : null}
            {m.ictihatEkle ? kaynakSatiri("İçtihat ekle", undefined, m.ictihatEkle) : null}
            {gorevler.length > 0 ? <hr className="bst-ayrac" /> : null}
            {gorunenGorev.map(({ k, neden }) => (
              <button key={k.kimlik} type="button" role="menuitem" className="btn ghost bst-oge" onClick={() => gorevSec(k)}>
                <span>{k.baslik}</span>{neden ? <span className="bst-oge-alt">{neden}</span> : null}
              </button>
            ))}
            {!dahaFazla && gorevler.length > 5 ? <button type="button" role="menuitem" className="btn ghost bst-oge" onClick={() => setDahaFazla(true)}><span>Diğer görevler ›</span></button> : null}
          </div>
        ) : null}
        <input ref={girdi} type="file" multiple hidden accept=".docx,.udf,.pdf,.txt" aria-label="Bilgisayardan belge ekle" onChange={(e) => { const l = Array.from(e.target.files ?? []); e.target.value = ""; if (l.length) void p.ek.al(l); }} />
        <div className="bst-denetim" role="group" aria-label="Yazma denetimleri">
          <button type="button" className="btn ghost icon bst-dugme" aria-label="Kaynak ekle" aria-haspopup="menu" aria-expanded={kaynakAcik} disabled={p.kapali || (!m.dosyadanSec && !m.bilgisayardanEkle && !m.ictihatEkle && gorevler.length === 0)} onClick={() => { setListeZorla(false); setSustu(true); setKaynakAcik(!kaynakAcik); }}><Ikon ad="plus" /></button>
          <span className="bst-ihtiyac" role="status">
            {p.eksik ? (
              <>
                <span>{p.eksik.metin}</span>
                {p.eksik.eylem ? <button type="button" className="btn ghost sm bst-eylem" onClick={p.eksik.eylem.calistir}>{p.eksik.eylem.ad}</button> : null}
              </>
            ) : p.not ? <span className="bst-not">{p.not}</span> : null}
          </span>
          <button type="button" className="btn icon send" aria-label="Gönder" disabled={!p.gonderilebilir} onClick={p.gonder}><Ikon ad="send" /></button>
        </div>
      </div>
      {p.gizlilik ? <p className="bst-gizlilik">{p.gizlilik}</p> : null}
    </div>
  );
}
