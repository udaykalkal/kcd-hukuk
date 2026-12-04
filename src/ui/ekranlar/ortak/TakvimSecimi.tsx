import { useEffect, useId, useState } from "react";
import { ilkBuro } from "../../../alan/buro/sorgular";
import { dosyaBul } from "../../../alan/dosya/sorgular";
import { takvimHedefi, type TakvimTuru } from "../../../alan/kayit/sorguTakvim";
import { takvimHucresiOku } from "../../../cekirdek/takvimHucresi";
import { ofisFotografi } from "../../../oturum/ortak";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { Anahtar } from "../../ds";
import { useOturum, useSorgu } from "../../kancalar";

/** The line's value: on or off, and the extra invited teammates (short names; the sorumlu is always invited). */
export interface TakvimDegeri {
  ac: boolean;
  kisiler: string[];
}

const TERCIH = "kcd2:takvim-secimi:gorev";

function tercihOku(): boolean {
  try {
    return localStorage.getItem(TERCIH) !== "0";
  } catch {
    return true;
  }
}

/**
 * What the line starts as: a new duruşma, toplantı or süre is on; a new görev follows the person's last choice; an
 * existing record shows its present state (an empty cell is on only for a duruşma).
 */
export function takvimBaslangici(tur: TakvimTuru, hucre?: string): TakvimDegeri {
  if (hucre === undefined) return { ac: tur === "gorev" ? tercihOku() : true, kisiler: [] };
  const h = takvimHucresiOku(hucre);
  return { ac: h.durum === "yok" ? false : h.durum === "bos" ? tur === "durusma" : true, kisiler: h.kisiler };
}

/** What goes to the command, `undefined` when the line says nothing (a görev with no day is left as it is). */
export function takvimIstegi(tur: TakvimTuru, d: TakvimDegeri, gunVar: boolean): string | undefined {
  if (tur === "gorev" && !gunVar) return undefined;
  return d.ac ? (d.kisiler.length ? `ekle|${d.kisiler.join(",")}` : "ekle") : "yok";
}

/** The "Takvime ekle" line of an add or edit window: a checkbox, the guests, and one muted line saying where it goes. */
export function TakvimSecimi({ tur, dosya, gun, sorumlu, deger, onDegis, yeni = false }: { tur: TakvimTuru; dosya: string; gun: string; sorumlu: string; deger: TakvimDegeri; onDegis: (d: TakvimDegeri) => void; yeni?: boolean }) {
  const o = useOturum();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const kimlik = useId();
  const [acik, setAcik] = useState(false);
  const b = o.magaza?.baglanti ?? null;
  const buro = ilkBuro(dosyaBul(okuma, dosya)?.satir.buro);
  const hedef = takvimHedefi(b, buro, tur);
  const gunYok = tur === "gorev" && !gun;
  const ekip = (b?.ekip ?? []).filter((e) => e.aktif);
  const sorumluKisa = sorumlu || o.profil?.kisa || "";
  const yazilamaz = !hedef.yazilir;
  // a box that is ticked but cannot be done is never shown: with no writable calendar it is unticked and disabled
  const etkin = deger.ac && !gunYok && !yazilamaz;
  // with more than one büro a record that reaches no calendar is a warning that names the büro, not a quiet line
  const uyari = !gunYok && yazilamaz && dosya !== "" && (b?.burolar.filter((x) => !x.kapali).length ?? 0) > 1;
  const not = gunYok ? "Önce gün seçin" : uyari ? `${buro || b?.anaBuro} bürosunun yazılabilir takvimi yok: kayıt saklanır, takvime yazılmaz (Ayarlar › Ofis › Büro).` : yazilamaz ? "Büronun takvimini yönetici bağlayınca açılır" : `${hedef.ad.replace(/takvimi$/, "takvimine")} yazılır`;

  // a new record must not carry "ekle" for a calendar it cannot write to; an existing record keeps what its cell says
  useEffect(() => {
    if (yeni && yazilamaz && deger.ac) onDegis({ ...deger, ac: false });
  }, [yeni, yazilamaz, deger, onDegis]);

  function degis(ac: boolean) {
    if (tur === "gorev") {
      try {
        localStorage.setItem(TERCIH, ac ? "1" : "0");
      } catch {
        /* a private window keeps nothing */
      }
    }
    onDegis({ ...deger, ac });
  }
  const kisiDegis = (kisa: string, v: boolean) => onDegis({ ...deger, kisiler: v ? [...deger.kisiler, kisa] : deger.kisiler.filter((x) => x !== kisa) });

  return (
    <div className="ts-satir">
      <Anahtar etiket={!gunYok && yazilamaz ? "Takvime ekle (kapalı)" : "Takvime ekle"} acik={etkin} devre={gunYok || yazilamaz} onDegis={degis} />
      {etkin ? (
        <>
          <button type="button" className="btn ghost sm ts-dugme" aria-expanded={acik} aria-controls={`${kimlik}-liste`} onClick={() => setAcik(!acik)}>
            Davetliler: {[sorumluKisa, ...deger.kisiler].filter(Boolean).join(", ") || "—"}
          </button>
          {acik ? (
            <fieldset id={`${kimlik}-liste`} className="ts-liste">
              <legend className="small">Davetliler</legend>
              {ekip.map((e) => {
                const sorumluMu = e.kisa === sorumluKisa;
                return (
                  <label key={e.kisa} className="small ts-kisi" title={e.eposta ? undefined : "E-posta tanımlı değil"}>
                    <input type="checkbox" checked={sorumluMu || deger.kisiler.includes(e.kisa)} disabled={sorumluMu || !e.eposta} onChange={(x) => kisiDegis(e.kisa, x.target.checked)} /> {e.ad ? `${e.ad} (${e.kisa})` : e.kisa}
                    {sorumluMu ? " (sorumlu)" : ""}
                  </label>
                );
              })}
            </fieldset>
          ) : null}
        </>
      ) : null}
      <p className={uyari ? "small ts-not ts-uyari" : "small muted ts-not"} {...(uyari ? { role: "status" } : {})}>{not}</p>
    </div>
  );
}
