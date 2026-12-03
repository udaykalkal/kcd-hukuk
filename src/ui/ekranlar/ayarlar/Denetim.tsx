import { KisiEtiketi } from "../../app/KisiAvatar";
import { useMemo, useState } from "react";
import { denetimKaydi, type DenetimTuru } from "../../../oturum/denetim";
import { Pencere, PencereAlt, SayfaliListe } from "../../ds";
import { useOturum } from "../../kancalar";
import { YonetimSatiri } from "./YonetimSatiri";

const TURLER: DenetimTuru[] = ["Tümü", "Değişiklik", "Silme", "Dışa aktarma", "Uyarıya rağmen", "Sistem"];

/** Denetim kaydı: who changed what and when, read from the activity tab; no amount is ever in a line. The card says the last line; the window lists them all. */
export function Denetim() {
  const o = useOturum();
  const [tur, setTur] = useState<DenetimTuru>("Tümü");
  const [acik, setAcik] = useState(false);
  const satirlar = useMemo(() => (o.magaza ? denetimKaydi(o.magaza, { tur }) : []), [o.magaza, tur]);
  const son = useMemo(() => (o.magaza ? denetimKaydi(o.magaza, { tur: "Tümü" })[0] : undefined), [o.magaza]);
  if (!o.magaza) return null;
  return (
    <YonetimSatiri
      baslik="Denetim kaydı"
      ipucu="Kim neyi ne zaman değiştirdi; tutar hiçbir kayıtta yazmaz."
      durum={son ? `Son kayıt: ${son.zaman} · ${son.kim || "Sistem"} · ${son.tur}` : "Henüz kayıt yok."}
      acik={acik}
      onAc={() => setAcik(true)}
    >
      <Pencere baslik="Denetim kaydı" boyut="L" onKapat={() => setAcik(false)} alt={<PencereAlt onVazgec={() => setAcik(false)} vazgec="Kapat" />}>
          <div className="ayar-pencere">
            <div className="btn-row">
              <label className="small" htmlFor="dk-tur">Tür</label>
              <select id="dk-tur" className="select" aria-label="Tür" value={tur} onChange={(e) => setTur(e.target.value as DenetimTuru)}>{TURLER.map((t) => <option key={t} value={t}>{t}</option>)}</select>
            </div>
            <SayfaliListe key={tur} etiket="Denetim kaydı" ogeler={satirlar} metin={(s) => `${s.zaman} ${s.kim} ${s.tur} ${s.ne}`} bos="Bu süzgeçle kayıt yok." satirlar={(sayfa) => (
              <ul className="set-list" aria-label="Denetim kayıtları">
                {sayfa.map((s, i) => (
                  <li className="set-row" key={i}><div className="set-l"><div className="set-lt"><div className="set-label">{s.zaman} · {s.kim ? <KisiEtiketi kisi={s.kim} boyut="xs" /> : "Sistem"} · {s.tur}</div><div className="set-desc">{s.ne}</div></div></div></li>
                ))}
              </ul>
            )} />
          </div>
      </Pencere>
    </YonetimSatiri>
  );
}
