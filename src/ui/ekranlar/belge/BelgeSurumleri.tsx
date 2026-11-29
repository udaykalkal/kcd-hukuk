import { useState } from "react";
import { maddeFarklari, type Taslak } from "../../../alan/belge/sorgular";
import { gunMetni } from "../../../cekirdek/tarih";
import { surumEkle, taslakBul, taslakYaz } from "./taslakDurum";

export function BelgeSurumleri({ taslak: t, kim, zaman }: { taslak: Taslak; kim: string; zaman: string }) {
  const [secim, setSecim] = useState<number | null>(null);
  const [ad, setAd] = useState("");
  const s = t.surumler.find((x) => x.no === secim);
  const icerik = s?.icerik;
  const metin = (p: Taslak["paragraflar"]) => p.map((x) => x.metin).join("\n");
  function geri() {
    const g = taslakBul(t.id);
    if (!g || !s || !icerik || g.gonderim || g !== t) return;
    const yeni = { ...g, ad: icerik.ad, paragraflar: icerik.paragraflar, degisti: zaman };
    delete yeni.oneri;
    delete yeni.atiflar;
    if (icerik.atiflar) yeni.atiflar = icerik.atiflar;
    if (icerik.v === 2) {
      for (const k of ["antet", "aile", "karsilastirma", "inceleme", "ekler", "okunacaklar"] as const) delete yeni[k];
      const { v: _v, ...kayit } = icerik;
      Object.assign(yeni, kayit);
    }
    taslakYaz(surumEkle(yeni, kim, "Sürümden geri alındı · v" + s.no, zaman));
    setSecim(null);
  }
  return (
    <section className="bw-form" aria-label="Sürümler">
      <label>
        Sürüm adı (isteğe bağlı)
        <input className="input" value={ad} onChange={(e) => setAd(e.target.value)} />
      </label>
      <button
        className="btn sm"
        onClick={() => {
          const g = taslakBul(t.id);
          if (g) taslakYaz(surumEkle(g, kim, ad.trim() || "Elle alınan sürüm", zaman));
          setAd("");
        }}
      >
        Sürüm al
      </button>
      <ul>
        {t.surumler.map((k) => (
          <li key={k.no}>
            <span>
              v{k.no} · {k.ne}
            </span>
            <p>
              {k.kim === "oturum" ? "" : `${k.kim} · `}
              {gunMetni(k.zaman)}
            </p>
            {k.icerik && (
              <button
                className="btn sm"
                aria-pressed={secim === k.no}
                onClick={() => setSecim(secim === k.no ? null : k.no)}
              >
                v{k.no} ile karşılaştır
              </button>
            )}
          </li>
        ))}
      </ul>
      {s && icerik && (
        <div>
          <strong>v{s.no} → Güncel metin</strong>
          {metin(icerik.paragraflar) === metin(t.paragraflar) ? (
            <p>Paragraf metinleri aynı.</p>
          ) : (
            maddeFarklari(metin(icerik.paragraflar), metin(t.paragraflar))
              .filter((x) => x.tur !== "Aynı")
              .map((x) => (
                <div key={x.eski + "/" + x.yeni}>
                  <p>
                    {x.tur} · {x.eski ?? "—"} → {x.yeni ?? "—"}
                  </p>
                  {x.once && <del>{x.once}</del>}
                  {x.sonra && (
                    <p>
                      <ins>{x.sonra}</ins>
                    </p>
                  )}
                </div>
              ))
          )}
          <button className="btn" disabled={!!t.gonderim} onClick={geri}>
            v{s.no} içeriğini yeni sürüm olarak geri yükle
          </button>
        </div>
      )}
    </section>
  );
}
