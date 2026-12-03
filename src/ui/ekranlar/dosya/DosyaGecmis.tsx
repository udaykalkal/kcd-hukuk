import { useMemo, useState } from "react";
import { dosyaGecmisi, type GecmisSatiri } from "../../../alan/dosya/sorgular";
import { borcluOdemeleri, evreAdi } from "../../../alan/dosya/sorguBorcluOdemesi";
import { kurusMetni } from "../mali/maliDurum";
import { ofisFotografi } from "../../../oturum/ortak";
import { Bolum, BolumBos, Rozet, isoTarihleriYaz, tarihMetni, type ListeTon } from "../../ds";
import { KayitSatiri } from "./KayitSatiri";
import { useSorgu } from "../../kancalar";
import { AcilirMenu, MenuOgesi } from "../ortak/AcilirMenu";

type Suzgec = "tumu" | "durusma" | "sure" | "gorev" | "belge" | "not";
const SUZGECLER: readonly { id: Suzgec; ad: string; nesne: string }[] = [
  { id: "tumu", ad: "Tümü", nesne: "hareket" },
  { id: "durusma", ad: "Duruşma", nesne: "duruşma" },
  { id: "sure", ad: "Süre", nesne: "süre" },
  { id: "gorev", ad: "Görev", nesne: "görev" },
  { id: "belge", ad: "Belge", nesne: "belge" },
  { id: "not", ad: "Not", nesne: "not" },
];
/** A tebliğ starts the periods, so it is listed with Süre; a payment has no filter of its own and shows under Tümü. */
const SUZGEC_TURLERI: Readonly<Record<Exclude<Suzgec, "tumu">, readonly GecmisSatiri["tur"][]>> = {
  durusma: ["durusma"],
  sure: ["sure", "teblig"],
  gorev: ["gorev"],
  belge: ["belge"],
  not: ["not"],
};
const TON: Readonly<Record<GecmisSatiri["tur"], ListeTon>> = { durusma: "durusma", sure: "sure", teblig: "sure", gorev: "gorev", not: "kum", belge: "deniz", odeme: "kiremit" };

/** The list and its filter; the lines come from `dosyaGecmisi`, newest first. */
export function GecmisListesi({ satirlar }: { satirlar: readonly GecmisSatiri[] }) {
  const [suzgec, setSuzgec] = useState<Suzgec>("tumu");
  const gorunen = useMemo(() => (suzgec === "tumu" ? satirlar : satirlar.filter((s) => SUZGEC_TURLERI[suzgec].includes(s.tur))), [satirlar, suzgec]);
  if (satirlar.length === 0) return <Bolum baslik="Dosya geçmişi" etiket="Dosya geçmişi"><BolumBos>Bu dosyada henüz kayıtlı bir hareket yok.</BolumBos></Bolum>;
  const secili = SUZGECLER.find((s) => s.id === suzgec);
  return (
    // the kinds are behind one entry point in the card's header, shown once and gone after use (point 9)
    <Bolum
      baslik="Dosya geçmişi"
      etiket="Dosya geçmişi"
      eylemler={
        <AcilirMenu etiket={suzgec === "tumu" ? "Filtre ▾" : `Filtre: ${secili?.ad ?? ""} ▾`} sinif="btn ghost sm" baslik="Hareket türü">
          {(kapat) => SUZGECLER.map((s) => (
            <MenuOgesi key={s.id} ikon={suzgec === s.id ? "check" : "listBul"} onClick={() => { kapat(); setSuzgec(s.id); }}>{s.ad}</MenuOgesi>
          ))}
        </AcilirMenu>
      }
    >
      {gorunen.length === 0 ? (
        <BolumBos>{`Bu dosyada ${secili?.nesne ?? "hareket"} kaydı yok.`}</BolumBos>
      ) : (
        <ul className="lk-l">
          {gorunen.map((s, i) => (
            <KayitSatiri key={`${s.tur}|${s.tarih}|${i}`} ton={TON[s.tur]} baslik={s.baslik} alt={[tarihMetni(s.tarih), s.ayrinti ? isoTarihleriYaz(s.ayrinti) : ""].filter(Boolean).join(" · ")} sag={s.durum ? <Rozet ton="grey">{s.durum}</Rozet> : undefined} />
          ))}
        </ul>
      )}
    </Bolum>
  );
}

/** A file's Geçmiş tab: everything the office recorded on this file (hearings, periods, service, tasks, notes, documents, expenses). */
export function DosyaGecmis({ kayitNo }: { kayitNo: string }) {
  const foto = useSorgu(ofisFotografi);
  // a debtor's payment is its own line ("Borçlu ödemesi · 5.000,00 TL"), not a plain note
  const satirlar = useMemo(() => {
    const odemeler = foto ? borcluOdemeleri(foto, kayitNo) : [];
    if (odemeler.length === 0) return dosyaGecmisi(foto, kayitNo);
    const notlarsiz = dosyaGecmisi(foto, kayitNo).filter((s) => !(s.tur === "not" && /^Borçlu ödemesi · /.test(s.baslik)));
    const satir = odemeler.map((p): GecmisSatiri => ({ tarih: p.gun, tur: "odeme", baslik: "Borçlu ödemesi", ayrinti: [`${kurusMetni(p.tutar)} TL`, evreAdi(p.evre), p.yer === "haricen" ? "Haricen ödendi" : "İcra dairesine ödendi", p.not].filter(Boolean).join(" · ") }));
    return [...notlarsiz, ...satir].sort((a, b) => (a.tarih === b.tarih ? 0 : a.tarih === "" ? 1 : b.tarih === "" ? -1 : b.tarih.localeCompare(a.tarih)));
  }, [foto, kayitNo]);
  return <GecmisListesi satirlar={satirlar} />;
}
