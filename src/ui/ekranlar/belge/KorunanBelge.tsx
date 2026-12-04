import { SablonAlanlari } from "./SablonAlanlari";
import { BelgeSurumleri } from "./BelgeSurumleri";
import { useState } from "react";
import { ALAN_ONERISI_CIKTI, alanOnerisiOku, type Taslak } from "../../../alan/belge/sorgular";
import { kurusOku } from "../../../cekirdek/para";
import { tutarYazi } from "../../../cekirdek/sayiYazi";
import { turKur } from "../../../alan/asistan/sorgular";
import { hataMetni, type HataKodu } from "../../../cekirdek/hata";
import { ModelHataKarti } from "../ortak/ModelHataKarti";
import { asistanIste } from "../../../servis/asistanIste";
import { belgeyiDriveKaydet } from "../../../servis/belgeDrive";
import { wordMetni } from "../../../servis/asilKopya";
import { belgeOzu } from "../../../servis/belgeOzu";
import { udfMetni } from "../../../servis/uyapOku";
import { sablonuDoldur } from "../../../servis/korunanSablon";
import { useOturumOpsiyonel } from "../../kancalar";
import { BelgeSecici, type SeciliBelge } from "./BelgeSecici";
import { BelgeIsAkisi } from "./BelgeIsAkisi";
import { driveKaydiTamamla, surumEkle, taslakBul, taslakYaz } from "./taslakDurum";
import { DosyaAlani } from "../../ds";

