import { useState, useSyncExternalStore } from "react";
import { arabuluculukSatirlari, davaSatirlari, durusmaSatirlari, icraSatirlari, listeDurumu, muvekkilSatirlari, sorusturmaSatirlari, type OfisIzgara } from "../../alan/dosya/sorgular";
import { baslikNorm } from "../../cekirdek/metin";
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
  if (yer === "dosyalar") return <Dosyalar okuma={okuma} />;
  if (yer === "takvim") return <TakvimSayfa simdi={simdi} durusmalar={durusmaSatirlari(okuma?.durusmalar, okuma?.emekli)} durum={listeDurumu("durusma", okuma?.durusmalar)} />;
  if (yer === "belgeler") return <Belgeler simdi={simdi} />;
  if (yer === "asistan") return <Asistan giris={giris} simdi={simdi} />;
  if (yer === "hukuk") return <HukukSayfa okuma={okuma} simdi={simdi} />;
  return <MaliSayfa simdi={simdi} />;
}

const DOSYA = ["Davalar", "İcra", "Soruşturma", "Arabuluculuk", "Müvekkiller"] as const;
const BASLIK: Record<(typeof DOSYA)[number], string[]> = {
  Davalar: ["Kayıt no", "Müvekkil", "Karşı taraf", "Merci", "Esas no", "Durum", "Sorumlu", "Sonraki duruşma", "Süreli iş"],
  İcra: ["Kayıt no", "Müvekkil", "Borçlu", "İcra dairesi", "Dosya no", "Durum", "Sorumlu", "Mektup teslimi", "Süreli iş"],
  Soruşturma: ["Kayıt no", "Müvekkil", "Karşı taraf", "Savcılık", "Soruşturma no", "Durum", "Sorumlu"],
  Arabuluculuk: ["Kayıt no", "Müvekkil", "Karşı taraf", "Arabuluculuk bürosu", "Büro no", "Durum", "Sorumlu", "Toplantı"],
  Müvekkiller: ["Ad", "Tür", "Telefon", "E-posta", "Derdest", "Toplam", "Sorumlu"],
};

const ANAHTAR: Record<(typeof DOSYA)[number], string[]> = {
  Davalar: ["kayit", "muvekkil", "karsi", "merci", "esas", "durum", "sorumlu", "sonraki", "sureli"],
  İcra: ["kayit", "muvekkil", "karsi", "merci", "esas", "durum", "sorumlu", "sonraki", "sureli"],
  Soruşturma: ["kayit", "muvekkil", "karsi", "merci", "esas", "durum", "sorumlu"],
  Arabuluculuk: ["kayit", "muvekkil", "karsi", "merci", "esas", "durum", "sorumlu", "sonraki"],
  Müvekkiller: ["ad", "tur", "telefon", "eposta", "derdest", "toplam", "sorumlu"],
};

function secenekler(degerler: readonly (string | undefined)[]): string[] {
  const kume = new Set<string>();
  for (const deger of degerler) {
    const s = deger?.trim() ?? "";
    if (s) kume.add(s);
  }
  return [...kume].sort((a, b) => a.localeCompare(b, "tr"));
}

function satirlar(sekme: (typeof DOSYA)[number], okuma: OfisIzgara | null): Record<string, string>[] {
  if (!okuma) return [];
  const emekli = okuma.emekli;
  if (sekme === "Davalar") return davaSatirlari(okuma.davalar, emekli);
  if (sekme === "İcra") return icraSatirlari(okuma.icra, emekli);
  if (sekme === "Soruşturma") return sorusturmaSatirlari(okuma.sorusturma, emekli);
  if (sekme === "Arabuluculuk") return arabuluculukSatirlari(okuma.arabuluculuk, emekli);
  return muvekkilSatirlari(okuma.muvekkiller, emekli);
}

