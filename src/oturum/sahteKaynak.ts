import { buroSahte } from "./sahteBuro";
import { taslakSahte } from "./sahteTaslak";
import type { UzakTaslak } from "../google/taslak";
import { depoTarayici, type TarayiciDepo } from "../google/depo";
import { sheetsSahte } from "../google/sheets.sahte";
import { takvimSahte } from "../google/takvim.sahte";
import type { SheetsPlug } from "../google/sheets";
import type { OturumKaynagi } from "./oturum";
import { cihazIdAl } from "./uretim";
import { SAHTE_BAGLANTI_DOSYASI, SAHTE_DOSYA, sahteOfisKur } from "./sahteOfis";
import { DENEME_KISISI } from "./denemeKisisi";
import { isaretciOku, isaretciSec } from "./isaretci";
import { sahteModel, sahteModelRed, sahteModelUzunOzet } from "./sahteModel";
import { anahtarKasasiSahte } from "./sahteAnahtarKasasi";
import { yedekSahte } from "./sahteYedek";
import type { YedekKaydi } from "../google/yedek";
import { sahteBelgeler, sahteSablonDrive } from "./sahteBelgeler";
import { belgeKlasorDeposuSahte } from "./sahteOturum";
import { sahteTakvimKatmani } from "./sahteTakvimKatmani";

function tarayici(): TarayiciDepo | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** The made-up office's keys: one the provider accepted, one it refused, one the relay has not tried yet (values are not real keys). */
const OFIS_ANAHTARLARI = [
  { ad: "Ofis NVIDIA", saglayici: "nvidia", anahtar: "sahte-nvidia-anahtar-0001-AB12", saglik: { durum: "calisiyor" as const, zaman: "2026-11-24T08:30:00Z" } },
  { ad: "Ofis Claude", saglayici: "anthropic", anahtar: "sahte-claude-anahtar-0002-CD34", saglik: { durum: "reddedildi" as const, zaman: "2026-11-24T08:30:00Z" } },
  { ad: "Ofis OpenAI", saglayici: "openai", anahtar: "sahte-openai-anahtar-0003-EF56", saglik: null },
  { ad: "Ofis Command Code", saglayici: "commandcode", anahtar: "sahte-commandcode-anahtar-0004-GH78", saglik: null },
];

/** The last backup of the made-up office carries a second-copy state, as the relay writes it when that feature is on. */
const IKINCI_KOPYALI_YEDEK: YedekKaydi = { gun: "2026-11-23", zaman: "2026-11-23T03:00:00Z", kim: "ayse@example.test", durum: "tamam", ad: "KCD Yedek 2026-11-23.zip", bayt: 48_000, ikinciKopya: { durum: "tamam", ad: "KCD Yedek 2026-11-23.zip", zaman: "2026-11-23T03:02:00Z" } };

const bekle = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * The source of the FAKE build only (`vite build --mode sahte`): a made-up office behind fake Sheets, with the
 * device's real browser storage, so a reload keeps the pointer and the person. The published page never contains
 * this file (docs/MIMARI.md §11). The address controls the weather, for the browser journeys:
 * `?sahte=ulasilamaz` Google down · `kaynakYok` nobody can serve Sheets · `haric:gelir` a file Google cannot find ·
 * `yavas` every read waits 300 ms · `agir` a slow line: every read waits 1.5 s and every write 2.5 s, to look at the waiting states · `model` a made-up model answers (with `modelred` it refuses its key, with `uzunozet` its summary is long and comes after 2.5 s) · `yonetici` the person is a yönetici (the marked cards of Ayarlar show; with `onceyok` too the office is too large to copy before a restore) · `takvim` the office's real calendars attached read-only, with hand entries (for "Takvimleri değiştir") · `kisisiz` nobody is chosen after connecting (otherwise the made-up person is) · `buyuk` (with `vitrin`) adds 400 dosya, 250 müvekkil and 800 tahsilat for timing the lists · `vitrin` adds the show layer (a week of work dated from today) for looking at the screens. While the page is open a journey changes the weather through browser storage:
 * `kcd2:sahte:yazHatasi` = `1` makes every write fail with "no network"; `kcd2:sahte:elle` = a JSON list of
 * `{rol, sekme, satir, sutun, deger}` is a hand edit by someone else, applied once at the next call.
 */
const sahteDriveNesnesi = sahteSablonDrive();

/** A colleague's draft of the made-up office (vitrin), written the day the page is opened. */
function meslektasTaslagi(an: Date): UzakTaslak {
  const taslak = { id: "b1", dosyaNo: "D-0001", ad: "Delil listesi", sablon: "Şablonsuz", talimat: "", paragraflar: [{ id: "p1", rol: "baslik", metin: "Delil listesi" }, { id: "p2", rol: "govde", metin: "1. Taraflar arasındaki sözleşme ve ekleri." }, { id: "p3", rol: "govde", metin: "2. Banka kayıtları ve yazışmalar." }], surumler: [{ no: 1, kim: "SK", ne: "Boş sayfadan başlandı", zaman: an.toISOString() }] };
  return { id: `t${"0c".repeat(16)}`, sahip: "selim@example.test", dosyaNo: taslak.dosyaNo, ad: taslak.ad, guncel: an.toISOString(), surum: 1, arsiv: false, kayit: JSON.stringify({ v: 1, acildi: an.getTime(), taslak }) };
}

