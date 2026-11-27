import { baslikNorm } from "../../cekirdek/metin";
import type { TakvimOlay } from "../../cekirdek/takvim";

/**
 * "Is this date already in the calendar?" for the switch to the office's own calendars (Ayarlar › Ofis): a record is
 * already there when an entry of the same day starts at the same time, or names the file's esas number or a telling word of
 * a party. Court words, company words, common first names and the office's own words say nothing. Pure: it only reads.
 */
export interface EslesmeKaydi {
  anahtar: string;
  /** The day (`YYYY-AA-GG`) and start time (`SS:DD`, empty when none) the program would write. */
  gun: string;
  saat: string;
  /** Texts that may hold the file's esas number. */
  esaslar: readonly string[];
  /** The parties' names as written. */
  taraflar: readonly string[];
  /** The entry id the record already holds, if any. */
  kimlik?: string;
}

export type EslesmeNedeni = "kimlik" | "esas" | "taraf" | "saat";

export interface Eslesme {
  anahtar: string;
  bulunan: { olay: TakvimOlay; neden: EslesmeNedeni } | null;
}

/** Turkish letters and typed-apart accents to plain A–Z and digits, one space between words. */
const katla = (s: string): string => baslikNorm(s.normalize("NFD").replace(/\p{M}/gu, ""));
const sozler = (s: string): string[] => katla(s).split(" ").filter(Boolean);

/** Words that stand in court names, company names, calendar entries and forms of address. */
const ORTAK = `mahkemesi mahkeme asliye hukuk ceza sulh icra iflas ticaret aile idare vergi tuketici kadastro agir bolge adliye adliyesi istinaf yargitay danistay daire dairesi hakimligi hakimlik baskanligi baskanlik mudurlugu mudurluk bakanligi genel savciligi savcilik cumhuriyet
durusma durusmasi dava davasi davaci davali sanik katilan musteki vekili vekil vekilleri avukat muvekkil karsi taraf borclu alacakli supheli magdur diger ile veya ve mirascilari mirasci temsilen adina
anonim limited sirket sirketi ltd sti san tic sanayi dis ithalat ihracat kollektif komandit kooperatif kooperatifi dernek dernegi vakif vakfi holding grup group insaat gida tekstil turizm nakliyat lojistik enerji otomotiv saglik egitim bilisim yazilim pazarlama danismanlik hizmet hizmetleri hizmetler urunleri yapi emlak gayrimenkul madencilik tarim hayvancilik elektrik elektronik makine makina metal plastik kimya medya reklam yayincilik mobilya petrol
belediye belediyesi buyuksehir valiligi kaymakamligi universitesi hastanesi sigorta banka bankasi bank finans faktoring leasing katilim turkiye turk istanbul ankara izmir anadolu
toplanti gorusme gorusmesi gorev sure suresi son gun gunu saat saati tarih esas karar sayili dosya dosyasi buro burosu ofis online durusmasina salon salonu bey hanim sayin yeni eski randevu arabuluculuk arabulucu kesif bilirkisi tanik inceleme tahkikat sozlu yargilama celse`;

/** First names so common that one alone does not say who is meant. */
const ADLAR = `mehmet mustafa ahmet ali huseyin hasan ibrahim ismail osman yusuf murat omer ramazan halil suleyman abdullah mahmut recep salih fatih kadir emre hakan adem kemal yasar bekir musa metin bayram serkan orhan burak furkan gokhan can
fatma ayse emine hatice zeynep elif meryem serife zehra hanife merve havva zeliha esra fadime ozlem hacer melek yasemin hulya cemile sevim gulsum leyla dilek busra aysel songul kubra halime esma`;

const SOZ_DEGIL: ReadonlySet<string> = new Set(sozler(`${ORTAK} ${ADLAR}`));

/** `2025/123`, however it is spaced: year and number, never a part of a longer number or of a date. */
function esasNolari(metin: string): string[] {
  return [...metin.matchAll(/(?<![\d/])((?:19|20)\d{2})[ \t]*\/[ \t]*(\d{1,7})(?![\d/])/g)].map((m) => `${m[1]}/${Number(m[2])}`);
}

/** Does the entry stand on this day? An all-day entry's end day is not its own; nor is a day a timed entry only ends on at midnight. */
function gunuKapsar(o: TakvimOlay, gun: string): boolean {
  const bas = o.baslangic.slice(0, 10);
  const bit = o.bitis.slice(0, 10);
  if (bas === gun) return true;
  if (gun < bas) return false;
  if (o.tumGun) return gun < bit;
  return gun < bit || (gun === bit && o.bitis.slice(11, 16) !== "00:00");
}

const GUC: Record<EslesmeNedeni, number> = { kimlik: 4, esas: 3, taraf: 2, saat: 1 };

/** For each record, the most telling entry of the target calendars that already stands for it, or none. */
export function takvimEslestir(kayitlar: readonly EslesmeKaydi[], olaylar: readonly TakvimOlay[], buroSozleri: readonly string[]): Eslesme[] {
  const ofis = new Set(buroSozleri.flatMap(sozler));
  const hazir = olaylar.map((o) => {
    const metin = `${o.baslik}\n${o.yer}\n${o.aciklama}`;
    // an entry with the program's marker is one record's own: it never stands for another record
    return { o, bizim: o.aciklama.includes("KCD-ID:"), esas: new Set(esasNolari(metin)), soz: new Set(sozler(metin)) };
  });
  return kayitlar.map((k) => {
    const esas = new Set(k.esaslar.flatMap(esasNolari));
    const taraf = k.taraflar.flatMap(sozler).filter((s) => s.length >= 3 && !/^\d+$/.test(s) && !SOZ_DEGIL.has(s) && !ofis.has(s));
    let bulunan: Eslesme["bulunan"] = null;
    for (const h of hazir) {
      let neden: EslesmeNedeni | null = null;
      if (k.kimlik && h.o.id === k.kimlik) neden = "kimlik";
      else if (!h.bizim && gunuKapsar(h.o, k.gun)) {
        if ([...esas].some((e) => h.esas.has(e))) neden = "esas";
        else if (taraf.some((s) => h.soz.has(s))) neden = "taraf";
        else if (k.saat && !h.o.tumGun && h.o.baslangic.slice(0, 10) === k.gun && h.o.baslangic.slice(11, 16) === k.saat) neden = "saat";
      }
      if (neden && (!bulunan || GUC[neden] > GUC[bulunan.neden])) bulunan = { olay: h.o, neden };
    }
    return { anahtar: k.anahtar, bulunan };
  });
}
