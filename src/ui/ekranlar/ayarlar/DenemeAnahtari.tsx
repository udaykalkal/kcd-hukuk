import { DENEME_AYARI, denemeGosteriliyor } from "../../../oturum/deneme";
import { Kart } from "../../ds";
import { useKomut, useOturum, useYonetici } from "../../kancalar";

/** Ayarlar › Yönetim: the one switch that shows the test records (docs/PLAN.md U1). Off by default; nothing is deleted either way. */
export function DenemeAnahtariKarti() {
  const o = useOturum();
  const yonetici = useYonetici();
  const komut = useKomut();
  if (!o.magaza || !yonetici) return null;
  const acik = denemeGosteriliyor(o.magaza);
  const yazabilir = o.profil !== null;
  return (
    <Kart baslik="Deneme kayıtları" aciklama="Programı denemek için açılmış kayıtlar (D-9000 ve üstü, DENEME bürosu) listelerde, takvimde ve sayılarda görünmez. Hiçbir kayıt silinmez.">
      <label className="small">
        <input
          type="checkbox"
          checked={acik}
          disabled={!yazabilir || komut.calisiyor}
          onChange={(e) => void komut.calistir("ayarYaz", { anahtar: DENEME_AYARI, deger: e.target.checked ? "true" : "false" })}
        />{" "}
        Deneme kayıtlarını göster
      </label>
    </Kart>
  );
}
