import { useMemo } from "react";
import { makbuzAdresi } from "../../../alan/mali/sorguMakbuz";
import type { MaliSatir } from "../../../alan/mali/tip";
import { muvekkilMalisi } from "../../../oturum/maliVeri";
import { useYeni } from "../../app/yeniBaglam";
import { useOturum } from "../../kancalar";
import { Bolum, BolumBos, Dugme, NedenSatiri, Para, Rozet, SayiRozeti, Tablo, TarihHucresi } from "../../ds";
import { gunMetni, kurusMetni, paraMetni } from "../mali/maliDurum";
import { YAZMA_YOK_NEDENI } from "../../kayitDurumu";

const YAZMA_KAPALI = YAZMA_YOK_NEDENI;

/** One line of the money table: when, what kind, what for, how much (a masraf is a minus, an advance a plus). */
interface Hareket {
  s: MaliSatir;
  tur: string;
  tutar: string;
}

/**
 * The Mali tab of a dosya: only the money that belongs to this dosya (tahsilat, masraf, avans), from the same queries as
 * Mali. With none, one sentence and the two ways to start; "Tahsilat ekle" and "Masraf ekle" open the Yeni window with this
 * dosya already chosen.
 */
export function DosyaMali({ dosya, muvekkilNo, gun }: { dosya: string; muvekkilNo: string; gun: string }) {
  const o = useOturum();
  const yeni = useYeni();
  const yazabilir = o.magaza !== null && o.profil !== null;
  const mali = useMemo(() => (o.magaza && muvekkilNo ? muvekkilMalisi(o.magaza, muvekkilNo, gun) : null), [o.magaza, muvekkilNo, gun]);
  const buDosya = (s: MaliSatir): boolean => s.dosyaNo.trim() === dosya;
  const hareketler: Hareket[] = [
    ...(mali?.ekstre.tahsilat ?? []).filter(buDosya).map((s) => ({ s, tur: "Tahsilat", tutar: paraMetni({ [s.kod]: s.tutar }) })),
    ...(mali?.ekstre.avans ?? []).filter(buDosya).map((s) => ({ s, tur: "Avans", tutar: `+ ${kurusMetni(s.tutar)}` })),
    ...(mali?.ekstre.gider ?? []).filter(buDosya).map((s) => ({ s, tur: "Masraf", tutar: `− ${kurusMetni(s.tutar)}` })),
  ].sort((a, b) => (b.s.tarih || b.s.ay).localeCompare(a.s.tarih || a.s.ay));
  const dugmeler = (
    <>
      <Dugme tur="cerceveli" disabled={!yazabilir} onClick={() => yeni.ac("Tahsilat", { dosya })}>Tahsilat ekle</Dugme>
      <Dugme tur="cerceveli" disabled={!yazabilir} onClick={() => yeni.ac("Masraf", { dosya })}>Masraf ekle</Dugme>
      {yazabilir ? null : <NedenSatiri neden={YAZMA_KAPALI} />}
    </>
  );
  if (hareketler.length === 0) {
    return (
      <Bolum baslik="Para hareketleri" etiket="Para hareketleri" eylemler={dugmeler}>
        <BolumBos>Bu dosyada henüz para hareketi yok</BolumBos>
      </Bolum>
    );
  }
  return (
    <div className="dy-yigin">
      <header className="dy-ust-satir">
        <h3 className="lk-t">Para hareketleri<SayiRozeti n={hareketler.length} /></h3>
        <span className="bl-e">{dugmeler}</span>
      </header>
      <Tablo<Hareket>
        ad="dosya-mali"
        etiket="Para hareketleri"
        satirlar={hareketler}
        anahtar={(h) => h.s.id}
        sutunlar={[
          { id: "tarih", baslik: "Tarih", hucre: (h) => <TarihHucresi metin={gunMetni(h.s.tarih, h.s.ay) || "Tarih yok"} /> },
          { id: "tur", baslik: "Tür", alta: true, hucre: (h) => <Rozet ton={h.tur === "Tahsilat" ? "green" : h.tur === "Avans" ? "blue" : "grey"}>{h.tur}</Rozet> },
          {
            id: "aciklama",
            baslik: "Açıklama",
            satirBasi: true,
            hucre: (h) => {
              const adres = mali && h.tur === "Masraf" ? makbuzAdresi(mali.girdi, h.s.kayitNo) : "";
              return adres ? <>{h.s.aciklama} <a className="small" href={adres} target="_blank" rel="noreferrer" aria-label={`Makbuzu aç: ${h.s.aciklama || h.tutar}`}>Makbuz</a></> : h.s.aciklama;
            },
          },
          { id: "tutar", baslik: "Tutar", sag: true, hucre: (h) => <Para metin={h.tutar} {...(h.tur === "Tahsilat" ? { ton: "good" as const } : {})} /> },
        ]}
      />
    </div>
  );
}
