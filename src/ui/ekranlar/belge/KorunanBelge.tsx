import { useGeri } from "../../app/geri";
import { SablonAlanlari } from "./SablonAlanlari";
import { BelgeSurumleri } from "./BelgeSurumleri";
import { useState } from "react";
import { ALAN_ONERISI_CIKTI, ALANLAR_ONERISI_CIKTI, alanOnerileriOku, alanOnerisiOku, type Taslak } from "../../../alan/belge/sorgular";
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
import { sablonuDoldur, sablonuTani } from "../../../servis/korunanSablon";
import { useOturumOpsiyonel } from "../../kancalar";
import { BelgeSecici, type SeciliBelge } from "./BelgeSecici";
import { BelgeIsAkisi } from "./BelgeIsAkisi";
import { driveKaydiTamamla, surumEkle, taslakBul, taslakYaz, taslakYeniAsilla } from "./taslakDurum";
import { DosyaAlani } from "../../ds";

/** The template in Drive is no longer the file the draft was opened from; the card under the fields offers the way on. */
const DEGISMIS = "Drive’daki şablon bu belge açıldıktan sonra değiştirilmiş.";
class SablonDegisti extends Error {}

export function KorunanBelge({
  taslak: t,
  kim,
  zaman,
  onKapat,
  onTaslakAc,
  dosyadayiz,
}: {
  taslak: Taslak;
  kim: string;
  zaman: string;
  onKapat?: (() => void) | undefined;
  onTaslakAc?: ((id: string) => void) | undefined;
  /** The file's own page shows the way back: no second link or "Kapat" here. */
  dosyadayiz?: boolean | undefined;
}) {
  const o = useOturumOpsiyonel();
  const asil = t.asil!;
  const geri = useGeri(t.dosyaNo ? { href: `#dosyalar?k=${encodeURIComponent(t.dosyaNo)}`, ad: t.dosyaNo } : { href: "#belgeler", ad: "Belgeler" });
  // the field the suggestion is asked for; -1 = every blank one, in one request (2.24)
  const [secilenAlan, setAlan] = useState(-1);
  const [talimat, setTalimat] = useState(t.talimat);
  const [kaynaklar, setKaynaklar] = useState<SeciliBelge[]>(t.okunacaklar ?? []);
  const [secici, setSecici] = useState(false);
  const [yerel, setYerel] = useState<File | null>(null);
  const [onizleme, setOnizleme] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [red, setRed] = useState<{ kod: HataKodu; p?: Record<string, string> | undefined } | null>(null);
  // what the Asistan suggested, field by field, with the paper it was suggested for: a paper typed in since makes it stale
  const [oneri, setOneri] = useState<{
    taslak: Taslak;
    model: string;
    kalemler: { i: number; yeni: string; gerekce: string }[];
    eksik: { i: number; gerekce: string }[];
  } | null>(null);
  const [degisen, setDegisen] = useState<NonNullable<Taslak["asil"]> | null>(null);
  const [isAkisi, setIsAkisi] = useState(false);
  // an older draft may still carry the template file's ending in its name: a file made from it does not repeat it
  const dosyaAdi = t.ad.replace(/\.(docx|udf)$/i, "");
  const degerler = t.paragraflar.map((p) => p.metin);
  const kalan = degerler.filter((v) => !v.trim()).length;
  const alan = secilenAlan >= 0 ? secilenAlan : kalan > 1 ? -1 : Math.max(0, degerler.findIndex((v) => !v.trim()));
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
    if ((await belgeOzu(okuma.deger)) !== asil.oz) {
      if (yerel) throw new Error("Seçtiğiniz dosya bu belgenin açıldığı dosya değil. Başlangıçtaki dosyayı seçin.");
      const yeni = await sablonuTani(okuma.deger, asil.tur, asil.id).catch(() => null);
      if (!yeni) throw new Error(DEGISMIS + " Yeni hâli okunamadı; başlangıçtaki dosyayı “Şablonun kaynağı” bölümünden seçin.");
      setDegisen(yeni);
      throw new SablonDegisti(DEGISMIS);
    }
    return { bayt: okuma.deger, drive };
  }
  /** The paper on the template's new version: values go by field name; the old paper stays as it was. */
  function yeniSablonla(yeniAsil: NonNullable<Taslak["asil"]>) {
    const g = guncel();
    if (!g) return;
    const paragraflar = yeniAsil.alanlar.map((ad, i) => ({ id: `p${i + 1}`, rol: "govde" as const, metin: g.paragraflar[asil.alanlar.indexOf(ad)]?.metin ?? "" }));
    const yeni = taslakYeniAsilla(g, yeniAsil, paragraflar, kim, zaman);
    setDegisen(null);
    if (onTaslakAc) onTaslakAc(yeni.id);
    else location.hash = (yeni.dosyaNo ? `#dosyalar?k=${encodeURIComponent(yeni.dosyaNo)}&b=` : "#belgeler?b=") + encodeURIComponent(yeni.id);
  }
  /** Applies suggestions to the paper they were made for; the others of the same answer stay ready. */
  function uygula(secilen: readonly { i: number; yeni: string }[]) {
    const g = guncel();
    if (!g || !oneri || g !== oneri.taslak) return;
    const paragraflar = g.paragraflar.map((p, n) => { const k = secilen.find((x) => x.i === n); return k ? { ...p, metin: k.yeni } : p; });
    taslakYaz(surumEkle({ ...g, degisti: zaman, paragraflar }, kim, secilen.map((k) => asil.alanlar[k.i]).join(", ") + " · " + oneri.model, zaman));
    const kalanlar = oneri.kalemler.filter((x) => !secilen.some((k) => k.i === x.i));
    const yeniTaslak = guncel();
    setOneri(kalanlar.length && yeniTaslak ? { ...oneri, taslak: yeniTaslak, kalemler: kalanlar } : null);
  }
  async function calistir(is: "oner" | "indir" | "kaydet" | "oku") {
    if (mesgul || !o) return;
    const once = guncel();
    if (!once) return;
    setMesgul(true);
    setMesaj("");
    setRed(null);
    setOneri(null);
    setDegisen(null);
    try {
      const { bayt, drive } = await kaynak();
      if (is === "oku") {
        setOnizleme(asil.tur === "udf" ? await udfMetni(bayt) : await wordMetni(bayt));
        return;
      }
      if (is === "oner") {
        const metin = asil.tur === "udf" ? await udfMetni(bayt) : await wordMetni(bayt);
        // what kind of turn this is (the job, the mode, one shot) is `turKur`'s decision for a protected template's fields
        const istenen = alan < 0 ? once.paragraflar.flatMap((p, i) => (p.metin.trim() ? [] : [i])) : [alan];
        const soru = alan < 0 ? `Şablonun boş alanlarının her biri için, çevresindeki ifadelerle aynı dilde ve üslupta tek paragraf öner. Şu alanlar boş: ${istenen.map((i) => asil.alanlar[i]).join(", ")}. ${ALANLAR_ONERISI_CIKTI}` : `Şablonda yalnız seçilen alan için, çevresindeki ifadelerle aynı dilde ve üslupta tek paragraf öner. Kaynak yeterliyse durum oner olsun ve gerekçede dayanağı belirt. Eksik bilgi varsa durum eksik olsun, metin boş kalsın ve gerekçede gereken bilgiyi sor. ${ALAN_ONERISI_CIKTI} Talimat: ${talimat}`;
        const karar = turKur({
          yer: "korunanSablon",
          dosya: t.dosyaNo ? { tur: "dosya", klasor: "bagli_degil", klasorBelgeSayisi: 0 } : null,
          belge: { gorunur: true, sunuldu: Boolean(t.gonderim), korunan: true, sablonlu: true },
          secimVar: false,
          is: "dilekce",
          kaynak: { secilen: kaynaklar.length, ek: 0, kararlar: 0, kaynakKarakter: 0, kesikAdlar: [] },
          sablon: "korunan",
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
                ad: alan < 0 ? "Boş alanlar ve mevcut değerler" : "Seçilen alan ve mevcut değerler",
                metin: JSON.stringify({
                  ...(alan < 0 ? { bosAlanlar: istenen.map((i) => asil.alanlar[i]) } : { alan: asil.alanlar[alan] }),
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
        if (alan < 0) {
          const adlar = istenen.map((i) => asil.alanlar[i]!);
          const okunan = alanOnerileriOku(s.metin, adlar);
          const sira = (ad: string) => istenen[adlar.indexOf(ad)]!;
          setOneri({ taslak: once, model: s.model, kalemler: okunan.oneriler.map((x) => ({ i: sira(x.ad), yeni: x.metin, gerekce: x.gerekce })), eksik: okunan.eksikler.map((x) => ({ i: sira(x.ad), gerekce: x.gerekce })) });
        } else {
          const sonuc = alanOnerisiOku(s.metin);
          setOneri({ taslak: once, model: s.model, kalemler: [{ i: alan, yeni: sonuc.metin, gerekce: sonuc.gerekce }], eksik: [] });
        }
        return;
      }
      // open fields may go out with the copy and, since 2.24, to Drive: each is marked in the paper, and the name says so
      const bos = once.paragraflar.filter((p) => !p.metin.trim()).length;
      const yarim = bos > 0;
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
          baslik: yarim ? dosyaAdi + " (boş alanlı)" : dosyaAdi,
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
        setMesaj("Drive’a kaydedildi · v" + no + (yarim ? ` · ${bos} alan boş; belgede [DOLDURULACAK] olarak duruyor.` : ""));
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([new Uint8Array(veri)]));
        a.download = dosyaAdi + (yarim ? " (taslak)." : ".") + asil.tur;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        setMesaj(yarim ? "Taslak indirildi. Boş alanlar [DOLDURULACAK] olarak duruyor." : "İndirildi. Sayfa sonlarını ve imza yerini asıl düzenleyicide kontrol edin.");
      }
    } catch (e) {
      setMesaj(e instanceof SablonDegisti ? "" : e instanceof Error ? e.message : "İşlem tamamlanamadı.");
    } finally {
      setMesgul(false);
    }
  }
  return (
    <section className="card bw-form korunan-belge" aria-label="Korunan şablon">
      <header>
        {!dosyadayiz && <a className="btn ghost sm bw-geri-yazili" href={geri.href} onClick={geri.onClick}>‹ {geri.ad}</a>}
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
        {onKapat && !dosyadayiz && (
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
                  {kalan > 1 && <option value={-1}>Boş alanların hepsi ({kalan})</option>}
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
                <div className="kb-oneriler">
                  {oneri.kalemler.map((k) => (
                    <div key={k.i}>
                      <strong>
                        {asil.alanlar[k.i]} · {oneri.model}
                      </strong>
                      <p>Mevcut metin: {oneri.taslak.paragraflar[k.i]?.metin || "Boş"}</p>
                      <p>{k.yeni}</p>
                      <p>Gerekçe · {k.gerekce}</p>
                      <button className="btn" disabled={oneri.taslak !== t || (!cokSatir(k.i) && /[\r\n]/.test(k.yeni.trim()))} onClick={() => uygula([k])}>
                        Bu alana uygula
                      </button>
                    </div>
                  ))}
                  {oneri.eksik.map((k) => (
                    <p key={k.i}>
                      <strong>{asil.alanlar[k.i]}</strong>: öneri yok. {k.gerekce}
                    </p>
                  ))}
                  <div className="btn-row">
                    {oneri.kalemler.length > 1 && (
                      <button className="btn" disabled={oneri.taslak !== t} onClick={() => uygula(oneri.kalemler)}>
                        Hepsini uygula ({oneri.kalemler.length})
                      </button>
                    )}
                    <button className="btn ghost" onClick={() => setOneri(null)}>
                      Vazgeç
                    </button>
                  </div>
                </div>
              )}
            </details>
          )}
        </>
      )}
      <div className="btn-row">
        <button className="btn primary" disabled={mesgul} onClick={() => void calistir("kaydet")}>
          Drive’a kaydet
        </button>
        <button className="btn" disabled={mesgul} onClick={() => void calistir("indir")}>
          {asil.tur.toUpperCase()} {kalan > 0 ? "taslak indir" : "indir"}
        </button>
      </div>
      {kalan > 0 && <p className="hint">{kalan} alan boş. Kaydederseniz ya da indirirseniz belgede [DOLDURULACAK: alan adı] olarak yazılır.</p>}
      {degisen && (
        <div className="kb-degisti" role="group" aria-label="Şablon değişmiş">
          <p><strong>{DEGISMIS}</strong> Yazdıklarınız bu belgede duruyor.</p>
          <ul>
            {degisen.alanlar.some((a) => asil.alanlar.includes(a)) && <li>Yazdığınız taşınır: {degisen.alanlar.filter((a) => asil.alanlar.includes(a)).join(", ")}</li>}
            {degisen.alanlar.some((a) => !asil.alanlar.includes(a)) && <li>Yeni, boş alan: {degisen.alanlar.filter((a) => !asil.alanlar.includes(a)).join(", ")}</li>}
            {asil.alanlar.some((a) => !degisen.alanlar.includes(a)) && <li>Yeni şablonda yok, yalnız bu belgede kalır: {asil.alanlar.flatMap((a, i) => (degisen.alanlar.includes(a) ? [] : [`${a}${degerler[i]?.trim() ? ` (“${degerler[i]!.trim()}”)` : ""}`])).join(", ")}</li>}
          </ul>
          <button className="btn" onClick={() => yeniSablonla(degisen)}>Yeni şablonla sürdür</button>
          <p className="hint">Eski dosya elinizdeyse “Şablonun kaynağı” bölümünden seçip bu belgeyle devam edebilirsiniz.</p>
        </div>
      )}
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
