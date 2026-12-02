import { AcilirMenu } from "../ekranlar/ortak/AcilirMenu";
import { useState } from "react";
import { listeDurumu, type OfisIzgara } from "../../alan/dosya/sorgular";
import { bugun } from "../../cekirdek/tarih";
import { BelgeSayfa } from "../ekranlar/belge/BelgeSayfa";
import { AsilKopyaPenceresi } from "../ekranlar/belge/AsilKopyaPenceresi";
import { Asistan } from "../ekranlar/asistan/AsistanSayfa";
import { HukukSayfa } from "../ekranlar/hukuk/HukukSayfa";
import { BelgeListesi } from "../ekranlar/belge/BelgeListesi";
import { SablonSayfasi } from "../ekranlar/belge/SablonListesi";
import { MaliSayfa } from "../ekranlar/mali/MaliSayfa";
import { Bugun } from "../ekranlar/bugun/Bugun";
import { TakvimSayfa } from "../ekranlar/takvim/TakvimSayfa";
import { DosyaListesi } from "../ekranlar/dosya/DosyaListesi";
import { MuvekkillerListesi } from "../ekranlar/dosya/MuvekkillerListesi";
import { DosyaSayfa } from "../ekranlar/dosya/Dosya";
import { MuvekkilSayfa } from "../ekranlar/dosya/Muvekkil";
import { YerTutucu } from "../ds";
import { useOturumOpsiyonel } from "../kancalar/OturumBaglami";
import { KAYIT_IKONU } from "../ikonHaritasi";
import { Ikon } from "./Ikon";
import type { KayitAdres, Yer } from "./rota";

/** The screens that show the office's rows: while the tables are being read they show the grey shape of a list, not an empty page. */
const OKUNURKEN: ReadonlySet<string> = new Set(["dosyalar", "muvekkiller", "takvim", "mali", "bugun"]);

export function Sayfa(props: { yer: Exclude<Yer, "ayarlar">; simdi: Date; okuma: OfisIzgara | null; kayit: KayitAdres | null; belge: string | null }) {
  const oturum = useOturumOpsiyonel();
  if (props.okuma === null && oturum?.asama === "okunuyor" && OKUNURKEN.has(props.yer)) return <YerTutucu />;
  return <SayfaIci {...props} />;
}

function SayfaIci({ yer, simdi, okuma, kayit, belge }: { yer: Exclude<Yer, "ayarlar">; simdi: Date; okuma: OfisIzgara | null; kayit: KayitAdres | null; belge: string | null }) {
  if (belge && (yer === "belgeler" || yer === "dosyalar" || yer === "muvekkiller")) return <BelgeSayfa id={belge} okuma={okuma} simdi={simdi} />;
  if (yer === "bugun") return <Bugun simdi={simdi} />;
  const kayitYeri = yer === "dosyalar" || yer === "muvekkiller";
  if (kayitYeri && kayit?.tur === "dosya") return <DosyaSayfa key={kayit.no} no={kayit.no} okuma={okuma} simdi={simdi} />;
  if (kayitYeri && kayit?.tur === "muvekkil") return <MuvekkilSayfa no={kayit.no} okuma={okuma} simdi={simdi} />;
  if (yer === "dosyalar") return <DosyaListesi okuma={okuma} simdi={simdi} />;
  if (yer === "muvekkiller") return <MuvekkillerListesi okuma={okuma} simdi={simdi} />;
  if (yer === "takvim") return <TakvimSayfa simdi={simdi} durum={listeDurumu("durusma", okuma?.durusmalar)} />;
  if (yer === "belgeler") return <Belgeler simdi={simdi} />;
  if (yer === "asistan") return <Asistan simdi={simdi} />;
  if (yer === "hukuk") return <HukukSayfa okuma={okuma} simdi={simdi} />;
  return <MaliSayfa simdi={simdi} />;
}

function Belgeler({ simdi }: { simdi: Date }) {
  const [sekme, setSekme] = useState<"Belgeler" | "Şablonlar">("Belgeler");
  const [kopya, setKopya] = useState(false);
  return (
    <div className="page dl2">
      <div className="tabs-row">
        <div className="tabs" role="tablist">
          {(["Belgeler", "Şablonlar"] as const).map((ad) => (
            <button key={ad} type="button" className="tab" role="tab" aria-selected={sekme === ad} onClick={() => setSekme(ad)}><Ikon ad={ad === "Belgeler" ? KAYIT_IKONU.belge : KAYIT_IKONU.sablon} />{ad}</button>
          ))}
        </div>
        {/* 19-F2-05 (point 9): the secondary action lives in the page's ⋯ menu */}
        <AcilirMenu etiket="⋯" ad="Diğer işlemler" sinif="btn icon">
          {(kapat) => <button type="button" role="menuitem" className="mi" onClick={() => { kapat(); setKopya(true); }}>Asıl belgeden kopya</button>}
        </AcilirMenu>
      </div>
      {kopya ? <AsilKopyaPenceresi onKapat={() => setKopya(false)} /> : null}
      {sekme === "Belgeler" ? <BelgeListesi bugun={bugun(simdi)} /> : <SablonSayfasi />}
    </div>
  );
}
