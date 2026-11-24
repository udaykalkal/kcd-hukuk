import { useState, useSyncExternalStore } from "react";
import { durusmaSatirlari, listeDurumu, type OfisIzgara } from "../../alan/dosya/sorgular";
import { bugun } from "../../cekirdek/tarih";
import { hataMetni } from "../../cekirdek/hata";
import { denemeSor } from "../../servis/deneme";
import { anahtarOku, type Giris } from "../ekranlar/ayarlar/tercih";
import { BelgePencere } from "../ekranlar/belge/BelgePencere";
import { BelgeSayfa } from "../ekranlar/belge/BelgeSayfa";
import { mesajEkle, sohbetDinle, sohbetOku } from "../ekranlar/belge/sohbetDurum";
import { taslaklariDinle, taslaklarOku } from "../ekranlar/belge/taslakDurum";
import { HukukSayfa } from "../ekranlar/hukuk/HukukSayfa";
import { BelgeListesi } from "../ekranlar/belge/BelgeListesi";
import { MaliSayfa } from "../ekranlar/mali/MaliSayfa";
import { Bugun } from "../ekranlar/bugun/Bugun";
import { TakvimSayfa } from "../ekranlar/takvim/TakvimSayfa";
import { DosyaListesi } from "../ekranlar/dosya/DosyaListesi";
import { DosyaSayfa } from "../ekranlar/dosya/Dosya";
import { MuvekkilSayfa } from "../ekranlar/dosya/Muvekkil";
import { kayitSatiri } from "../kayitDurumu";
import { Ikon } from "./Ikon";
import { useOturum } from "../kancalar";
import { ModelSecici } from "../ekranlar/ayarlar/Ayarlar";
import type { KayitAdres, Yer } from "./rota";

export function Sayfa({ yer, simdi, okuma, kayit, belge, giris }: { yer: Exclude<Yer, "ayarlar">; simdi: Date; okuma: OfisIzgara | null; kayit: KayitAdres | null; belge: string | null; giris: Giris }) {
  if (belge && (yer === "belgeler" || yer === "dosyalar")) return <BelgeSayfa id={belge} okuma={okuma} simdi={simdi} deneme={giris === "deneme"} />;
  if (yer === "bugun") return <Bugun simdi={simdi} />;
  if (yer === "dosyalar" && kayit?.tur === "dosya") return <DosyaSayfa no={kayit.no} okuma={okuma} simdi={simdi} giris={giris} />;
  if (yer === "dosyalar" && kayit?.tur === "muvekkil") return <MuvekkilSayfa no={kayit.no} okuma={okuma} />;
  if (yer === "dosyalar") return <DosyaListesi okuma={okuma} simdi={simdi} />;
  if (yer === "takvim") return <TakvimSayfa simdi={simdi} durusmalar={durusmaSatirlari(okuma?.durusmalar, okuma?.emekli)} durum={listeDurumu("durusma", okuma?.durusmalar)} />;
  if (yer === "belgeler") return <Belgeler simdi={simdi} />;
  if (yer === "asistan") return <Asistan giris={giris} simdi={simdi} />;
  if (yer === "hukuk") return <HukukSayfa okuma={okuma} simdi={simdi} />;
  return <MaliSayfa simdi={simdi} />;
}

function Belgeler({ simdi }: { simdi: Date }) {
  const [sekme, setSekme] = useState<"Belgeler" | "Şablonlar">("Belgeler");
  return (
    <div className="page">
      <div className="tabs-row">
        <div className="tabs" role="tablist">
          {(["Belgeler", "Şablonlar"] as const).map((ad) => (
            <button key={ad} type="button" className="tab" role="tab" aria-selected={sekme === ad} onClick={() => setSekme(ad)}>{ad}</button>
          ))}
        </div>
        <button type="button" className="btn primary" disabled title="Yeni belge bir dosyadan açılır."><Ikon ad="plus" />Yeni belge</button>
      </div>
      {sekme === "Belgeler" ? <BelgeListesi bugun={bugun(simdi)} /> : (
        <div className="empty">
          <div className="art neutral"><Ikon ad="file" /></div>
          <h3>Şablon klasörü bağlı değil</h3>
          <p role="status">Taslak bu ekranda kalır. {kayitSatiri({ tur: "kapali" })}</p>
        </div>
      )}
    </div>
  );
}

const ORNEK = [
  ["Cevap dilekçesi yaz", "Seçili dosyanın belgelerinden"],
  ["Süreleri çıkar", "İşaretlenen evraktan"],
  ["Müvekkile not yaz", "Taslak, siz gönderirsiniz"],
  ["Eksik belgeyi söyle", "Yalnızca okunan dosyalar"],
];

