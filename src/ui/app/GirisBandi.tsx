import { useEffect, useState } from "react";
import { useOturum } from "../kancalar";

/**
 * The sign-in ran out while the page was open (audit N-07). Nothing on the page is thrown away: the person signs in on
 * a second tab and comes back; what waited is then written. Coming back to this tab asks by itself.
 */
export function GirisBandi({ yenidenAc = () => location.reload() }: { yenidenAc?: () => void }) {
  const o = useOturum();
  const [soz, setSoz] = useState<"" | "giris_yok" | "baska_kisi" | "bilinmiyor">("");
  const { islem, kimlikli, girisGerekli } = o;
  const denetle = async () => {
    const r = await islem.girisDenetle();
    setSoz(r === "tamam" ? "" : r);
  };

  useEffect(() => {
    if (!kimlikli) return;
    const gorunur = () => {
      if (document.visibilityState === "visible") void islem.girisDenetle().then((r) => setSoz((s) => (r === "tamam" ? "" : s === "" && r === "bilinmiyor" ? "" : r)));
    };
    document.addEventListener("visibilitychange", gorunur);
    return () => document.removeEventListener("visibilitychange", gorunur);
  }, [islem, kimlikli]);

  if (!girisGerekli) return null;
  return (
    <div className="ust-serit hata" role="alert">
      <span>
        {soz === "baska_kisi"
          ? "Başka bir hesapla giriş yapıldı. Bu sayfadaki değişiklikler yazılmaz; kendi hesabınızla giriş yapın ya da sayfayı yeniden açın."
          : "Oturumunuz sona erdi. Yazdıklarınız bu sayfada duruyor; aynı hesapla yeniden giriş yapınca bekleyenler yazılır."}
        {soz === "giris_yok" ? " Henüz giriş görünmüyor." : soz === "bilinmiyor" ? " Büroya ulaşılamadı; biraz sonra yeniden deneyin." : ""}
      </span>
      <a className="btn sm primary" href="/aktarici/oturum/giris" target="_blank" rel="noopener">Yeni sekmede giriş yap</a>
      <button type="button" className="btn sm" onClick={() => void denetle()}>Giriş yaptım</button>
      {soz === "baska_kisi" ? <button type="button" className="btn ghost sm" onClick={yenidenAc}>Sayfayı yeniden aç</button> : null}
    </div>
  );
}
