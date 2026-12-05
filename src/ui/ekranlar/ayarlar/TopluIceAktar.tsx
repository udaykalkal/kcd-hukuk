import { useMemo, useRef, useState } from "react";
import { onizle, uygula, uygulanabilirMi, type OnaySatiri, type RakamSatiri, type UygulaSonucu } from "../../../servis/topluIceAktar";
import { Dugme, Kapsul, Pencere, Tablo, type ListeTon, type TabloSutun } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";
import { YonetimSatiri } from "./YonetimSatiri";

type Satir = RakamSatiri | OnaySatiri;
const TON: Record<Satir["durum"], ListeTon> = { Yeni: "yaprak", Değişecek: "kum", Aynı: "tas", Hata: "kiremit" };

const SUTUNLAR: readonly TabloSutun<Satir>[] = [
  { id: "tur", baslik: "Ne", hucre: (s) => (s.tur === "rakam" ? "Rakam" : "Onay") },
  { id: "ad", baslik: "Kalem", satirBasi: true, hucre: (s) => s.ad },
  { id: "durum", baslik: "Durum", hucre: (s) => <Kapsul ton={TON[s.durum]}>{s.durum}</Kapsul> },
  {
    id: "ayrinti",
    baslik: "Eski → yeni",
    hucre: (s) =>
      s.durum === "Hata" ? <span className="tia-hata">{s.neden.join(" · ")}</span> : s.tur === "onay" ? (s.durum === "Yeni" ? "Onaylanacak" : "Zaten onaylı") : s.durum === "Değişecek" ? `${s.eski ?? ""} → ${s.yeni ?? ""}` : s.yeni ?? "",
  },
];

/**
 * Ayarlar › Ofis › Toplu içe aktar: paste or choose the file of checked figures and approvals, read the dry run (Yeni,
 * Değişecek, Aynı, Hata), then "Uygula". Only a yönetici opens it. Nothing is written while one line is wrong.
 */
export function TopluIceAktar() {
  const o = useOturum();
  const yonetici = useYonetici();
  const [acik, setAcik] = useState(false);
  const [metin, setMetin] = useState("");
  const [gosterildi, setGosterildi] = useState(false);
  const [calisiyor, setCalisiyor] = useState(false);
  const [sonuc, setSonuc] = useState<UygulaSonucu | null>(null);
  const dosya = useRef<HTMLInputElement>(null);
  const onizleme = useMemo(() => (gosterildi ? onizle(metin, o.magaza, new Date()) : null), [gosterildi, metin, o.magaza]);
  if (!o.magaza || !yonetici) return null;

  async function dosyaSecildi(f: File | undefined): Promise<void> {
    if (!f) return;
    setMetin(await f.text());
    setSonuc(null);
    setGosterildi(true);
  }
  async function uygulaBas(): Promise<void> {
    if (!onizleme || !o.profil || calisiyor) return;
    setCalisiyor(true);
    try {
      const kim = o.profil.kisa;
      setSonuc(await uygula(o.islem, onizleme, kim, new Date(), o.magaza?.baglanti?.ekip.find((e) => e.kisa === kim)?.ad || kim));
    } finally {
      setCalisiyor(false);
    }
  }
  const s = onizleme?.sayac;
  const alt = (
    <div className="tia-alt">
      <p className="small muted tia-durum" role="status" aria-live="polite">
        {calisiyor ? "Yazılıyor…" : s ? `${s.yeni} yeni · ${s.degisecek} değişecek · ${s.ayni} aynı · ${s.hata} hata` : "Dosya seçin ya da yapıştırın"}
      </p>
      <button type="button" className="btn ghost" onClick={() => setAcik(false)}>Kapat</button>
      <button type="button" className="btn" disabled={calisiyor || !metin.trim()} onClick={() => { setSonuc(null); setGosterildi(true); }}>Önizle</button>
      <button type="button" className="btn primary" disabled={calisiyor || !onizleme || !uygulanabilirMi(onizleme)} onClick={() => void uygulaBas()}>Uygula</button>
    </div>
  );

  return (
    <YonetimSatiri
      baslik="Toplu içe aktar"
      ipucu="Kontrol edilmiş rakamları ve onayları bir dosyadan tek seferde yazın; önce ne olacağını görürsünüz."
      durum="Rakam ve onay dosyası · yalnız yönetici"
      acik={acik}
      onAc={() => setAcik(true)}
    >
      <Pencere baslik="Toplu içe aktar" altBaslik="Rakamlar ve onaylar" boyut="XL" disKapatir={false} onKapat={() => setAcik(false)} alt={alt} sinif="tia-pencere">
        <div className="ayar-pencere tia-g">
          <p className="small muted">Dosya şu biçimde olmalı: rakamlar (tablo, alan, değer, geçerlilik tarihi, kaynak, okunma tarihi, güven) ve onaylar (hesap, tek cümlelik not). Önce Önizle: hiçbir şey yazılmaz. Tek bir kalem hatalıysa Uygula açılmaz. Aynı dosyayı ikinci kez yazmak hiçbir şeyi değiştirmez.</p>
          <div className="btn-row">
            <input ref={dosya} className="tia-dosya" type="file" accept=".json,application/json" aria-label="JSON dosyası seç" onChange={(e) => void dosyaSecildi(e.target.files?.[0])} />
            <Dugme onClick={() => dosya.current?.click()}>Dosya seç…</Dugme>
          </div>
          <textarea className="textarea tia-metin" aria-label="Dosyanın içeriği" placeholder='{ "rakamlar": [ … ], "onaylar": [ … ] }' value={metin} onChange={(e) => { setMetin(e.target.value); setGosterildi(false); setSonuc(null); }} rows={6} spellCheck={false} />
          {onizleme?.genelHata ? <p className="vda-uyari" role="alert">{onizleme.genelHata}</p> : null}
          {onizleme && !onizleme.genelHata ? (
            <div className="tia-tablo">
              <Tablo ad="toplu-ice-aktar" etiket="Önizleme" sutunlar={SUTUNLAR} satirlar={onizleme.satirlar} anahtar={(x) => `${x.tur}${x.sira}`} />
            </div>
          ) : null}
          {sonuc ? (
            <div className="tia-sonuc" role="status">
              {sonuc.hata ? <p className="vda-uyari">Yarıda kaldı: {sonuc.hata}. Yazılanlar duruyor; dosyayı tekrar uygulayınca kalanı yazılır.</p> : null}
              <p>{sonuc.rakam} rakam · {sonuc.onay} onay yazıldı{sonuc.cakisma ? ` · ${sonuc.cakisma} çakışma` : ""}{sonuc.bekliyor ? ` · ${sonuc.bekliyor} bekliyor` : ""}.</p>
              {sonuc.denetimYazildi ? null : <p className="small muted">Denetim kaydına yazılamadı; yazılanlar yine de duruyor.</p>}
            </div>
          ) : null}
        </div>
      </Pencere>
    </YonetimSatiri>
  );
}
