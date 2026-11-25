import { useId, useState } from "react";
import { dosyaBul } from "../../../alan/dosya/sorgular";
import { takvimHedefi, type TakvimTuru } from "../../../alan/kayit/sorguTakvim";
import { takvimHucresiOku } from "../../../cekirdek/takvimHucresi";
import { ofisIzgara } from "../../../oturum/ortak";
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
export function TakvimSecimi({ tur, dosya, gun, sorumlu, deger, onDegis }: { tur: TakvimTuru; dosya: string; gun: string; sorumlu: string; deger: TakvimDegeri; onDegis: (d: TakvimDegeri) => void }) {
  const o = useOturum();
  const okuma = useSorgu(ofisIzgara);
  const kimlik = useId();
  const [acik, setAcik] = useState(false);
  const b = o.magaza?.baglanti ?? null;
  const buro = (dosyaBul(okuma, dosya)?.satir.buro ?? "").split(/[+;,]/)[0]?.trim() ?? "";
  const hedef = takvimHedefi(b, buro, tur);
  const gunYok = tur === "gorev" && !gun;
  const ekip = (b?.ekip ?? []).filter((e) => e.aktif);
  const sorumluKisa = sorumlu || o.profil?.kisa || "";
  const kapali = gunYok || !hedef.yazilir;
  const etkin = deger.ac && !kapali;
  const not = gunYok ? "Önce gün seçin" : !hedef.yazilir ? "Büronun takvimini yönetici bağlayınca açılır" : `${hedef.ad.replace(/takvimi$/, "takvimine")} yazılır`;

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
      <label className="small ts-ac" htmlFor={`${kimlik}-ac`}>
        <input id={`${kimlik}-ac`} type="checkbox" checked={etkin} disabled={kapali} onChange={(e) => degis(e.target.checked)} /> {!gunYok && kapali ? "Takvime ekle (kapalı)" : "Takvime ekle"}
      </label>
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
      <p className="small muted ts-not">{not}</p>
    </div>
  );
}
