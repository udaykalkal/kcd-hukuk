import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import { grupAdresi } from "../ayarlar/gruplar";

/** What helps for each cause: open the model settings, fix the text, or simply try again. */
export type ModelHataEylemi = "ayar" | "duzelt" | "yeniden" | "yok";

export function modelHataEylemi(kod: HataKodu): ModelHataEylemi {
  switch (kod) {
    case "anahtar_red": case "anahtar_yok": case "model_sec": case "model_yok": case "model_politikasi": case "claude_limit":
      return "ayar";
    case "gizlenmemis_numara":
      return "duzelt";
    case "claude_ulasilamadi": case "model_zaman_asimi": case "model_bos_yanit": case "model_saglayici_hata":
      return "yeniden";
    default:
      return "yok";
  }
}

/**
 * The one error card of every assistant surface (the Asistan rooms, the file summary, the client report): the true reason in
 * the dictionary's words, and one button that fits the cause. A button shows only when the surface can do what it says.
 */
export function ModelHataKarti({ kod, p, onYeniden, onDuzelt }: { kod: HataKodu; p?: Record<string, string> | undefined; onYeniden?: () => void; onDuzelt?: () => void }) {
  const eylem = modelHataEylemi(kod);
  return (
    <div role="alert" className="model-hata small dy-hata">
      <span>{hataMetni(kod, p ?? {})}</span>
      {eylem === "ayar" ? <a className="btn sm" href={grupAdresi("asistan")}>Ayarlar › Asistan’ı aç</a> : null}
      {eylem === "yeniden" && onYeniden ? <button type="button" className="btn sm" onClick={onYeniden}>Yeniden dene</button> : null}
      {eylem === "duzelt" && onDuzelt ? <button type="button" className="btn sm" onClick={onDuzelt}>Metne dön</button> : null}
    </div>
  );
}
