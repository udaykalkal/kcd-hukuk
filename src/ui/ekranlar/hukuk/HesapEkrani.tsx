import { useMemo, useState, type ReactNode } from "react";
import { hesapTanimi, type HesapTanimi } from "../../../alan/hesap/sorguKatalog";
import { bugun as bugunIsoYap } from "../../../cekirdek/tarih";
import { alindi, kaydedildi } from "../../../oturum/kayitSonucu";
import { hesapModulu } from "../../../servis/hesapModul";
import { giydirilmisAlani, hesapBasligi, hesapNotu, hesapOkumaciHazirla, hesapSonucu, type HesapSonucu } from "../../../servis/hesapSonuc";
import { BasHarfler, FormKarti, FormSatiri, Kutucuk, tintOf, useToast } from "../../ds";
import type { IkonAd } from "../../app/Ikon";
import { HesapCetveli, type CetvelEylemi } from "../../ds/HesapCetveli";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { DosyaDegistir, DosyayaKaydet } from "./DosyayaKaydet";
import { adresteDosya, useDosyaBaglami } from "./dosyaGirdisi";
import { AlanSatiri, GiydirilmisEkleme, ListeBolumu, type Alan, type ListeTanimi } from "./HesapAlanlari";
import { HesapAsistani, type HesapIsi } from "./HesapAsistani";
import { HesapBaglamiSeridi, HesapGeriBaglantisi } from "./HesapBaglamiSeridi";
import { HesapGirdileri } from "./HesapGirdileri";
import { HesapRaporuPenceresi } from "./HesapRaporu";
import { baslangicDegeri, donemMetni, motorDegerleri, tabloBasligi, tabloGoruntuleri } from "./hesapForm";
import { hesapAktarOku, hesapAktarSil } from "./kayitliHesap";
import { useKuralNotu } from "./KuralIncelemeleri";
import { OnayIsareti } from "./OnayIsareti";
import { BekleyenOranUyarisi } from "./oranOzeti";
import { SenaryoMenusu } from "./SenaryoMenusu";
import { TabloYanEditor } from "./TabloYanEditor";
import { hesapTuru } from "./hesapDonemiUi";

/** One scenario: what was typed, the list rows, and where each value came from (a file cell): the sources belong to the scenario. */
type Girdi = { ui: Record<string, string>; listeler: Record<string, string[][]>; kaynaklar: Record<string, string> };
const ALAN_IKONU: Record<string, IkonAd> = { "Usul ve genel": "file", "İcra ve iflas": "coins", "İş hukuku": "scale", Ceza: "ceza", "Aile ve miras": "users", "Kira ve taşınmaz": "building", Tazminat: "hesap", Ticaret: "table", "Vergi ve idare": "receipt" };
const BORDRO = new Set(["bruttennete", "nettenbrute"]);

/** The list definitions of a module form (a package that carries the icra list takes the icra form's). */
function listeTanimlari(id: string): ListeTanimi[] {
  return [...(hesapModulu(id)?.listeler ?? hesapModulu("icra-dosya")?.listeler ?? [])] as ListeTanimi[];
}

function secimEtiketi(a: Alan, v: string): string {
  return a.secenekler?.find((s) => s.deger === v)?.etiket ?? v;
}

/** The calculation, the same for the open scenario and for the second one. */
function hesapla(h: HesapTanimi, g: Girdi, magaza: ReturnType<typeof useOturum>["magaza"], gun: string) {
  const modulOnay = new Set((hesapModulu(h.id)?.alanlar ?? []).filter((a) => a.tur === "onay").map((a) => a.ad));
  const alanlar = motorDegerleri(h, g.ui, modulOnay, new Set(listeTanimlari(h.id).map((l) => l.ad)));
  if (BORDRO.has(h.id)) alanlar.bordroYili = (g.ui.bordroYili ?? "").trim() || gun.slice(0, 4);
  const listeler = Object.fromEntries(Object.entries(g.listeler).map(([ad, s]) => [ad, s.filter((r) => r.some((x) => x.trim() !== ""))]));
  const sonuc = hesapSonucu(h.id, { alanlar, listeler }, hesapOkumaciHazirla(magaza, gun), gun);
  const gorunurG: Record<string, string> = h.ekran === "MOD" ? alanlar : { ...Object.fromEntries(h.alanlar.map((a) => [a.ad, baslangicDegeri(a)])), ...g.ui };
  return { sonuc, alanlar, gorunen: h.alanlar.filter((a) => !a.gorunur || a.gorunur(gorunurG)) };
}

