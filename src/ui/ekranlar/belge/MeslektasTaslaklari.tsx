import { useEffect, useState } from "react";
import type { Taslak } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import { anMetni } from "../../../cekirdek/tarih";
import { buroEkipGorunumu } from "../../../oturum/ayarVeri";
import type { UzakTaslakOzeti } from "../../../oturum/taslakTipleri";
import { Bolum, Pencere } from "../../ds";
import { KayitSatiri } from "../dosya/KayitSatiri";
import { useOturum } from "../../kancalar";
import { taslakKopyaAl } from "./taslakDurum";
import { uzakCoz } from "./taslakEsitle";
import { taslakMetni } from "./taslakIslemleri";

type Liste = { durum: "yok" } | { durum: "okunamadi" } | { durum: "var"; taslaklar: UzakTaslakOzeti[] };
type Okunan = { durum: "okunuyor" } | { durum: "yok"; neden: string } | { durum: "var"; taslak: Taslak };

/**
 * What colleagues are writing for this case (2.29): read only. Changing it means taking an own copy; theirs is never
 * touched. Nothing is shown when there is nothing, or where no server keeps drafts.
 */
export function MeslektasTaslaklari({ dosyaNo, simdi, onKopya }: { dosyaNo: string; simdi: Date; onKopya: (id: string) => void }) {
  const oturum = useOturum();
  const ben = (oturum.profil?.eposta ?? "").toLowerCase();
  const { taslakKapisi } = oturum.islem;
  const [liste, setListe] = useState<Liste>({ durum: "yok" });
  const [secilen, setSecilen] = useState<UzakTaslakOzeti | null>(null);
  const [okunan, setOkunan] = useState<Okunan>({ durum: "okunuyor" });

  useEffect(() => {
    setListe({ durum: "yok" });
    const kapi = taslakKapisi();
    if (!kapi || !ben) return;
    let iptal = false;
    void kapi.liste().then((s) => {
      if (iptal) return;
      if (!s.ok) return setListe({ durum: "okunamadi" });
      const t = s.deger.filter((x) => x.dosyaNo === dosyaNo && x.sahip !== ben && !x.arsiv).sort((a, b) => b.guncel.localeCompare(a.guncel));
      setListe(t.length ? { durum: "var", taslaklar: t } : { durum: "yok" });
    });
    return () => {
      iptal = true;
    };
  }, [taslakKapisi, ben, dosyaNo]);

  useEffect(() => {
    const kapi = taslakKapisi();
    if (!secilen || !kapi) return;
    let iptal = false;
    setOkunan({ durum: "okunuyor" });
    void kapi.oku(secilen.id).then((s) => {
      if (iptal) return;
      const k = s.ok ? uzakCoz(s.deger.kayit) : null;
      if (k) setOkunan({ durum: "var", taslak: k.taslak });
      else setOkunan({ durum: "yok", neden: s.ok ? "Bu taslak okunamadı." : hataMetni(s.kod, s.p) });
    });
    return () => {
      iptal = true;
    };
  }, [taslakKapisi, secilen]);

  const ekip = oturum.magaza ? buroEkipGorunumu(oturum.magaza).ekip : [];
  const adi = (eposta: string) => {
    const e = ekip.find((x) => x.eposta.trim().toLowerCase() === eposta);
    return e ? e.ad || e.kisa : eposta;
  };

  if (liste.durum === "yok") return null;
  return (
    <Bolum baslik="Meslektaşların taslakları">
      {liste.durum === "okunamadi" ? (
        <p className="small muted" role="status">Meslektaşların taslakları şu an okunamadı.</p>
      ) : (
        <ul className="lk-l">
          {liste.taslaklar.map((t) => (
            <KayitSatiri key={t.id} ton="tas" ikon="dilekce" baslik={t.ad} alt={`${adi(t.sahip)} · ${anMetni(t.guncel)}`} onClick={() => setSecilen(t)} />
          ))}
        </ul>
      )}
      {secilen ? (
        <Pencere
          baslik={secilen.ad}
          altBaslik={`${adi(secilen.sahip)} · ${anMetni(secilen.guncel)} · yalnız okuma`}
          boyut="M"
          sinif="ba-onizleme"
          onKapat={() => setSecilen(null)}
          alt={
            <>
              <button type="button" className="btn ghost" onClick={() => setSecilen(null)}>Kapat</button>
              <button
                type="button"
                className="btn primary"
                disabled={okunan.durum !== "var"}
                onClick={() => {
                  if (okunan.durum !== "var") return;
                  const yeni = taslakKopyaAl(okunan.taslak, adi(secilen.sahip), oturum.profil?.kisa ?? "oturum", simdi.toISOString());
                  setSecilen(null);
                  onKopya(yeni.id);
                }}
              >
                Kopyamı aç
              </button>
            </>
          }
        >
          <div className="ba-sayfa" aria-label="Taslak metni">
            {okunan.durum === "okunuyor" ? <p className="small muted" role="status">Okunuyor…</p> : null}
            {okunan.durum === "yok" ? <p className="ba-not" role="status">{okunan.neden}</p> : null}
            {okunan.durum === "var" ? <pre className="ba-kagit">{taslakMetni(okunan.taslak)}</pre> : null}
          </div>
        </Pencere>
      ) : null}
    </Bolum>
  );
}
