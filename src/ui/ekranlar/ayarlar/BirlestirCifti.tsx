import { useRef, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { gunMetni } from "../../../cekirdek/tarih";
import { AYRI_CIFTLER_ANAHTARI, ayriCiftler } from "../../../oturum/birlestirVeri";
import { pasifMi } from "../../../alan/dosya/sorgular";
import { BIRLESTIRME_ALANLARI, ciftAnahtari, type Taraf } from "../../../alan/muvekkil/sorgular";
import { birlestirGeriAl, birlestirOturumu, birlestirKos, type BirlestirKosuSonucu } from "../../../servis/birlestirKos";
import { RakamKarti, RakamKutusu } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { alanFarklari, buroFarkli, doldurulacak, kayitSayisi, ozetCumlesi, varsayilanKalan } from "./birlestirMetin";
import { YAZMA_YOK_NEDENI } from "../../kayitDurumu";
import { alindi } from "../../../oturum/kayitSonucu";

const gercekBekle = (ms: number): Promise<void> => new Promise((coz) => setTimeout(coz, ms));

const SAYI_ADLARI: readonly [keyof Taraf["sayilar"], string][] = [
  ["dosya", "Dosya"],
  ["durusma", "Duruşma"],
  ["tahsilat", "Tahsilat"],
  ["masraf", "Masraf"],
  ["anlasma", "Anlaşma"],
  ["diger", "Diğer kayıt"],
];

function TarafKarti({ t, kalan }: { t: Taraf; kalan: boolean }) {
  const dolu = BIRLESTIRME_ALANLARI.filter((f) => t.alanlar[f.alan] && !["tur", "sorumlu"].includes(f.alan));
  return (
    <section className="bk-taraf" aria-label={`${t.no} ${t.ad}`}>
      <h3 className="bk-baslik">{t.ad || t.no}</h3>
      <p className="small muted">{t.no} · {kalan ? "kalacak" : "birleşecek"}</p>
      <dl className="kv bk-kv">
        <dt>Tür</dt><dd>{t.tur || "—"}</dd>
        <dt>Büro</dt><dd>{t.buro || "—"}</dd>
        <dt>Durum</dt><dd>{t.durum || "—"}</dd>
        <dt>Sorumlu</dt><dd>{t.sorumlu || "—"}</dd>
        <dt>Son hareket</dt><dd>{t.sonHareket ? gunMetni(t.sonHareket) : "—"}</dd>
        {dolu.map((f) => (<span key={f.alan} className="bk-sayi"><dt>{f.ad}</dt><dd>{t.alanlar[f.alan]}</dd></span>))}
      </dl>
      <RakamKarti etiket={`${t.no} kayıtları`}>
        {SAYI_ADLARI.filter(([k]) => t.sayilar[k] > 0).map(([k, ad]) => <RakamKutusu key={k} ad={ad} deger={t.sayilar[k]} />)}
        {SAYI_ADLARI.every(([k]) => t.sayilar[k] === 0) ? <RakamKutusu ad="Bağlı kayıt" deger={0} /> : null}
      </RakamKarti>
    </section>
  );
}

/**
 * One pair side by side: who stays, which value wins where both are filled, what will move, and the two buttons. The program never
 * merges by itself: nothing is written until "Evet, birleştir". The going record is not deleted; it stays as "Birleştirildi".
 */
export function BirlestirCifti({ a, b, onGeri, onKapat, bekle = gercekBekle }: { a: Taraf; b: Taraf; onGeri: () => void; onKapat: () => void; /** How a held-back part is waited for; a test hands in its own clock. */ bekle?: (ms: number) => Promise<void> }) {
  const o = useOturum();
  const komut = useKomut();
  const [kalanNo, setKalanNo] = useState(() => varsayilanKalan(a, b));
  const [secim, setSecim] = useState<Record<string, "giden">>({});
  const [buroOnay, setBuroOnay] = useState(false);
  const [sor, setSor] = useState(false);
  const [calisiyor, setCalisiyor] = useState(false);
  const [ilerleme, setIlerleme] = useState<[number, number]>([0, 0]);
  const [sonuc, setSonuc] = useState<{ s: BirlestirKosuSonucu; kalan: string; giden: string } | null>(null);
  const [geriMesaj, setGeriMesaj] = useState("");
  const durdur = useRef(false);

  const kalan = kalanNo === a.no ? a : b;
  const giden = kalanNo === a.no ? b : a;
  const yazabilir = o.magaza !== null && o.profil !== null;
  const farklar = alanFarklari(kalan, giden);
  const doldur = doldurulacak(kalan, giden);
  const buro = buroFarkli(a, b);
  const bitti = sonuc?.s.tamam === true;

  function kalanDegis(no: string): void {
    setKalanNo(no);
    setSecim({});
  }

  async function birlestir(): Promise<void> {
    setSor(false);
    setCalisiyor(true);
    setSonuc(null);
    setGeriMesaj("");
    durdur.current = false;
    try {
      const alanlar = Object.keys(secim);
      const s = await birlestirKos({ oturum: birlestirOturumu(o.islem), kalan: kalan.no, giden: giden.no, ...(alanlar.length ? { alanlar } : {}), ...(buro ? { onay: true } : {}), satirSayisi: giden.sayilar.satir, durdur: () => durdur.current, ilerleme: (y, t) => setIlerleme([y, t]), bekle });
      setSonuc({ s, kalan: kalan.no, giden: giden.no });
    } finally {
      setCalisiyor(false);
    }
  }

  async function geriAl(): Promise<void> {
    if (!sonuc) return;
    setCalisiyor(true);
    try {
      const r = await birlestirGeriAl(birlestirOturumu(o.islem), sonuc.s.komutlar, bekle);
      setGeriMesaj(r.hata ? `${r.geriAlinan} / ${sonuc.s.komutlar.length} parça geri alındı; kalanı alınamadı (${r.hata === "bekliyor" ? "bekleme listesinde" : hataMetni(r.hata)}).` : "Geri alındı: iki kayıt da eski haline döndü.");
      if (!r.hata) setSonuc(null);
    } finally {
      setCalisiyor(false);
    }
  }

  async function ayriKisi(): Promise<void> {
    const anahtar = ciftAnahtari(a.no, b.no);
    const y = await komut.calistir("ayarYaz", { anahtar: AYRI_CIFTLER_ANAHTARI, deger: JSON.stringify([...ayriCiftler(o.magaza).filter((x) => x !== anahtar), anahtar]) });
    if (alindi(y)) onGeri();
  }

  function sonucMetni(): string {
    if (!sonuc) return "";
    const { s } = sonuc;
    if (s.tamam) return `Birleştirildi: ${sonuc.giden} → ${sonuc.kalan}. ${sonuc.giden} silinmedi, 'Birleştirildi' olarak kaldı.`;
    if (s.hata) return `Birleştirilemedi: ${hataMetni(s.hata.kod, s.hata.p ?? {})}${s.komutlar.length ? ` (${s.komutlar.length} parça yazıldı; iki kayıt da çalışır durumda, geri alabilirsiniz.)` : ""}`;
    if (s.beklemede) return "İstek sınırı nedeniyle bir parça bekleme listesinde; Ayarlar › Veri ve bakım bölümünden izleyebilirsiniz.";
    return `Durduruldu: ${s.komutlar.length} parça yazıldı; iki kayıt da çalışır durumda. İsterseniz geri alın.`;
  }

  return (
    <div className="bk-cift">
      <button type="button" className="btn ghost sm" onClick={onGeri}>← Olası çiftlere dön</button>
      <fieldset className="bk-secim" disabled={calisiyor || bitti}>
        <legend>Hangisi kalsın?</legend>
        {[a, b].map((t) => (
          <label key={t.no} className="bk-radyo">
            <input type="radio" name="bk-kalan" value={t.no} checked={kalanNo === t.no} disabled={pasifMi(t.durum) && !pasifMi((t === a ? b : a).durum)} onChange={() => kalanDegis(t.no)} />
            <span>{t.no} · {t.ad} <span className="muted">({kayitSayisi(t)} kayıt)</span></span>
          </label>
        ))}
      </fieldset>
      <div className="bk-iki">
        <TarafKarti t={a} kalan={a.no === kalan.no} />
        <TarafKarti t={b} kalan={b.no === kalan.no} />
      </div>
      {farklar.length > 0 ? (
        <div className="bk-farklar">
          <p className="small muted">İkisinde de dolu ve farklı olan alanlar. Seçmediğinizin değeri silinmez; kalan kaydın Notlar alanına yazılır.</p>
          {farklar.map((f) => (
            <fieldset key={f.alan} className="bk-alan" disabled={calisiyor || bitti}>
              <legend>{f.ad}</legend>
              <label className="bk-radyo"><input type="radio" name={`bk-${f.alan}`} checked={secim[f.alan] !== "giden"} onChange={() => setSecim((s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== f.alan)) as Record<string, "giden">)} /><span>{kalan.no}: {f.kalan}</span></label>
              {f.alinabilir ? (
                <label className="bk-radyo"><input type="radio" name={`bk-${f.alan}`} checked={secim[f.alan] === "giden"} onChange={() => setSecim((s) => ({ ...s, [f.alan]: "giden" }))} /><span>{giden.no}: {f.giden}</span></label>
              ) : (
                <p className="small muted">{giden.no}: {f.giden} — klasör taşınmaz; bağlantısı Notlar alanına yazılır.</p>
              )}
            </fieldset>
          ))}
        </div>
      ) : null}
      {doldur.length > 0 ? <p className="small muted">{kalan.no} kaydında boş olanlar {giden.no} kaydından doldurulur: {doldur.join(", ")}.</p> : null}
      <p className="bk-ozet" role="status">{ozetCumlesi(kalan, giden)}</p>
      {buro ? (
        <label className="small bk-buro"><input type="checkbox" checked={buroOnay} disabled={calisiyor || bitti} onChange={(e) => setBuroOnay(e.target.checked)} /> İki kayıt farklı büroların ({a.buro || "—"} / {b.buro || "—"}); yine de birleştirmek istiyorum.</label>
      ) : null}
      {sor ? (
        <div role="group" aria-label="Birleştirmeyi onayla" className="bk-onay">
          <p className="small">{kalan.no} · {kalan.ad} kalacak, {giden.no} · {giden.ad} ona bağlanacak. Her parça geçmişe yazılır ve geri alınabilir.</p>
          <div className="btn-row">
            <button type="button" className="btn primary" onClick={() => void birlestir()}>Evet, birleştir</button>
            <button type="button" className="btn ghost" onClick={() => setSor(false)}>Vazgeç</button>
          </div>
        </div>
      ) : (
        <div className="btn-row">
          <button type="button" className="btn primary" disabled={!yazabilir || calisiyor || bitti || (buro && !buroOnay)} title={yazabilir ? undefined : YAZMA_YOK_NEDENI} onClick={() => setSor(true)}>Birleştir</button>
          <button type="button" className="btn" disabled={!yazabilir || calisiyor || bitti || komut.calisiyor} onClick={() => void ayriKisi()}>Aynı kişi değil</button>
          {calisiyor && !bitti ? <button type="button" className="btn" onClick={() => { durdur.current = true; }}>Durdur</button> : null}
        </div>
      )}
      {calisiyor ? <p role="status" className="small">Birleştiriliyor · {ilerleme[0]} / {ilerleme[1]}</p> : null}
      {sonuc ? (
        <div role="status" className="small bk-sonuc">
          <p>{sonucMetni()}</p>
          {sonuc.s.komutlar.length > 0 ? <div className="btn-row"><button type="button" className="btn sm" disabled={calisiyor} onClick={() => void geriAl()}>Birleştirmeyi geri al</button>{bitti ? <button type="button" className="btn sm" onClick={onKapat}>Kapat</button> : null}</div> : null}
        </div>
      ) : null}
      {geriMesaj ? <p role="status" className="small">{geriMesaj}</p> : null}
    </div>
  );
}
