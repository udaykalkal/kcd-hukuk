import { Kart } from "../../ds";
import { useOturum } from "../../kancalar";

/** "Drive" (Ayarlar › Ofis): the folders the program works in and whether it may write to them. */
export function DriveKarti() {
  const o = useOturum();
  return (
    <Kart baslik="Drive" aciklama="Müvekkil ve dosya klasörleri." isik={o.kimlikli ? "iyi" : "kotu"} durum={o.kimlikli ? "Bağlı" : "Bağlı değil"}>
      <ul className="set-list">
        <li className="set-row">
          <div className="set-l"><div className="set-lt"><div className="set-label">KCD</div><div className="set-desc">Bu büro. Yeni dosyalar burada açılır.</div></div></div>
          <span className="set-status">Yazılır</span>
        </li>
        <li className="set-row">
          <div className="set-l"><div className="set-lt"><div className="set-label">AYH</div><div className="set-desc">Yüceaktaş Hukuk. Okunur. Drive yazmaya izin verse de program yazmaz.</div></div></div>
          <span className="set-status">Salt okunur</span>
        </li>
      </ul>
    </Kart>
  );
}
