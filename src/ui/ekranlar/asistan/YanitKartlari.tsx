import { useState } from "react";
import type { Mesaj, MesajEk } from "../belge/sohbetDurum";
import { KontrolBilgisi } from "./KontrolBilgisi";
import { OkunanSatiri } from "./OkunanSatiri";
import { YanitMetni } from "./YanitMetni";
import { WebSatiri } from "./WebSatiri";
import { kelimeFarki } from "../../../alan/belge/sorgular";
import { DegisiklikMetni } from "../belge/DegisiklikMetni";
import { bilinenIsaretler, kaynagiBul, pasajBul } from "./kaynakIsareti";
import { kartOzeti } from "./yanitYeri";
import { gozlemler } from "./gozlemAyikla";
import { sureSatirlari, type SureSatiri } from "./sureAyikla";

/** What an answer offers under its text. The parent decides which of these apply and does the work; the card only draws. */
export interface YanitEylemleri {
  kopyala: boolean;
  kopyalandi: boolean;
  onKopyala: () => void;
  /** "Taslağa uygula" / "Geri al": only when a draft is open beside the conversation and the answer is meant for it. */
  uygula?: { etiket: string; uygulandi: boolean; onUygula: () => void; onGeriAl: () => void };
  /** "Belge olarak aç", or "Belgeyi aç" once the answer has its paper. Never beside an open paper. */
  onAc?: () => void;
  acEtiketi?: string;
  /** Beside an open paper: "Belgeyi bununla değiştir" / "Geri al". */
  yeniden?: { yapildi: boolean; onYap: () => void; onGeriAl: () => void };
  /** "Süre olarak ekle" on a date of a takvim answer: opens the deadline form; nothing is written by the press. */
  onSure?: (s: SureSatiri) => void;
  /** "Git" beside an observation of a review: the open paper scrolls to that paragraph (1 is the first). */
  onGit?: (sira: number) => void;
  /** "Öner" beside the same observation: asks for an edit of that paragraph. */
  onOner?: (sira: number, satir: string) => void;
  /** "Nota kaydet": the lawyer's press writes the answer as a note of the file. */
  nota?: { kaydedildi: boolean; onKaydet: () => void };
  /** The safer place for what was asked (2.34): one line and one command, an address to go to or a search to open. */
  yonlendir?: { soz: string; ad: string } & ({ adres: string } | { onAc: () => void });
}

/** One message of the conversation: the lawyer's words, or an answer with what was read and its buttons. */
export function MesajKarti({ m, eylem }: { m: Mesaj; eylem: YanitEylemleri }) {
  const burada = m.ek ?? null;
  const [acikIsaret, setAcikIsaret] = useState<string | null>(null);
  const bilinen = bilinenIsaretler(burada?.kaynaklar);
  const isaret = bilinen.size > 0 ? { bilinen, acik: acikIsaret, sec: (k: string) => setAcikIsaret((a) => (a === k ? null : k)) } : undefined;
  const altVar = eylem.kopyala || eylem.uygula !== undefined || eylem.yeniden !== undefined || eylem.onAc !== undefined || eylem.nota !== undefined;
  return (
    <div className={`as2-mesaj ${m.kim === "ben" ? "as2-ben" : "as2-model"}`}>
      {m.kim === "ben" ? <p>{m.metin}</p> : m.ek?.karsilastirma ? (
        <OneriMetni k={m.ek.karsilastirma} yeni={m.metin} />
      ) : m.ek?.kart ? <BelgeKarti metin={burada?.kontrol?.temizMetin ?? m.metin} notlar={burada?.kontrol?.kontrolNotlari ?? []} /> : <YanitMetni metin={m.metin} {...(isaret ? { isaret } : {})} />}
      {acikIsaret && isaret ? <KaynakAlintisi isaret={acikIsaret} metin={m.metin} kaynaklar={burada?.kaynaklar} onKapat={() => setAcikIsaret(null)} /> : null}
      {m.ek?.gozden && eylem.onGit ? <GozlemListesi metin={m.metin} onGit={eylem.onGit} onOner={eylem.onOner} /> : null}
      {m.ek?.takvim && eylem.onSure ? <SureListesi metin={m.metin} onSure={eylem.onSure} /> : null}
      {burada?.acilabilir && burada.kontrol ? <KontrolBilgisi bulgular={burada.kontrol.bulgular} /> : null}
      {altVar ? (
        <div className="as2-alt">
          {eylem.uygula ? (
            eylem.uygula.uygulandi ? (
              <>
                <span className="as2-kapsam" role="status">Taslağa uygulandı</span>
                <button type="button" className="btn sm" onClick={eylem.uygula.onGeriAl}>Geri al</button>
              </>
            ) : (
              <button type="button" className="btn sm" onClick={eylem.uygula.onUygula}>{eylem.uygula.etiket}</button>
            )
          ) : null}
          {eylem.yeniden ? (
            eylem.yeniden.yapildi ? (
              <>
                <span className="as2-kapsam" role="status">Belge bununla değiştirildi</span>
                <button type="button" className="btn sm" onClick={eylem.yeniden.onGeriAl}>Geri al</button>
              </>
            ) : (
              <button type="button" className="btn sm" onClick={eylem.yeniden.onYap}>Belgeyi bununla değiştir</button>
            )
          ) : null}
          {eylem.onAc ? <button type="button" className="btn sm" onClick={eylem.onAc}>{eylem.acEtiketi ?? "Belge olarak aç"}</button> : null}
          {eylem.nota ? <button type="button" className="btn sm" disabled={eylem.nota.kaydedildi} onClick={eylem.nota.onKaydet}>{eylem.nota.kaydedildi ? "Nota kaydedildi" : "Nota kaydet"}</button> : null}
          {eylem.kopyala ? <button type="button" className="btn sm" onClick={eylem.onKopyala}>{eylem.kopyalandi ? "Kopyalandı" : "Kopyala"}</button> : null}
        </div>
      ) : null}
      {burada?.web ? <WebSatiri web={burada.web} /> : null}
      {eylem.yonlendir ? (
        <p className="as-yonlendir small muted">
          <span>{eylem.yonlendir.soz}</span>{" "}
          {"adres" in eylem.yonlendir ? <a className="btn link sm" href={eylem.yonlendir.adres}>{eylem.yonlendir.ad}</a> : <button type="button" className="btn link sm" onClick={eylem.yonlendir.onAc}>{eylem.yonlendir.ad}</button>}
        </p>
      ) : null}
      {burada ? (
        <YanitSatiri okunan={burada.okunan} {...(burada.kesik ? { kesik: burada.kesik } : {})} {...(burada.sigmayan ? { sigmayan: burada.sigmayan } : {})} {...(burada.okunamayan ? { okunamayan: burada.okunamayan } : {})} {...(burada.rol ? { rol: burada.rol } : {})} {...(burada.yedek ? { yedek: true } : {})} {...(burada.sn !== undefined ? { sn: burada.sn } : {})} />
      ) : null}
    </div>
  );
}