function Asistan({ giris, simdi }: { giris: Giris; simdi: Date }) {
  const [yazi, setYazi] = useState("");
  const mesaj = useSyncExternalStore(sohbetDinle, sohbetOku, sohbetOku);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const taslaklar = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const belge = taslaklar[0];
  const oturum = useOturum();
  const deneme = giris === "deneme";
  const modelli = oturum.modelli;
  const acik = deneme || modelli;
  const not = modelli
    ? "Soru gizlilik kapısından geçer: gelir tutarları ve 11 haneli numaralar gitmez. Model sayfaya ve tabloya yazmaz."
    : giris === "agentsiz"
    ? "Bu oturumda model yok. Soru gönderilmez."
    : giris === "deneme"
      ? "Deneme hattı. Dosya, esas, belge, müvekkil adı ve kimlik numarası gitmez."
      : giris === "claude"
        ? "Model, Claude sayfasının hesabı. Dosya sorusu gizlilik kapısından geçince gider."
        : "Anahtar bu bilgisayarda. Dosya ve belge, gizlilik kapısı kurulunca gider.";

  async function gonder() {
    const soru = yazi;
    if (!acik || gonderiliyor) return;
    setYazi("");
    setGonderiliyor(true);
    mesajEkle("ben", soru, simdi.getTime());
    if (modelli) {
      const s = await oturum.islem.asistanSor(soru);
      mesajEkle("model", s.ok ? s.deger.metin : s.kod === "anahtar_red" ? "Model anahtarı yok ya da kabul edilmedi. Ayarlar › Asistan’dan anahtarınızı girin." : hataMetni(s.kod, s.p), Date.now());
    } else {
      const sonuc = await denemeSor(soru, anahtarOku(), bugun(simdi));
      mesajEkle("model", sonuc.ok ? sonuc.deger : hataMetni(sonuc.kod, sonuc.p), Date.now());
    }
    setGonderiliyor(false);
  }

  return (
    <div className="split as-split">
      <aside className="as-list" aria-label="Sohbetler">
        <div className="as-list-h"><b>Sohbetler</b></div>
        <p className="small faint" style={{ padding: "8px 12px" }}>{mesaj.length ? "Bu oturum" : "Henüz sohbet yok."} Sohbet yalnız bellekte durur. Sayfa yenilenince, çıkışta, kişi değişince ve 30 günden sonra silinir.</p>
      </aside>
      <aside className="as-list" aria-label="Belge penceresi">
        {belge ? (
          <BelgePencere taslak={belge} mode="dock" deneme={deneme} simdi={bugun(simdi)} kim="oturum" />
        ) : (
          <p role="status">{kayitSatiri({ tur: "kapali" })}</p>
        )}
      </aside>
      <div className="pane grow as-main">
        <div className="as-ctx">
          <button type="button" className="chip lg" disabled><Ikon ad="folder" />Bağlam: tüm büro</button>
          {modelli ? <ModelSecici dar /> : null}
          <span className="small faint">{not}</span>
        </div>
        <div className="as-msgs">
          {mesaj.length === 0 ? (
            <div className="as-hello">
              <h2>Ne yapalım?</h2>
              <p className="muted">{not} Model sayfaya yazmaz.</p>
              <div className="ex-grid">
                {ORNEK.map(([t, s]) => (
                  <button key={t} type="button" className="ex" disabled={!acik || !t} title={acik ? "Soruyu kutuya yazar. Göndermez." : "Bu açılışta soru gitmez."} onClick={() => { if (t) setYazi(t); }}>
                    <span className="t">{t}</span>
                    <span className="s">{s}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="card-b">
              {mesaj.map((m, i) => (
                <p key={i} className={m.kim === "ben" ? "" : "muted"}>{m.metin}</p>
              ))}
            </div>
          )}
        </div>
        <div className="as-comp">
          <div className="composer big">
            <label className="sr-only" htmlFor="as-in">Asistana yazın</label>
            <textarea id="as-in" className="textarea" rows={2} placeholder={modelli ? "Sorunuzu yazın" : deneme ? "Deneme sorusu" : "Bu açılışta soru gitmez"} value={yazi} disabled={!acik || gonderiliyor} onChange={(e) => setYazi(e.target.value)} />
            <div className="composer-b">
              <button type="button" className="btn ghost icon sm" disabled title="Belge, gizlilik kapısından geçmeden gitmez." aria-label="Dosya ekle"><Ikon ad="paperclip" sm /></button>
              <span className="grow" />
              <button type="button" className="btn icon send" disabled={!acik || gonderiliyor || !yazi.trim()} aria-label="Gönder" onClick={() => void gonder()}><Ikon ad="send" /></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

