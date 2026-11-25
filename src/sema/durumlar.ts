/** The words of DURUM and of a soruşturma's AŞAMA as the sheets spell them (docs/sozlesme/dosya-listesi.md), and the tests on them. */
export const DURUM = { derdest: "Derdest", karar: "Karara çıktı", istinaf: "İstinaf", temyiz: "Yargıtay", kapandi: "Kapandı" } as const;
export const ASAMA = { sikayet: "Şikayet / ihbar", ifade: "İfade", delil: "Bilirkişi / delil", iddianame: "İddianame", itiraz: "İtiraz", kyok: "KYOK" } as const;

/** Case and the Turkish dotted letters do not matter when a word is compared. */
const katla = (s: string): string => s.normalize("NFC").trim().toLocaleUpperCase("tr").replace(/İ/g, "I");

export const kapandiMi = (s: string): boolean => katla(s) === "KAPANDI";
/** DURUM of a müvekkil whose record was merged into another: kept in the sheet, never listed again (docs: Müvekkil birleştir). */
export const BIRLESTIRILDI = "Birleştirildi";
export const birlestirildiMi = (s: string): boolean => s.trim().toLocaleLowerCase("tr").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/ı/g, "i") === "birlestirildi";
/** Out of every list and picker: a pasif client and a merged one. */
export const pasifMi = (s: string): boolean => katla(s) === "PASIF" || birlestirildiMi(s);
/** A mediation where we are the mediator (ROL): not counted among the client's dosyalar. */
export const arabulucuMu = (s: string): boolean => katla(s) === "ARABULUCU";

/** Where a dosya stands for its client's page: still being fought, in the appeal courts, or decided and closed. */
export type DosyaGrubu = "suren" | "kanunYolu" | "kapanan";
const KANUN_YOLU = new Set([katla(DURUM.istinaf), katla(DURUM.temyiz)]);
const KAPANAN = new Set([katla(DURUM.karar), katla(DURUM.kapandi)]);
export const dosyaGrubu = (durum: string): DosyaGrubu => (KANUN_YOLU.has(katla(durum)) ? "kanunYolu" : KAPANAN.has(katla(durum)) ? "kapanan" : "suren");