/** Marks of Markdown or of sources are drawn by `YanitMetni`; a text carrying them is shown that way, not compared. */
const BICIMLI = /\*\*|^#{1,6}\s|^\|/m;

/** A change proposed for the selected words: marked word by word where that reads well, else old and new one after the other. */
function OneriMetni({ k, yeni }: { k: NonNullable<MesajEk["karsilastirma"]>; yeni: string }) {
  const fark = k.once && !BICIMLI.test(yeni) && !/\[B\d+\]/.test(yeni) ? kelimeFarki(k.once, yeni) : null;
  return (
    <div className="as-oneri">
      <strong>{k.ad} · {k.surum ? "v" + k.surum : "Çalışma taslağı"}</strong>
      {fark ? (
        <>
          <p className="small muted">Değişiklikler</p>
          <p className="kf-metin"><DegisiklikMetni parcalar={fark} /></p>
        </>
      ) : (
        <>
          <p className="small muted">Mevcut metin</p>
          <p className="as-once">{k.once || "İmleç konumuna eklenecek."}</p>
          <p className="small muted">Önerilen metin</p>
          <YanitMetni metin={yeni} />
        </>
      )}
    </div>
  );
}

/** What a pressed source mark stands for, under the answer: the name of the read document and the passage the answer quoted; the name alone when no quoted phrase can be found in the text that was read. */
function KaynakAlintisi({ isaret, metin, kaynaklar, onKapat }: { isaret: string; metin: string; kaynaklar: MesajEk["kaynaklar"]; onKapat: () => void }) {
  const k = kaynagiBul(kaynaklar, isaret);
  if (!k) return null;
  const p = pasajBul(metin, isaret, k.metin);
  return (
    <div className="as2-kaynak" role="group" aria-label={`Kaynak ${isaret}`}>
      <div className="as2-kaynak-baslik">
        <strong>{k.ad}</strong>
        <button type="button" className="btn ghost sm as2-kaynak-kapat" aria-label="Alıntıyı kapat" onClick={onKapat}>×</button>
      </div>
      {p ? <blockquote className="as2-kaynak-metin">{p.once}<mark>{p.alinti}</mark>{p.sonra}</blockquote> : null}
    </div>
  );
}

