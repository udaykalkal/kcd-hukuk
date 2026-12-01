import { Ikon } from "../../app/Ikon";

/** The small handle beside the paragraph that holds the caret: move it, remove it, ask the Asistan about it (the same bubble as for selected words). */
export function ParagrafYan({
  sira,
  adet,
  modelli,
  mesgul,
  onTasi,
  onSil,
  onDuzelt,
}: {
  sira: number;
  adet: number;
  modelli: boolean;
  mesgul: boolean;
  onTasi(yon: -1 | 1): void;
  onSil(): void;
  onDuzelt(): void;
}) {
  const dugme = (ad: string, ic: string, tikla: () => void, kapali = false) => (
    <button type="button" className="btn ghost sm bw-yan-d" title={ad} aria-label={ad} disabled={kapali} onMouseDown={(e) => e.preventDefault()} onClick={tikla}>{ic}</button>
  );
  return (
    <>
      {dugme("Yukarı taşı", "↑", () => onTasi(-1), sira === 0)}
      {dugme("Aşağı taşı", "↓", () => onTasi(1), sira === adet - 1)}
      {dugme("Paragrafı sil", "×", onSil, adet <= 1)}
      {modelli ? (
        <button type="button" className="btn ghost sm" disabled={mesgul} onMouseDown={(e) => e.preventDefault()} onClick={onDuzelt} title="Bu paragrafı Asistana düzelttir (Ctrl+J)" aria-label="Paragrafı düzelt"><Ikon ad="spark" sm /><span className="bw-yan-ad">Düzelt</span></button>
      ) : null}
    </>
  );
}

/** One quiet line under the paper of a draft that came from a şablon: does it still follow it? */
export function SablonSatiri({
  sapma,
  donuldu,
  notlar,
  onDuzelt,
  onGeriAl,
}: {
  /** How many places left the şablon. */
  sapma: number;
  /** The fixed text was just put back by "Düzelt". */
  donuldu: boolean;
  /** Paragraphs put back where the typed part could not be found for certain: shown with the text they had. */
  notlar: { yer: string; mevcut: string }[];
  onDuzelt(): void;
  onGeriAl(): void;
}) {
  return (
    <div className="bw-sablon" role="status" aria-label="Şablon denetimi">
      {sapma === 0 ? (
        <>
          <span className="bw-sablon-ok"><Ikon ad="check" sm /></span>
          <span>{donuldu ? "Şablona döndürüldü" : "Şablona uygun"}</span>
          {donuldu && notlar.length > 0 ? <span>{`· ${notlar.length} yer elle kontrol edilmeli`}</span> : null}
          {donuldu ? <button type="button" className="btn ghost sm" onClick={onGeriAl}>Geri al</button> : null}
          {donuldu && notlar.length > 0 ? (
            <ul className="bw-sablon-not" aria-label="Elle kontrol edilecek yerler">
              {notlar.map((n) => (
                <li key={n.yer}>{`${n.yer}, önceki metin: ${n.mevcut}`}</li>
              ))}
            </ul>
          ) : null}
        </>
      ) : (
        <>
          <span>{`Şablondan ayrıldı · ${sapma} yer`}</span>
          <button type="button" className="btn sm" onClick={onDuzelt}>Düzelt</button>
        </>
      )}
    </div>
  );
}
