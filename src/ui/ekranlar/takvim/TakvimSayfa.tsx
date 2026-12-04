import { useEffect, useMemo, useState } from "react";
import { takvimBaglantisi } from "../../../alan/kayit/sorguTakvim";
import type { ListeDurumu } from "../../../alan/dosya/sorgular";
import { cakismaMetinleri, cakismalar, sonucsuzDurusmalar } from "../../../alan/takvim/sorgular";
import { ayIzgarasi, ayKaydir, ayMetni, durusmaBasligi, gunAdi, gunKisaMetni, gunEkle, gunMetni, haftaIzgarasi, haftaKisaMetni, haftaMetni, haftaNo, taraflarMetni } from "../../../alan/takvim/sorgular";
import { TUR_ADI, TUR_SIRASI, ogeSirala, takvimOgeleri, type OgeTuru, type TakvimOgesi } from "../../../alan/takvim/sorgular";
import { rehberKur } from "../../../alan/kisi/sorgu";
import { kayitAnahtari } from "../../../cekirdek/kayit";
import { bugun } from "../../../cekirdek/tarih";
import { bugunVeriKur } from "../../../oturum/bugunVeri";
import { ofisFotografi } from "../../../oturum/ortak";
import { buroluVeri } from "../../../alan/buro/sorgular";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";
import { bosMetin } from "../../app/bosMetin";
import { KisiAvatar } from "../../app/KisiAvatar";
import { Kapsul, ListeKarti, ListeSatiri, Pencere } from "../../ds";
import { useBuro, useOturum, useSorgu, useYonetici } from "../../kancalar";
import { AcilirMenu } from "../ortak/AcilirMenu";
import { FiltreCipleri, FiltrePaneli, type FiltreGrubu } from "../ortak/FiltrePaneli";
import { KayitEylemleri } from "../ortak/KayitEylemleri";
import { AyGorunumu } from "./AyGorunumu";
import { DurusmaEkleFormu, SonucFormu } from "./DurusmaFormlari";
import { HaftaGorunumu, HaftaGundemi, haftaSonu } from "./HaftaGorunumu";
import { haftaSonuGizliOku, haftaSonuGizliYaz } from "./haftaSonuTercihi";
import { SonucsuzBildirimi, SonucsuzPenceresi } from "./SonucsuzDurusmalar";
import { OgeSatiri } from "./TakvimOge";
import { TakvimCikti } from "./TakvimCikti";
import { OgePenceresi } from "./OgePenceresi";
import { adresOku, adresYaz, type TakvimDurumu, type TakvimGorunumu } from "./takvimAdres";
import { YAZMA_YOK_NEDENI } from "../../kayitDurumu";
import { trKarsilastir } from "../../../cekirdek/sirala";
import { SatirBuroIsareti } from "../ortak/Buro";

const BOS_BURO: readonly string[] = [];

const GORUNUMLER: readonly { id: TakvimGorunumu; ad: string }[] = [
  { id: "hafta", ad: "Hafta" },
  { id: "ay", ad: "Ay" },
  { id: "liste", ad: "Liste" },
];

/** A phone is 599 px and under: the week becomes an agenda and the month shows dots. */
function useDar(sinir = 599): boolean {
  const oku = () => typeof matchMedia === "function" && matchMedia(`(max-width: ${sinir}px)`).matches;
  const [dar, setDar] = useState(oku);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const m = matchMedia(`(max-width: ${sinir}px)`);
    const dinle = () => setDar(m.matches);
    m.addEventListener("change", dinle);
    return () => m.removeEventListener("change", dinle);
  }, [sinir]);
  return dar;
}

const yazIsleyen = (hedef: EventTarget | null): boolean => hedef instanceof HTMLElement && (hedef.isContentEditable || ["input", "textarea", "select"].includes(hedef.localName));

