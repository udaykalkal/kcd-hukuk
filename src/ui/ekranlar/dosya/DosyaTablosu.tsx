import { acikMi } from "../../../alan/dosya/sorguSecim";
import { BuroIsareti } from "../ortak/Buro";
import { derdestMi, dosyaAltSatiri, dosyaBasligi, siradakiOge, type Satir } from "../../../alan/dosya/sorguListe";
import { adlandirilanAsama } from "../../../alan/dosya/sorguAsama";
import type { DosyaTur } from "../../../alan/dosya/sorgular";
import type { IkonAd } from "../../app/Ikon";
import { KisiAvatar } from "../../app/KisiAvatar";
import { IkiSatir, Rozet, TarihHucresi, Tablo, type TintAilesi } from "../../ds";
import { ayrik } from "./DosyaSatiri";
import type { Sekme } from "./listeAdres";

type Tur = Exclude<Sekme, "Tümü">;

/** The kind each row belongs to is written on the row when the lists are put together (`_sekme`). */
export const SATIR_SEKME = "_sekme";
export const satirSekme = (r: Satir): Tur => ((r[SATIR_SEKME] as Tur | undefined) ?? "Davalar");

const SEKME_TUR: Record<Tur, DosyaTur> = { Davalar: "dava", İcra: "icra", Soruşturma: "sorusturma", Arabuluculuk: "arabuluculuk" };
const TUR_AD: Record<Tur, string> = { Davalar: "Dava", İcra: "İcra", Soruşturma: "Soruşturma", Arabuluculuk: "Arabuluculuk" };
const OGE_ETIKET: Record<Tur, string> = { Davalar: "Duruşma", İcra: "Teslim", Soruşturma: "", Arabuluculuk: "Toplantı" };
const KUTU: Record<Tur, { ikon: IkonAd; ton: TintAilesi }> = {
  Davalar: { ikon: "mahkeme", ton: "blue" },
  İcra: { ikon: "icra", ton: "orange" },
  Soruşturma: { ikon: "sorusturma", ton: "teal" },
  Arabuluculuk: { ikon: "arabuluculuk", ton: "purple" },
};

const adres = (r: Satir): string | undefined => (r.kayit ? `#dosyalar?k=${encodeURIComponent(r.kayit)}` : undefined);

/** What waits next on a file, as the two lines of the "Sıradaki" cell and the tone of the first. */
export function siradakiHucre(r: Satir, zaman: string): { ust: string; alt: string; ton: "accent" | "warn" | "bad" | undefined; bekliyor: boolean } {
  const tur = satirSekme(r);
  const etiket = OGE_ETIKET[tur];
  const o = siradakiOge(r, etiket, zaman);
  if (o.bekliyor) return { ust: "Sonuç bekliyor", alt: ayrik([o.alt, "duruşması"]).replace(" · ", " "), ton: "warn", bekliyor: true };
  if (!o.ana) return { ust: "—", alt: "Açık iş yok", ton: undefined, bekliyor: false };
  const sure = o.ana.startsWith("Süre");
  const metin = sure ? o.ana.replace(/^Süre\s*·?\s*/u, "") : o.ana.replace(/^(Duruşma|Teslim|Toplantı)\s+/u, "");
  const bugun = /^Bugün/u.test(metin);
  return { ust: metin, alt: sure ? "Süre" : etiket, ton: o.alt === "geçti" ? "bad" : bugun ? "accent" : undefined, bekliyor: false };
}

export const TUR_SEKME: Record<DosyaTur, Tur> = { dava: "Davalar", icra: "İcra", sorusturma: "Soruşturma", arabuluculuk: "Arabuluculuk" };

/**
 * The next thing across a client's files (the Müvekkiller table): the nearest of their open files' next things; a hearing that
 * waits for its result comes first. Same two lines as the Dosyalar table ("Bugün 14:45" over "Duruşma", "Süre", …).
 */
export function enYakinSiradaki(dosyalar: readonly { tur: DosyaTur; satir: Record<string, string> }[], zaman: string): ReturnType<typeof siradakiHucre> | null {
  let en: { s: ReturnType<typeof siradakiHucre>; sira: number } | null = null;
  for (const d of dosyalar) {
    if (!acikMi(d.satir.durum ?? "")) continue;
    const r: Satir = { ...d.satir, [SATIR_SEKME]: TUR_SEKME[d.tur] };
    const o = siradakiOge(r, OGE_ETIKET[TUR_SEKME[d.tur]], zaman);
    if (!o.ana) continue;
    const sira = o.bekliyor ? -1 : o.gun === null ? 1e6 : o.gun >= 0 ? o.gun : 2e6 - o.gun;
    if (en === null || sira < en.sira) en = { s: siradakiHucre(r, zaman), sira };
  }
  return en?.s ?? null;
}

