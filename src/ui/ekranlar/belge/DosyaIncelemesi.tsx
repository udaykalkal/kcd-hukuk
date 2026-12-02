import { useMemo, useState } from "react";
import { maddeFarklari, type Taslak } from "../../../alan/belge/sorgular";
import { ekOku } from "../../../servis/ekOku";
import { belgeOzu } from "../../../servis/belgeOzu";
import { taslakBul, taslakMetinden, taslakYaz } from "./taslakDurum";
import { DosyaAlani } from "../../ds";
import { BolumKabi } from "./BolumKabi";

export function DosyaIncelemesi({ t, kim, zaman, bolum }: { t: Taslak; kim: string; zaman: string; /** Only this part, drawn plainly (it has a window of its own); absent: both, folded. */ bolum?: "karsilastir" | "notlar" }) {
  const [eski, setEski] = useState<File | null>(null),
    [yeni, setYeni] = useState<File | null>(null);
  const [mesaj, setMesaj] = useState(""),
    [busy, setBusy] = useState(false);
  const [tur, setTur] = useState("Olay"),
    [tarih, setTarih] = useState(""),
    [kaynak, setKaynak] = useState(""),
    [alinti, setAlinti] = useState(""),
    [not, setNot] = useState("");
  const c = t.karsilastirma;
  const farklar = useMemo(() => (c ? maddeFarklari(c.eski, c.yeni) : []), [c?.eski, c?.yeni]);
  function raporAc(baslik: string, bolumler: string[]) {
    const rapor = taslakMetinden(baslik, [baslik, ...bolumler].join("\n\n"), zaman, kim, t.dosyaNo);
    taslakYaz({
      ...rapor,
      aile: "rapor",
      oncekiBelge: {
        id: t.id,
        ad: t.ad,
        surum: t.surumler[0]?.no ?? 1,
        ...(t.drive?.id ? { driveId: t.drive.id } : {}),
      },
      surumler: [{ no: 1, kim, zaman, ne: "İnceleme kayıtlarından oluşturuldu" }],
    });
    location.hash = "#belgeler?b=" + encodeURIComponent(rapor.id);
  }
  async function oku(f: File) {
    if (f.size > 25 * 1024 * 1024) throw new Error("Kaynak dosya 25 MB sınırını aşıyor.");
    const b = new Uint8Array(await f.arrayBuffer());
    const sonuc = await ekOku(f.name, b);
    if (!sonuc.ok) throw new Error(sonuc.neden);
    if (sonuc.metin.length > 200_000)
      throw new Error("Kaynağı bölüm bölüm karşılaştırın. Bir dosyada en çok 200.000 karakter incelenir.");
    return { ad: f.name, oz: await belgeOzu(b), metin: sonuc.metin };
  }
  async function karsilastir() {
    if (!eski || !yeni || busy) return;
    setBusy(true);
    setMesaj("");
    try {
      const [a, b] = await Promise.all([oku(eski), oku(yeni)]);
      const g = taslakBul(t.id);
      if (!g) return;
      const eskiC = g.karsilastirma;
      if (eskiC && (eskiC.eskiOz !== a.oz || eskiC.yeniOz !== b.oz) && Object.keys(eskiC.kararlar).length) {
        setMesaj("İnceleme kararları bu sürüm çiftine bağlı. Yeni bir karşılaştırma belgesi açın.");
        return;
      }
      taslakYaz({
        ...g,
        karsilastirma: {
          eskiAd: a.ad,
          yeniAd: b.ad,
          eskiOz: a.oz,
          yeniOz: b.oz,
          eski: a.metin,
          yeni: b.metin,
          kararlar: eskiC?.kararlar ?? {},
        },
      });
    } catch (e) {
      setMesaj(e instanceof Error ? e.message : "Kaynak okunamadı.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {!bolum || bolum === "karsilastir" ? (
      <BolumKabi baslik="İki belgeyi karşılaştır" duz={bolum !== undefined}>
        <p className="hint">
          Seçilen dosyaların okunabilen metni karşılaştırılır. Taranmış sayfaları ve görsel ekleri ayrıca inceleyin.
        </p>
        <div>
          <span className="small">Önceki sürüm</span>
          <DosyaAlani id="di-eski" etiket="Önceki sürüm" dosya={eski} onDegis={setEski} kabul=".docx,.udf,.pdf,.txt" />
        </div>
        <div>
          <span className="small">Yeni sürüm</span>
          <DosyaAlani id="di-yeni" etiket="Yeni sürüm" dosya={yeni} onDegis={setYeni} kabul=".docx,.udf,.pdf,.txt" />
        </div>
        <button className="btn" disabled={!eski || !yeni || busy} onClick={() => void karsilastir()}>
          Farkları göster
        </button>
        <p role="status">{mesaj}</p>
        {c && (
          <>
            <p>
              {c.eskiAd} → {c.yeniAd}
            </p>
            <p>{farklar.filter((x) => x.tur !== "Aynı").length} metin farkı</p>
            {farklar
              .filter((x) => x.tur !== "Aynı")
              .map((x) => {
                const id = x.eski + "/" + x.yeni;
                return (
                  <details key={id}>
                    <summary>
                      {x.tur} · {x.eski ?? "—"} → {x.yeni ?? "—"}
                    </summary>
                    {x.once && (
                      <p>
                        <del>{x.once}</del>
                      </p>
                    )}
                    {x.sonra && (
                      <p>
                        <ins>{x.sonra}</ins>
                      </p>
                    )}
                    <label>
                      İnceleme kararı
                      <select
                        value={c.kararlar[id] ?? ""}
                        onChange={(e) => {
                          const g = taslakBul(t.id);
                          if (g?.karsilastirma === c)
                            taslakYaz({
                              ...g,
                              karsilastirma: { ...c, kararlar: { ...c.kararlar, [id]: e.target.value } },
                            });
                        }}
                      >
                        <option value="">İncelenmedi</option>
                        {["Kabul", "Ret", "Müzakere gerekli"].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  </details>
                );
              })}
            <button
              className="btn"
              onClick={() =>
                raporAc("Karşılaştırma raporu", [
                  c.eskiAd + " · SHA-256 " + c.eskiOz,
                  c.yeniAd + " · SHA-256 " + c.yeniOz,
                  "Kapsam: Kaynaklardan okunabilen metin.",
                  ...farklar
                    .filter((x) => x.tur !== "Aynı")
                    .map((x) =>
                      [
                        x.tur + " · " + (x.eski ?? "—") + " → " + (x.yeni ?? "—"),
                        x.once,
                        x.sonra,
                        c.kararlar[x.eski + "/" + x.yeni] ?? "İncelenmedi",
                      ]
                        .filter(Boolean)
                        .join("\n"),
                    ),
                ])
              }
            >
              Karşılaştırma raporu oluştur
            </button>
          </>
        )}
      </BolumKabi>
      ) : null}
      {!bolum || bolum === "notlar" ? (
      <BolumKabi baslik="Kaynaklı inceleme notları" duz={bolum !== undefined}>
        <label>
          Kayıt türü
          <select value={tur} onChange={(e) => setTur(e.target.value)}>
            {[
              "Olay",
              "Çekişmeli olgu",
              "Kabul edilen olgu",
              "Eksik delil",
              "Duruşma sorusu",
              "Sözleşme yükümlülüğü",
              "Ek / sayfa aralığı",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Tarih (biliniyorsa)
          <input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} />
        </label>
        <label>
          Kaynak belge ve sayfa
          <input className="input" value={kaynak} onChange={(e) => setKaynak(e.target.value)} />
        </label>
        <label>
          Kaynak alıntısı
          <textarea value={alinti} onChange={(e) => setAlinti(e.target.value)} />
        </label>
        <label>
          İnceleme notu
          <textarea value={not} onChange={(e) => setNot(e.target.value)} />
        </label>
        <button
          className="btn"
          disabled={!kaynak.trim() || !not.trim()}
          onClick={() => {
            const g = taslakBul(t.id);
            if (!g) return;
            taslakYaz({ ...g, inceleme: [...(g.inceleme ?? []), { tur, tarih, kaynak, alinti, not }] });
            setNot("");
            setAlinti("");
          }}
        >
          Notu ekle
        </button>
        <ol>
          {[...(t.inceleme ?? [])]
            .sort((a, b) => (a.tarih || "9999").localeCompare(b.tarih || "9999"))
            .map((n, i) => (
              <li key={i}>
                <strong>
                  {n.tarih || "Tarihi belirsiz"} · {n.tur}
                </strong>
                <p>{n.not}</p>
                {n.alinti && <q>{n.alinti}</q>}
                <p>{n.kaynak}</p>
              </li>
            ))}
        </ol>
        {!!t.inceleme?.length && (
          <button
            className="btn"
            onClick={() =>
              raporAc(
                "Kaynaklı inceleme çizelgesi",
                [...(t.inceleme ?? [])]
                  .sort((a, b) => (a.tarih || "9999").localeCompare(b.tarih || "9999"))
                  .map((n) =>
                    [n.tarih || "Tarihi belirsiz", n.tur, n.not, n.alinti, n.kaynak].filter(Boolean).join("\n"),
                  ),
              )
            }
          >
            Çizelgeyi belgeye dönüştür
          </button>
        )}
      </BolumKabi>
      ) : null}
    </>
  );
}