/** A folder opened in the made-up office is also a folder of its made-up Drive, so something can be saved into it. */
function klasorAcan(kaynak: ReturnType<typeof sahteBelgeler>): ReturnType<typeof sahteBelgeler> {
  const depo = belgeKlasorDeposuSahte();
  return {
    ...kaynak,
    async klasorAc(g) {
      const y = await depo.klasorAc(g);
      if (y.ok) sahteDriveNesnesi.klasorKur(y.deger.id);
      return y;
    },
  };
}

export function sahteKaynak(arama: string): OturumKaynagi {
  const secenek = (new URLSearchParams(arama).get("sahte") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const haric = secenek.filter((x) => x.startsWith("haric:")).map((x) => SAHTE_DOSYA[x.slice(6)] ?? "");
  const f = sheetsSahte();
  const takvim = takvimSahte();
  sahteOfisKur(f, haric, true, secenek.includes("vitrin") ? new Date() : undefined, secenek.includes("buyuk"));
  if (secenek.includes("takvim")) sahteTakvimKatmani(f, takvim);
  if (secenek.includes("ulasilamaz")) f.hataVer("baglanti_yok", 100_000);
  const yavas = secenek.includes("yavas");
  const agir = secenek.includes("agir");
  const okumaBekle = async (): Promise<void> => { if (yavas || agir) await bekle(agir ? 1500 : 300); };
  const havayiUygula = (): { yazHatasi: boolean } => {
    const depo = tarayici();
    try {
      const elle = depo?.getItem("kcd2:sahte:elle");
      if (elle) {
        depo?.removeItem("kcd2:sahte:elle");
        for (const e of JSON.parse(elle) as { rol: string; sekme: string; satir: number; sutun: number; deger: string }[]) f.elleYaz(SAHTE_DOSYA[e.rol] ?? "", e.sekme, e.satir, e.sutun, e.deger);
      }
      return { yazHatasi: depo?.getItem("kcd2:sahte:yazHatasi") === "1" };
    } catch {
      return { yazHatasi: false };
    }
  };
  const plug: SheetsPlug = {
    ...f,
    bilgi: async (d) => {
      await okumaBekle();
      havayiUygula();
      return f.bilgi(d);
    },
    oku: async (d, a) => {
      havayiUygula();
      return f.oku(d, a);
    },
    okuCok: async (d, a) => {
      await okumaBekle();
      havayiUygula();
      return f.okuCok(d, a);
    },
    yaz: async (d, a, v) => { if (agir) await bekle(2500); return havayiUygula().yazHatasi ? { ok: false, kod: "baglanti_yok" } : f.yaz(d, a, v); },
    yazCok: async (d, l, b) => { if (agir) await bekle(2500); return havayiUygula().yazHatasi ? { ok: false, kod: "baglanti_yok" } : f.yazCok(d, l, b); },
  };
  return {
    ...(secenek.includes("kisisiz") ? {} : { denemeKisisi: DENEME_KISISI }),
    depo: depoTarayici(tarayici),
    cihaz: cihazIdAl(),
    simdi: () => new Date(),
    uuid: () => crypto.randomUUID(),
    sheets: async () => (secenek.includes("kaynakYok") ? null : plug),
    takvim: async () => (secenek.includes("kaynakYok") ? null : takvim),
    ...(secenek.includes("kimlikli") ? { kimlik: async () => DENEME_KISISI.eposta } : {}),
    ...(secenek.includes("vitrin") ? { belgeler: klasorAcan(sahteBelgeler()), drive: async () => sahteDriveNesnesi, taslak: taslakSahte(() => DENEME_KISISI.eposta, [meslektasTaslagi(new Date())]) } : {}),
    ...(secenek.includes("model") ? { model: () => (secenek.includes("modelred") ? sahteModelRed : secenek.includes("uzunozet") ? sahteModelUzunOzet : sahteModel) } : {}),
    ...(secenek.includes("yonetici") ? { buro: buroSahte(f) } : {}),
    ...(secenek.includes("yonetici") ? { anahtarKasasi: anahtarKasasiSahte({ yonetici: true, azami: 8, ofis: OFIS_ANAHTARLARI }), yedek: yedekSahte({ onceAlinamaz: secenek.includes("onceyok"), ikinciKopya: true, durum: { son: IKINCI_KOPYALI_YEDEK } }) } : {}),
  };
}

/** As behind the relay: the office is already named when the page opens, so nobody types where the records are. */
export async function sahteKaynakHazir(arama: string): Promise<OturumKaynagi> {
  const k = sahteKaynak(arama);
  const eski = await isaretciOku(k.depo);
  if (eski.ok && !eski.deger) await isaretciSec(k.depo, SAHTE_BAGLANTI_DOSYASI, k.uuid, k.simdi());
  return k;
}
