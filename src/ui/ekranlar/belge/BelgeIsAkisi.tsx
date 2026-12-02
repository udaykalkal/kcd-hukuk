import { useEffect, useState } from "react";
import { AKISLAR, akisIcerigi, belgeAilesi, type BelgeAilesi, type Taslak } from "../../../alan/belge/sorgular";
import { belgeOzu } from "../../../servis/belgeOzu";
import { EkDosyasi } from "./EkDosyasi";
import { DosyaIncelemesi } from "./DosyaIncelemesi";
import { devamTaslagi, surumEkle, taslakBul, taslakYaz } from "./taslakDurum";
import { DosyaAlani } from "../../ds";
import { BolumKabi } from "./BolumKabi";

/** External events are recorded by the lawyer with an artifact or receipt reference. */
export function BelgeIsAkisi({ taslak: t, kim, zaman, bolum }: { taslak: Taslak; kim: string; zaman: string; /** Only this part, drawn plainly in its own window (the document window's ⋯ menu); absent: the whole workflow on one page. */ bolum?: "tur" | "inceleme" | "bagli" | "ekler" | "karsilastir" | "notlar" }) {
  const goster = (b: NonNullable<typeof bolum>) => !bolum || bolum === b;
  const aile = belgeAilesi(t);
  const adimlar = AKISLAR[aile].slice(1);
  const icerik = akisIcerigi(t);
  const [iz, setIz] = useState({ icerik: "", oz: "" });
  const [devamAdi, setDevamAdi] = useState("");
  const [kanit, setKanit] = useState<File | null>(null);
  const [bekle, setBekle] = useState(false);
  const [not, setNot] = useState("");
  const [hata, setHata] = useState("");
  useEffect(() => {
    let canli = true;
    void belgeOzu(icerik)
      .then((oz) => {
        if (canli) setIz({ icerik, oz });
      })
      .catch(() => {
        if (canli) setHata("Bu cihazda sürüm doğrulanamadı.");
      });
    return () => {
      canli = false;
    };
  }, [icerik]);
  const gecmis = t.akis ?? [];
  const son = gecmis.at(-1);
  const ayni = iz.icerik === icerik && son?.belgeOzu === iz.oz && son.aile === aile;
  const adim = ayni ? son.adim : 0;
  const siradaki = adimlar[adim + 1];
  const kanitGerek = !!siradaki && /kaydı|iletildi|nüsha|Teslim|raporu/i.test(siradaki);
  const bosluk = t.asil
    ? t.paragraflar.some((p) => !p.metin.trim())
    : t.paragraflar.some((p) => /\[DOLDURULACAK:|\[(?:…|\.\.\.)\]/i.test(p.metin));
  async function ilerle() {
    if (bekle) return;
    let dosyaIzi;
    if (kanitGerek && kanit) {
      if (kanit.size > 25 * 1024 * 1024) return setHata("Bu cihazda en çok 25 MB boyutunda nüsha doğrulanabilir.");
      setBekle(true);
      try {
        dosyaIzi = { ad: kanit.name, boyut: kanit.size, oz: await belgeOzu(new Uint8Array(await kanit.arrayBuffer())) };
      } catch {
        setHata("Nüsha okunamadı.");
        return;
      } finally {
        setBekle(false);
      }
    }
    const guncel = taslakBul(t.id);
    if (
      !siradaki ||
      !guncel ||
      akisIcerigi(guncel) !== iz.icerik ||
      belgeAilesi(guncel) !== aile ||
      (guncel.akis?.length ?? 0) !== gecmis.length
    )
      return setHata("Belge değişti. Güncel sürümü inceleyin.");
    taslakYaz(
      surumEkle(
        {
          ...guncel,
          aile,
          akis: [
            ...gecmis,
            { aile, adim: adim + 1, kim, zaman, belgeOzu: iz.oz, not: not.trim(), ...(dosyaIzi ? { dosyaIzi } : {}) },
          ],
        },
        kim,
        siradaki,
        zaman,
      ),
    );
    setNot("");
    setKanit(null);
    setHata("");
  }
  return (
    <section className="bw-form belge-akisi" aria-label="Belgenin iş akışı">
      {goster("tur") ? (<>
      <label>
        Belge türü
        <select
          className="select"
          value={aile}
          onChange={(e) => {
            const guncel = taslakBul(t.id);
            if (guncel) taslakYaz({ ...guncel, aile: e.target.value as BelgeAilesi });
            setNot("");
          }}
        >
          {Object.entries(AKISLAR).map(([id, a]) => (
            <option key={id} value={id}>
              {a[0]}
            </option>
          ))}
        </select>
      </label>
      <p>
        <strong>{adimlar[adim]}</strong>
        {son && !ayni && iz.icerik === icerik ? " · Güncel sürüm için yeniden inceleme gerekli." : ""}
      </p>
      {t.drive?.oz && (
        <details>
          <summary>Son Drive nüshası · v{t.drive.no}</summary>
          <p>
            {t.drive.ad} · SHA-256 {t.drive.oz}
          </p>
        </details>
      )}
      </>) : null}
      {goster("inceleme") && siradaki && (
        <>
          <label>
            {kanitGerek ? "Belge / makbuz referansı" : "İnceleme notu (isteğe bağlı)"}
            <input className="input" value={not} onChange={(e) => setNot(e.target.value)} />
          </label>
          {kanitGerek && (
            <div>
              <span className="small">Kayda bağlanacak nüsha (isteğe bağlı)</span>
              <DosyaAlani id="isa-kanit" etiket="Kayda bağlanacak nüsha" dosya={kanit} onDegis={setKanit} devreDisi={bekle} />
            </div>
          )}
          {bosluk && siradaki === "Onaylandı" && <p>Açık alanları doldurduktan sonra onaylayabilirsiniz.</p>}
          <button
            type="button"
            className="btn"
            disabled={
              bekle || iz.icerik !== icerik || (kanitGerek && !not.trim()) || (bosluk && siradaki === "Onaylandı")
            }
            onClick={ilerle}
          >
            {siradaki} olarak kaydet
          </button>
        </>
      )}
      {goster("tur") && t.oncekiBelge && (
        <p>
          Önceki belge · {t.oncekiBelge.ad} · v{t.oncekiBelge.surum}
        </p>
      )}
      {goster("bagli") ? (
      <BolumKabi baslik="Bağlı yeni belge oluştur" duz={bolum !== undefined}>
        <label>
          Yeni belgenin adı
          <input
            className="input"
            value={devamAdi}
            onChange={(e) => setDevamAdi(e.target.value)}
            placeholder="Örn. Karşı teklif, ek protokol"
          />
        </label>
        <button
          className="btn"
          disabled={!devamAdi.trim()}
          onClick={() => {
            const g = taslakBul(t.id);
            if (g) {
              const dal = devamTaslagi(g, devamAdi, kim, zaman);
              location.hash = "#belgeler?b=" + encodeURIComponent(dal.id);
            }
          }}
        >
          Yeni çalışmayı aç
        </button>
      </BolumKabi>
      ) : null}
      {goster("ekler") && (aile === "ek" || aile === "dilekce") && <EkDosyasi dosya={t.dosyaNo} duz={bolum !== undefined} />}
      {goster("karsilastir") && <DosyaIncelemesi t={t} kim={kim} zaman={zaman} {...(bolum === "karsilastir" ? { bolum } : {})} />}
      {goster("notlar") && bolum === "notlar" && <DosyaIncelemesi t={t} kim={kim} zaman={zaman} bolum="notlar" />}
      {goster("tur") && !t.asil && (
        <details>
          <summary>Antet</summary>
          <label>
            Belgede görünecek kurum adı
            <input
              className="input"
              value={t.antet?.tamAd ?? ""}
              onChange={(e) => {
                const g = taslakBul(t.id);
                if (g) taslakYaz({ ...g, degisti: zaman, antet: { tamAd: e.target.value } });
              }}
            />
          </label>
        </details>
      )}
      {hata && <p role="alert">{hata}</p>}
      {goster("inceleme") && gecmis.length > 0 && (
        <ol>
          {[...gecmis].reverse().map((k, i) => (
            <li key={i}>
              {AKISLAR[k.aile]?.[k.adim + 1]} · {k.kim} · {k.zaman}
              {k.not && " · " + k.not}
              {k.dosyaIzi && (
                <p>
                  {k.dosyaIzi.ad} · SHA-256 {k.dosyaIzi.oz}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
