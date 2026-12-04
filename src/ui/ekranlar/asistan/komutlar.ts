import { katla } from "../../../cekirdek/katla";
import type { TurIs } from "../../../alan/asistan/sorgular";

/** The jobs a lawyer can choose with a command (02-ASISTAN.md section 3). "sor" is no command: plain writing is "Sor". */
export type IsKomutu = Exclude<TurIs, "sor">;
export type AyarKomutu = "model" | "maskele" | "yeni";
export type KomutKimligi = IsKomutu | AyarKomutu;

export interface Komut {
  kimlik: KomutKimligi;
  /** The word after the slash, as written with Turkish letters. */
  ad: string;
  /** The name shown in the list and on the chip. */
  baslik: string;
  aciklama: string;
}

export const KOMUTLAR: readonly Komut[] = [
  { kimlik: "ozetle", ad: "özetle", baslik: "Özetle", aciklama: "Okunacak belgeleri özetler" },
  { kimlik: "karsilastir", ad: "karşılaştır", baslik: "Karşılaştır", aciklama: "İki belgeyi madde madde karşılaştırır" },
  { kimlik: "takvim", ad: "süreler", baslik: "Tarih ve süreleri çıkar", aciklama: "Belgelerdeki tarihleri ve süreleri sıralar" },
  { kimlik: "eksik", ad: "eksik", baslik: "Eksikleri bul", aciklama: "Eksik görünen belge ve bilgileri bulur" },
  { kimlik: "arastir", ad: "ara", baslik: "Belgelerde ara", aciklama: "Belgelerde bir konuyu arar" },
  { kimlik: "gozden", ad: "gözden", baslik: "Taslağı gözden geçir", aciklama: "Açık taslağı gözden geçirir" },
  { kimlik: "duzenle", ad: "düzenle", baslik: "Taslağı düzenle", aciklama: "Açık taslakta değişiklik önerir" },
  { kimlik: "emsal", ad: "emsal", baslik: "Emsal bul", aciklama: "Emsal karar araştırır" },
  { kimlik: "dilekce", ad: "dilekçe", baslik: "Belge yaz", aciklama: "Taslak yazar; uygulamak size kalır" },
  { kimlik: "eposta", ad: "müvekkil", baslik: "Müvekkile yazı", aciklama: "Müvekkile gidecek yazıyı hazırlar" },
  { kimlik: "rapor", ad: "rapor", baslik: "Rapor", aciklama: "Durum, inceleme ya da kronoloji raporu" },
  { kimlik: "model", ad: "model", baslik: "Model ve ayrıntı", aciklama: "Hangi modelin yanıtlayacağını seçer" },
  { kimlik: "maskele", ad: "maskele", baslik: "Taraf adlarını maskele", aciklama: "Açar ya da kapatır" },
  { kimlik: "yeni", ad: "yeni", baslik: "Yeni sohbet", aciklama: "Konuşmayı kapatıp boş bir sohbet başlatır" },
];

const IS_ADI = new Map<TurIs, string>([["sor", "Sor"], ...KOMUTLAR.flatMap((k): [TurIs, string][] => (k.kimlik === "model" || k.kimlik === "maskele" || k.kimlik === "yeni" ? [] : [[k.kimlik, k.baslik]]))]);

/** The name of a job as the chip shows it. */
export const isAdi = (is: TurIs): string => IS_ADI.get(is) ?? "Sor";

const YER_TUTUCU: Partial<Record<TurIs, string>> = {
  ozetle: "İsterseniz neye dikkat edileceğini yazın",
  karsilastir: "İsterseniz neye bakılacağını yazın",
  takvim: "İsterseniz eklemek istediğinizi yazın",
  eksik: "İsterseniz neye bakılacağını yazın",
  arastir: "Ne aranacağını yazın",
  gozden: "İsterseniz neye bakılacağını yazın",
  duzenle: "Ne değişsin? (örn. 3. paragrafı kısalt)",
  emsal: "Konuyu yazın",
  dilekce: "Ne yazılacağını yazın",
  eposta: "Müvekkile ne söylenecek?",
  rapor: "İsterseniz konuyu yazın",
};
export const yerTutucu = (is: TurIs): string => YER_TUTUCU[is] ?? "Sorun ya da / ile görev seçin";

/** The commands that match what was typed after the slash: the word starts with it, or the name contains it. Turkish letters are optional. */
export function komutSuz(liste: readonly Komut[], sorgu: string): Komut[] {
  const q = katla(sorgu.trim());
  if (!q) return [...liste];
  const basta = liste.filter((k) => katla(k.ad).startsWith(q));
  const icinde = liste.filter((k) => !basta.includes(k) && katla(k.baslik).includes(q));
  return [...basta, ...icinde];
}

/** True when the whole box only asks for the office templates ("şablon", "şablon nerde", "/şab"): the box lists them, nothing is sent. */
export function sablonIstegi(yazi: string): boolean {
  const q = katla(yazi.trim()).replace(/\?+$/, "").trim();
  return /^\/?sablon(?:lar)?[iu]?(?:\s+(?:nerde|nerede|goster|sec|ac|var mi|neler|listesi))?$/.test(q) || /^\/sab(?:lo?)?$/.test(q);
}

export interface KomutAnahtari {
  /** Where the slash is, and where the word ends. */
  bas: number;
  son: number;
  /** What was typed after the slash. */
  sorgu: string;
}

/** The slash word the caret is in: a slash at the start of the text or after a space, up to the next space. Null when the caret is not in one. */
export function komutAra(yazi: string, imlec: number): KomutAnahtari | null {
  let i = imlec;
  while (i > 0 && !/\s/.test(yazi[i - 1] ?? " ")) i--;
  if (yazi[i] !== "/") return null;
  let son = imlec;
  while (son < yazi.length && !/\s/.test(yazi[son] ?? "")) son++;
  return { bas: i, son, sorgu: yazi.slice(i + 1, imlec) };
}

/** The text without the slash word; the rest stays exactly as typed, with one space where the word was. */
export function komutuCikar(yazi: string, bas: number, son: number): string {
  const a = yazi.slice(0, bas).replace(/[ \t]+$/, "");
  const b = yazi.slice(son).replace(/^[ \t]+/, "");
  const ayrac = a === "" || b === "" || a.endsWith("\n") || b.startsWith("\n") ? "" : " ";
  return a + ayrac + b;
}
