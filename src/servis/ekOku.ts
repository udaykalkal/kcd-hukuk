import { wordMetni } from "./asilKopya";
import { EVRAK_AZAMI, evrakOku } from "./uyapOku";

export type EkSonucu = { ok: true; metin: string } | { ok: false; neden: string };

/**
 * The words of a file the lawyer dropped into the chat from the computer (publish 1.6). It is read here, in the page:
 * nothing is uploaded or saved. A scanned page has no words to read.
 */
export async function ekOku(ad: string, bayt: Uint8Array): Promise<EkSonucu> {
  const red = (neden: string): EkSonucu => ({ ok: false, neden: `${ad}: ${neden}` });
  const uzanti = (/\.([^.]+)$/.exec(ad)?.[1] ?? "").toLocaleLowerCase("en");
  if (uzanti === "doc") return red("eski Word dosyası; Word’de .docx olarak kaydedin.");
  if (!["docx", "udf", "pdf", "txt"].includes(uzanti)) return red("bu tür okunamıyor (Word, UDF, PDF ya da metin ekleyin).");
  if (bayt.length > EVRAK_AZAMI) return red("dosya çok büyük (en çok 25 MB).");
  const metin = (uzanti === "docx" ? await wordMetni(bayt) : uzanti === "txt" ? new TextDecoder().decode(bayt) : (await evrakOku(ad, bayt)).metin).trim();
  return metin ? { ok: true, metin } : red("yazı okunamadı (taranmış olabilir).");
}