export function TakvimSayfa({ simdi, durum }: { simdi: Date; durum: ListeDurumu }) {
  const o = useOturum();
  const okuma = izgaraGorunumu(useSorgu(ofisFotografi));
  const bugunIso = bugun(simdi);
  const dar = useDar();
  // 19-F2-05: on a tablet (up to 899 px) the seven-day grid would cut its last days: the week is the agenda there too
  const haftaDar = useDar(899);
  const yonetici = useYonetici();
  const [d, setD] = useState<TakvimDurumu>(() => adresOku(location.hash, bugunIso));
  const [form, setForm] = useState<{ tur: "ekle"; tarih?: string } | { tur: "sonuc"; kayitNo: string } | null>(null);
  const [acikOge, setAcikOge] = useState<TakvimOgesi | null>(null);
  const [gunPen, setGunPen] = useState<{ gun: string; ogeler: TakvimOgesi[] } | null>(null);
  const [cikti, setCikti] = useState(false);
  const [cakismaAcik, setCakismaAcik] = useState(false);
  const [sonucsuzAcik, setSonucsuzAcik] = useState(false);
  const yazabilir = o.magaza !== null && o.profil !== null;
  const kim = o.profil?.kisa ?? "";
  const [haftaSonuGizli, setHaftaSonuGizli] = useState(() => haftaSonuGizliOku(o.profil?.kisa ?? ""));
  // each press of "Bugün" (or T) counts once: the week grid scrolls to the now-line on it
  const [simdiyeGit, setSimdiyeGit] = useState(0);
  const yukleniyor = o.asama === "okunuyor";
  // "Takvimi yeniden eşitle" of the ⋯ menu: the line under the header says what it came to
  const [esitleme, setEsitleme] = useState<"" | "calisiyor" | "bitti">("");
  async function esitle() {
    setEsitleme("calisiyor");
    try {
      await o.islem.takvimiOnar();
    } finally {
      setEsitleme("bitti");
    }
  }

  // the address follows the state without a history entry of its own (as the Dosyalar list does); a new address read from outside is taken in
  const imza = adresYaz(d, bugunIso);
  useEffect(() => {
    if (location.hash !== imza && location.hash.startsWith("#takvim")) history.replaceState(null, "", imza);
  }, [imza]);
  useEffect(() => {
    const dinle = () => {
      if (location.hash.startsWith("#takvim")) setD(adresOku(location.hash, bugunIso));
    };
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, [bugunIso]);

  // `T` goes to today, unless a field is being typed in or a window is open
  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if (e.key.toLocaleLowerCase("tr") !== "t" || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || yazIsleyen(e.target) || document.querySelector('[role="dialog"]')) return;
      setD((s) => ({ ...s, t: bugunIso }));
      setSimdiyeGit((n) => n + 1);
    };
    document.addEventListener("keydown", tus);
    return () => document.removeEventListener("keydown", tus);
  }, [bugunIso]);

  const buro = useBuro();
  const tumVeri = useMemo(() => {
    if (!o.magaza) return null;
    const v = bugunVeriKur(o.magaza, { kim, bekleyen: o.bekleyen, pasifler: o.pasifler });
    // a record moved to the archive stays in its tab: it is no longer a live entry
    const emekli = new Set(okuma?.emekli ?? []);
    const canli = (no: string): boolean => !emekli.has(kayitAnahtari(no));
    return { ...v, gorevler: v.gorevler.filter((g) => canli(g.kayitNo)), sureler: v.sureler.filter((x) => canli(x.kayitNo)), durusmalar: v.durusmalar.filter((x) => canli(x.kayitNo)) };
  }, [o.magaza, kim, o.bekleyen, o.pasifler, okuma]);
  const veri = useMemo(() => (tumVeri ? buroluVeri(tumVeri, buro.disi).icinde : null), [tumVeri, buro.disi]);
  // with two or more büros the switch is the one büro filter: this page's own is not offered, and an old choice of it counts as none
  const buroSuzgeci = buro.coklu ? BOS_BURO : d.burolar;

  const gunler = useMemo(() => (d.g === "ay" ? ayIzgarasi(d.t).map((x) => x.gun) : haftaIzgarasi(d.t)), [d.g, d.t]);
  const bas = gunler[0] ?? d.t;
  const son = gunler[gunler.length - 1] ?? d.t;
  const rehber = useMemo(() => rehberKur(o.magaza?.baglanti?.ekip ?? []), [o.magaza]);
  const kisiListesi = d.sorumlular.length > 0 ? d.sorumlular : d.k === "benim" && kim ? [kim] : [];
  const sorgu = (kisi?: string, buro?: string) => (veri ? takvimOgeleri(veri, { bas, son, simdi, turler: d.turler, rehber, ...(kisi ? { kisi } : {}), ...(buro ? { buro } : {}) }) : []);
  const ogeler = useMemo(() => {
    if (!veri || d.g === "liste") return [];
    const kisiler: (string | undefined)[] = kisiListesi.length > 0 ? kisiListesi : [undefined];
    const burolar: readonly (string | undefined)[] = buroSuzgeci.length > 0 ? buroSuzgeci : [undefined];
    const gorulen = new Map<string, TakvimOgesi>();
    for (const k of kisiler) for (const b of burolar) for (const x of sorgu(k, b)) gorulen.set(x.id, x);
    return ogeSirala([...gorulen.values()]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [veri, bas, son, simdi, d.g, d.turler, buroSuzgeci, kisiListesi.join("|"), rehber]);
  // the filter panel counts what each value would show, so it looks at the range with every kind and nobody filtered out
  const tum = useMemo(() => (veri && d.g !== "liste" ? takvimOgeleri(veri, { bas, son, simdi, turler: d.turler, rehber }) : []), [veri, bas, son, simdi, d.g, d.turler, rehber]);

  const sonucsuz = useMemo(() => (veri ? sonucsuzDurusmalar(veri, { simdi, kisiler: kisiListesi, rehber }) : { yeni: [], eski: [] }), [veri, simdi, kisiListesi.join("|"), rehber]); // eslint-disable-line react-hooks/exhaustive-deps
  const cak = useMemo(() => cakismalar(ogeler), [ogeler]);
  const uyarilar = useMemo(() => cakismaMetinleri(cak, ogeler), [cak, ogeler]);

  const degistir = (yeni: Partial<TakvimDurumu>) => setD((s) => ({ ...s, ...yeni }));
  const bugunuAc = () => {
    degistir({ t: bugunIso });
    setSimdiyeGit((n) => n + 1);
  };
  const haftaSonuDegistir = () => {
    haftaSonuGizliYaz(kim, !haftaSonuGizli);
    setHaftaSonuGizli(!haftaSonuGizli);
  };
  const kaydir = (n: number) => degistir({ t: d.g === "ay" ? ayKaydir(d.t, n) : gunEkle(d.t, 7 * n) });
  const ekipAd = useMemo(() => new Map((o.magaza?.baglanti?.ekip ?? []).filter((e) => e.aktif).map((e) => [e.kisa, e.ad])), [o.magaza]);
  const sayim = (f: (x: TakvimOgesi) => boolean) => tum.filter(f).length;
  const burolar = [...new Set((veri?.dosyalar ?? []).map((x) => (x.buro ?? "").trim()).filter((x) => x !== ""))].sort((a, b) => trKarsilastir(a, b));
  const gruplar: FiltreGrubu[] = [
    ...(buro.coklu ? [] : [{ id: "buro", ad: "Büro", secili: d.burolar, secenekler: burolar.map((b) => ({ deger: b, adet: sayim((x) => x.buro === b) })) }]),
    { id: "sorumlu", ad: "Sorumlu", secili: d.sorumlular, secenekler: [...ekipAd].map(([kisa, ad]) => ({ deger: kisa, adet: sayim((x) => x.kisiler.includes(kisa)), etiket: ad && ad !== kisa ? `${ad} (${kisa})` : kisa })) },
  ];
  const suzguDegis = (id: string, secili: string[]) => degistir(id === "buro" ? { burolar: secili } : { sorumlular: secili });
  const suzguTemizle = () => degistir({ burolar: [], sorumlular: [] });

  const yeniOnGun = (gun: string) => {
    setGunPen(null);
    setForm({ tur: "ekle", tarih: gun });
  };
  const ogeAc = (x: TakvimOgesi) => {
    setGunPen(null);
    setCakismaAcik(false);
    setAcikOge(x);
  };

  const aralik = d.g === "ay" ? ayMetni(d.t) : haftaMetni(d.t);
  const onceki = d.g === "ay" ? "Önceki ay" : "Önceki hafta";
  const sonraki = d.g === "ay" ? "Sonraki ay" : "Sonraki hafta";
  const turSec = (tur: OgeTuru) => {
    const acik = d.turler.includes(tur);
    if (acik && d.turler.length === 1) return;
    degistir({ turler: TUR_SIRASI.filter((x) => (x === tur ? !acik : d.turler.includes(x))) });
  };
  const liste = d.g === "liste";
  const hsKayit = ogeler.filter((x) => haftaSonu(x.gun)).length;
  // the list: every coming record of the kinds chosen, from today on (hearings, deadlines, tasks, meetings; arabuluculuk with them)
  const listeTurleri = d.turler;
  const listeOgeleri = useMemo(
    () => (veri && liste ? takvimOgeleri(veri, { bas: bugunIso, son: "9999-12-31", simdi, turler: listeTurleri, rehber }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [veri, liste, bugunIso, simdi, listeTurleri.join("|")],
  );

  // one card per month, the month as its heading
  const listeAylari = useMemo(() => {
    const aylar = new Map<string, TakvimOgesi[]>();
    for (const x of listeOgeleri) aylar.set(x.gun.slice(0, 7), [...(aylar.get(x.gun.slice(0, 7)) ?? []), x]);
    return [...aylar];
  }, [listeOgeleri]);

  const gorunumSecici = (
    <div className="seg tkv-gorunum" role="group" aria-label="Görünüm">
      {GORUNUMLER.map(({ id, ad }) => (
        <button key={id} type="button" aria-pressed={d.g === id} onClick={() => degistir({ g: id })}>{ad}</button>
      ))}
    </div>
  );
  const gezinti = liste ? <span /> : (
    <div className="tkv-nav">
      <button type="button" className="tkv-yazi tkv-ok" aria-label={onceki} onClick={() => kaydir(-1)}><span aria-hidden="true">‹</span></button>
      <button type="button" className="tkv-yazi tkv-ok" aria-label={sonraki} onClick={() => kaydir(1)}><span aria-hidden="true">›</span></button>
      <button type="button" className="tkv-yazi" title="Bugüne git" onClick={bugunuAc}>Bugün</button>
    </div>
  );
  const baslik = (
    <div className="tkv-baslik">
      {liste ? (
        <>
          <span className="tkv-aralik">Ajanda listesi</span>
        </>
      ) : (
        <>
          <span className="tkv-aralik num" role="status" aria-label="Gösterilen aralık">{dar && d.g === "hafta" ? haftaKisaMetni(d.t, bugunIso.slice(0, 4)) : aralik}</span>
          {d.g === "hafta" ? <span className="tkv-hafta-no small faint num" role="status" aria-label="Hafta numarası">{dar ? "· " : ""}{haftaNo(d.t)}. hafta</span> : null}
        </>
      )}
    </div>
  );
  // 19-F2-02: the person scope lives in the Filtre sheet (one control for scope and filters); the line says so only when it is not the default
  const kimin = liste ? null : (
    <div className="tkv-ek-grup">
      <span className="tkv-ek-b">Kimin kayıtları</span>
      <div className="seg tkv-kimin" role="group" aria-label="Kimin kayıtları">
        {([["benim", "Benim"], ["herkes", "Herkes"]] as const).map(([id, ad]) => (
          <button key={id} type="button" aria-pressed={d.sorumlular.length === 0 && d.k === id} onClick={() => degistir({ k: id, sorumlular: [] })}>{ad}</button>
        ))}
      </div>
    </div>
  );
  // the kinds and the weekend switch live in the Filtre sheet, so the line above stays short
  const sheetEk = (
    <>
      {kimin}
      <div className="tkv-ek-grup">
        <span className="tkv-ek-b">Kayıt türleri</span>
        <div className="tkv-turler" role="group" aria-label="Kayıt türleri">
          {TUR_SIRASI.map((tur) => (
            <button key={tur} type="button" className={`tkv-tur tkv-t-${tur}`} aria-pressed={d.turler.includes(tur)} onClick={() => turSec(tur)}><span className="tkv-tur-nokta" />{TUR_ADI[tur]}</button>
          ))}
        </div>
      </div>
      {d.g === "hafta" && !haftaDar ? (
        <button type="button" className="btn tkv-hs-dugme" title={haftaSonuGizli && hsKayit > 0 ? `Hafta sonunda ${hsKayit} kayıt var` : undefined} onClick={haftaSonuDegistir}>{haftaSonuGizli ? "Hafta sonunu göster" : "Hafta sonu gizle"}</button>
      ) : null}
    </>
  );
  const suzgecPaneli = <FiltrePaneli gruplar={liste ? [] : gruplar} onDegis={suzguDegis} onTemizle={suzguTemizle} ek={sheetEk} />;
  // what the office's calendars are bound to is a state, not something to press: only a yönetici sees it, as a line of the ⋯ menu,
  // and only when nothing would be written. A fresh page has synced nothing yet, which says nothing about the binding.
  const baglanti = takvimBaglantisi(o.magaza?.baglanti).durum;
  const baglantiSatiri =
    !yonetici || baglanti === "yazilir" ? null : baglanti === "okunur"
      ? { baslik: "Google Takvim yalnız okunur", ipucu: "Takvime bir şey yazılmaz" }
      : { baslik: bosMetin(durum, "Google Takvim bağlı değil"), ipucu: "Kayıtlar yalnız programda görünür" };
  const takvimUyarisi = o.takvim.durum !== "bekliyor" ? null : o.takvim.kod === "takvim_yok" ? (
    // nothing is wrong with the connection and pressing again changes nothing: it is said, not offered
    <p role="status" aria-label="Takvime yazılmayanlar" className="small muted tkv-yukleniyor">{o.takvim.sayi} kayıt takvime yazılmıyor: takvimi seçilmemiş ya da yazmaya kapalı.</p>
  ) : (
    <button type="button" className="tkv-bildirim tkv-takvim-uyari" onClick={() => void o.islem.takvimiOnar()} title="Takvimi kayıtlara göre yeniden eşitle">
      <span>Takvim'e ulaşılamıyor</span><span className="tkv-takvim-eylem">Yeniden eşitle</span>
    </button>
  );
  // trouble is not repeated here: the warning line above says it
  const esitlemeMetni =
    esitleme === "calisiyor" ? "Takvim eşitleniyor…" : esitleme !== "bitti" ? "" : o.takvim.durum === "esit" ? "Takvim kayıtlarla eşitlendi." : o.takvim.durum === "bos" ? "Google Takvim bağlı değil; takvime bir şey yazılmadı." : "";
  const menu = (
    <AcilirMenu etiket="⋯" ad="Diğer işlemler" sinif="btn icon">
      {(kapat) => (
        <>
          <button type="button" role="menuitem" className="mi" onClick={() => { kapat(); setCikti(true); }}>Görünen kayıtları yazdır</button>
          {baglantiSatiri ? <button type="button" role="menuitem" className="mi tkv-mi-durum" disabled title="Kayıtlar büro kayıtlarından gösterilir; Google Takvim'e bir şey yazılmaz."><span>{baglantiSatiri.baslik}</span><span className="hint">{baglantiSatiri.ipucu}</span></button> : null}
          {yazabilir ? <button type="button" role="menuitem" className="mi" disabled={esitleme === "calisiyor"} title="Takvimi kayıtlara göre yeniden eşitle" onClick={() => { kapat(); void esitle(); }}>Takvimi yeniden eşitle</button> : null}
        </>
      )}
    </AcilirMenu>
  );

  const kapsam=(<div className="tkv-suzgec">
          {suzgecPaneli}
          <span className="small faint num tkv-say" role="status" aria-label="Kayıt sayısı">{liste ? listeOgeleri.length : ogeler.length} kayıt</span>
          {!liste && d.sorumlular.length === 0 && d.k === "herkes" ? <span className="small faint tkv-kimin-not">Herkesin kayıtları</span> : null}
        </div>);
  return (
    <div className="page tk tkv">
      <div className="tkv-bar" role="toolbar" aria-label="Takvim araçları">
        <div className="tkv-donem">{baslik}{gezinti}<div className="tkv-sag">{menu}</div></div>
        <div className="tkv-secimler">{gorunumSecici}
          {kapsam}

        </div>
      </div>
      {takvimUyarisi}
      {cikti ? <TakvimCikti baslik={liste ? "Ajanda listesi" : `Takvim · ${aralik}`} bugunMetni={gunMetni(bugunIso)} ogeler={liste ? listeOgeleri : ogeler} onBitti={() => setCikti(false)} /> : null}
      {esitlemeMetni ? <p role="status" aria-label="Takvim eşitleme" className="small muted tkv-yukleniyor">{esitlemeMetni}</p> : null}
      {liste ? null : <FiltreCipleri gruplar={gruplar} onDegis={suzguDegis} onTemizle={suzguTemizle} />}
      {cak.length > 0 && !liste ? (
        <button type="button" className="chip warn tkv-cakisma-satiri" onClick={() => setCakismaAcik(true)}>{cak.length} çakışma · Göster</button>
      ) : null}
      {yukleniyor ? <p role="status" className="small muted tkv-yukleniyor">Takvim okunuyor…</p> : null}

      {liste ? (
        listeAylari.length === 0 ? (
          <p className="small faint tkv-bos">Seçilen türlerde yaklaşan kayıt yok.</p>
        ) : (
          listeAylari.map(([ay, oge]) => (
            <ListeKarti key={ay} baslik={ayMetni(`${ay}-01`)}>
              {oge.map((x) => {
                // every row carries its own kind: label, colour and the actions that fit it (a deadline has no hearing result)
                const baslik = x.kayitTur === "durusma" ? durusmaBasligi({ gun: x.gun, saat: x.saat, mahkeme: x.yer, dosyaNo: x.dosyaNo }, bugunIso.slice(0, 4)) : [gunKisaMetni(x.gun, bugunIso.slice(0, 4)), x.saat ?? "", x.baslik].filter((y) => y !== "").join(" ");
                const alt = x.kayitTur === "durusma" ? [taraflarMetni(x), x.esas].filter((y) => y !== "").join(" · ") : [x.dosyaNo, taraflarMetni(x)].filter((y) => y !== "").join(" · ");
                return (
                  <ListeSatiri
                    key={x.id}
                    ton={x.tur}
                    sinif="ls-serit-yok"
                    baslik={baslik}
                    alt={alt}
                    sag={<><SatirBuroIsareti dosya={x.dosyaNo} />{d.k === "herkes" || d.sorumlular.length > 0 ? x.kisiler.map((k) => <KisiAvatar key={k} kisi={k} boyut="sm" />) : null}<Kapsul ton={x.tur}>{TUR_ADI[x.tur]}</Kapsul></>}
                    href={x.dosyaNo ? `#dosyalar?k=${encodeURIComponent(x.dosyaNo)}` : undefined}
                    eylemler={<KayitEylemleri sade tur={x.kayitTur} kayitNo={x.kayitNo} baslik={baslik} dosya={x.dosyaNo} simdi={simdi} />}
                  />
                );
              })}
            </ListeKarti>
          ))
        )
      ) : (
        <>
          {d.g === "hafta" && haftaDar ? <HaftaGundemi gunler={gunler} ogeler={ogeler} uyarilar={uyarilar} bugunIso={bugunIso} onAc={ogeAc} /> : null}
          {d.g === "hafta" && !haftaDar ? <HaftaGorunumu gunler={gunler} ogeler={ogeler} uyarilar={uyarilar} bugunIso={bugunIso} simdi={simdi} onAc={ogeAc} haftaSonuGizli={haftaSonuGizli} simdiyeGit={simdiyeGit} onGun={(gun, l) => setGunPen({ gun, ogeler: l })} /> : null}
          {d.g === "ay" ? (
            <AyGorunumu t={d.t} ogeler={ogeler} uyarilar={uyarilar} bugunIso={bugunIso} dar={dar} onAc={ogeAc} onGun={(gun, l) => setGunPen({ gun, ogeler: l })} onYeni={yeniOnGun} onGit={(gun) => degistir({ t: gun })} />
          ) : null}
          {ogeler.length === 0 && !yukleniyor ? <p className="small faint tkv-bos">Bu aralıkta kayıt yok.</p> : null}
        </>
      )}

      {/* 19-F2 item 2: the notice of hearings still waiting for a result sits after the calendar, not among the controls above it */}
      <SonucsuzBildirimi sonuc={sonucsuz} onGoster={() => setSonucsuzAcik(true)} />
      {sonucsuzAcik ? <SonucsuzPenceresi sonuc={sonucsuz} yazabilir={yazabilir} buYil={bugunIso.slice(0, 4)} onSonuc={(no) => setForm({ tur: "sonuc", kayitNo: no })} onKapat={() => setSonucsuzAcik(false)} /> : null}
      {form ? (
        <Pencere baslik={form.tur === "ekle" ? "Takvim kaydı" : "Duruşma sonucu"} onKapat={() => setForm(null)} disKapatir={false}>
          {form.tur === "ekle" ? <DurusmaEkleFormu onKapat={() => setForm(null)} {...(form.tarih ? { tarih: form.tarih } : {})} /> : <SonucFormu kayitNo={form.kayitNo} onKapat={() => setForm(null)} />}
        </Pencere>
      ) : null}
      {gunPen ? (
        <Pencere baslik={`${gunAdi(gunPen.gun)} ${gunMetni(gunPen.gun)}`} onKapat={() => setGunPen(null)} boyut="S">
          <ListeKarti etiket={`${gunAdi(gunPen.gun)} ${gunMetni(gunPen.gun)}`}>
            {gunPen.ogeler.map((x) => <OgeSatiri key={x.id} oge={x} uyarilar={uyarilar.get(x.id) ?? []} onAc={ogeAc} />)}
          </ListeKarti>
          <div className="tkv-pencere-alt">
            <button type="button" className="btn" disabled={!yazabilir} title={yazabilir ? undefined : YAZMA_YOK_NEDENI} onClick={() => yeniOnGun(gunPen.gun)}>Bu güne ekle</button>
          </div>
        </Pencere>
      ) : null}
      {cakismaAcik ? (
        <Pencere baslik="Çakışmalar" onKapat={() => setCakismaAcik(false)}>
          <ul className="tkv-cakisma-liste">
            {cak.map((c) => {
              const a = ogeler.find((x) => x.id === c.a);
              const b = ogeler.find((x) => x.id === c.b);
              if (!a || !b) return null;
              return (
                <li key={`${c.a}|${c.b}`}>
                  <p className="small"><strong>{gunMetni(c.gun)}</strong> · {c.kisiler.join(", ")} · {c.tur === "ayni_saat" ? "Aynı saatte iki kayıt" : "Aynı gün başka şehirde, 3 saatten az arayla"}</p>
                  <ListeKarti etiket="Çakışan kayıtlar">
                    <OgeSatiri oge={a} onAc={ogeAc} />
                    <OgeSatiri oge={b} onAc={ogeAc} />
                  </ListeKarti>
                </li>
              );
            })}
          </ul>
        </Pencere>
      ) : null}
      {acikOge ? <OgePenceresi oge={acikOge} simdi={simdi} onKapat={() => setAcikOge(null)} /> : null}
    </div>
  );
}
