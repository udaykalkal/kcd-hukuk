import { useState } from "react";
import { durusmaSatirlari, listeDurumu, type OfisIzgara } from "../../alan/dosya/sorgular";
import { bugun } from "../../cekirdek/tarih";
import { BelgeSayfa } from "../ekranlar/belge/BelgeSayfa";
import type { Giris } from "../ekranlar/ayarlar/tercih";
import { Asistan } from "../ekranlar/asistan/AsistanSayfa";
import { HukukSayfa } from "../ekranlar/hukuk/HukukSayfa";
import { BelgeListesi } from "../ekranlar/belge/BelgeListesi";
import { SablonBos } from "../ekranlar/belge/SablonBos";
import { MaliSayfa } from "../ekranlar/mali/MaliSayfa";
import { Bugun } from "../ekranlar/bugun/Bugun";
import { TakvimSayfa } from "../ekranlar/takvim/TakvimSayfa";
import { DosyaListesi } from "../ekranlar/dosya/DosyaListesi";
import { MuvekkillerListesi } from "../ekranlar/dosya/MuvekkillerListesi";
import { DosyaSayfa } from "../ekranlar/dosya/Dosya";
import { MuvekkilSayfa } from "../ekranlar/dosya/Muvekkil";
import { YerTutucu } from "../ds";
import { useOturumOpsiyonel } from "../kancalar/OturumBaglami";
import { useYeni } from "./yeniBaglam";
import { KAYIT_IKONU } from "../ikonHaritasi";
import { Ikon } from "./Ikon";
import type { KayitAdres, Yer } from "./rota";

/** The screens that show the office's rows: while the tables are being read they show the grey shape of a list, not an empty page. */
const OKUNURKEN: ReadonlySet<string> = new Set(["dosyalar", "muvekkiller", "takvim", "mali", "bugun"]);

export function Sayfa(props: { yer: Exclude<Yer, "ayarlar">; simdi: Date; okuma: OfisIzgara | null; kayit: KayitAdres | null; belge: string | null; giris: Giris }) {
  const oturum = useOturumOpsiyonel();
  if (props.okuma === null && oturum?.asama === "okunuyor" && OKUNURKEN.has(props.yer)) return <YerTutucu />;
  return <SayfaIci {...props} />;
}

function SayfaIci({ yer, simdi, okuma, kayit, belge, giris }: { yer: Exclude<Yer, "ayarlar">; simdi: Date; okuma: OfisIzgara | null; kayit: KayitAdres | null; belge: string | null; giris: Giris }) {
  if (belge && (yer === "belgeler" || yer === "dosyalar" || yer === "muvekkiller")) return <BelgeSayfa id={belge} okuma={okuma} simdi={simdi} deneme={giris === "deneme"} />;
  if (yer === "bugun") return <Bugun simdi={simdi} />;
  const kayitYeri = yer === "dosyalar" || yer === "muvekkiller";
  if (kayitYeri && kayit?.tur === "dosya") return <DosyaSayfa no={kayit.no} okuma={okuma} simdi={simdi} giris={giris} />;
  if (kayitYeri && kayit?.tur === "muvekkil") return <MuvekkilSayfa no={kayit.no} okuma={okuma} simdi={simdi} />;
  if (yer === "dosyalar") return <DosyaListesi okuma={okuma} simdi={simdi} />;
  if (yer === "muvekkiller") return <MuvekkillerListesi okuma={okuma} simdi={simdi} />;
  if (yer === "takvim") return <TakvimSayfa simdi={simdi} durusmalar={durusmaSatirlari(okuma?.durusmalar, okuma?.emekli)} durum={listeDurumu("durusma", okuma?.durusmalar)} />;
  if (yer === "belgeler") return <Belgeler simdi={simdi} />;
  if (yer === "asistan") return <Asistan giris={giris} simdi={simdi} />;
  if (yer === "hukuk") return <HukukSayfa okuma={okuma} simdi={simdi} />;
  return <MaliSayfa simdi={simdi} />;
}

function Belgeler({ simdi }: { simdi: Date }) {
  const [sekme, setSekme] = useState<"Belgeler" | "Şablonlar">("Belgeler");
  const yeni = useYeni();
  return (
    <div className="page dl2">
      <div className="tabs-row">
        <div className="tabs" role="tablist">
          {(["Belgeler", "Şablonlar"] as const).map((ad) => (
            <button key={ad} type="button" className="tab" role="tab" aria-selected={sekme === ad} onClick={() => setSekme(ad)}><Ikon ad={ad === "Belgeler" ? KAYIT_IKONU.belge : KAYIT_IKONU.sablon} />{ad}</button>
          ))}
        </div>
        <button type="button" className="btn primary" onClick={() => yeni.ac("Belge")}><Ikon ad="plus" />Yeni belge</button>
      </div>
      {sekme === "Belgeler" ? <BelgeListesi bugun={bugun(simdi)} /> : <SablonBos />}
    </div>
  );
}
