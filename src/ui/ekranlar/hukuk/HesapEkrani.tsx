import { useMemo, useState, type ReactNode } from "react";
import { hesapTanimi, type HesapTanimi } from "../../../alan/hesap/sorguKatalog";
import { bugun as bugunIsoYap } from "../../../cekirdek/tarih";
import { alindi, kaydedildi } from "../../../oturum/kayitSonucu";
import { hesapModulu } from "../../../servis/hesapModul";
import { giydirilmisAlani, hesapNotu, hesapOkumaciHazirla, hesapSonucu, type HesapSonucu } from "../../../servis/hesapSonuc";
import { FormKarti, FormSatiri, useToast } from "../../ds";
import { HesapCetveli, type CetvelEylemi } from "../../ds/HesapCetveli";
import { useKomut, useOturum, useYonetici } from "../../kancalar";
import { DosyayaKaydet } from "./DosyayaKaydet";
import { adresteDosya, useDosyaBaglami } from "./dosyaGirdisi";
import { AlanSatiri, GiydirilmisEkleme, ListeBolumu, type Alan, type ListeTanimi } from "./HesapAlanlari";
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

type Girdi = { ui: Record<string, string>; listeler: Record<string, string[][]> };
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
  const dosyadan = useDosyaBaglami(h.id);
  const gun = bugunIsoYap(simdi);
  const [aktar] = useState(() => hesapAktarOku(h.id));
  useMemo(() => { if (aktar) hesapAktarSil(); }, [aktar]);
  const [A, setA] = useState<Girdi>(() => ({ ui: Object.fromEntries(Object.entries(aktar?.girdi ?? dosyadan.alanlar).map(([k, v]) => [k, v === "1" && h.alanlar.find((x) => x.ad === k)?.tur === "evet" ? "evet" : v])), listeler: { ...(aktar?.listeler ?? {}) } }));
  const [B, setB] = useState<Girdi | null>(null);
  const [etkin, setEtkin] = useState<"A" | "B">("A");
  const [kaynaklar, setKaynaklar] = useState<Record<string, string>>(() => (aktar ? {} : dosyadan.kaynaklar));
  const [dokunuldu, setDokunuldu] = useState(() => aktar !== null || Object.keys(dosyadan.alanlar).length > 0);
  const [kayitAcik, setKayitAcik] = useState(false);
  const [raporAcik, setRaporAcik] = useState(false);
  const yonetici = useYonetici();
  const [duzenle, setDuzenle] = useState<string | null>(null);
  const [, setSurum] = useState(0); // a saved row of the table editor asks for a fresh calculation
  const kuralNotu = useKuralNotu(h.grup);
  const listeler = useMemo(() => listeTanimlari(h.id), [h.id]);
  const aktif = etkin === "B" && B ? B : A;
  const setAktif = (f: (g: Girdi) => Girdi) => (etkin === "B" && B ? setB(f(B)) : setA(f(A)));

  const a = hesapla(h, A, o.magaza, gun);
  const b = B ? hesapla(h, B, o.magaza, gun) : null;
  const goster = etkin === "B" && b ? b : a;
  const sonuc = goster.sonuc;

  function yaz(ad: string, v: string) {
    setKaynaklar((k) => Object.fromEntries(Object.entries(k).filter(([x]) => x !== ad)));
    setDokunuldu(true);
    setAktif((g) => ({ ...g, ui: { ...g.ui, [ad]: v } }));
  }
  const uygula = (ad: string, v: string, kaynak: string) => {
    const alan = h.alanlar.find((x) => x.ad === ad);
    yaz(ad, alan?.tur === "evet" && v === "1" ? "evet" : v);
    setKaynaklar((k) => ({ ...k, [ad]: kaynak }));
  };

  const girdiler = goster.gorunen.flatMap((x) => {
    const v = (aktif.ui[x.ad] ?? baslangicDegeri(x)).trim();
    return v && x.tur !== "liste" ? [{ ad: x.etiket, deger: x.tur === "evet" ? (v === "evet" ? "Evet" : "Hayır") : secimEtiketi(x, v) }] : [];
  });
  const kaynakMetni = goster.gorunen.flatMap((x) => (kaynaklar[x.ad] ? [`Kaynak · ${kaynaklar[x.ad]}`] : []));
  function metinYap(s: HesapSonucu): string {
    const noteGirdi = Object.fromEntries(goster.gorunen.flatMap((x) => { const v = (aktif.ui[x.ad] ?? baslangicDegeri(x)).trim(); return v ? [[x.ad, v]] : []; }));
    const not = hesapNotu(h, noteGirdi, s);
    const tablolar = [...new Map(s.okumalar.map((r) => [r.tablo, r])).values()].map((r) => `Resmî tablo · ${tabloBasligi(r.tablo)}: ${donemMetni(r)}${r.bas.startsWith("0001") ? "" : " dönemi"}`);
    return [not.metin, ...tablolar, ...kaynakMetni, ...(kuralNotu ? [kuralNotu] : [])].join("\n");
  }
  const yazabilir = o.magaza !== null && o.profil !== null;
  const metin = sonuc.ok ? metinYap(sonuc) : "";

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
  const cetvel = (
    <HesapCetveli
      sonuc={defter}
      ad={etkin}
      {...(b && a.sonuc.ok && b.sonuc.ok ? { karsi: { ad: etkin === "A" ? "B" : "A", sonuc: etkin === "A" ? b.sonuc : a.sonuc } } : {})}
      eylemler={eylemler}
      yazdir={{ baslik: `${h.ad} hesabı`, girdiler, simdi }}
    />
  );

  return (
    <section className="hk-sayfa" aria-label={h.ad}>
      <div className="hk-ust">
        <HesapGeriBaglantisi dosyaNo={adresteDosya(location.hash)} onGeri={onGeri} />
        <div className="hg-baslik">
          <h3 className="hk-baslik">{h.ad}</h3>
          <OnayIsareti id={h.id} baslik="Ofis, çalışılmış bir örnekle doğrulayana kadar bu işaret kalır" />
        </div>
        <span className="small muted">{h.grup}</span>
        <span className="grow" />
        {!B ? <SenaryoMenusu onBaslat={() => { setB(structuredClone(A)); setEtkin("B"); }} /> : null}
      </div>
      {B ? (
        <div className="hk-kiyas-ust" role="group" aria-label="Düzenlenecek senaryo">
          <div className="seg">{(["A", "B"] as const).map((x) => <button type="button" key={x} aria-pressed={x === etkin} onClick={() => setEtkin(x)}>{x} senaryosu</button>)}</div>
          <button type="button" className="btn ghost sm" onClick={() => { setEtkin("A"); setB(null); }}>Tek hesaba dön</button>
        </div>
      ) : null}
      {aktar?.eskiSonuc ? <p className="small hk-eski-sonuc" role="status">Kayıtlı hesapta sonuç: {aktar.eskiSonuc}. Aşağıdaki sonuç bugünkü tablolarla hesaplandı; kayıt değişmedi.</p> : null}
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
      {(!sonuc.ok && (sonuc.eksikTablo || (h.paket && /girilmedi/.test(sonuc.metin)))) || goster.gorunen.some((x) => x.tablo && !x.istege && gor[x.ad] === null && !(aktif.ui[x.ad] ?? "").trim()) ? (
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
            {goster.gorunen.filter((x) => x.tur !== "liste" || !listeler.some((l) => l.ad === x.ad)).map((x) => (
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
            ))}
          </FormKarti>
          {listeler.filter((l) => h.alanlar.some((x) => x.ad === l.ad)).map((l) => (
            <ListeBolumu key={l.ad} liste={l} satirlar={aktif.listeler[l.ad] ?? []} simdi={simdi} onDegis={(s) => setAktif((g) => ({ ...g, listeler: { ...g.listeler, [l.ad]: s } }))} />
          ))}
        </div>
        <div className="hk-sonuc">
          {cetvel}
          {sonuc.ok && sonuc.oneriler?.length ? (
            <p className="small hk-oneri">
              {sonuc.oneriler.map((x) => <button key={x.alan} type="button" className="btn link" title={x.aciklama} onClick={() => uygula(x.alan, x.deger, "")}>{x.etiket}</button>)}
              <span className="muted"> · {sonuc.oneriler[0]?.aciklama.split(". ")[0]}</span>
            </p>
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
      {kayitAcik && sonuc.ok ? (
        <DosyayaKaydet
          baslik="Dosyaya kaydet"
          bugun={gun}
          onKapat={() => setKayitAcik(false)}
          kaydet={async (dosya) => {
            const noteGirdi = Object.fromEntries(goster.gorunen.flatMap((x) => { const v = (aktif.ui[x.ad] ?? baslangicDegeri(x)).trim(); return v ? [[x.ad, v]] : []; }));
            const not = hesapNotu(h, noteGirdi, sonuc);
            const y = await komut.calistir("notEkle", { dosya, metin, tur: not.tur || hesapTuru(not.okumalar) });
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
