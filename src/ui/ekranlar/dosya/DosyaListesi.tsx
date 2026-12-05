import { useSayfaHafizasi } from "../../app/geri";
import { useEffect, useMemo, useState } from "react";
import { buroIcinde, ikiBurolu } from "../../../alan/buro/sorgular";
import { arabuluculukSatirlari, davaSatirlari, icraSatirlari, listeDurumu, sorusturmaSatirlari, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { BOS_SUZGEC, DIGER, satirlariHazirla, secenekSayimi, sirala, suz, type Gorunum, type Satir, type Sira } from "../../../alan/dosya/sorguListe";
import { acikMi } from "../../../alan/dosya/sorguSecim";
import { zamanIso } from "../../../alan/takvim/sorgular";
import { Ikon } from "../../app/Ikon";
import { EslesmemisDugmesi } from "../ortak/EslesmemisDugmesi";
import { ListeCubugu } from "../ortak/ListeCubugu";
import { BuroBos } from "../ortak/Buro";
import { useBuro, useOturum } from "../../kancalar";
import { SayfaBasligi, Sekmeler } from "../../ds";
import { SorumluMenusu } from "./SorumluMenusu";
import { KartGorunum } from "./DosyaSatiri";
import { DosyaTablosu, SATIR_SEKME, satirSekme } from "./DosyaTablosu";
import { SuzgecCipleri, SuzgecPaneli, type EskiKayitlar, type Secenek } from "./DosyaSuzgec";
import { TopluPenceresi } from "./TopluPenceresi";
import { SEKMELER, SEKME_AD, adresOku, adresYaz, bosDurum, gorunumYaz, type ListeDurumu, type Sekme } from "./listeAdres";
import { YINELENEN } from "../../app/bosMetin";
import { isiPlanliDosyalar } from "../../../alan/kayit/sorguPlan";
import { durusmaSatirlari } from "../../../alan/dosya/sorgular";

/** Cards drawn at first and per "Daha fazla göster" (the row list is windowed instead). */
const SAYFA = 100;
type Bicim = "satir" | "kart";

const GORUNUMLER: { deger: Gorunum; ad: string }[] = [
  { deger: "hepsi", ad: "Tümü" },
  { deger: "benim", ad: "Benim" },
  { deger: "hafta", ad: "Bu hafta duruşmalı" },
  { deger: "sureli", ad: "Süresi yaklaşan" },
  { deger: "bos", ad: "İşi planlanmamış" },
];

const SIRALAR = [
  { id: "sonraki", ad: "Sonraki tarih" },
  { id: "muvekkil", ad: "Müvekkil adı (A–Z)" },
  { id: "kayit", ad: "Kayıt no" },
];

const DEPO_ANAHTAR = "kcd2:dosyaGorunum";

function bicimOku(): Bicim {
  try {
    return localStorage.getItem(DEPO_ANAHTAR) === "kart" ? "kart" : "satir";
  } catch {
    return "satir";
  }
}

function bicimYaz(b: Bicim): void {
  try {
    localStorage.setItem(DEPO_ANAHTAR, b);
  } catch {
    /* storage may be unavailable; the choice then lasts only for this visit */
  }
}

/** The rows of one kind, each marked with its kind (the table's "Tür" and tile read it); "Tümü" is the four lists in one. */
function satirlar(sekme: Sekme, okuma: OfisIzgara | null): Satir[] {
  if (!okuma) return [];
  const emekli = okuma.emekli;
  const isaretle = (s: Exclude<Sekme, "Tümü">, liste: Satir[]): Satir[] => liste.map((r) => ({ ...r, [SATIR_SEKME]: s }));
  if (sekme === "Tümü") return (["Davalar", "İcra", "Soruşturma", "Arabuluculuk"] as const).flatMap((s) => satirlar(s, okuma));
  if (sekme === "Davalar") return isaretle(sekme, davaSatirlari(okuma.davalar, emekli));
  if (sekme === "İcra") return isaretle(sekme, icraSatirlari(okuma.icra, emekli));
  if (sekme === "Soruşturma") return isaretle(sekme, sorusturmaSatirlari(okuma.sorusturma, emekli));
  return isaretle("Arabuluculuk", arabuluculukSatirlari(okuma.arabuluculuk, emekli));
}

function sekmeDurumu(sekme: Sekme, okuma: OfisIzgara | null) {
  if (!okuma) return listeDurumu("dava", undefined);
  if (sekme === "Tümü" || sekme === "Davalar") return listeDurumu("dava", okuma.davalar);
  if (sekme === "İcra") return listeDurumu("icra", okuma.icra);
  if (sekme === "Soruşturma") return listeDurumu("sorusturma", okuma.sorusturma);
  return listeDurumu("arabuluculuk", okuma.arabuluculuk);
}

/** The address holds a record (`k`, `m`) or a document (`b`): not the list's own state, so the list leaves it alone. */
const kayitAdresi = (hash: string): boolean => {
  const p = new URLSearchParams(hash.split("?")[1] ?? "");
  return p.has("k") || p.has("m") || p.has("b");
};

export function DosyaListesi({ okuma, simdi }: { okuma: OfisIzgara | null; simdi: Date }) {
  const oturum = useOturum();
  const [d, setD] = useState<ListeDurumu>(() => adresOku(location.hash));
  const { sekme, sira } = d;
  const buroSayisi = useBuro().coklu;
  const f = useMemo(() => (buroSayisi && d.f.burolar.length ? { ...d.f, burolar: [] } : d.f), [d.f, buroSayisi]);
  const [bicim, setBicim] = useState<Bicim>(bicimOku);
  const [esAcik, setEsAcik] = useState(false);
  const [topluAcik, setTopluAcik] = useState(false);
  // closed files wait under "Eski kayıtlar" until the person asks for them; a status filter that names them asks too
  const [eskiAcik, setEskiAcik] = useState(false);
  const [gosterilen, setGosterilen] = useSayfaHafizasi("dosyalar", { imza: "", adet: SAYFA });
  // rows know the hour too: a hearing that has passed reads "Sonuç bekleniyor", not "Bugün" in red
  const zaman = zamanIso(simdi);
  // the büro switch narrows the list and its counts; with it, this page's own büro filter is not offered
  const buro = useBuro();
  const [ikiAcik, setIkiAcik] = useState(false);
  const sayilar = useMemo(() => SEKMELER.map((ad) => satirlar(ad, okuma).filter((r) => acikMi(r.durum ?? "") && buroIcinde(r.buro, buro.durum)).length), [okuma, buro.durum]);
  const takim = oturum.magaza?.baglanti?.ekip;
  const ekip = useMemo(() => (takim ?? []).map((e) => ({ kisa: e.kisa, ad: e.ad, eposta: e.eposta, gelir: e.gelir, aktif: e.aktif })), [takim]);
  // one person whatever the spelling in the sheet: the person directory places every value it can
  // a dosya belongs to one büro: the ones that still name two are listed for a choice, nothing is changed by itself
  const ikiSayi = useMemo(() => (buro.coklu ? satirlar(sekme, okuma).filter((r) => acikMi(r.durum ?? "") && ikiBurolu(r.buro)).length : 0), [sekme, okuma, buro.coklu]);
  const yalnizIki = ikiAcik && ikiSayi > 0;
  const ham = useMemo(() => satirlariHazirla(satirlar(sekme, okuma).filter((r) => (yalnizIki ? ikiBurolu(r.buro) : buroIcinde(r.buro, buro.durum))), ekip), [sekme, okuma, ekip, buro.durum, yalnizIki]);
  const kisa = oturum.profil?.kisa;
  const ben = kisa && ekip.some((e) => e.kisa === kisa) ? kisa : "";
  const planli = useMemo(() => isiPlanliDosyalar({ gorevler: okuma?.gorevler, sureler: okuma?.sureler, durusmalar: durusmaSatirlari(okuma?.durusmalar, okuma?.emekli), bugun: zaman.slice(0, 10) }), [okuma, zaman]);
  const eskiAdet = useMemo(() => ham.filter((r) => !acikMi(r.durum ?? "")).length, [ham]);
  const eski: EskiKayitlar = { acik: eskiAcik, adet: eskiAdet, onDegis: setEskiAcik };
  // a search by name or number still finds a closed file
  const eskiGizli = !eskiAcik && f.durumlar.length === 0 && f.sorgu.trim() === "";
  const kayitlar = useMemo(() => sirala(suz(eskiGizli ? ham.filter((r) => acikMi(r.durum ?? "")) : ham, f, zaman, ben, planli), sira, zaman), [ham, f, zaman, ben, sira, planli, eskiGizli]);
  const secenekler = useMemo(() => {
    const adlar = new Map(ekip.map((e) => [e.kisa, e.ad]));
    const say = (grup: Parameters<typeof secenekSayimi>[2]): Secenek[] => secenekSayimi(ham, f, grup, zaman, ben);
    return {
      durum: say("durum"),
      asama: say("asama"),
      sonraki: say("sonraki"),
      sorumlu: say("sorumlu")
        .map((x) => {
          const ad = adlar.get(x.deger);
          return ad && ad !== x.deger ? { ...x, etiket: `${ad} (${x.deger})` } : x;
        })
        // a name nobody on the team owns is data to clean, not a person to filter by
        .filter((x) => x.deger !== DIGER),
      mahkeme: say("mahkeme"),
      tur: say("tur"),
      buro: say("buro"),
    };
  }, [ham, f, zaman, ben, ekip]);
  const durum = sekmeDurumu(sekme, okuma);
  const imza = adresYaz(d);
  const adet = gosterilen.imza === imza ? gosterilen.adet : SAYFA;
  // the row list is windowed by the kit (ds/sanal.ts); only the card grid still comes in pages
  const gorunen = useMemo(() => (bicim === "kart" ? kayitlar.slice(0, adet) : kayitlar), [kayitlar, adet, bicim]);
  const kalan = bicim === "kart" ? kayitlar.length - gorunen.length : 0;

  // the address follows the state without a history entry of its own: Back from a record lands on this same list
  useEffect(() => {
    if (location.hash !== imza && !kayitAdresi(location.hash)) history.replaceState(history.state, "", imza);
  }, [imza]);

  useEffect(() => {
    const dinle = () => {
      if (!kayitAdresi(location.hash)) setD(adresOku(location.hash));
    };
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, []);

  function sec(b: Bicim) {
    setBicim(b);
    bicimYaz(b);
  }
  const suzguc = (yeni: typeof f) => setD({ ...d, f: yeni });
  // the ready-made views are the first group of Filtre, not a row of chips (point 9)
  const gorunumler = { deger: f.gorunum, secenekler: GORUNUMLER.map((g) => ({ id: g.deger, ad: g.ad, adet: suz(eskiGizli ? ham.filter((r) => acikMi(r.durum ?? "")) : ham, { ...f, gorunum: g.deger }, zaman, ben, planli).length })), onDegis: (id: string) => { gorunumYaz(id as Gorunum); setD({ ...d, f: { ...f, gorunum: id as Gorunum } }); } };
  const hicbiri = f.sorgu === "" && f.gorunum === "hepsi" && f.durumlar.length + f.sorumlular.length + f.burolar.length + f.mahkemeler.length + f.turler.length + f.asamalar.length + f.sonrakiler.length === 0 && !eskiAcik;
  const hepsiniTemizle = () => { setEskiAcik(false); setD({ ...d, f: { ...BOS_SUZGEC, gorunum: "hepsi" } }); };

  const acikSayi = sayilar[0] ?? 0;
  const sorumluAdlari = useMemo(() => new Map(ekip.map((e) => [e.kisa, e.ad])), [ekip]);
  const sorumluAd = (k: string): string => sorumluAdlari.get(k) ?? k;
  const sorumluSecenekleri = secenekler.sorumlu;

  return (
    <div className="page dl2">
      <SayfaBasligi baslik="Dosyalar" ustSatir={`${acikSayi.toLocaleString("tr-TR")} açık dosya`} />
      <Sekmeler etiket="Dosya türleri" secili={sekme} onSec={(id) => setD(bosDurum(id as Sekme, sira))} sekmeler={SEKMELER.map((ad, i) => ({ id: ad, ad: SEKME_AD[ad], sayi: sayilar[i] ?? 0 }))} />
      <ListeCubugu
        yerTutucu="Ara: müvekkil, esas, mahkeme, kayıt no  ( / )"
        aramaAdi="Hızlı filtre"
        sorgu={f.sorgu}
        onSorgu={(sorgu) => suzguc({ ...f, sorgu })}
        filtre={(ek) => <SuzgecPaneli f={f} onF={suzguc} secenekler={secenekler} ek={ek} eski={eski} gorunum={gorunumler} />}
        sira={{ deger: sira, secenekler: SIRALAR, onDegis: (id) => setD({ ...d, sira: id as Sira }) }}
        ekstra={
          <>
            <div className="field">
              <span className="label">Liste biçimi</span>
              <div className="seg dl2-bicim" role="group" aria-label="Liste biçimi">
                {([["satir", "Satır"], ["kart", "Kart"]] as const).map(([k, ad]) => (
                  <button key={k} type="button" aria-pressed={bicim === k} onClick={() => sec(k)}>{ad}</button>
                ))}
              </div>
            </div>
            {kayitlar.length > 1 ? <button type="button" className="btn ghost sm dl2-toplu" onClick={() => setTopluAcik(true)}>Toplu değiştir</button> : null}
            <EslesmemisDugmesi tur="dosya" acik={esAcik} onAcik={setEsAcik} />
          </>
        }
        yaninda={
          <SorumluMenusu secili={f.sorumlular} secenekler={sorumluSecenekleri} onSec={(k) => suzguc({ ...f, sorumlular: k })} />
        }
        say={`${kayitlar.length} dosya`}
      />
      <SuzgecCipleri f={f} onF={suzguc} eski={eski} gorunum={gorunumler} />
      {ikiSayi > 0 ? (
        <p className="ust-serit buro-iki" role="status">
          <span>{ikiSayi} dosyada iki büro yazılı. Dosyayı açıp birini seçin.</span>
          <button type="button" className="btn sm" aria-pressed={yalnizIki} onClick={() => setIkiAcik(!yalnizIki)}>{yalnizIki ? "Tümünü göster" : "Bunları göster"}</button>
        </p>
      ) : null}
      {topluAcik ? <TopluPenceresi kayitlar={kayitlar} sekme={sekme} onKapat={() => setTopluAcik(false)} /> : null}
      <div className="dl2-liste">
        {kayitlar.length === 0 ? (
          <div className="empty kartta">
            <div className="art neutral"><Ikon ad="folder" /></div>
            {ham.length > 0 ? (
              <>
                <h3>Bu süzgeçlerle dosya yok.</h3>
                <button type="button" className="btn" disabled={hicbiri} onClick={hepsiniTemizle}>Süzgeçleri temizle</button>
              </>
            ) : buro.secili && satirlar(sekme, okuma).length > 0 ? (
              <BuroBos ne="dosya" />
            ) : durum.durum === "salt_okunur" ? (
              <h3>{YINELENEN}</h3>
            ) : durum.durum === "okundu" ? (
              <h3>Bu sekmede dosya yok.</h3>
            ) : (
              <>
                <h3>Önce büro kayıtlarına bağlanın</h3>
                <p>Kayıtlar her açılışta büro kayıtlarından okunur. Bu cihazda kopyası tutulmaz.</p>
              </>
            )}
          </div>
        ) : (
          <>
            {bicim === "kart" ? (
              <div className="dd-kartlar">{gorunen.map((r, i) => <KartGorunum key={`${r.kayit ?? ""}-${i}`} r={r} sekme={satirSekme(r)} bugunIso={zaman} />)}</div>
            ) : (
              <DosyaTablosu kayitlar={gorunen} zaman={zaman} sorumluAd={sorumluAd} />
            )}
            {kalan > 0 ? (
              <button type="button" className="btn dl2-daha" onClick={() => setGosterilen({ imza, adet: adet + SAYFA })}>Daha fazla göster ({Math.min(SAYFA, kalan)})</button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
