import { takvimBaglantisi } from "../../../alan/kayit/sorguTakvim";
import { Kart, ListeKarti } from "../../ds";
import { useOturum } from "../../kancalar";
import { BaglanPaneli } from "../baglan/Baglan";
import { BekleyenPaneli } from "../baglan/Bekleyen";
import { DuzenPaneli } from "../baglan/Duzen";
import { VeritabaniAktarimPaneli } from "../baglan/VeritabaniAktarim";
import { YazimDuzeltmePaneli } from "../baglan/YazimDuzeltme";
import { Anahtarlar } from "./Anahtarlar";
import { Ben, Zeka } from "./Ben";
import { BuroEkip } from "./BuroEkip";
import { IctihatDurumu } from "./IctihatDurumu";
import { IctihatYonetimi } from "./IctihatYonetimi";
import { KararYonetimi } from "./KararYonetimi";
import { Denetim } from "./Denetim";
import { TemizBaslangicKarti } from "./TemizBaslangicKarti";
import { SablonKlasoruKarti } from "./SablonKlasoruKarti";
import { OfisOnaylari } from "./OfisOnaylari";
import { TopluIceAktar } from "./TopluIceAktar";
import { MuvekkilBirlestirKarti } from "./MuvekkilBirlestir";
import { GorevTemizleKarti } from "./GorevTemizle";
import { VeriDisaAktarKarti } from "./VeriDisaAktar";
import { TabloKopyasiPaneli, VeriDurumu, VeriKaynagiPaneli } from "./VeriKaynagi";
import type { AyarSayfa, Tercih } from "./tercih";

const TABLOLAR = ["Dosya listesi", "Müvekkil listesi", "Duruşma listesi", "Gelir tablosu", "Masraf listesi", "Uygulama kayıtları"];

interface Ortak {
  tercih: Tercih;
  anahtarVar: boolean;
  claude: boolean;
  tablolarOkundu: boolean;
  onTercih: (t: Tercih) => void;
  onAnahtar: (varMi: boolean) => void;
}

/** "Asistan ve anahtarlar": the model, the effort and the keys, and the state of the two services the assistant leans on. */
function Asistan({ tercih, anahtarVar, claude, onTercih, onAnahtar }: Ortak) {
  const kimlikli = useOturum().kimlikli;
  return (
    <>
      {kimlikli ? <Anahtarlar /> : <Zeka tercih={tercih} claude={claude} onTercih={onTercih} onAnahtar={onAnahtar} />}
      {kimlikli ? <IctihatDurumu /> : (
        <>
          <Kart baslik="Yapay zeka" aciklama="Bu bilgisayarın anahtarı." isik={anahtarVar ? "iyi" : "kotu"} durum={anahtarVar ? "Anahtar bu bilgisayarda" : "Bağlı değil"} />
          <Kart baslik="İçtihat" aciklama="Arama servisi henüz yok." isik="kotu" durum="Bağlı değil" />
        </>
      )}
    </>
  );
}

/** "Takvim ve Drive": the folders the program works in and whether it may write to them and the calendar. */
function TakvimDrive() {
  const o = useOturum();
  const takvim = takvimBaglantisi(o.magaza?.baglanti);
  return (
    <>
      <Kart baslik="Drive" aciklama="Müvekkil ve dosya klasörleri." isik={o.kimlikli ? "iyi" : "kotu"} durum={o.kimlikli ? "Bağlı" : "Bağlı değil"}>
        <ul className="set-list">
          <li className="set-row">
            <div className="set-l"><div className="set-lt"><div className="set-label">KCD</div><div className="set-desc">Bu büro. Bütün tablolar ve yeni dosyalar burada.</div></div></div>
            <span className="set-status">Yazılır</span>
          </li>
          <li className="set-row">
            <div className="set-l"><div className="set-lt"><div className="set-label">AYH</div><div className="set-desc">Yüceaktaş Hukuk. Okunur. Drive yazmaya izin verse de program yazmaz.</div></div></div>
            <span className="set-status">Salt okunur</span>
          </li>
        </ul>
      </Kart>
      <SablonKlasoruKarti />
      <Kart baslik="Takvim" aciklama="Duruşma takvimi." isik={takvim.durum === "yok" ? "kotu" : "iyi"} durum={takvim.durum === "yok" ? "Bağlı değil" : `${takvim.durum === "yazilir" ? "Okunur ve yazılır" : "Yalnız okunur"} · ${takvim.ad}`} />
    </>
  );
}

/**
 * "Veri": one plain sentence on the state of the tables and "Yeniden oku"; what waits to be written stays in view for
 * everyone; the connection details, the read findings, the tables and the table layout are behind "Teknik ayrıntılar",
 * which only a yönetici sees. Until a connection file and a person are chosen, the chooser is the page.
 */
function Veri({ tablolarOkundu }: Ortak) {
  const o = useOturum();
  // until a connection file and a person are chosen the full chooser is the page; afterwards one sentence and "Yeniden oku"
  if (!o.isaretci || !o.profil) return <BaglanPaneli />;
  return (
    <>
      <VeriDurumu
        tablolar={TABLOLAR}
        teknik={
          <>
            <BaglanPaneli />
            <Kart baslik="Ofis tabloları" aciklama="Altı tablo KCD içindeki ofis tablolarında. AYH klasörüne yazılmaz." isik={tablolarOkundu ? "iyi" : "kotu"} durum={tablolarOkundu ? "Okundu" : "Bağlı değil"} />
            <DuzenPaneli />
          </>
        }
      />
      <TemizBaslangicKarti />
      <BekleyenPaneli simdi={() => Date.now()} />
      <VeriDisaAktarKarti />
    </>
  );
}

/** "Yönetim": the tools only a yönetici opens, one list with a row for each (name, its state, a chevron); a row opens its own window. */
function Yonetim() {
  return (
    <>
      <ListeKarti etiket="Yönetim araçları">
        <YazimDuzeltmePaneli />
        <MuvekkilBirlestirKarti />
        <GorevTemizleKarti />
        <VeritabaniAktarimPaneli />
        <TabloKopyasiPaneli />
        <IctihatYonetimi />
        <OfisOnaylari />
        <TopluIceAktar />
        <KararYonetimi />
        <Denetim />
      </ListeKarti>
      <VeriKaynagiPaneli />
    </>
  );
}

/** The body of the chosen group of Ayarlar. */
export function GrupGovdesi({ grup, ...o }: Ortak & { grup: AyarSayfa }) {
  switch (grup) {
    case "ben":
      return <Ben tercih={o.tercih} onTercih={o.onTercih} />;
    case "buro":
      return <BuroEkip />;
    case "asistan":
      return <Asistan {...o} />;
    case "takvim":
      return <TakvimDrive />;
    case "veri":
      return <Veri {...o} />;
    case "yonetim":
      return <Yonetim />;
  }
}
