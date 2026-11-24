import { baslikNorm, hucreBos } from "../cekirdek/metin";
import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import type { SheetsPlug } from "../google/sheets";
import { baslikEsleGevsek, type AlanBaslik } from "../sema/baslik";
import { ANAHTAR_ALAN, HESAP_ALAN, HESAP_DOSYASI, HESAP_SEKME_AD } from "../sema/hesap";
import type { EkipUyesi } from "./baglanti";
import type { Profil } from "./isaretci";

/**
 * Who is at the keyboard (docs/KARARLAR.md Y-27, Y-36). E-mail and password SELECT the person. That is not
 * authentication: the password is plaintext in KCD HESAPLAR, readable by whoever can open that sheet, and reading
 * it needs the Google sign-in, a different credential. Nothing here is a login and nothing here is stored.
 */
export interface Hesap {
  eposta: string;
  ad: string;
  sifre: string;
}
export interface Anahtar {
  eposta: string;
  saglayici: string;
  hat: string;
  anahtar: string;
}

type Hucreler = readonly (readonly (string | number | boolean | null)[])[];

function satirlar(grid: Hucreler, alanlar: readonly AlanBaslik[]): Record<string, string>[] {
  const es = baslikEsleGevsek((grid[0] ?? []).map((h) => String(h ?? "")), alanlar);
  const cikti: Record<string, string>[] = [];
  for (const r of grid.slice(1)) {
    const s: Record<string, string> = {};
    let dolu = false;
    for (const e of es.eslesen) {
      const ham = r[e.sutun];
      const v = ham === null || ham === undefined ? "" : String(ham).normalize("NFC").trim();
      s[e.alan] = v;
      if (v) dolu = true;
    }
    if (dolu) cikti.push(s);
  }
  return cikti;
}

export function hesaplarOku(grid: Hucreler): Hesap[] {
  return satirlar(grid, HESAP_ALAN)
    .filter((r) => r.eposta)
    .map((r) => ({ eposta: r.eposta ?? "", ad: r.ad ?? "", sifre: r.sifre ?? "" }));
}

export function anahtarlarOku(grid: Hucreler): Anahtar[] {
  return satirlar(grid, ANAHTAR_ALAN)
    .filter((r) => r.eposta && r.anahtar && !hucreBos(r.anahtar))
    .map((r) => ({ eposta: r.eposta ?? "", saglayici: r.saglayici ?? "", hat: r.hat ?? "", anahtar: r.anahtar ?? "" }));
}

/** Reads both tabs of KCD HESAPLAR in one request. This workbook is never put in the client read cache. */
export async function hesapDosyasiOku(sheets: SheetsPlug): Promise<Sonuc<{ hesaplar: Hesap[]; anahtarlar: Anahtar[] }>> {
  const s = await sheets.okuCok(HESAP_DOSYASI, [`'${HESAP_SEKME_AD.hesap}'!A1:C`, `'${HESAP_SEKME_AD.anahtar}'!A1:D`]);
  if (!s.ok) return s;
  return tamam({ hesaplar: hesaplarOku(s.deger[0] ?? []), anahtarlar: anahtarlarOku(s.deger[1] ?? []) });
}

const EPOSTA = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ayniEposta = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Pure. Refuses with `kimlik_bicimi` (not an e-mail), `sifre_kisa` (under 4 characters), `sifre_yanlis` (no such
 * account or a different password: one answer, so the screen does not say which), `kayit_yok` (the account has no
 * active EKİP row).
 */
export function kisiSec(hesaplar: readonly Hesap[], ekip: readonly EkipUyesi[], girdi: { eposta: string; sifre: string }): Sonuc<Profil> {
  const eposta = girdi.eposta.trim();
  if (!EPOSTA.test(eposta)) return red("kimlik_bicimi");
  if (girdi.sifre.length < 4) return red("sifre_kisa");
  const h = hesaplar.find((x) => ayniEposta(x.eposta, eposta));
  if (!h || h.sifre !== girdi.sifre) return red("sifre_yanlis");
  const uye = ekip.find((u) => u.aktif && u.eposta !== "" && ayniEposta(u.eposta, eposta));
  if (!uye) return red("kayit_yok");
  return tamam({ eposta: uye.eposta, kisa: uye.kisa });
}

/**
 * Pure. The host has already proved this e-mail (the relay's Google sign-in, Y-49): the active EKİP row of that e-mail is
 * the person. No password is involved. `kayit_yok` when there is no such active row.
 */
export function kisiKimlikten(ekip: readonly EkipUyesi[], eposta: string): Sonuc<Profil> {
  const e = eposta.trim();
  const uye = e === "" ? undefined : ekip.find((u) => u.aktif && u.eposta !== "" && ayniEposta(u.eposta, e));
  return uye ? tamam({ eposta: uye.eposta, kisa: uye.kisa }) : red("kayit_yok");
}

/**
 * The person's API key for the model plug: the first row of this e-mail on the wanted line (`ofis` by default),
 * optionally narrowed to one provider name. A key is only ever returned to the model adapter, never shown or logged.
 */
export function modelAnahtari(anahtarlar: readonly Anahtar[], eposta: string, secim: { hat?: string; saglayici?: string } = {}): Sonuc<string> {
  const hat = baslikNorm(secim.hat ?? "ofis");
  const aday = anahtarlar.find(
    (a) => ayniEposta(a.eposta, eposta) && baslikNorm(a.hat) === hat && (!secim.saglayici || baslikNorm(a.saglayici) === baslikNorm(secim.saglayici)),
  );
  return aday ? tamam(aday.anahtar) : red("anahtar_yok");
}

export { HESAP_DOSYASI };