/**
 * THE calculator page: one for all 74 calculators and the three packages. The form comes from the catalogue, the answer from
 * `hesapSonucu`, and every answer is drawn by the one ledger (`HesapCetveli`). Opened from a file it carries the file's facts.
 */
export function HesapEkrani({ id, onTablolar, simdi, onGeri }: { id: string; onTablolar: () => void; simdi: Date; onGeri: () => void }): ReactNode {
  const h = hesapTanimi(id);
  if (!h) return null;
  return <Sayfa key={id} h={h} onTablolar={onTablolar} simdi={simdi} onGeri={onGeri} />;
}

function Sayfa({ h, onTablolar, simdi, onGeri }: { h: HesapTanimi; onTablolar: () => void; simdi: Date; onGeri: () => void }): ReactNode {
  const o = useOturum();
  const komut = useKomut();
  const bildir = useToast();
  const [dosyaNo, setDosyaNo] = useState(() => adresteDosya(location.hash));
  const [dosyaSecici, setDosyaSecici] = useState(false);
  const dosyadan = useDosyaBaglami(h.id, dosyaNo);
  const gun = bugunIsoYap(simdi);
  const [aktar] = useState(() => hesapAktarOku(h.id));
  useMemo(() => { if (aktar) hesapAktarSil(); }, [aktar]);
  const [A, setA] = useState<Girdi>(() => ({ ui: Object.fromEntries(Object.entries(aktar?.girdi ?? dosyadan.alanlar).map(([k, v]) => [k, v === "1" && h.alanlar.find((x) => x.ad === k)?.tur === "evet" ? "evet" : v])), listeler: structuredClone(aktar?.listeler ?? {}), kaynaklar: aktar ? {} : { ...dosyadan.kaynaklar } }));
  const [B, setB] = useState<Girdi | null>(null);
  const [etkin, setEtkin] = useState<"A" | "B">("A");
  const [dokunuldu, setDokunuldu] = useState(() => aktar !== null || Object.keys(dosyadan.alanlar).length > 0);
  const [eylemHedefi, setEylemHedefi] = useState<HTMLElement | null>(null);
  const [kayitAcik, setKayitAcik] = useState(false);
  const [raporAcik, setRaporAcik] = useState(false);
  const yonetici = useYonetici();
  const [duzenle, setDuzenle] = useState<string | null>(null);
  const [, setSurum] = useState(0); // a saved row of the table editor asks for a fresh calculation
  const kuralNotu = useKuralNotu(h.grup);
  const listeler = useMemo(() => listeTanimlari(h.id), [h.id]);
  const aktif = etkin === "B" && B ? B : A;
  const kaynaklar = aktif.kaynaklar;
  const setAktif = (f: (g: Girdi) => Girdi) => (etkin === "B" && B ? setB(f(B)) : setA(f(A)));

  const a = hesapla(h, A, o.magaza, gun);
  const b = B ? hesapla(h, B, o.magaza, gun) : null;
  const goster = etkin === "B" && b ? b : a;
  const sonuc = goster.sonuc;

  function yaz(ad: string, v: string) {
    setDokunuldu(true);
    setAktif((g) => ({ ...g, ui: { ...g.ui, [ad]: v }, kaynaklar: Object.fromEntries(Object.entries(g.kaynaklar).filter(([x]) => x !== ad)) }));
  }
  const uygula = (ad: string, v: string, kaynak: string) => {
    const alan = h.alanlar.find((x) => x.ad === ad);
    const yeni = alan?.tur === "evet" && v === "1" ? "evet" : v;
    setDokunuldu(true);
    setAktif((g) => ({ ...g, ui: { ...g.ui, [ad]: yeni }, kaynaklar: { ...Object.fromEntries(Object.entries(g.kaynaklar).filter(([x]) => x !== ad)), [ad]: kaynak } }));
  };

  const girdiler = goster.gorunen.flatMap((x) => {
    const v = (aktif.ui[x.ad] ?? baslangicDegeri(x)).trim();
    return v && x.tur !== "liste" ? [{ ad: x.etiket, deger: x.tur === "evet" ? (v === "evet" ? "Evet" : "Hayır") : secimEtiketi(x, v) }] : [];
  });
  const kaynakMetni = goster.gorunen.flatMap((x) => (kaynaklar[x.ad] ? [`Kaynak · ${kaynaklar[x.ad]}`] : []));
  /** The note of the open scenario: the typed fields, the list rows and (payroll) the year it was calculated for. */
  function notYap(s: HesapSonucu, blok: boolean) {
    const noteGirdi = Object.fromEntries(goster.gorunen.flatMap((x) => { const v = (aktif.ui[x.ad] ?? baslangicDegeri(x)).trim(); return v ? [[x.ad, v]] : []; }));
    return hesapNotu(h, noteGirdi, s, { listeler: aktif.listeler, ...(BORDRO.has(h.id) ? { bordroYili: goster.alanlar.bordroYili ?? gun.slice(0, 4) } : {}) }, blok);
  }
  /** `blok`: the saved note also carries the machine line; the paragraph a lawyer copies does not. */
  function metinYap(s: HesapSonucu, blok = false): string {
    const not = notYap(s, blok);
    const tablolar = [...new Map(s.okumalar.map((r) => [r.tablo, r])).values()].map((r) => `Resmî tablo · ${tabloBasligi(r.tablo)}: ${donemMetni(r)}${r.bas.startsWith("0001") ? "" : " dönemi"}`);
    return [not.metin, ...tablolar, ...kaynakMetni, ...(kuralNotu ? [kuralNotu] : [])].join("\n");
  }
  const yazabilir = o.magaza !== null && o.profil !== null;
  const metin = sonuc.ok ? metinYap(sonuc) : "";
  const kayitMetni = sonuc.ok ? metinYap(sonuc, true) : "";

  async function kopyala() {
    try {
      await navigator.clipboard.writeText(metin);
      bildir({ metin: "Paragraf kopyalandı.", tur: "tamam" });
    } catch {
      bildir({ metin: "Kopyalanamadı. Metni seçip kopyalayın.", tur: "hata" });
    }
  }
  const eylemler: CetvelEylemi[] = [
    { anahtar: "kopyala", ad: "Paragraf olarak kopyala", onClick: () => void kopyala() },
    { anahtar: "yazdir", ad: "Yazdır" },
    ...(yazabilir ? [{ anahtar: "rapor", ad: "Hesap raporu oluştur", onClick: () => setRaporAcik(true) }, { anahtar: "kaydet", ad: "Dosyaya kaydet", ana: true, onClick: () => setKayitAcik(true) }] : []),
  ];

  const hatalar: Record<string, string> = !sonuc.ok && sonuc.alan ? { [sonuc.alan]: sonuc.metin } : {};
  const defter = sonuc.ok ? sonuc : { ...sonuc, metin: sonuc.alan ? "" : dokunuldu || sonuc.eksikTablo ? sonuc.metin : "" };
  const okumalar = sonuc.ok ? sonuc.okumalar : [];
  const tablolar = [...new Map(okumalar.map((r) => [r.tablo, r])).values()];
  const giy = giydirilmisAlani(h.id);
  const okunmayan = h.tablolar.filter((ad) => !tablolar.some((r) => r.tablo === ad));
  const gor = tabloGoruntuleri(h, aktif.ui, hesapOkumaciHazirla(o.magaza, gun), gun);
  const gorunenAlanlar = goster.gorunen.filter((x) => x.tur !== "liste" || !listeler.some((l) => l.ad === x.ad));
  const tabloda = (x: (typeof gorunenAlanlar)[number]) => x.tur !== "evet" && x.tur !== "liste" && x.tablo !== undefined;
  const duzAlanlar = gorunenAlanlar.filter((x) => !tabloda(x));
  const tabloAlanlar = gorunenAlanlar.filter(tabloda);
  const alanSatiri = (x: (typeof gorunenAlanlar)[number]) => (
    <AlanSatiri
      key={x.ad}
      h={h.id}
      a={x}
      deger={aktif.ui[x.ad] ?? (x.tablo ? "" : baslangicDegeri(x))}
      yaz={(v) => yaz(x.ad, v)}
      kaynak={kaynaklar[x.ad]}
      okuma={gor[x.ad]}
      simdi={simdi}
      hata={hatalar[x.ad]}
      ek={giy === x.ad ? <GiydirilmisEkleme yaz={(v) => yaz(x.ad, v)} /> : undefined}
    />
  );
  // the program waits for an official table (not entered, or a field it feeds is empty)
  const tabloBekliyor = (!sonuc.ok && Boolean(sonuc.eksikTablo || (h.paket && /girilmedi/.test(sonuc.metin)))) || goster.gorunen.some((x) => x.tablo && !x.istege && gor[x.ad] === null && !(aktif.ui[x.ad] ?? "").trim());
  // the Asistan has nothing to say about a blank form: something must have been typed or taken from a file
  const yazildi = dokunuldu && (Object.values(aktif.ui).some((v) => v.trim() !== "") || Object.values(aktif.listeler).some((s) => s.some((r) => r.some((x) => x.trim() !== ""))));
  const asistanIsi: HesapIsi | null = !yazildi ? null : sonuc.ok ? "denetle" : tabloBekliyor && !sonuc.bekle ? "tahmin" : null;
  const listeSatirlari = listeler.flatMap((l) => (aktif.listeler[l.ad] ?? []).filter((r) => r.some((x) => x.trim() !== "")).map((r) => `${l.ad}: ${r.join(" | ")}`));
  const dokum = [...girdiler.map((g) => `${g.ad} = ${g.deger}`), ...listeSatirlari, ...(sonuc.ok ? ["", metin] : ["", `Programın söylediği: ${sonuc.metin}`])].join("\n");
  const cetvel = (
    <HesapCetveli
      sonuc={defter}
      ad={etkin}
      {...(b && a.sonuc.ok && b.sonuc.ok ? { karsi: { ad: etkin === "A" ? "B" : "A", sonuc: etkin === "A" ? b.sonuc : a.sonuc } } : {})}
      eylemler={eylemler}
      eylemHedefi={eylemHedefi}
      yazdir={{ baslik: hesapBasligi(h.ad), girdiler, simdi }}
    />
  );

  return (
    <section className="hk-sayfa" aria-label={h.ad}>
      <header className="hk-ust">
        <HesapGeriBaglantisi dosyaNo={dosyaNo} onGeri={onGeri} />
        <div className="hk-ust-kafa">
          <div className="hk-ust-metin">
            <p className="hk-ust-alan"><Kutucuk ikon={ALAN_IKONU[h.grup] ?? "hesap"} ton="blue" boyut="sm" />{h.paket ? "Paket" : h.grup}</p>
            <div className="hg-baslik">
              <h1 className="hk-baslik">{h.ad}</h1>
              <OnayIsareti id={h.id} baslik="Ofis, çalışılmış bir örnekle doğrulayana kadar bu işaret kalır" />
            </div>
          </div>
          <div className="hk-ust-eylem">
            {!B ? <SenaryoMenusu onBaslat={() => { setB(structuredClone(A)); setEtkin("B"); }} /> : null}
            <span ref={setEylemHedefi} className="hk-eylem-yeri" />
          </div>
        </div>
        {dosyadan.dosya ? (
          <p className="hk-dosya-satir"><BasHarfler ad={dosyadan.dosya.ad || dosyadan.dosya.no} ton={tintOf(dosyadan.dosya.no)} boyut="sm" /><span>{dosyadan.dosya.ad ? `${dosyadan.dosya.ad} · ${dosyadan.dosya.no}` : dosyadan.dosya.no}</span><button type="button" className="btn link" onClick={() => setDosyaSecici(true)}>Dosyayı değiştir</button></p>
        ) : null}
      </header>
      {B ? (
        <div className="hk-kiyas-ust" role="group" aria-label="Düzenlenecek senaryo">
          <div className="seg">{(["A", "B"] as const).map((x) => <button type="button" key={x} aria-pressed={x === etkin} onClick={() => setEtkin(x)}>{x} senaryosu</button>)}</div>
          <button type="button" className="btn ghost sm" onClick={() => { setEtkin("A"); setB(null); }}>Tek hesaba dön</button>
        </div>
      ) : null}
      {aktar?.eskiSonuc ? (
        aktar.eksik ? (
          <p className="small hk-eski-sonuc" role="status">Kayıtlı hesapta sonuç: {aktar.eskiSonuc}. Bu kayıtta liste girişleri (tahsilat, ödeme gibi) saklanmamış; aşağıdaki sonuç bu girişler olmadan hesaplandı, kayıtla karşılaştırmayın. Girişleri yeniden yazın.</p>
        ) : <p className="small hk-eski-sonuc" role="status">Kayıtlı hesapta sonuç: {aktar.eskiSonuc}. Aşağıdaki sonuç bugünkü tablolarla hesaplandı; kayıt değişmedi.</p>
      ) : null}
      <HesapBaglamiSeridi
        baglam={dosyadan}
        alanlar={h.alanlar}
        listeler={listeler.map((l) => ({ ad: l.ad, sutunlar: l.sutunlar }))}
        uygula={uygula}
        satirEkle={(ad, satirlar) => setAktif((g) => ({ ...g, listeler: { ...g.listeler, [ad]: [...(g.listeler[ad] ?? []).filter((r) => r.some((x) => x !== "")), ...satirlar] } }))}
      />
      {tablolar.length > 0 ? (
        <div className="hk-tablolar" role="group" aria-label="Kullanılan tablolar">
          {tablolar.map((r) => (
            <p key={r.tablo} className="hk-tablo small muted">
              {tabloBasligi(r.tablo)} · {donemMetni(r)}{r.bas.startsWith("0001") ? "" : " dönemi"}
              {yonetici ? <> · <button type="button" className="btn link" onClick={() => setDuzenle(r.tablo)}>Tabloyu düzelt</button></> : null}
            </p>
          ))}
        </div>
      ) : null}
      {duzenle ? <TabloYanEditor tablo={duzenle} gun={gun} acik onKapat={() => setDuzenle(null)} onKaydedildi={() => setSurum((n) => n + 1)} /> : null}
      {tabloBekliyor ? (
        <p className="hk-tablo hk-tablo-eksik small" role="status">
          Bu hesap bir resmî tabloyu bekliyor{okunmayan.length ? ": " : ". "}
          {okunmayan.map((ad, i) => <span key={ad}>{i > 0 ? ", " : ""}{yonetici ? <button type="button" className="btn link" onClick={() => setDuzenle(ad)}>{tabloBasligi(ad)}</button> : tabloBasligi(ad)}</span>)}
          {okunmayan.length ? " · " : null}<button type="button" className="btn link" onClick={onTablolar}>Resmî tablolar'ı aç</button>
        </p>
      ) : null}
      <BekleyenOranUyarisi tablolar={h.tablolar} />
      {kuralNotu ? <p className="hk-uyari small" role="status">{kuralNotu}</p> : null}
      <div className="hk-iki">
        <div className="hk-yigin">
          <FormKarti baslik="Bilgiler" etiket="Bilgiler">
            <HesapGirdileri alanlar={goster.gorunen.map((x) => ({ ad: x.ad, etiket: x.etiket, tur: x.tur, ...(x.tablo ? { tablo: x.tablo } : {}) }))} uygula={(ad, v, k) => uygula(ad, v, k)} />
            {BORDRO.has(h.id) ? (
              <FormSatiri etiket="Bordro yılı" htmlFor="bordro-yil"><input id="bordro-yil" className="input" inputMode="numeric" maxLength={4} value={aktif.ui.bordroYili ?? gun.slice(0, 4)} onChange={(e) => yaz("bordroYili", e.target.value)} /></FormSatiri>
            ) : null}
            {duzAlanlar.map(alanSatiri)}
            {tabloAlanlar.length > 0 ? (
              <div className="hk-tablodan-bolum" role="group" aria-label="Tablodan okunan">
                <p className="hk-alt-baslik">Tablodan okunan</p>
                {tabloAlanlar.map(alanSatiri)}
              </div>
            ) : null}
          </FormKarti>
          {listeler.filter((l) => h.alanlar.some((x) => x.ad === l.ad)).map((l) => (
            <ListeBolumu key={l.ad} liste={l} satirlar={aktif.listeler[l.ad] ?? []} simdi={simdi} onDegis={(s) => setAktif((g) => ({ ...g, listeler: { ...g.listeler, [l.ad]: s } }))} />
          ))}
          {/* beside the answer, under what was typed: in sight without scrolling past the ledger */}
          <HesapAsistani ad={h.ad} is={asistanIsi} dokum={dokum} bugun={gun} />
        </div>
        <div className="hk-sonuc">
          {cetvel}
          {sonuc.ok && sonuc.oneriler?.length ? (
            <p className="small hk-oneri">
              {sonuc.oneriler.map((x) => <button key={x.alan} type="button" className="btn link" title={x.aciklama} onClick={() => uygula(x.alan, x.deger, "")}>{x.etiket}</button>)}
              <span className="muted"> · {sonuc.oneriler[0]?.aciklama.split(". ")[0]}</span>
            </p>
          ) : null}
          {!sonuc.ok && sonuc.parcalar?.length ? (
            // the headline part failed: the other parts stay as plain lines, with no figure to copy, print or save
            <div className="hk-parcalar">
              {sonuc.parcalar.map((p) => (p.durum === "ok" && p.sonuc ? <p key={p.id} className="small">{p.ad} · {p.sonuc.buyuk}</p> : p.durum === "red" ? <p key={p.id} className="small muted">{p.ad}: {p.neden}</p> : null))}
            </div>
          ) : null}
          {sonuc.ok && sonuc.parcalar?.length ? (
            <div className="hk-parcalar">
              {sonuc.parcalar.map((p) => p.durum === "ok" && p.sonuc ? (
                <details key={p.id}><summary>{p.ad} · {p.sonuc.buyuk}</summary><HesapCetveli sonuc={p.sonuc} yapiskan={false} /></details>
              ) : p.durum === "red" ? <p key={p.id} className="small muted">{p.ad}: {p.neden}</p> : null)}
            </div>
          ) : null}
        </div>
      </div>
      {dosyaSecici ? (
        <DosyaDegistir
          onKapat={() => setDosyaSecici(false)}
          bugun={gun}
          onSec={(no) => {
            // the form and what was typed stay; the file's facts are read again and offered, nothing is overwritten
            setDosyaNo(no);
            const [yol, sorgu = ""] = location.hash.split("?");
            const p = new URLSearchParams(sorgu);
            p.set("dosya", no);
            history.replaceState(history.state, "", `${yol}?${p.toString()}`);
            setDosyaSecici(false);
          }}
        />
      ) : null}
      {kayitAcik && sonuc.ok ? (
        <DosyayaKaydet
          baslik="Dosyaya kaydet"
          bugun={gun}
          onKapat={() => setKayitAcik(false)}
          kaydet={async (dosya) => {
            const not = notYap(sonuc, true);
            const y = await komut.calistir("notEkle", { dosya, metin: kayitMetni, tur: not.tur || hesapTuru(not.okumalar) });
            const tamam = alindi(y);
            if (tamam) bildir({ metin: kaydedildi(y) ? `${dosya} dosyasına not olarak kaydedildi.` : `${dosya} dosyasına henüz kaydedilmedi: Yazılmayı bekleyenler listesinde.`, tur: kaydedildi(y) ? "tamam" : "bilgi" });
            return tamam;
          }}
        />
      ) : null}
      {raporAcik && sonuc.ok ? <HesapRaporuPenceresi baslik={h.ad} metin={metin} simdi={simdi} onKapat={() => setRaporAcik(false)} /> : null}
    </section>
  );
}
