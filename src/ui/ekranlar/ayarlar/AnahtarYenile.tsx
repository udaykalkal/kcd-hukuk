import { useId, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { AnahtarOzeti } from "../../../oturum/oturum";
import { FormAlani, FormIzgara, Pencere, PencereAlt } from "../../ds";
import { useOturum } from "../../kancalar";

/**
 * "Anahtarı yenile": the secret of one key is swapped for a new one at the relay. The key's name, provider and the roles
 * that lean on it stay; the new key is typed once, here, and never shown again.
 */
export function AnahtarYenile({ kapsam, anahtar, ad, onKapat, onYenilendi }: { kapsam: "kendi" | "ofis"; anahtar: AnahtarOzeti; ad: string; onKapat: () => void; onYenilendi: () => void | Promise<void> }) {
  const oturum = useOturum();
  const [deger, setDeger] = useState("");
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const kimlik = useId();

  async function yenile() {
    if (!deger.trim() || mesgul) return;
    setMesgul(true);
    setHata("");
    const s = await oturum.islem.anahtarYenile(anahtar.id, deger, kapsam);
    setMesgul(false);
    // a refusal keeps what was typed so it can be corrected
    if (!s.ok) return setHata(hataMetni(s.kod, s.p));
    setDeger("");
    await onYenilendi();
  }

  return (
    <Pencere baslik="Anahtarı yenile" altBaslik={`${ad} · …${anahtar.son4}`} onKapat={onKapat} disKapatir={false} boyut="S" alt={<PencereAlt onVazgec={onKapat} eylem="Yenile" form={`${kimlik}-f`} sirasinda="Yenileniyor…" devreDisi={!deger.trim()} calisiyor={mesgul} />}>
      <form id={`${kimlik}-f`} className="an-form" onSubmit={(e) => { e.preventDefault(); void yenile(); }}>
        <p className="small muted">Eski anahtarın yerine yenisi yazılır. Ad, sağlayıcı ve roller aynı kalır.</p>
        <FormIzgara>
          <FormAlani etiket="Yeni anahtar" htmlFor={`${kimlik}-a`}>
            <input id={`${kimlik}-a`} className="input" type="password" autoComplete="off" value={deger} onChange={(e) => setDeger(e.target.value)} />
          </FormAlani>
        </FormIzgara>
        {hata ? <p role="alert" className="small an-hata">{hata}</p> : null}
      </form>
    </Pencere>
  );
}
