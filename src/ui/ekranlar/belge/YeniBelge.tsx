import { useMemo, useState, type FormEvent } from "react";
import { BELGE_GRUPLARI, sablondanTaslakIcerigi, SABLON_TURLERI, baslatmaEksigi, sablonlariSirala, turlerDosyaIcin, type KagitDosya, type Sablon, type Taslak } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import { redKodu, reddedildi } from "../../../oturum/kayitSonucu";
import { useOturumOpsiyonel } from "../../kancalar";
import { NedenSatiri } from "../../ds";
import { FormAlt, type YeniFormOz } from "../ortak/FormAlt";
import { tarihMetni } from "./BelgeSecici";
import { belgeBaglami } from "./belgeBaglami";
import { useOfisSablonlari } from "./ofisSablonlari";
import { korunanTaslakAc } from "./korunanTaslak";
import { sablonAdi } from "./sablonAdi";
import { taslakAc, taslakSablondan, taslakYaz } from "./taslakDurum";
import { TARAF_SECENEKLERI, tarafSorulur, tarafiIsle } from "./taslakTarafi";

const BOS_DOSYA: KagitDosya = { tur: "dava", kayitNo: "", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" };

/** The kind (none chosen at first) and the optional short instruction of a new draft; `yaz` opens the draft, or does nothing while something is missing. */
function useBelgeTaslagi(dosyaHam: KagitDosya | null, zaman: string, kim: string, onAc: (id: string) => void, sablonBaslangic = "", turBaslangic = "") {
  const o = useOturumOpsiyonel();
  const ofis = useOfisSablonlari();
  // a dava or icra record that does not say which side our client is: the lawyer says it here; it is kept on the file only when the box is ticked
  const [taraf, setTarafIc] = useState("");
  const [kaydet, setKaydet] = useState(false);
  const taraflar = tarafSorulur(dosyaHam) ? TARAF_SECENEKLERI[dosyaHam.tur] : null;
  const dosya = dosyaHam && taraflar ? { ...dosyaHam, sifat: taraf } : dosyaHam;
  const [turAd, setTurAd] = useState(turBaslangic);
  const [sablonId, setSablonId] = useState(sablonBaslangic);
  const [talimat, setTalimat] = useState("");
  const [serbest,setSerbest] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");
  // what the file says (the client's side, the open deadline, the last service, the office) puts the fitting kind and template first and fills the known parts of a template
  const magaza = o?.magaza ?? null;
  const baglam = useMemo(() => belgeBaglami(magaza, dosya, zaman.slice(0, 10)), [magaza, dosya, zaman]);
  const liste = turlerDosyaIcin(dosya?.tur ?? null, baglam.tur);
  const siraliSablonlar = sablonlariSirala(ofis.kullanilabilir, dosya?.tur ?? null, baglam.tur);
  // a kind chosen earlier that does not apply to the dosya now chosen counts as not chosen
  const tur = sablonId ? undefined : liste.find((t) => t.ad === turAd);
  const sablon = ofis.kullanilabilir.find((x) => x.id === sablonId);
  // an office template needs no dosya: its open parts then stay marked
  const tarafEksik = taraflar && !taraf ? "Önce müvekkilin bu dosyadaki tarafını seçin." : "";
  const eksik = tarafEksik || (sablon ? "" : sablonId && ofis.durum === "yukleniyor" ? "Şablon okunuyor…" : sablonId ? "Seçtiğiniz şablon listede yok." : baslatmaEksigi(tur, dosya !== null));
  /** The one write of the box "Dosyaya kaydet": the side goes on the file through the normal command; a refusal is said here and no draft opens. */
  async function tarafiKaydet(): Promise<boolean> {
    if (!o || !dosyaHam?.kayitNo) return true;
    setMesgul(true);
    try {
      const y = await o.islem.komut("dosyaAlanDuzenle", { komutId: o.islem.komutNo(), dosya: dosyaHam.kayitNo, alan: "sifat", deger: taraf });
      if (!reddedildi(y)) return true;
      const r = redKodu(y);
      setHata(`Müvekkilin sıfatı dosyaya kaydedilemedi${r ? `: ${hataMetni(r.kod, r.p)}` : "."} Kutunun işaretini kaldırarak taslağı yine de açabilirsiniz.`);
      return false;
    } finally {
      setMesgul(false);
    }
  }
  async function yaz() {
    if (mesgul || tarafEksik) return;
    if (!((sablon && o) || (tur && !eksik))) return;
    // no write, no waiting: the draft opens in the same press
    if (taraflar && kaydet && taraf && !(await tarafiKaydet())) return;
    // the side goes with the draft (its first history line), so reopening keeps it
    const isaretle = (t: Taslak): Taslak => { if (taraflar) taslakYaz(tarafiIsle(t, taraf)); return t; };
    if (sablon && o) {
      setMesgul(true);
      setHata("");
      if (!serbest && (sablon.tur === "docx" || sablon.tur === "udf")) {
        try {
          const taslak = await korunanTaslakAc(o.islem,sablon,sablon.tur,dosya ?? BOS_DOSYA,zaman,kim,talimat,baglam.ek);
          onAc(isaretle(taslak).id);
        } catch (e) { setHata(e instanceof Error ? e.message : "Şablon açılamadı."); }
        finally { setMesgul(false); }
        return;
      }
      const m = await o.islem.belgeMetni(sablon.id);
      setMesgul(false);
      if (!m.ok) return setHata(hataMetni(m.kod, m.p));
      if (m.deger.kisaltildi) return setHata(hataMetni("sablon_metin_kisa"));
      const taslak = taslakSablondan(dosya ?? BOS_DOSYA, sablonAdi(sablon.dosyaAdi), sablondanTaslakIcerigi(m.deger.metin, dosya ?? BOS_DOSYA, zaman, baglam.ek), zaman, kim);
      return onAc(isaretle(taslak).id);
    }
    if (!tur || eksik) return;
    const taslak = taslakAc(dosya ?? BOS_DOSYA, tur.ad as Sablon, talimat, zaman, kim);
    onAc(isaretle(taslak).id);
  }
  return {
    taraflar, taraf, setTaraf: setTarafIc, kaydet, setKaydet, tur, liste, talimat, setTalimat, serbest, setSerbest, eksik, yaz, mesgul, hata, sablon, sablonId,
    ofisSablonlari: siraliSablonlar, klasorYok: ofis.kok === null,
    setTurAd: (ad: string) => { setSablonId(""); setHata(""); setTurAd(ad); },
    setSablonId: (id: string) => { setTurAd(""); setHata(""); setSerbest(false); setSablonId(id); },
  };
}

type Taslagi = ReturnType<typeof useBelgeTaslagi>;

/** The kind of paper and the optional short instruction: the same questions on the dosya page and in the Yeni window. */
function BelgeAlanlari({ t, dosyaVar }: { t: Taslagi; dosyaVar: boolean }) {
  const [arama,setArama]=useState("");
  const eslesir=(ad:string)=>ad.toLocaleLowerCase("tr").includes(arama.trim().toLocaleLowerCase("tr"));
  return (
    <>
      {t.taraflar ? (
        <div className="field" role="group" aria-label="Müvekkil bu dosyada">
          <span className="label">Müvekkil bu dosyada</span>
          <div className="choices two">
            {t.taraflar.map((x) => (
              <button key={x} type="button" className="choice" aria-pressed={t.taraf === x} onClick={() => t.setTaraf(x)}><span className="grow"><span className="t">{x}</span></span></button>
            ))}
          </div>
          {t.taraf ? <label className="small"><input type="checkbox" checked={t.kaydet} onChange={(e) => t.setKaydet(e.target.checked)} /> Dosyaya kaydet</label> : <p className="hint">Dosyada henüz yazılı değil. Seçiminiz bu taslakta kullanılır.</p>}
        </div>
      ) : null}
      <div>
        <label className="field">Belge türü veya şablon ara<input className="input" type="search" value={arama} onChange={e=>setArama(e.target.value)} placeholder="Örn. sözleşme, rapor"/></label>
        {t.ofisSablonlari.some(x=>eslesir(x.ad)) ? (
          <div>
            <div className="small muted belge-grup">Ofis şablonları</div>
            <div className="choices two">
              {t.ofisSablonlari.filter(x=>eslesir(x.ad)).map((x) => (
                <button key={x.id} type="button" className="choice tpl" aria-pressed={t.sablonId === x.id} onClick={() => t.setSablonId(x.id)}>
                  <span className="grow"><span className="t">{sablonAdi(x.dosyaAdi)}</span>{t.sablonId === x.id ? <span className="s">{[x.tur ? SABLON_TURLERI[x.tur] : "", tarihMetni(x.degisti)].filter(Boolean).join(" · ")}</span> : null}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {BELGE_GRUPLARI.map((grup) => {
          const turler = t.liste.filter((x) => x.grup === grup && eslesir(x.ad));
          if (!turler.length) return null;
          return (
            <div key={grup}>
              <div className="small muted belge-grup">{grup}</div>
              <div className="choices two">
                {turler.map((x) => (
                  <button key={x.id} type="button" className="choice tpl" aria-pressed={t.tur?.id === x.id} onClick={() => t.setTurAd(x.ad)}>
                    <span className="grow"><span className="t">{x.ad}</span>{t.tur?.id === x.id ? <span className="s">{x.kisa}</span> : null}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {arama && ![...t.ofisSablonlari,...t.liste].some(x=>eslesir(x.ad)) && <p role="status">Bu adla eşleşen belge türü veya şablon yok.</p>}
        {t.klasorYok ? <p className="hint">Ofis şablonlarınız Şablonlar sekmesinde; klasör seçilince burada görünür</p> : null}
        {t.sablon && (t.sablon.tur === "docx" || t.sablon.tur === "udf") && <div className="field"><label htmlFor="sablon-yontem">Şablon kullanımı</label><select className="select" id="sablon-yontem" value={t.serbest ? "metin" : "asil"} onChange={e=>t.setSerbest(e.target.value === "metin")}><option value="asil">Asıl biçimi ve sabit dili koru</option><option value="metin">Metinden serbest taslak oluştur</option></select><p className="hint">{t.serbest ? "Sayfa düzeni, tablolar ve antet yeniden oluşturulmaz." : "Yalnız {{alan adı}} ile işaretli yerler değişir. Çıktı asıl şablonun dosya biçimindedir."}</p></div>}
        {t.sablon && (t.sablon.tur === "txt" || t.sablon.tur === "gdoc") && <p className="hint">Metin şablonu. Antet ve sayfa düzenini korumak için DOCX veya UDF ana nüsha kullanın.</p>}
        {t.sablon && !dosyaVar ? <p className="hint">Dosya (isteğe bağlı): üstten bir dosya seçerseniz taraflar ve konu oradan gelir; seçmezseniz o alanlar işaretli kalır.</p> : null}
        {t.hata ? <p role="alert" className="hint">{t.hata}</p> : null}
        {t.tur && !t.tur.dosyaGerekli && !dosyaVar ? <p className="hint">Dosya (isteğe bağlı): üstten bir dosya seçerseniz taraflar ve konu oradan gelir.</p> : null}
      </div>
      <div className="field">
        <label htmlFor="yeni-talimat">Kısa talimat</label>
        <textarea id="yeni-talimat" className="textarea" rows={3} value={t.talimat} onChange={(e) => t.setTalimat(e.target.value)} />
        <p className="hint">İsteğe bağlı. Boş bırakırsanız taslak dosyanın bilgileriyle başlar.</p>
      </div>
    </>
  );
}

export function YeniBelge({
  dosya,
  zaman,
  kim,
  onKapat,
  onAc,
}: {
  dosya: KagitDosya;
  zaman: string;
  kim: string;
  onKapat: () => void;
  onAc: (id: string) => void;
}) {
  const t = useBelgeTaslagi(dosya, zaman, kim, onAc);
  return (
    <div className="sheet open" role="dialog" aria-label="Yeni belge">
      <div className="sheet-h">
        <h2>Yeni belge<span className="sub">Bu dosya. İşaretlenen belge yok.</span></h2>
        <button type="button" className="btn ghost" onClick={onKapat}>Kapat</button>
      </div>
      <div className="sheet-b">
        <div className="field">
          <span className="label">Dosya</span>
          <p>{dosya.kayitNo}{dosya.konu ? ` · ${dosya.konu}` : ""}</p>
        </div>
        <BelgeAlanlari t={t} dosyaVar />
      </div>
      <div className="sheet-f">
        <NedenSatiri neden={t.eksik} />
        <span className="grow" />
        <button type="button" className="btn" onClick={onKapat}>Vazgeç</button>
        <button type="button" className="btn primary" disabled={t.eksik !== "" || t.mesgul} onClick={() => void t.yaz()}>Taslağı aç</button>
      </div>
    </div>
  );
}

/** "Yeni belge" in the Yeni window: the same questions; the draft opens on the dosya page (or the Belgeler list when no dosya was chosen). */
export function YeniBelgeFormu({ dosya, zaman, kim, sablon, tur: turAdi, onAc, onBitti, onKapat }: { dosya: KagitDosya | null; zaman: string; kim: string; /** The office template to start from, when "Bununla yaz" opened this. */ sablon?: string; /** The kind of paper chosen to begin with (the file's primary button named it). */ tur?: string; onAc: (id: string, dosyaNo: string) => void } & Pick<YeniFormOz, "onBitti" | "onKapat">) {
  const t = useBelgeTaslagi(dosya, zaman, kim, (id) => {
    onAc(id, dosya?.kayitNo ?? "");
    onBitti({ etkinlik: null, bekliyor: false });
  }, sablon, turAdi ?? "");
  function gonder(e: FormEvent) {
    e.preventDefault();
    void t.yaz();
  }
  return (
    <form onSubmit={gonder} aria-label="Yeni belge">
      <BelgeAlanlari t={t} dosyaVar={dosya !== null} />
      <FormAlt dugme="Taslağı başlat" mesgul={t.mesgul} devre={t.eksik !== ""} ipucu={t.eksik} onKapat={onKapat} />
    </form>
  );
}
