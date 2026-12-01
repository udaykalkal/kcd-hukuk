import type { Mesaj } from "../belge/sohbetDurum";
import { KontrolBilgisi } from "./KontrolBilgisi";
import { OkunanSatiri } from "./OkunanSatiri";
import { YanitMetni } from "./YanitMetni";

/** What an answer offers under its text. The parent decides which of these apply and does the work; the card only draws. */
export interface YanitEylemleri {
  kopyala: boolean;
  kopyalandi: boolean;
  onKopyala: () => void;
  /** "Taslağa uygula" / "Geri al": only when a draft is open beside the conversation and the answer is meant for it. */
  uygula?: { uygulandi: boolean; onUygula: () => void; onGeriAl: () => void };
  /** "Belge olarak aç". */
  onAc?: () => void;
}

/** One message of the conversation: the lawyer's words, or an answer with what was read and its buttons. */
export function MesajKarti({ m, eylem }: { m: Mesaj; eylem: YanitEylemleri }) {
  const burada = m.ek ?? null;
  const altVar = burada !== null || eylem.kopyala || eylem.uygula !== undefined;
  return (
    <div className={`as2-mesaj ${m.kim === "ben" ? "as2-ben" : "as2-model"}`}>
      {m.kim === "ben" ? <p>{m.metin}</p> : m.ek?.karsilastirma ? (
        <div className="as-oneri">
          <strong>{m.ek.karsilastirma.ad} · {m.ek.karsilastirma.surum ? "v" + m.ek.karsilastirma.surum : "Çalışma taslağı"}</strong>
          <p className="small muted">Mevcut metin</p>
          <p className="as-once">{m.ek.karsilastirma.once || "İmleç konumuna eklenecek."}</p>
          <p className="small muted">Önerilen metin</p>
          <YanitMetni metin={m.metin} />
        </div>
      ) : <YanitMetni metin={m.metin} />}
      {burada?.acilabilir && burada.kontrol ? <KontrolBilgisi bulgular={burada.kontrol.bulgular} /> : null}
      {altVar ? (
        <div className="as2-alt">
          {burada ? <OkunanSatiri adlar={burada.okunan} {...(burada.kesik ? { kesik: burada.kesik } : {})} {...(burada.sigmayan ? { sigmayan: burada.sigmayan } : {})} /> : null}
          {eylem.uygula ? (
            eylem.uygula.uygulandi ? (
              <>
                <span className="as2-kapsam" role="status">Taslağa uygulandı</span>
                <button type="button" className="btn sm" onClick={eylem.uygula.onGeriAl}>Geri al</button>
              </>
            ) : (
              <button type="button" className="btn sm primary" onClick={eylem.uygula.onUygula}>Taslağa uygula</button>
            )
          ) : null}
          {eylem.onAc ? <button type="button" className="btn sm" onClick={eylem.onAc}>Belge olarak aç</button> : null}
          {eylem.kopyala ? <button type="button" className="btn ghost sm" onClick={eylem.onKopyala}>{eylem.kopyalandi ? "Kopyalandı" : "Kopyala"}</button> : null}
        </div>
      ) : null}
    </div>
  );
}

/** The answer while it is being written, with the seconds waited and Durdur. */
export function BekleyenYanit({ akan, dusunuyor, gecen, onDurdur }: { akan: string; dusunuyor: boolean; gecen: number; onDurdur: () => void }) {
  return (
    <div className="as2-mesaj as2-model">
      {akan ? <YanitMetni metin={akan} /> : null}
      <div className="as2-alt">
        <span className="as2-kapsam"><span role="status">{akan ? "Yazıyor…" : dusunuyor ? "Model düşünüyor…" : "Yanıt bekleniyor…"}</span> {gecen} sn</span>
        <button type="button" className="btn sm" onClick={onDurdur}>Durdur</button>
      </div>
    </div>
  );
}