/** The answer while it is being written, with the seconds waited and Durdur. */
export function BekleyenYanit({ akan, dusunuyor, bekleme = "", gecen, onDurdur }: { akan: string; dusunuyor: boolean; bekleme?: string; gecen: number; onDurdur: () => void }) {
  return (
    <div className="as2-mesaj as2-model">
      {akan ? <YanitMetni metin={akan} /> : null}
      <div className="as2-alt">
        <span className="as2-kapsam"><span role="status" className="as2-adim">{bekleme.includes("/2") ? bekleme : akan ? "Yazıyor…" : dusunuyor ? "Model düşünüyor…" : bekleme || "Yanıt bekleniyor…"}</span> {gecen} sn</span>
        <button type="button" className="btn sm" onClick={onDurdur}>Durdur</button>
      </div>
    </div>
  );
}

/** A paper the assistant wrote: its title, its first lines, the rest on demand, and the lawyer's checks as a folded list. */
function BelgeKarti({ metin, notlar }: { metin: string; notlar: readonly string[] }) {
  const [tam, setTam] = useState(false);
  const k = kartOzeti(metin);
  return (
    <div className="as-belgekart">
      <strong className="as-belgekart-baslik">{k.baslik}</strong>
      {tam ? <YanitMetni metin={metin.split("\n").slice(1).join("\n")} /> : <YanitMetni metin={k.satirlar.join("\n")} />}
      {k.kalan > 0 ? <button type="button" className="btn ghost sm" aria-expanded={tam} onClick={() => setTam(!tam)}>{tam ? "Daha az göster" : "Tümünü göster"}</button> : null}
      {notlar.length > 0 ? (
        <details className="as-belgekart-kontrol">
          <summary>Kontrol edilecekler · {notlar.length}</summary>
          <ul>{notlar.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </details>
      ) : null}
    </div>
  );
}

/** The same card as the model errors, for a refusal that is no model cause (a document that could not be read): the reason in words. */
export function HataKarti({ metin, eylem }: { metin: string; eylem?: { ad: string; calistir: () => void } }) {
  return <div role="alert" className="model-hata small dy-hata"><span>{metin}</span>{eylem ? <button type="button" className="btn sm" onClick={eylem.calistir}>{eylem.ad}</button> : null}</div>;
}

/**
 * The one quiet line under every answer, on every door: what was read (a tap lists the names; documents that were cut or left
 * out are always in sight), the office role that answered, the seconds. `bos` is said when nothing was read ("Yalnız dosya
 * bilgilerine bakıldı"). Never a provider or a model id.
 */
export function YanitSatiri({ okunan, kesik, sigmayan, okunamayan, rol, yedek, sn, bos }: { okunan: readonly string[]; kesik?: readonly string[]; sigmayan?: readonly string[]; /** Chosen documents that could not be read and were left out on the lawyer's word. */ okunamayan?: readonly string[]; rol?: string; /** A later model of the role answered: said in quiet words beside the role name (19-UA-14). */ yedek?: boolean; sn?: number; bos?: string }) {
  const metin = [...(okunan.length === 0 && bos ? [bos] : []), rol, yedek ? "yedek model" : "", sn !== undefined ? `${sn} sn` : ""].filter(Boolean).join(" · ");
  return (
    <div className="as2-alt as2-sessiz">
      <OkunanSatiri adlar={okunan} {...(kesik ? { kesik } : {})} {...(sigmayan ? { sigmayan } : {})} {...(okunamayan ? { okunamayan } : {})} />
      {metin ? <span className="as2-kapsam">{metin}</span> : null}
    </div>
  );
}

/** The dates of a takvim answer, one line each, with the button that opens the deadline form. The legal last day is the form's own calculator's. */
function SureListesi({ metin, onSure }: { metin: string; onSure: (s: SureSatiri) => void }) {
  const satirlar = sureSatirlari(metin);
  if (satirlar.length === 0) return null;
  return (
    <ul className="as-sureler" aria-label="Bulunan tarihler">
      {satirlar.map((s, i) => (
        <li key={i}><span>{s.satir}</span><button type="button" className="btn ghost sm" aria-label={`Süre olarak ekle: ${s.tarih}`} onClick={() => onSure(s)}>Süre olarak ekle</button></li>
      ))}
    </ul>
  );
}

/** The observations of a review that name a paragraph, each with a quiet "Git" that takes the lawyer to it. */
function GozlemListesi({ metin, onGit, onOner }: { metin: string; onGit: (sira: number) => void; onOner?: ((sira: number, satir: string) => void) | undefined }) {
  const liste = gozlemler(metin);
  if (liste.length === 0) return null;
  return (
    <ul className="as-sureler" aria-label="Gözlemler">
      {liste.map((g, i) => (
        <li key={i}>
          <span>{g.satir}</span>
          <button type="button" className="btn ghost sm" aria-label={`Git: paragraf ${g.sira}`} onClick={() => g.sira && onGit(g.sira)}>Git</button>
          {onOner ? <button type="button" className="btn ghost sm" aria-label={`Öner: paragraf ${g.sira}`} onClick={() => g.sira && onOner(g.sira, g.satir)}>Öner</button> : null}
        </li>
      ))}
    </ul>
  );
}
