import { KisiEtiketi } from "../../app/KisiAvatar";
import { gunAdi, gunMetni, ogeDurumMetni, TUR_ADI, type TakvimOgesi } from "../../../alan/takvim/sorgular";
import { gorunenMahkeme } from "../../../alan/yazim/sorgular";
import { Pencere } from "../../ds";
import { KayitEylemleri } from "../ortak/KayitEylemleri";
import { KayitKunyesi } from "../ortak/KayitKunyesi";
import { SonucFormu } from "./DurusmaFormlari";

/**
 * The window of one calendar entry. A past hearing with no result goes straight to "Duruşma sonucu"; any other entry shows
 * what it is and the same row actions every other screen has (tick, "Düzenle", "Takvime ekle", "Kaldır" under "⋯").
 */
export function OgePenceresi({ oge, simdi, onKapat }: { oge: TakvimOgesi; simdi: Date; onKapat: () => void }) {
  const kunye = <KayitKunyesi baslik={oge.kayitTur === "durusma" && oge.yer !== "" ? gorunenMahkeme(oge.yer) : oge.baslik} dosya={oge.dosyaNo} gun={oge.gun} saat={oge.saat} />;
  if (oge.kayitTur === "durusma" && oge.durum === "gecmis_sonucsuz") {
    return (
      <Pencere baslik="Duruşma sonucu" onKapat={onKapat} disKapatir={false}>
        {kunye}
        <SonucFormu kayitNo={oge.kayitNo} onKapat={onKapat} />
      </Pencere>
    );
  }
  return (
    <Pencere baslik={TUR_ADI[oge.tur]} onKapat={onKapat} boyut="S">
      {kunye}
      <dl className="tkv-ayrinti">
        <dt>Gün</dt>
        <dd>{gunAdi(oge.gun)} {gunMetni(oge.gun)}{oge.saat ? ` · ${oge.saat}` : ""}</dd>
        {oge.altBaslik ? (
          <>
            <dt>Dosya</dt>
            <dd>{oge.altBaslik}</dd>
          </>
        ) : null}
        {oge.kisiler.length > 0 ? (
          <>
            <dt>Sorumlu</dt>
            <dd className="tkv-kisiler">{oge.kisiler.map((k) => <KisiEtiketi key={k} kisi={k} boyut="sm" />)}</dd>
          </>
        ) : null}
        <dt>Durum</dt>
        <dd>{ogeDurumMetni(oge)}</dd>
      </dl>
      <div className="tkv-pencere-alt">
        {oge.dosyaNo ? <a className="btn" href={`#dosyalar?k=${encodeURIComponent(oge.dosyaNo)}`}>Dosyayı aç</a> : <span />}
        <KayitEylemleri tur={oge.kayitTur} kayitNo={oge.kayitNo} baslik={oge.baslik} dosya={oge.dosyaNo} durum={oge.durum === "yapildi" ? "Tamamlandı" : ""} yapildi={oge.durum === "yapildi"} simdi={simdi} onDegisti={onKapat} />
      </div>
    </Pencere>
  );
}
