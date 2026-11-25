import { useEffect, useMemo, useState } from "react";
import { arabuluculukSatirlari, davaSatirlari, icraSatirlari, listeDurumu, muvekkilSatirlari, sorusturmaSatirlari, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { BOS_SUZGEC, durumTonu, sayim, secenekSayimi, sirala, sorumluKisaYap, sonrakiBilgi, suz, type Gorunum, type Satir, type Sira, type Ton } from "../../../alan/dosya/sorguListe";
import { zamanIso } from "../../../alan/takvim/sorgular";
import { bugun } from "../../../cekirdek/tarih";
import { Ikon } from "../../app/Ikon";
import { EslesmemisDugmesi } from "../ortak/EslesmemisDugmesi";
import { ListeCubugu } from "../ortak/ListeCubugu";
import { useOturum } from "../../kancalar";
import { Baglanti, KartGorunum, MuvekkilSatiri, SatirGorunum } from "./DosyaSatiri";
import { SuzgecCipleri, SuzgecPaneli } from "./DosyaSuzgec";
import { SEKMELER, adresOku, adresYaz, bosDurum, gorunumYaz, type ListeDurumu, type Sekme } from "./listeAdres";

/** Rows drawn at first and per "Daha fazla göster": 750 rows stay light without a virtual list. */
const SAYFA = 100;
type Bicim = "satir" | "kart" | "pano";

const GORUNUMLER: { deger: Gorunum; ad: string }[] = [
  { deger: "hepsi", ad: "Tümü" },
  { deger: "benim", ad: "Benim" },
  { deger: "hafta", ad: "Bu hafta duruşmalı" },
  { deger: "sureli", ad: "Süresi yaklaşan" },
];

const SIRALAR = [
  { id: "sonraki", ad: "Sonraki duruşma" },
  { id: "muvekkil", ad: "Müvekkil adı" },
  { id: "kayit", ad: "Kayıt no" },
];

const DEPO_ANAHTAR = "kcd2:dosyaGorunum";

function bicimOku(): Bicim {
  try {
    const v = localStorage.getItem(DEPO_ANAHTAR);
    return v === "kart" || v === "pano" ? v : "satir";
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

function satirlar(sekme: Sekme, okuma: OfisIzgara | null): Satir[] {
  if (!okuma) return [];
  const emekli = okuma.emekli;
  if (sekme === "Davalar") return davaSatirlari(okuma.davalar, emekli);
  if (sekme === "İcra") return icraSatirlari(okuma.icra, emekli);
  if (sekme === "Soruşturma") return sorusturmaSatirlari(okuma.sorusturma, emekli);
  if (sekme === "Arabuluculuk") return arabuluculukSatirlari(okuma.arabuluculuk, emekli);
  return muvekkilSatirlari(okuma.muvekkiller, emekli);
}

function sekmeDurumu(sekme: Sekme, okuma: OfisIzgara | null) {
  if (!okuma) return listeDurumu("dava", undefined);
  if (sekme === "Davalar") return listeDurumu("dava", okuma.davalar);
  if (sekme === "İcra") return listeDurumu("icra", okuma.icra);
  if (sekme === "Soruşturma") return listeDurumu("sorusturma", okuma.sorusturma);
  if (sekme === "Arabuluculuk") return listeDurumu("arabuluculuk", okuma.arabuluculuk);
  return listeDurumu("muvekkil", okuma.muvekkiller);
}

/** A record is a real link (keyboard, middle click, copy address); a row without a kayıt no is plain text. */

/** Cards drawn per Pano column at first and per "Daha fazla göster". */
const KOLON_SAYFA = 30;

function Pano({ kayitlar, bugunIso, imza }: { kayitlar: Satir[]; bugunIso: string; imza: string }) {
  const [acilan, setAcilan] = useState<{ imza: string; adet: Record<string, number> }>({ imza: "", adet: {} });
  const adetler = acilan.imza === imza ? acilan.adet : {};
  const sutunlar = sayim(kayitlar, "durum");
  const durumsuz = kayitlar.filter((r) => !(r.durum ?? "").trim());
  const kolon = (baslik: string, ton: Ton, liste: Satir[]) => {
    const adet = adetler[baslik] ?? KOLON_SAYFA;
    const kalan = liste.length - adet;
    return (
      <section key={baslik} className="dl2-kolon" aria-label={baslik}>
        <h3 className={`dl2-kolon-b dl2-t-${ton}`}><span>{baslik}</span><span className="dl2-n">{liste.length}</span></h3>
        {liste.slice(0, adet).map((r, i) => (
          <Baglanti key={`${r.kayit ?? ""}-${i}`} r={r} muvekkil={false} className="dl2-mini">
            <span className="dl2-l1">{r.muvekkil}</span>
            {r.konu ? <span className="dl2-l2">{r.konu}</span> : null}
            <span className="dl2-l2">{sonrakiBilgi(r.sonraki, bugunIso).ana}</span>
          </Baglanti>
        ))}
        {kalan > 0 ? (
          <button type="button" className="btn" onClick={() => setAcilan({ imza, adet: { ...adetler, [baslik]: adet + KOLON_SAYFA } })}>Daha fazla göster ({Math.min(KOLON_SAYFA, kalan)})</button>
        ) : null}
      </section>
    );
  };
  return (
    <div className="dl2-pano">
      {sutunlar.map((s) => kolon(s.deger, durumTonu(s.deger), kayitlar.filter((r) => (r.durum ?? "").trim() === s.deger)))}
      {durumsuz.length ? kolon("Durum yok", "tas", durumsuz) : null}
    </div>
  );
}

/** The address holds a record (`k`, `m`) or a document (`b`): not the list's own state, so the list leaves it alone. */
const kayitAdresi = (hash: string): boolean => {
  const p = new URLSearchParams(hash.split("?")[1] ?? "");
  return p.has("k") || p.has("m") || p.has("b");
};

export function DosyaListesi({ okuma, simdi }: { okuma: OfisIzgara | null; simdi: Date }) {
  const oturum = useOturum();
  const [d, setD] = useState<ListeDurumu>(() => adresOku(location.hash));
  const { sekme, f, sira } = d;
  const [bicim, setBicim] = useState<Bicim>(bicimOku);
  const [esAcik, setEsAcik] = useState(false);
  const [gosterilen, setGosterilen] = useState<{ imza: string; adet: number }>({ imza: "", adet: SAYFA });
  const bugunIso = bugun(simdi);
  // rows know the hour too: a hearing that has passed reads "Sonuç bekleniyor", not "Bugün" in red
  const zaman = zamanIso(simdi);
  const sayilar = useMemo(() => SEKMELER.map((ad) => satirlar(ad, okuma).length), [okuma]);
  const takim = oturum.magaza?.baglanti?.ekip;
  const ekip = useMemo(() => (takim ?? []).map((e) => ({ kisa: e.kisa, ad: e.ad })), [takim]);
  // old rows hold full names, new ones short names: every spelling the team list can place becomes the short name
  const ham = useMemo(() => sorumluKisaYap(satirlar(sekme, okuma), ekip), [sekme, okuma, ekip]);
  const kisa = oturum.profil?.kisa;
  const ben = kisa && ekip.some((e) => e.kisa === kisa) ? kisa : "";
  const kayitlar = useMemo(() => sirala(suz(ham, f, bugunIso, ben), sira, bugunIso), [ham, f, bugunIso, ben, sira]);
  const secenekler = useMemo(() => {
    const adlar = new Map(ekip.map((e) => [e.kisa, e.ad]));
    return {
      durum: secenekSayimi(ham, f, "durum", bugunIso, ben),
      sorumlu: secenekSayimi(ham, f, "sorumlu", bugunIso, ben).map((x) => {
        const ad = adlar.get(x.deger);
        return ad === undefined ? { ...x, diger: true } : { ...x, etiket: ad && ad !== x.deger ? `${ad} (${x.deger})` : x.deger };
      }),
      buro: secenekSayimi(ham, f, "buro", bugunIso, ben),
    };
  }, [ham, f, bugunIso, ben, ekip]);
  const muv = sekme === "Müvekkiller";
  const durum = sekmeDurumu(sekme, okuma);
  const imza = adresYaz(d);
  const adet = gosterilen.imza === imza ? gosterilen.adet : SAYFA;
  const gorunen = useMemo(() => kayitlar.slice(0, adet), [kayitlar, adet]);
  const kalan = kayitlar.length - gorunen.length;

  // the address follows the state without a history entry of its own: Back from a record lands on this same list
  useEffect(() => {
    if (location.hash !== imza && !kayitAdresi(location.hash)) history.replaceState(null, "", imza);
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
  const etkin: Bicim = muv ? "satir" : bicim;
  const suzguc = (yeni: typeof f) => setD({ ...d, f: yeni });
  const suzgecSayisi = f.durumlar.length + f.sorumlular.length + f.burolar.length;
  const hicbiri = f.sorgu === "" && f.gorunum === "hepsi" && suzgecSayisi === 0;
  const hepsiniTemizle = () => setD({ ...d, f: { ...BOS_SUZGEC, gorunum: "hepsi" } });
  const dosyaSekme = sekme as Exclude<Sekme, "Müvekkiller">;

  return (
    <div className="page dl2">
      <div className="tabs" role="tablist">
        {SEKMELER.map((ad, i) => (
          <button key={ad} type="button" className="tab" role="tab" aria-selected={sekme === ad} onClick={() => setD(bosDurum(ad, sira))}>
            {ad} <span className="dl2-n">{sayilar[i]}</span>
          </button>
        ))}
      </div>
      <ListeCubugu
        yerTutucu="Ara: müvekkil, esas, mahkeme, kayıt no  ( / )"
        aramaAdi="Hızlı filtre"
        sorgu={f.sorgu}
        onSorgu={(sorgu) => suzguc({ ...f, sorgu })}
        filtre={<SuzgecPaneli f={f} onF={suzguc} secenekler={secenekler} />}
        sira={{ deger: sira, secenekler: SIRALAR, onDegis: (id) => setD({ ...d, sira: id as Sira }) }}
        ekstra={
          muv ? null : (
            <>
            <EslesmemisDugmesi tur="dosya" acik={esAcik} onAcik={setEsAcik} />
            <div className="dl2-bicim">
              {([["satir", "Satır"], ["kart", "Kart"], ["pano", "Pano"]] as const).map(([k, ad]) => (
                <button key={k} type="button" className="dl2-bic" aria-pressed={bicim === k} onClick={() => sec(k)}>{ad}</button>
              ))}
            </div>
            </>
          )
        }
        say={`${kayitlar.length} ${muv ? "müvekkil" : "dosya"}`}
        gorunumler={GORUNUMLER.filter((g) => !muv || g.deger === "hepsi").map((g) => ({ id: g.deger, ad: g.ad }))}
        gorunum={f.gorunum}
        onGorunum={(id) => { gorunumYaz(id as Gorunum); suzguc({ ...f, gorunum: id as Gorunum }); }}
      />
      <SuzgecCipleri f={f} onF={suzguc} />
      <div className="dl2-liste">
        {kayitlar.length === 0 ? (
          <div className="empty">
            <div className="art neutral"><Ikon ad="folder" /></div>
            {ham.length > 0 ? (
              <>
                <h3>Bu süzgeçlerle {muv ? "müvekkil" : "dosya"} yok.</h3>
                <button type="button" className="btn" disabled={hicbiri} onClick={hepsiniTemizle}>Süzgeçleri temizle</button>
              </>
            ) : durum.durum === "salt_okunur" ? (
              <h3>Bu sekme okundu ve bir başlık tekrarladığı için yalnız okunur.</h3>
            ) : (
              <>
                <h3>Önce tablolara bağlanın</h3>
                <p>Kayıtlar her açılışta tablodan okunur. Bu cihazda kopyası tutulmaz.</p>
              </>
            )}
          </div>
        ) : (
          <>
            {muv ? (
              <div className="dl2-satirlar">{gorunen.map((r, i) => <MuvekkilSatiri key={`${r.kayit ?? ""}-${i}`} r={r} />)}</div>
            ) : etkin === "pano" ? (
              <Pano kayitlar={kayitlar} bugunIso={zaman} imza={imza} />
            ) : etkin === "kart" ? (
              <div className="dl2-kartlar">{gorunen.map((r, i) => <KartGorunum key={`${r.kayit ?? ""}-${i}`} r={r} sekme={dosyaSekme} bugunIso={zaman} />)}</div>
            ) : (
              <div className="dl2-satirlar">{gorunen.map((r, i) => <SatirGorunum key={`${r.kayit ?? ""}-${i}`} r={r} sekme={dosyaSekme} bugunIso={zaman} />)}</div>
            )}
            {kalan > 0 && etkin !== "pano" ? (
              <button type="button" className="btn dl2-daha" onClick={() => setGosterilen({ imza, adet: adet + SAYFA })}>Daha fazla göster ({Math.min(SAYFA, kalan)})</button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

