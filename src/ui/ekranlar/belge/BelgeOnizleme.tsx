import { useEffect, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { BelgeSatiri } from "../../../oturum/belgeVeri";
import { useOturum } from "../../kancalar";
import { belgeAktar } from "../asistan/belgeAktar";
import { dosyaAdresi } from "../dosya/DriveListesi";
import { BelgeDurum } from "./BelgeDurum";
import { belgeBasligi, belgeGunu } from "./belgeBaslik";
import { satirDurumu } from "./BelgeSatirlari";

/** About one page of text: the first lines of the file, cut at a line end. */
const SAYFA_HARF = 1800;
const SAYFA_SATIR = 38;

/** The first page of a document's text, cut by lines and letters; the second value says whether more follows. */
export function ilkSayfa(metin: string): { metin: string; devami: boolean } {
  const satirlar = metin.replace(/\r/g, "").split("\n");
  let kesik = satirlar.slice(0, SAYFA_SATIR).join("\n");
  if (kesik.length > SAYFA_HARF) kesik = kesik.slice(0, SAYFA_HARF).replace(/\s+\S*$/, "");
  kesik = kesik.trim();
  return { metin: kesik, devami: kesik.length < metin.replace(/\r/g, "").trim().length };
}

type Sayfa = { durum: "okunuyor" } | { durum: "yok"; neden: string } | { durum: "var"; metin: string; devami: boolean };

/**
 * The preview of a saved document, inside the program: its title, dosya · müvekkil, version, dates, state, the first page
 * as text (read from Drive through the relay, as the Agent reads a file; no model is asked) and what can be done with it.
 * With no Drive reading the metadata stands alone.
 */
export function BelgeOnizleme({ satir, onKapat, onSunuldu }: { satir: BelgeSatiri; onKapat: () => void; onSunuldu: () => void }) {
  const oturum = useOturum();
  const [sayfa, setSayfa] = useState<Sayfa>({ durum: "okunuyor" });
  const id = satir.driveId ?? "";
  const okunur = oturum.belgeli && id !== "";

  useEffect(() => {
    if (!okunur) {
      setSayfa({ durum: "yok", neden: id ? "İlk sayfa için Drive okuması gerekir. Bu oturumda yok." : "Bu kaydın Drive dosyası yok." });
      return;
    }
    let iptal = false;
    setSayfa({ durum: "okunuyor" });
    void oturum.islem.belgeMetni(id).then((s) => {
      if (iptal) return;
      if (!s.ok) setSayfa({ durum: "yok", neden: `İlk sayfa okunamadı. ${hataMetni(s.kod, s.p)}` });
      else if (!s.deger.metin.trim()) setSayfa({ durum: "yok", neden: "Bu dosyadan metin okunamadı (tarama ya da boş)." });
      else setSayfa({ durum: "var", ...ilkSayfa(s.deger.metin) });
    });
    return () => {
      iptal = true;
    };
    // one read per document; the session object is stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, okunur]);

  const baslik = belgeBasligi(satir.ad, satir.muvekkil);
  const gun = belgeGunu(satir.ad, satir.neZaman);
  const drive = id ? dosyaAdresi(id) : "";
  const asistanaVer = () => {
    belgeAktar({ id, ad: satir.ad });
    location.hash = "#asistan";
  };
  return (
    <aside className="ba-onizleme" aria-label="Belge önizleme">
      <div className="ba-ust">
        <h3 className="ba-baslik">{baslik}</h3>
        <button type="button" className="btn ghost icon" aria-label="Önizlemeyi kapat" onClick={onKapat}><span aria-hidden="true">×</span></button>
      </div>
      <div className="ba-durum"><BelgeDurum d={satirDurumu(satir, undefined)} /></div>
      <dl className="ba-bilgi">
        <dt>Dosya</dt>
        <dd>{[satir.dosyaEtiketi, satir.muvekkil].filter(Boolean).join(" · ")}</dd>
        {satir.surum ? (<><dt>Sürüm</dt><dd>v{satir.surum}</dd></>) : null}
        {gun ? (<><dt>Tarih</dt><dd>{gun}</dd></>) : null}
        {satir.tur ? (<><dt>Tür</dt><dd>{satir.tur}</dd></>) : null}
        {satir.kim ? (<><dt>Yazan</dt><dd>{satir.kim}</dd></>) : null}
        <dt>Dosya adı</dt>
        <dd className="small muted ba-ad">{satir.ad}</dd>
      </dl>
      <div className="ba-sayfa" aria-label="İlk sayfa">
        {sayfa.durum === "okunuyor" ? <p className="small muted" role="status">İlk sayfa okunuyor…</p> : null}
        {sayfa.durum === "yok" ? <p className="small muted">{sayfa.neden}</p> : null}
        {sayfa.durum === "var" ? (
          <>
            <pre className="ba-kagit">{sayfa.metin}</pre>
            {sayfa.devami ? <p className="small faint">Devamı Drive’da.</p> : null}
          </>
        ) : null}
      </div>
      <div className="ba-dugmeler">
        {drive ? <a className="btn" href={drive} target="_blank" rel="noopener">Drive’da aç</a> : null}
        <button type="button" className="btn" disabled={!okunur} title={okunur ? undefined : "Asistan’a vermek için Drive okuması gerekir."} onClick={asistanaVer}>Asistan’a ver</button>
        {satir.kayitNo && satir.durum === "Taslak" ? <button type="button" className="btn" onClick={onSunuldu}>Sunuldu olarak işaretle</button> : null}
      </div>
    </aside>
  );
}
