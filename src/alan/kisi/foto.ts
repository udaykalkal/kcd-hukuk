/**
 * A person's own photo: a small square picture kept as a data URL in
 * the person's EKİP row, so everyone in the office sees it. Pure: the rules the page and the command both use.
 * Only JPEG, PNG and WebP are accepted, never SVG (a picture file may not carry a script).
 */
export const FOTO_GIRDI_SINIRI = 5 * 1024 * 1024;
/** The picture is cut to this many pixels a side. */
export const FOTO_KENAR = 256;
/** What the page aims for, in bytes of the picture itself. */
export const FOTO_HEDEF_BAYT = 30 * 1024;
/** The longest data URL the cell takes (the sheet cell holds 50,000 characters). */
export const FOTO_EN_COK = 45000;
export const FOTO_TURLERI: readonly string[] = ["image/jpeg", "image/png", "image/webp"];

const VERI_ADRESI = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** A plain Turkish refusal for a chosen file, or null when it can be tried. */
export function fotoDosyaSorunu(d: { type: string; size: number }): string | null {
  if (!FOTO_TURLERI.includes(d.type)) return "Yalnız JPEG, PNG veya WebP resim seçilebilir.";
  if (d.size <= 0) return "Seçilen dosya boş görünüyor.";
  if (d.size > FOTO_GIRDI_SINIRI) return "Resim 5 MB'tan büyük olamaz. Daha küçük bir resim seçin.";
  return null;
}

/** An empty value is "no own photo". Anything else must be a small base64 picture data URL of an allowed type. */
export function fotoDegeriGecerli(deger: string): boolean {
  if (deger === "") return true;
  return deger.length <= FOTO_EN_COK && VERI_ADRESI.test(deger);
}

/** The relay route that serves the picture of a reference (`GET /aktarici/foto/<id>`, contract C-foto). */
const FOTO_YOLU = "/aktarici/foto/";
const REFERANS = /^foto:([A-Za-z0-9_-]{8,40})$/;

/** A team row's photo cell may hold `foto:<id>` instead of the picture itself: the picture lives in its own record. */
export function fotoReferansiMi(deger: string): boolean {
  return REFERANS.test(deger);
}

/** What may stand in the cell when it is READ: nothing, a small inline picture, or a reference. (A person still WRITES only `fotoDegeriGecerli`.) */
export function fotoOkunabilir(deger: string): boolean {
  return fotoDegeriGecerli(deger) || fotoReferansiMi(deger);
}

/**
 * The one address a screen puts in an `<img>` for either form of the cell: an inline picture as it is, a reference as the relay
 * route (the browser sends the sign-in cookie and keeps the picture for the session), anything else nothing.
 */
export function fotoAdresi(deger: string): string {
  const r = REFERANS.exec(deger);
  if (r) return `${FOTO_YOLU}${r[1]}`;
  return deger !== "" && fotoDegeriGecerli(deger) ? deger : "";
}

/** The bytes the data URL carries (base64 → 3/4). */
export const fotoBayti = (deger: string): number => Math.floor(((deger.split(",")[1] ?? "").length * 3) / 4);

export interface Kirpma {
  sx: number;
  sy: number;
  kenar: number;
}

const sinirla = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

/**
 * The square taken from a picture of `en` x `boy`: the whole short side at zoom 1, a smaller square for a bigger zoom.
 * `kx` and `ky` are the position in -1..1 (0 = centre; the square never leaves the picture).
 */
export function kareKirp(en: number, boy: number, yakin: number, kx: number, ky: number): Kirpma {
  const kenar = Math.min(en, boy) / sinirla(yakin, 1, 4);
  const sx = (en - kenar) / 2 + (sinirla(kx, -1, 1) * (en - kenar)) / 2;
  const sy = (boy - kenar) / 2 + (sinirla(ky, -1, 1) * (boy - kenar)) / 2;
  return { sx, sy, kenar };
}

/**
 * Makes the picture small enough: `kodla(kalite, kenar)` gives a data URL; quality goes down first, then the side. Returns the
 * first one within the byte aim and the cell limit, or null when none fits.
 */
export function fotoSigdir(kodla: (kalite: number, kenar: number) => string): string | null {
  for (const kenar of [FOTO_KENAR, 192, 160, 128]) {
    for (const kalite of [0.86, 0.78, 0.7, 0.6, 0.5, 0.4]) {
      const v = kodla(kalite, kenar);
      if (fotoBayti(v) <= FOTO_HEDEF_BAYT && fotoDegeriGecerli(v)) return v;
    }
  }
  return null;
}

/** The first bytes of a JPEG, PNG or WebP file say what it really is (a file called .jpg that is something else is refused). */
export function fotoImzasi(b: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((x, i) => b[i] === x)) return "image/png";
  if (b.length >= 12 && [0x52, 0x49, 0x46, 0x46].every((x, i) => b[i] === x) && [0x57, 0x45, 0x42, 0x50].every((x, i) => b[8 + i] === x)) return "image/webp";
  return null;
}

/** A plain Turkish refusal for a decoded picture that is too small to be a portrait or too big to handle, or null. */
export function fotoBoyutSorunu(en: number, boy: number): string | null {
  if (!(en > 0 && boy > 0)) return "Resim açılamadı. Başka bir resim deneyin.";
  if (Math.min(en, boy) < 64) return "Resim çok küçük. En az 64 x 64 piksel olmalı.";
  if (Math.max(en, boy) > 8000) return "Resim çok büyük. Kenarı 8000 pikseli geçmemeli.";
  return null;
}
