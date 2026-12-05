import { listeDurumu, type OfisIzgara } from "../../alan/dosya/sorgular";
import { BelgeSayfa } from "../ekranlar/belge/BelgeSayfa";
import { Asistan } from "../ekranlar/asistan/AsistanSayfa";
import { HukukSayfa } from "../ekranlar/hukuk/HukukSayfa";
import { BelgelerSayfasi } from "../ekranlar/belge/BelgelerSayfasi";
import { MaliSayfa } from "../ekranlar/mali/MaliSayfa";
import { Bugun } from "../ekranlar/bugun/Bugun";
import { TakvimSayfa } from "../ekranlar/takvim/TakvimSayfa";
import { DosyaListesi } from "../ekranlar/dosya/DosyaListesi";
import { MuvekkillerListesi } from "../ekranlar/dosya/MuvekkillerListesi";
import { DosyaSayfa } from "../ekranlar/dosya/Dosya";
import { MuvekkilSayfa } from "../ekranlar/dosya/Muvekkil";
import { BekleSayfa } from "../ds";
import { useOturumOpsiyonel } from "../kancalar/OturumBaglami";
import type { KayitAdres, Yer } from "./rota";

/** The screens that show the office's rows: while the tables are being read they show the grey shape of a list, not an empty page. */
const OKUNURKEN: ReadonlySet<string> = new Set(["dosyalar", "muvekkiller", "takvim", "mali", "bugun"]);

export function Sayfa(props: { yer: Exclude<Yer, "ayarlar">; simdi: Date; okuma: OfisIzgara | null; kayit: KayitAdres | null; belge: string | null }) {
  const oturum = useOturumOpsiyonel();
  const bekliyor = props.okuma === null && oturum?.asama === "okunuyor" && OKUNURKEN.has(props.yer);
  return <BekleSayfa bekliyor={bekliyor} adim="Büronun kayıtları okunuyor…"><SayfaIci {...props} /></BekleSayfa>;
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
  if (yer === "belgeler") return <BelgelerSayfasi simdi={simdi} />;
  if (yer === "asistan") return <Asistan simdi={simdi} />;
  if (yer === "hukuk") return <HukukSayfa okuma={okuma} simdi={simdi} />;
  return <MaliSayfa simdi={simdi} />;
}

