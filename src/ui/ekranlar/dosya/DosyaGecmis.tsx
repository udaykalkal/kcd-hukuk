import { useMemo, useState } from "react";
import { dosyaGecmisi, type GecmisSatiri } from "../../../alan/dosya/sorgular";
import { ofisFotografi } from "../../../oturum/ortak";
import { BolumBos, Kapsul, ListeKarti, ListeSatiri, tarihMetni, type ListeTon } from "../../ds";
import { useSorgu } from "../../kancalar";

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
  if (satirlar.length === 0) return <BolumBos>Bu dosyada henüz kayıtlı bir hareket yok.</BolumBos>;
  const secili = SUZGECLER.find((s) => s.id === suzgec);
  return (
    <div className="dy-gecmis">
      <div className="btn-row" role="group" aria-label="Hareket türü">
        {SUZGECLER.map((s) => (
          <button key={s.id} type="button" className={suzgec === s.id ? "chip lg accent" : "chip lg"} aria-pressed={suzgec === s.id} onClick={() => setSuzgec(s.id)}>
            {s.ad}
          </button>
        ))}
      </div>
      {gorunen.length === 0 ? (
        <BolumBos>{`Bu dosyada ${secili?.nesne ?? "hareket"} kaydı yok.`}</BolumBos>
      ) : (
        <ListeKarti etiket="Dosya geçmişi">
          {gorunen.map((s, i) => (
            <ListeSatiri key={`${s.tur}|${s.tarih}|${i}`} ton={TON[s.tur]} baslik={s.baslik} alt={[tarihMetni(s.tarih), s.ayrinti].filter(Boolean).join(" · ")} sag={s.durum ? <Kapsul ton="tas">{s.durum}</Kapsul> : undefined} />
          ))}
        </ListeKarti>
      )}
    </div>
  );
}

/** A file's Geçmiş tab: everything the office recorded on this file (hearings, periods, service, tasks, notes, documents, expenses). */
export function DosyaGecmis({ kayitNo }: { kayitNo: string }) {
  const foto = useSorgu(ofisFotografi);
  const satirlar = useMemo(() => dosyaGecmisi(foto, kayitNo), [foto, kayitNo]);
  return <GecmisListesi satirlar={satirlar} />;
}