function sekmeDurumu(sekme: (typeof DOSYA)[number], okuma: OfisIzgara | null) {
  if (!okuma) return listeDurumu("dava", undefined);
  if (sekme === "Davalar") return listeDurumu("dava", okuma.davalar);
  if (sekme === "İcra") return listeDurumu("icra", okuma.icra);
  if (sekme === "Soruşturma") return listeDurumu("sorusturma", okuma.sorusturma);
  if (sekme === "Arabuluculuk") return listeDurumu("arabuluculuk", okuma.arabuluculuk);
  return listeDurumu("muvekkil", okuma.muvekkiller);
}

function Dosyalar({ okuma }: { okuma: OfisIzgara | null }) {
  const [sekme, setSekme] = useState<(typeof DOSYA)[number]>("Davalar");
  const [sorgu, setSorgu] = useState("");
  const [durum, setDurum] = useState("Tümü");
  const [sorumlu, setSorumlu] = useState("Tümü");
  const baslik = BASLIK[sekme];
  const anahtar = ANAHTAR[sekme];
  const q = baslikNorm(sorgu);
  const ham = satirlar(sekme, okuma);
  const durumlar = secenekler(ham.map((s) => s.durum));
  const sorumlular = secenekler(ham.map((s) => s.sorumlu));
  const kayitlar = ham.filter((s) => {
    if (durum !== "Tümü" && s.durum !== durum) return false;
    if (sorumlu !== "Tümü" && s.sorumlu !== sorumlu) return false;
    return !q || anahtar.some((k) => baslikNorm(s[k] ?? "").includes(q));
  });
  return (
    <div className="page">
      <div className="tabs" role="tablist">
        {DOSYA.map((ad) => (
          <button key={ad} type="button" className="tab" role="tab" aria-selected={sekme === ad} onClick={() => { setSekme(ad); setDurum("Tümü"); setSorumlu("Tümü"); }}>{ad}</button>
        ))}
      </div>
      <div className="toolbar dl-tools">
        <div className="input-icon dl-q">
          <Ikon ad="search" />
          <input className="input" type="search" placeholder="Kayıt no, müvekkil, esas no" aria-label="Hızlı filtre" value={sorgu} onChange={(e) => setSorgu(e.target.value)} />
        </div>
        <label className="chip lg filter">Durum
          <select aria-label="Durum" value={durum} onChange={(e) => setDurum(e.target.value)}>
            <option>Tümü</option>
            {durumlar.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <label className="chip lg filter">Sorumlu
          <select aria-label="Sorumlu" value={sorumlu} onChange={(e) => setSorumlu(e.target.value)}>
            <option>Tümü</option>
            {sorumlular.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <span className="grow" />
        <span className="small faint num">{kayitlar.length} {sekme === "Müvekkiller" ? "müvekkil" : "dosya"}</span>
      </div>
      <div className="grid-box">
        <table className="grid">
          <thead>
            <tr>
              {baslik.map((ad) => (
                <th key={ad}><div className="th">{ad}</div></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {kayitlar.length === 0 ? (
              <tr>
                <td colSpan={baslik.length}>
                  <div className="empty">
                    <div className="art neutral"><Ikon ad="folder" /></div>
                    {sekmeDurumu(sekme, okuma).durum === "salt_okunur" ? (
                      <h3>Bu sekme okundu ve bir başlık tekrarladığı için yalnız okunur.</h3>
                    ) : (
                      <>
                        <h3>Önce tablolara bağlanın</h3>
                        <p>Kayıtlar her açılışta tablodan okunur. Bu cihazda kopyası tutulmaz.</p>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ) : kayitlar.map((satir, i) => {
              const no = sekme === "Müvekkiller" ? satir.kayit : satir.kayit;
              const href = no ? `#dosyalar?${sekme === "Müvekkiller" ? "m" : "k"}=${encodeURIComponent(no)}` : "";
              return (
                <tr key={`${no ?? ""}-${i}`} className={href ? "acilir" : undefined} onClick={() => { if (href) location.hash = href.slice(1); }}>
                  {anahtar.map((k, n) => (
                    <td key={k} className={n === 0 ? "key" : undefined}>
                      {satir[k] ?? ""}
                      {n === 0 && href ? <span className="row-open">Aç</span> : null}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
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

