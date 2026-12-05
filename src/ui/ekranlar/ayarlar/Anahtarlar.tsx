import { useEffect, useId, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import type { AnahtarDurumu, AnahtarOzeti } from "../../../oturum/oturum";
import { FormAlani, FormIzgara, Kapsul, ListeKarti, ListeSatiri, Pencere, PencereAlt } from "../../ds";
import { useOturum } from "../../kancalar";
import { AcilirMenu, MenuAyirac, MenuOgesi } from "../ortak/AcilirMenu";
import { rolGorunenAdi, sunulanRoller } from "../../../oturum/asistanModeller";
import { anahtarSagligi, hizmetRolleri, saglikMetni } from "./anahtarSaglik";
import { AnahtarYenile } from "./AnahtarYenile";
import { ModelEkleme } from "./ModelEkleme";
import { ModelSecici } from "./ModelSecici";

type Kapsam = "kendi" | "ofis";
type Sonuc = { durum: "deneniyor" | "iyi" | "kotu" | "denenemedi"; metin: string };
const BOS_FORM = { anahtar: "", ad: "", saglayici: "", taban: "", model: "" };

/**
 * The model keys: the person's own and the office's (owners manage those), kept at the host. A key is typed once, in a
 * window, and never shown again: a row knows only the provider, the name given, the last four characters and the day it
 * was added. Several keys may stand side by side; each is tried and removed on its own row.
 */
export function Anahtarlar() {
  const oturum = useOturum();
  const [durum, setDurum] = useState<AnahtarDurumu | null>(null);
  const [ileti, setIleti] = useState("");
  const [tazele, setTazele] = useState(0);
  const [ekle, setEkle] = useState<Kapsam | null>(null);
  // after a new office key: its models, in the same flow
  const [modeller, setModeller] = useState<string | null>(null);
  const [form, setForm] = useState(BOS_FORM);
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [onay, setOnay] = useState("");
  // the explicit "Kısa bir soruyla dene": the row that is asked to confirm that one real request is sent
  const [kisaOnay, setKisaOnay] = useState("");
  // an address with no model list: the window then also asks for a model name
  const [modelGerek, setModelGerek] = useState(false);
  const [yenilenen, setYenilenen] = useState<{ kapsam: Kapsam; o: AnahtarOzeti } | null>(null);
  const [sonuc, setSonuc] = useState<Record<string, Sonuc>>({});
  const kimlik = useId();

  async function yukle() {
    const s = await oturum.islem.anahtarDurumu();
    if (s.ok) setDurum(s.deger);
    else setIleti(hataMetni(s.kod, s.p));
  }
  useEffect(() => {
    void yukle();
    // read once when the panel opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const parametre = (p?: Record<string, string>) => ({ azami: String(durum?.azami ?? ""), ...p });
  const ref = (kapsam: Kapsam, o: AnahtarOzeti) => `${kapsam}:${o.id}`;

  function ac(kapsam: Kapsam) {
    setForm(BOS_FORM);
    setHata("");
    setModelGerek(false);
    setEkle(kapsam);
  }

  async function kaydet() {
    if (!ekle || !form.anahtar.trim() || mesgul) return;
    setMesgul(true);
    setHata("");
    const s = await oturum.islem.anahtarKoy(form.anahtar, ekle, { ...(form.ad.trim() ? { ad: form.ad.trim() } : {}), ...(form.saglayici ? { saglayici: form.saglayici } : {}), ...(form.saglayici === "diger" && form.taban.trim() ? { taban: form.taban.trim() } : {}), ...(form.saglayici === "diger" && modelGerek && form.model.trim() ? { model: form.model.trim() } : {}) });
    setMesgul(false);
    // a refusal keeps what was typed, the key included, so it can be corrected
    if (!s.ok) {
      if (s.kod === "model_gerek") setModelGerek(true);
      setHata(hataMetni(s.kod, parametre(s.p)));
      return;
    }
    // saved: the key leaves this page's memory with the window
    setForm(BOS_FORM);
    setEkle(null);
    const b = s.deger?.bulgu;
    setIleti(
      s.deger?.saglayici === "tavily" ? "Tavily anahtarı eklendi. Asistan’da “Web’de ara” açıkken arama yalnız bununla yapılır; yanıtı seçtiğiniz model yazar."
      : b?.durum === "bulundu" ? `Anahtar eklendi; ${b.modelSayisi ?? 0} model bulundu. Hepsi “Ücretli” başlar, ücretsiz olanları siz işaretlersiniz. Bir daha gösterilmez.`
      : b?.durum === "liste_yok" ? "Anahtar eklendi. Bu adreste model listesi yok; yazdığınız model kaydedildi. Anahtar henüz denenmedi: ⋯ menüsünden “Kısa bir soruyla dene” ile deneyebilirsiniz."
      : s.deger?.denemeYok ? "Anahtar eklendi. Bu sağlayıcı anahtarı soru göndermeden denemeye izin vermiyor: henüz denenmedi. ⋯ menüsünden “Kısa bir soruyla dene” ile deneyebilirsiniz."
      : "Anahtar eklendi. Bir daha gösterilmez. ⋯ menüsünden “Dene” ile deneyin.",
    );
    setModelGerek(false);
    if (ekle === "ofis" && s.deger?.id && s.deger.saglayici !== "tavily") setModeller(`ofis:${s.deger.id}`);
    await yukle();
    setTazele((n) => n + 1);
  }

  async function kaldir(kapsam: Kapsam, o: Pick<AnahtarOzeti, "id">) {
    if (mesgul) return;
    setMesgul(true);
    setOnay("");
    const s = await oturum.islem.anahtarSil(kapsam, o.id || undefined);
    setMesgul(false);
    setIleti(s.ok ? "Kaldırıldı." : `Kaldırılmadı. ${hataMetni(s.kod, parametre(s.p))}`);
    await yukle();
    setTazele((n) => n + 1);
  }

  async function dene(kapsam: Kapsam, o: AnahtarOzeti, kisa = false) {
    const r = ref(kapsam, o);
    if (sonuc[r]?.durum === "deneniyor") return;
    setSonuc((x) => ({ ...x, [r]: { durum: "deneniyor", metin: "Deneniyor…" } }));
    // this key only, and only with the provider's free list call: "Dene" never sends a question to a (maybe paid) model
    // "Kısa bir soruyla dene" is the person's explicit click: ONE real request of at most 5 tokens
    const s = await oturum.islem.anahtarDene(kisa ? { anahtar: r, kisa: true } : { anahtar: r, ucretsiz: true });
    setSonuc((x) => ({ ...x, [r]: !s.ok ? { durum: "kotu", metin: hataMetni(s.kod, parametre(s.p)) } : s.deger.denenemedi ? { durum: "denenemedi", metin: "Bu sağlayıcı anahtarı soru göndermeden denemeye izin vermiyor, bu yüzden henüz denenmedi. Anahtar ilk gerçek soruda anlaşılır; kabul edilmezse burada görünür." } : { durum: "iyi", metin: "Çalışıyor" } }));
  }

  const rolleri = sunulanRoller(oturum.magaza);
  const adi = (id: string) => durum?.saglayicilar.find((x) => x.id === id)?.ad ?? id;
  const satir = (kapsam: Kapsam, o: AnahtarOzeti, yonet: boolean) => {
    const r = ref(kapsam, o);
    const s = sonuc[r];
    const ad = o.ad || adi(o.saglayici);
    // what the relay last learned about an office key, and the roles that lean on it
    const saglik = kapsam === "ofis" ? saglikMetni(anahtarSagligi(o)) : null;
    const hizmet = kapsam === "ofis" ? hizmetRolleri(o, rolleri).map((x) => rolGorunenAdi(x.ad)) : [];
    const ton = s ? (s.durum === "iyi" ? "yaprak" : s.durum === "kotu" ? "kiremit" : "tas") : (saglik?.ton ?? "tas");
    const sonucAd = s ? (s.durum === "iyi" ? "Çalışıyor" : s.durum === "kotu" ? "Hata" : s.durum === "denenemedi" ? "Henüz denenmedi" : "Deneniyor…") : "";
    const zaman = saglik?.zaman ? `Son deneme ${saglik.zaman}` : "";
    // the line says "provider · the roles it serves" (or "only mine"); the time of the last try goes under it when there is one
    const altSatir = zaman;
    return (
      <ListeSatiri
        key={r}
        ton={ton}
        baslik={ad}
        alt={[adi(o.saglayici), kapsam === "ofis" ? (hizmet.length ? hizmet.join(", ") : "Ofis") : "yalnız bende"].join(" · ")}
        sag={s ? <Kapsul ton={ton}>{sonucAd}</Kapsul> : saglik ? <Kapsul ton={saglik.ton}>{saglik.ad}</Kapsul> : undefined}
        ek={kisaOnay === r ? <p role="status" className="small an-sonuc">Bu, sağlayıcıya gerçek bir istek gönderir (en çok 5 sözcüklük cevap); sağlayıcı ücret alabilir. Gönderilsin mi?</p> : s?.durum === "kotu" || s?.durum === "denenemedi" ? <p role="status" className="small an-sonuc">{s.metin}</p> : altSatir ? <p className="small muted an-sonuc">{altSatir}</p> : undefined}
        eylemler={
          !yonet ? undefined : kisaOnay === r ? (
            <>
              <button type="button" className="btn sm" onClick={() => { setKisaOnay(""); void dene(kapsam, o, true); }}>Gönder</button>
              <button type="button" className="btn sm ghost" onClick={() => setKisaOnay("")}>Vazgeç</button>
            </>
          ) : onay === r ? (
            <>
              <span className="small">Kaldırılsın mı?</span>
              <button type="button" className="btn sm" disabled={mesgul} onClick={() => void kaldir(kapsam, o)}>Evet</button>
              <button type="button" className="btn sm ghost" onClick={() => setOnay("")}>Vazgeç</button>
            </>
          ) : (
            <AcilirMenu etiket="İşlemler" ikon="more" ad={`${ad} işlemleri`} sinif="btn ghost sm">
              {(kapat) => (
                <>
                  <MenuOgesi ikon="onay" devre={s?.durum === "deneniyor"} onClick={() => { kapat(); void dene(kapsam, o); }}>Dene</MenuOgesi>
                  {o.denemeYok ? <MenuOgesi ikon="onay" devre={s?.durum === "deneniyor"} onClick={() => { kapat(); setKisaOnay(r); }}>Kısa bir soruyla dene</MenuOgesi> : null}
                  {o.id ? <MenuOgesi ikon="yenile" onClick={() => { kapat(); setYenilenen({ kapsam, o }); }}>Anahtarı yenile</MenuOgesi> : null}
                  <MenuAyirac />
                  <MenuOgesi ikon="kapat" tehlikeli onClick={() => { kapat(); setOnay(r); }}>Kaldır</MenuOgesi>
                </>
              )}
            </AcilirMenu>
          )
        }
      />
    );
  };

  /** The search-only key of an owner: it only searches, so its row has nothing to try and no model. */
  const aramaSatiri = (a: { kapsam: Kapsam; son4: string }, yonet: boolean) => {
    const r = `${a.kapsam}:tavily`;
    return (
      <ListeSatiri
        key={r}
        ton="tas"
        baslik="Tavily (web araması)"
        alt={`yalnız arama · ${a.kapsam === "ofis" ? "Ofis" : "yalnız bende"}`}
        eylemler={
          !yonet ? undefined : onay === r ? (
            <>
              <span className="small">Kaldırılsın mı?</span>
              <button type="button" className="btn sm" disabled={mesgul} onClick={() => void kaldir(a.kapsam, { id: "tavily" })}>Evet</button>
              <button type="button" className="btn sm ghost" onClick={() => setOnay("")}>Vazgeç</button>
            </>
          ) : (
            <AcilirMenu etiket="İşlemler" ikon="more" ad="Tavily işlemleri" sinif="btn ghost sm">
              {(kapat) => <MenuOgesi ikon="kapat" tehlikeli onClick={() => { kapat(); setOnay(r); }}>Kaldır</MenuOgesi>}
            </AcilirMenu>
          )
        }
      />
    );
  };
  const aramalar = durum?.arama ?? [];
  const tavilyFormu = form.saglayici === "tavily" || form.anahtar.trim().startsWith("tvly-");

  const kendi = durum?.kendiListe ?? [];
  const ofis = durum?.ofisListe ?? [];
  const yonetici = durum?.yonetici === true;
  return (
    <>
      <ListeKarti
        sinif="an-karti"
        baslik="Anahtarlar"
        etiket="Anahtarlar"
        {...(ileti ? {} : { son: yonetici ? "Anahtar bir kez yazılır, sonra kimse göremez." : "Anahtar bir kez yazılır, sonra kimse göremez; ofis anahtarlarını yönetici ekler." })}
        bilgi={
          <>
            <button type="button" className="btn tint" onClick={() => ac("kendi")}>Anahtar ekle</button>
          </>
        }
      >
        {durum?.kasaOkunamadi ? (
          <ListeSatiri ton="kiremit" baslik="Anahtarlar okunamadı" alt="Kayıtlı anahtarlar duruyor. Biraz sonra yeniden açın." />
        ) : kendi.length + ofis.length === 0 ? <ListeSatiri ton="tas" baslik={aramalar.length ? "Henüz model anahtarı yok" : "Henüz anahtar yok"} alt="Asistan soru göndermez." /> : null}
        {kendi.map((o) => satir("kendi", o, true))}
        {ofis.map((o) => satir("ofis", o, yonetici))}
        {aramalar.map((a) => aramaSatiri(a, a.kapsam === "kendi" || yonetici))}
      </ListeKarti>
      {ileti ? <p role="status" className="small muted ay-not">{ileti}</p> : null}
      {/* the sentence after adding already says the key is never shown again: it is not said twice */}
      <ModelSecici tazele={tazele} ofisAdlandirma={yonetici} />
      {yenilenen ? <AnahtarYenile kapsam={yenilenen.kapsam} anahtar={yenilenen.o} ad={yenilenen.o.ad || adi(yenilenen.o.saglayici)} onKapat={() => setYenilenen(null)} onYenilendi={async () => { setYenilenen(null); setIleti("Anahtar yenilendi. Ad, sağlayıcı ve roller aynı kaldı; anahtar bir daha gösterilmez."); await yukle(); setTazele((n) => n + 1); }} /> : null}
      {modeller ? <ModelEkleme anahtar={modeller} onKapat={() => { setModeller(null); setTazele((n) => n + 1); }} /> : null}
      {ekle ? (
        <Pencere baslik="Anahtar ekle" onKapat={() => { setEkle(null); setForm(BOS_FORM); }} disKapatir={false} boyut="S" alt={<PencereAlt onVazgec={() => { setEkle(null); setForm(BOS_FORM); }} eylem="Kaydet" form={`${kimlik}-f`} calisiyor={mesgul} devreDisi={!form.anahtar.trim()} />}>
          <form id={`${kimlik}-f`} className="an-form" onSubmit={(e) => { e.preventDefault(); void kaydet(); }}>
            <FormIzgara>
              {yonetici ? (
                <FormAlani etiket="Kimin anahtarı?">
                  <div className="seg" role="group" aria-label="Kimin anahtarı?">
                    <button type="button" aria-pressed={ekle === "kendi"} onClick={() => setEkle("kendi")}>Benim</button>
                    <button type="button" aria-pressed={ekle === "ofis"} onClick={() => setEkle("ofis")}>Ofisin</button>
                  </div>
                </FormAlani>
              ) : null}
              <FormAlani etiket="Anahtar" htmlFor={`${kimlik}-a`}>
                <input id={`${kimlik}-a`} className="input" type="password" autoComplete="off" value={form.anahtar} onChange={(e) => setForm({ ...form, anahtar: e.target.value })} />
              </FormAlani>
              <FormAlani etiket="Ad" htmlFor={`${kimlik}-d`}>
                <input id={`${kimlik}-d`} className="input" placeholder="ör. NVIDIA (ofis)" value={form.ad} onChange={(e) => setForm({ ...form, ad: e.target.value })} />
              </FormAlani>
              <FormAlani etiket="Sağlayıcı" htmlFor={`${kimlik}-s`} {...(tavilyFormu ? { yardim: "Tavily yalnız web araması yapar; yanıtı seçtiğiniz model yazar. Adres gerekmez." } : {})}>
                <select id={`${kimlik}-s`} className="select" value={form.saglayici} onChange={(e) => setForm({ ...form, saglayici: e.target.value })}>
                  <option value="">Otomatik tanı</option>
                  <option value="tavily">Tavily (web araması)</option>
                  {(durum?.saglayicilar ?? []).filter((x) => x.id !== "diger" || yonetici).map((x) => <option key={x.id} value={x.id}>{x.ad}</option>)}
                </select>
              </FormAlani>
              {form.saglayici === "diger" ? (
                <FormAlani etiket="Sağlayıcı adresi" htmlFor={`${kimlik}-t`} yardim="Sağlayıcının belgesindeki API adresini olduğu gibi yapıştırın; sondaki / ya da /chat/completions gibi parçalar kendiliğinden ayıklanır. Adresin ne tür bir servis olduğu soru gönderilmeden bulunur.">
                  <input id={`${kimlik}-t`} className="input" placeholder="https://…/v1" value={form.taban} onChange={(e) => setForm({ ...form, taban: e.target.value })} />
                </FormAlani>
              ) : null}
              {form.saglayici === "diger" && modelGerek ? (
                <FormAlani etiket="Model adı" htmlFor={`${kimlik}-m`}>
                  <input id={`${kimlik}-m`} className="input" placeholder="sağlayıcının belgesindeki model adı" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
                </FormAlani>
              ) : null}
            </FormIzgara>
            {hata ? <p role="alert" className="small an-hata">{hata}</p> : null}
          </form>
        </Pencere>
      ) : null}
    </>
  );
}