export function KorunanBelge({
  taslak: t,
  kim,
  zaman,
  onKapat,
}: {
  taslak: Taslak;
  kim: string;
  zaman: string;
  onKapat?: (() => void) | undefined;
}) {
  const o = useOturumOpsiyonel();
  const asil = t.asil!;
  const [alan, setAlan] = useState(0);
  const [talimat, setTalimat] = useState(t.talimat);
  const [kaynaklar, setKaynaklar] = useState<SeciliBelge[]>(t.okunacaklar ?? []);
  const [secici, setSecici] = useState(false);
  const [yerel, setYerel] = useState<File | null>(null);
  const [onizleme, setOnizleme] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [red, setRed] = useState<{ kod: HataKodu; p?: Record<string, string> | undefined } | null>(null);
  const [oneri, setOneri] = useState<{
    i: number;
    taslak: Taslak;
    yeni: string;
    gerekce: string;
    model: string;
  } | null>(null);
  const [isAkisi, setIsAkisi] = useState(false);
  const degerler = t.paragraflar.map((p) => p.metin);
  const kalan = degerler.filter((v) => !v.trim()).length;
  const guncel = () => taslakBul(t.id);
  /** Only a Word field takes several lines; an amount is one line anywhere. */
  const cokSatir = (i: number) => asil.tur === "docx" && !asil.alanlar[i]?.endsWith(":tutar");
  function yaz(i: number, v: string, model?: string) {
    const g = guncel();
    if (!g) return;
    const yeni = { ...g, degisti: zaman, paragraflar: g.paragraflar.map((p, n) => (n === i ? { ...p, metin: v } : p)) };
    taslakYaz(model ? surumEkle(yeni, kim, asil.alanlar[i] + " · " + model, zaman) : yeni);
  }
  async function kaynak() {
    const drive = await o?.islem.drive();
    const okuma = yerel
      ? { ok: true as const, deger: new Uint8Array(await yerel.arrayBuffer()) }
      : await drive?.oku(asil.id);
    if (!okuma?.ok) throw new Error("Asıl şablona erişilemedi. Başlangıçtaki dosyayı aşağıdan seçebilirsiniz.");
    if ((await belgeOzu(okuma.deger)) !== asil.oz) throw new Error("Asıl dosya değişmiş. Başlangıçtaki şablonu seçin.");
    return { bayt: okuma.deger, drive };
  }
  async function calistir(is: "oner" | "indir" | "kaydet" | "oku") {
    if (mesgul || !o) return;
    const once = guncel();
    if (!once) return;
    setMesgul(true);
    setMesaj("");
    setRed(null);
    setOneri(null);
    try {
      const { bayt, drive } = await kaynak();
      if (is === "oku") {
        setOnizleme(asil.tur === "udf" ? await udfMetni(bayt) : await wordMetni(bayt));
        return;
      }
      if (is === "oner") {
        const metin = asil.tur === "udf" ? await udfMetni(bayt) : await wordMetni(bayt);
        // what kind of turn this is (the job, the mode, one shot) is `turKur`'s decision for a protected template's fields
        const soru = `Şablonda yalnız seçilen alan için, çevresindeki ifadelerle aynı dilde ve üslupta tek paragraf öner. Kaynak yeterliyse durum oner olsun ve gerekçede dayanağı belirt. Eksik bilgi varsa durum eksik olsun, metin boş kalsın ve gerekçede gereken bilgiyi sor. ${ALAN_ONERISI_CIKTI} Talimat: ${talimat}`;
        const karar = turKur({
          yer: "korunanSablon",
          dosya: t.dosyaNo ? { tur: "dosya", klasor: "bagli_degil", klasorBelgeSayisi: 0 } : null,
          belge: { gorunur: true, sunuldu: Boolean(t.gonderim), korunan: true, sablonlu: true },
          secimVar: false,
          is: "dilekce",
          kaynak: { secilen: kaynaklar.length, ek: 0, kararlar: 0, kaynakKarakter: 0, kesikAdlar: [] },
          sablon: "korunan",
          sabitEfor: "",
          yazi: soru,
        });
        if (!karar.izinli) throw new Error(karar.eksik);
        const s = await asistanIste(
          o.islem,
          {
            is: karar.motorIs,
            kip: karar.kip,
            tekAtim: karar.tekAtim,
            soru: karar.soru,
            belgeler: kaynaklar,
            dosya: t.dosyaNo,
            acikBelge: { ad: t.ad, metin },
            ekKaynaklar: [
              ...(t.ekler ?? []),
              {
                ad: "Seçilen alan ve mevcut değerler",
                metin: JSON.stringify({
                  alan: asil.alanlar[alan],
                  degerler: asil.alanlar.map((ad, i) => ({ ad, deger: degerler[i] })),
                }),
              },
            ],
          },
          zaman,
        );
        if (s.durum === "red") {
          setRed({ kod: s.kod, p: s.p });
          return;
        }
        if (s.durum !== "yanit") throw new Error("Seçilen kaynak okunamadı.");
        const sonuc = alanOnerisiOku(s.metin);
        setOneri({ i: alan, taslak: once, yeni: sonuc.metin, gerekce: sonuc.gerekce, model: s.model });
        return;
      }
      // a copy with open fields may be taken out to look at; it is never saved to Drive that way
      const yarim = is === "indir" && once.paragraflar.some((p) => !p.metin.trim());
      const veriler = once.paragraflar.map((p, i) => {
        if (!asil.alanlar[i]?.endsWith(":tutar") || (yarim && !p.metin.trim())) return p.metin;
        const tutar = kurusOku(p.metin);
        if (!tutar.ok || tutar.deger <= 0) throw new Error("Tutar alanına geçerli, pozitif bir tutar girin.");
        return tutarYazi(tutar.deger);
      });
      const veri = await sablonuDoldur(bayt, asil, veriler, { taslak: yarim });
      if (is === "kaydet") {
        if (!drive) throw new Error("Drive bağlı değil.");
        const no = (once.drive?.no ?? 0) + 1;
        const r = await belgeyiDriveKaydet({
          drive,
          oturum: o.islem,
          paragraflar: [],
          asilBayt: veri,
          bicim: asil.tur,
          baslik: t.ad,
          surum: no,
          tarih: zaman,
          dosya: t.dosyaNo,
        });
        if (!r.ok) throw new Error(hataMetni(r.kod, r.p));
        const g = guncel();
        if (g)
          taslakYaz(
            driveKaydiTamamla(
              once,
              g,
              { no, id: r.deger.id, oz: r.deger.oz, url: r.deger.url, ad: r.deger.ad },
              kim,
              zaman,
            ),
          );
        setMesaj("Drive’a kaydedildi · v" + no);
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([new Uint8Array(veri)]));
        a.download = t.ad + (yarim ? " (taslak)." : ".") + asil.tur;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        setMesaj(yarim ? "Taslak indirildi. Boş alanlar [DOLDURULACAK] olarak duruyor." : "İndirildi. Sayfa sonlarını ve imza yerini asıl düzenleyicide kontrol edin.");
      }
    } catch (e) {
      setMesaj(e instanceof Error ? e.message : "İşlem tamamlanamadı.");
    } finally {
      setMesgul(false);
    }
  }
  return (
    <section className="card bw-form korunan-belge" aria-label="Korunan şablon">
      <header>
        <a className="btn ghost sm bw-geri-yazili" href={t.dosyaNo ? `#dosyalar?k=${encodeURIComponent(t.dosyaNo)}` : "#belgeler"}>‹ {t.dosyaNo || "Belgeler"}</a>
        <h2>{t.ad}</h2>
        <p>
          {t.dosyaNo ? `${t.dosyaNo} · ` : ""}{asil.tur.toUpperCase()} · Korunan şablon ·{" "}
          {!asil.alanlar.length ? "Sabit kopya" : kalan ? kalan + " açık alan" : "Alanlar dolu"}
        </p>
      </header>
      <div className="btn-row">
        {/* one quiet link to the other view; the fields come first (point 9) */}
        {isAkisi ? (
          <button className="btn link" onClick={() => setIsAkisi(false)}>
            Alanları düzenle
          </button>
        ) : (
          <button className="btn link" onClick={() => setIsAkisi(true)}>
            İş akışı ve sürümler
          </button>
        )}
        {onKapat && (
          <button className="btn ghost" onClick={onKapat}>
            Kapat
          </button>
        )}
      </div>
      {!isAkisi && (
        <details>
          <summary>Şablon metnini alanlarla önizle</summary>
          <p className="hint">Metin görünümü. Sayfa düzeni ve antet, indirilen asıl biçimde incelenebilir.</p>
          {onizleme ? (
            <p style={{ whiteSpace: "pre-wrap" }}>
              {onizleme.replace(
                /\{\{([^{}\n]{1,80})\}\}/g,
                (m, ad: string) => degerler[asil.alanlar.indexOf(ad)]?.trim() || m,
              )}
            </p>
          ) : (
            <button className="btn" disabled={mesgul} onClick={() => void calistir("oku")}>
              Şablon metnini göster
            </button>
          )}
        </details>
      )}
      {!isAkisi && !asil.alanlar.length && <SablonAlanlari t={t} oku={async () => (await kaynak()).bayt} />}
      {isAkisi ? (
        <>
          <BelgeIsAkisi taslak={t} kim={kim} zaman={zaman} />
          <BelgeSurumleri taslak={t} kim={kim} zaman={zaman} />
        </>
      ) : (
        <>
          {!asil.alanlar.length && (
            <p>
              Bu ana nüshada işaretli alan yok. Kopya, şablondaki adları ve tüm metni aynen içerir. Dosyaya özel metin
              için ana nüshada değişken yerleri {"{{alan adı}}"} ile işaretleyin.
            </p>
          )}
          {asil.alanlar.map((a, i) => (
            <label className="field" key={a}>
              {a}
              {cokSatir(i) ? (
                <textarea
                  className="textarea"
                  rows={Math.min(8, Math.max(1, (degerler[i] ?? "").split("\n").length))}
                  value={degerler[i] ?? ""}
                  onFocus={() => setAlan(i)}
                  onChange={(e) => yaz(i, e.target.value)}
                />
              ) : (
                <input
                  className="input"
                  value={degerler[i] ?? ""}
                  onFocus={() => setAlan(i)}
                  onChange={(e) => yaz(i, e.target.value)}
                />
              )}
            </label>
          ))}
          {!!asil.alanlar.length && (
            <details>
              <summary>Alan için asistan önerisi</summary>
              <label>
                Alan
                <select className="select" value={alan} onChange={(e) => setAlan(Number(e.target.value))}>
                  {asil.alanlar.map((a, i) => (
                    <option value={i} key={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Talimat
                <textarea className="textarea" value={talimat} onChange={(e) => setTalimat(e.target.value)} />
              </label>
              <div className="btn-row">
                <button className="btn" onClick={() => setSecici(true)}>
                  Kaynak seç ({kaynaklar.length})
                </button>
                <button className="btn" disabled={mesgul || !o?.modelli} onClick={() => void calistir("oner")}>
                  Öneri hazırla
                </button>
              </div>
              {oneri && (
                <div>
                  <strong>
                    {asil.alanlar[oneri.i]} · {oneri.model}
                  </strong>
                  <p>Mevcut metin: {oneri.taslak.paragraflar[oneri.i]?.metin || "Boş"}</p>
                  <p>{oneri.yeni}</p>
                  <p>Gerekçe · {oneri.gerekce}</p>
                  <button
                    className="btn"
                    disabled={oneri.taslak !== t || (!cokSatir(oneri.i) && /[\r\n]/.test(oneri.yeni.trim()))}
                    onClick={() => {
                      if (guncel() === oneri.taslak) yaz(oneri.i, oneri.yeni, oneri.model);
                      setOneri(null);
                    }}
                  >
                    Bu alana uygula
                  </button>
                  <button className="btn ghost" onClick={() => setOneri(null)}>
                    Vazgeç
                  </button>
                </div>
              )}
            </details>
          )}
        </>
      )}
      <div className="btn-row">
        <button className="btn primary" disabled={mesgul || kalan > 0} onClick={() => void calistir("kaydet")}>
          Drive’a kaydet
        </button>
        <button className="btn" disabled={mesgul} onClick={() => void calistir("indir")}>
          {asil.tur.toUpperCase()} {kalan > 0 ? "taslak indir" : "indir"}
        </button>
      </div>
      <details>
        <summary>Şablonun kaynağı</summary>
        <p>
          SHA-256 · <code style={{ overflowWrap: "anywhere" }}>{asil.oz}</code>
        </p>
        <div>
          <span className="small">Asıl şablonu cihazdan seç</span>
          <DosyaAlani id="kb-yerel" etiket="Asıl şablon" dosya={yerel} onDegis={setYerel} kabul={"." + asil.tur} />
        </div>
      </details>
      <p role="status">{mesgul ? "İşlem sürüyor…" : mesaj}</p>
      {red ? <ModelHataKarti kod={red.kod} p={red.p} /> : null}
      {secici && (
        <BelgeSecici
          baslik="Okunacak belgeler"
          secili={kaynaklar}
          onDegis={setKaynaklar}
          onKapat={() => setSecici(false)}
        />
      )}
    </section>
  );
}
