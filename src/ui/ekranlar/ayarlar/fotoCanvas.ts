import { FOTO_KENAR, fotoBoyutSorunu, fotoDosyaSorunu, fotoImzasi, fotoSigdir, kareKirp } from "../../../alan/kisi/sorgu";

/** A chosen picture, decoded and ready to cut. */
export interface AcilanResim {
  kaynak: CanvasImageSource;
  en: number;
  boy: number;
  kapat: () => void;
}

export type ResimSonucu = { ok: true; resim: AcilanResim } | { ok: false; mesaj: string };

/**
 * Checks a chosen file (type, size, the real first bytes) and decodes it. Nothing leaves the device here; a file that
 * is not really a JPEG, PNG or WebP picture, or does not decode, comes back as a plain Turkish message.
 */
export async function resimAc(dosya: File): Promise<ResimSonucu> {
  const sorun = fotoDosyaSorunu(dosya);
  if (sorun) return { ok: false, mesaj: sorun };
  let bas: Uint8Array;
  try {
    bas = new Uint8Array(await dosya.slice(0, 16).arrayBuffer());
  } catch {
    return { ok: false, mesaj: "Dosya okunamadı. Başka bir resim deneyin." };
  }
  if (fotoImzasi(bas) === null) return { ok: false, mesaj: "Bu dosya gerçek bir JPEG, PNG veya WebP resmi değil." };
  try {
    const bit = await createImageBitmap(dosya);
    const b = fotoBoyutSorunu(bit.width, bit.height);
    if (b) {
      bit.close();
      return { ok: false, mesaj: b };
    }
    return { ok: true, resim: { kaynak: bit, en: bit.width, boy: bit.height, kapat: () => bit.close() } };
  } catch {
    return { ok: false, mesaj: "Resim açılamadı. Başka bir resim deneyin." };
  }
}

/** Draws the square the lawyer chose onto a canvas of `kenar` pixels (the preview and the final cut use the same call). */
export function kareyiCiz(tuval: HTMLCanvasElement, r: AcilanResim, yakin: number, kx: number, ky: number, kenar: number): void {
  const { sx, sy, kenar: k } = kareKirp(r.en, r.boy, yakin, kx, ky);
  tuval.width = kenar;
  tuval.height = kenar;
  const c = tuval.getContext("2d");
  if (!c) return;
  c.imageSmoothingQuality = "high";
  c.drawImage(r.kaynak, sx, sy, k, k, 0, 0, kenar, kenar);
}

/** The chosen square as a small data URL (WebP when the browser makes one, else JPEG) of at most 30 KB, or null when it cannot be made small enough. */
export function kareyiKodla(r: AcilanResim, yakin: number, kx: number, ky: number): string | null {
  const tuval = document.createElement("canvas");
  return fotoSigdir((kalite, kenar) => {
    kareyiCiz(tuval, r, yakin, kx, ky, Math.min(kenar, FOTO_KENAR));
    const w = tuval.toDataURL("image/webp", kalite);
    return w.startsWith("data:image/webp") ? w : tuval.toDataURL("image/jpeg", kalite);
  });
}