/**
 * The Dosyalar table (release 2.21, picture dosyalar-A2): Dosya (type tile, name, court line), Tür, Aşama (calm-rule pill),
 * Sıradaki (date and kind), Sorumlu (avatar and name). A file that waits for a result is pinned on top under "Dikkat bekleyen".
 * Under 560 px the table is a plain list: name and court line, then Aşama, Sıradaki and Sorumlu under it.
 */
export function DosyaTablosu({ kayitlar, zaman, sorumluAd, ad = "dosyalar", gruplar: ozelGruplar, grup: ozelGrup }: { kayitlar: readonly Satir[]; zaman: string; sorumluAd: (kisa: string) => string; /** The table's remembered name (the client page uses its own). */ ad?: string; /** Own group headings and the rule that places a row (the client page: Süren dosyalar, Kanun yolunda, Kapanan). */ gruplar?: readonly { id: string; baslik: string; sabit?: boolean }[]; grup?: (r: Satir) => string }) {
  const bekleyenVar = kayitlar.some((r) => siradakiHucre(r, zaman).bekliyor);
  return (
    <Tablo<Satir>
      ad={ad}
      etiket="Dosyalar"
      satirlar={kayitlar}
      anahtar={(r) => `${satirSekme(r)}-${r.kayit ?? ""}-${r.esas ?? ""}-${r.muvekkil ?? ""}`}
      satirAc={(r) => { const a = adres(r); if (a) location.hash = a; }}
      satirEylemi="Dosyayı aç"
      {...(ozelGruplar && ozelGrup ? { gruplar: ozelGruplar, grup: ozelGrup } : bekleyenVar ? { gruplar: [{ id: "dikkat", baslik: "Dikkat bekleyen", sabit: true }, { id: "tum", baslik: "Tüm dosyalar" }], grup: (r: Satir) => (siradakiHucre(r, zaman).bekliyor ? "dikkat" : "tum") } : {})}
      sutunlar={[
        {
          id: "ad",
          baslik: "Dosya",
          satirBasi: true,
          hucre: (r) => {
            const tur = satirSekme(r);
            const a = adres(r);
            const baslik = dosyaBasligi(r);
            return <IkiSatir ikon={KUTU[tur].ikon} ton={KUTU[tur].ton} baslik={<>{a ? <a className="tablo-baglanti" href={a}>{baslik}</a> : baslik} <BuroIsareti kod={r.buro} /></>} alt={ayrik(dosyaAltSatiri(r))} />;
          },
        },
        { id: "tur", baslik: "Tür", alta: true, hucre: (r) => TUR_AD[satirSekme(r)] },
        {
          id: "asama",
          baslik: "Aşama",
          alta: true,
          hucre: (r) => {
            const tur = satirSekme(r);
            // the step the sheet names; else the status when it says more than "running" (Karar, Kapandı…)
            const ad = adlandirilanAsama(SEKME_TUR[tur], { durum: r.durum ?? "", asama: r.asama ?? "" }) || (r.durum && !derdestMi(r.durum) ? r.durum : "");
            if (!ad) return null;
            // the calm rule: finished green, running blue
            const bitti = !acikMi(r.durum ?? "") || ad === "Kesinleşti";
            return <Rozet ton={bitti ? "green" : "blue"}>{ad}</Rozet>;
          },
        },
        {
          id: "sonraki",
          baslik: "Sıradaki",
          alta: true,
          hucre: (r) => {
            const s = siradakiHucre(r, zaman);
            return <TarihHucresi metin={s.ust} {...(s.alt ? { alt: s.alt } : {})} {...(s.ton ? { ton: s.ton } : {})} />;
          },
        },
        {
          id: "sorumlu",
          baslik: "Sorumlu",
          alta: true,
          hucre: (r) =>
            r.sorumlu ? (
              <span className="kisi-adi">
                <KisiAvatar kisi={r.sorumlu} boyut="sm" />
                <span className="kisi-adi-ad">{sorumluAd(r.sorumlu)}</span>
              </span>
            ) : null,
        },
      ]}
    />
  );
}
