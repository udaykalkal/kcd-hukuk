import type { ReactNode } from "react";
import { BasHarfler, IkiSatir, Para, Rozet, SayfaliListe, Tablo, tintOf, type TabloSutun } from "../../ds";
import { muvAdresi } from "./MaliOrtak";
import { SatirBuroIsareti } from "../ortak/Buro";

/** One line of the movements table of Gelir and Masraf (`mali-C.png`): everything is already written as the page writes it. */
export interface Hareket {
  id: string;
  /** "Tahsilat", "Masraf" or "Avans": the kind pill and the tile. */
  tur: "Tahsilat" | "Masraf" | "Avans";
  baslik: string;
  tarih: string;
  muvekkilNo: string;
  ad: string;
  dosyaNo: string;
  /** The amount with its unit; the sign is added here. */
  tutar: string;
  /** Money in (+, green) or out (− plain). */
  gelen: boolean;
  silindi?: boolean;
  /** Small things that belong to the record or to the client, as before (waiting mark, "otomatik" tip, "Geri getir"). */
  kayitEk?: ReactNode;
  muvEk?: ReactNode;
  /** The ⋯ menu of the row. */
  menu: ReactNode;
  /** The text the search reads. */
  aranan: string;
}

const TUR_TON = { Tahsilat: "green", Masraf: "orange", Avans: "blue" } as const;

const SUTUNLAR: readonly TabloSutun<Hareket>[] = [
  {
    id: "kayit",
    baslik: "Kayıt",
    satirBasi: true,
    hucre: (h) => (
      <span className={h.silindi ? "mali-silindi" : undefined}>
        <IkiSatir baslik={<>{h.baslik}{h.kayitEk}</>} alt={h.tarih || "Tarih yok"} ikon={h.tur === "Masraf" ? "masraf" : "coins"} ton={TUR_TON[h.tur]} />
      </span>
    ),
  },
  {
    id: "muvekkil",
    baslik: "Müvekkil ve dosya",
    alta: true,
    hucre: (h) => (
      <span className="mali-hr-muv">
        {h.ad ? (
          <span className="mali-hr-ad">
            <BasHarfler ad={h.ad} ton={tintOf(h.muvekkilNo || h.ad)} boyut="sm" />
            <span className="mali-hr-metin">{h.muvekkilNo ? <a href={muvAdresi(h.muvekkilNo)}>{h.ad}</a> : h.ad}{h.dosyaNo ? <> · <a href={`#dosyalar?k=${encodeURIComponent(h.dosyaNo)}`}>{h.dosyaNo}</a></> : null} <SatirBuroIsareti dosya={h.dosyaNo} muvekkil={h.muvekkilNo} /></span>
          </span>
        ) : null}
        {h.dosyaNo === "" ? <Rozet ton="orange">Dosyaya bağlı değil</Rozet> : null}
        {h.muvEk}
      </span>
    ),
  },
  { id: "tur", baslik: "Tür", alta: true, hucre: (h) => <Rozet ton={TUR_TON[h.tur]}>{h.tur}</Rozet> },
  { id: "tutar", baslik: "Tutar", sag: true, hucre: (h) => <span className={h.silindi ? "mali-silindi" : undefined}><Para metin={`${h.gelen ? "+" : "−"}${h.tutar}`} ton={h.gelen ? "good" : undefined} /></span> },
  { id: "islem", baslik: "", hucre: (h) => h.menu },
];

/** The movements of a period as one table: record and date, client and file, kind, amount. Search and pages as the other lists. */
export function HareketTablosu({ ad, etiket, baslik, hareketler }: { ad: string; etiket: string; baslik: string; hareketler: readonly Hareket[] }) {
  return (
    <section className="mali-hr" aria-label={etiket}>
      <div className="mpk-baslik"><h3 className="card-t">{baslik}</h3></div>
      <SayfaliListe
        etiket={etiket}
        ogeler={hareketler}
        sayfaBoyu={10}
        metin={(h) => h.aranan}
        satirlar={(sayfa) => <Tablo ad={ad} etiket={`${etiket} tablosu`} sutunlar={SUTUNLAR} satirlar={sayfa} anahtar={(h) => h.id} sinif="mali-hareket" />}
      />
    </section>
  );
}
