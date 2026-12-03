import type { ReactNode } from "react";
import type { IkonAd } from "../../app/Ikon";
import { Kutucuk, type TintAilesi } from "../../ds";
import { liraMetni, type Kurus } from "../../../cekirdek/para";
import { paraMetni } from "../mali/maliDurum";
import type { MaliOzetleri } from "./MuvekkilMaliVeri";
import { ParaYazi } from "./MuvekkilParca";
import type { MuvekkilOzeti } from "./MuvekkilVeri";

const tl = (k: number): string => `${liraMetni(k as Kurus)} TL`;
const say = (n: number): string => n.toLocaleString("tr-TR");

/** One card of the strip: a button that opens the tab it counts. Number large, one small line under it. */
function SeritKarti({ ad, ikon, kutuTon, ipucu, sekme, onSec, ton, alt, children }: { ad: string; ikon: IkonAd; kutuTon: TintAilesi; ipucu?: string; sekme: string; onSec: (id: string) => void; ton?: "bad"; alt?: ReactNode; children: ReactNode }) {
  return (
    <button type="button" className={`muv-kart${ton ? ` muv-kart-${ton}` : ""}`} title={ipucu ?? `${ad}: sekmesini aç`} data-sekme={sekme} onClick={() => onSec(sekme)}>
      <span className="muv-kart-ust"><Kutucuk ikon={ikon} ton={ton === "bad" ? "red" : kutuTon} boyut="sm" /><span className="muv-kart-ad small">{ad}</span></span>
      <b className="muv-kart-sayi">{children}</b>
      <span className="muv-kart-alt small">{alt ?? " "}</span>
    </button>
  );
}

/**
 * The one summary strip of the Müvekkil page: one row of equal cards, each a button that opens the tab it counts. A card with
 * no value is not drawn: the two money cards need the gelir file, and the balance card needs the masraf ledger too.
 * A balance the client owes is Kiremit and says "müvekkil borçlu" in words.
 */
export function Serit({ ozet, mali, masraf, onSec }: { ozet: MuvekkilOzeti; mali: MaliOzetleri | null; masraf: boolean; onSec: (id: string) => void }) {
  const bakiye = mali?.tumu.grup?.bakiye ?? 0;
  const toplamMetni = paraMetni(mali?.tumu.grup?.tahsilat ?? {});
  // one currency in the large figure (the lira first); the others go to the small line, so an amount never runs out of its card
  const [buYil = "—", ...digerBirim] = paraMetni(mali?.buYil.grup?.tahsilat ?? {}).split(" · ");
  const buYilTumu = [buYil, ...digerBirim].join(" · ");
  // the Dosyalar tab counts every dosya; this card counts the running ones and says the total (19-UA-08)
  const toplam = ozet.dosyalar.length;
  const kanun = [toplam > ozet.surenDosya ? `toplam ${toplam} dosya` : "", ozet.kanunYolunda > 0 ? `${ozet.kanunYolunda} kanun yolunda` : "", ozet.kapanan > 0 ? `${ozet.kapanan} kapanan` : ""].filter(Boolean).join(" · ");
  // nothing open and no money: the Genel tab says it in one line; five zero tiles say nothing (19-UA-06)
  if (ozet.surenDosya === 0 && ozet.yaklasanDurusma === 0 && ozet.acikGorev + ozet.acikSure === 0 && toplamMetni === "—" && buYil === "—" && bakiye === 0) return null;
  return (
    <div className="muv-serit" role="group" aria-label="Özet">
      <SeritKarti ad="Süren dosya" ikon="folder" kutuTon="blue" sekme="dosyalar" onSec={onSec} alt={kanun}>{say(ozet.surenDosya)}</SeritKarti>
      <SeritKarti ad="Yaklaşan duruşma" ikon="calendar" kutuTon="purple" sekme="takvim" onSec={onSec} alt={ozet.yaklasanDurusma === 0 ? "Yaklaşan yok" : ""}>{say(ozet.yaklasanDurusma)}</SeritKarti>
      <SeritKarti ad="Açık iş" ikon="gorev" kutuTon="green" sekme="is" onSec={onSec} alt={`${ozet.acikSure} süre · ${ozet.acikGorev} görev`}>{say(ozet.acikGorev + ozet.acikSure)}</SeritKarti>
      {mali ? (
        <SeritKarti ad="Tahsilat bu yıl" ikon="tahsilat" kutuTon="teal" sekme="mali" onSec={onSec} alt={digerBirim.length > 0 ? `ayrıca ${digerBirim.join(" · ")}` : toplamMetni === "—" ? "Henüz tahsilat yok" : toplamMetni === buYilTumu ? "" : `toplam ${toplamMetni}`}>
          <ParaYazi metin={buYil === "—" ? tl(0) : buYil} />
        </SeritKarti>
      ) : null}
      {mali && masraf ? (
        <SeritKarti
          ad="Masraf bakiyesi"
          ikon="masraf"
          kutuTon="orange"
          sekme="mali"
          onSec={onSec}
          ipucu="Masraf bakiyesi: avans eksi masraf. Eksi ise müvekkil ofise borçludur."
          {...(bakiye < 0 ? { ton: "bad" as const } : {})}
          alt={bakiye < 0 ? "müvekkil borçlu" : bakiye > 0 ? "avans fazlası" : "denk"}
        >
          <ParaYazi metin={tl(bakiye)} />
        </SeritKarti>
      ) : null}
    </div>
  );
}
