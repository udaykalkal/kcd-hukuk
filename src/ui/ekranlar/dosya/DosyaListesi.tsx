import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { arabuluculukSatirlari, davaSatirlari, icraSatirlari, listeDurumu, muvekkilSatirlari, sorusturmaSatirlari, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { BOS_SUZGEC, basHarf, durumTonu, sayim, secenekSayimi, sirala, sorumluKisaYap, sonrakiBilgi, suz, type Gorunum, type Satir, type Sira, type Ton } from "../../../alan/dosya/sorguListe";
import { bugun } from "../../../cekirdek/tarih";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { useOturum } from "../../kancalar";
import { SuzgecCipleri, SuzgecPaneli } from "./DosyaSuzgec";
import { SEKMELER, adresOku, adresYaz, bosDurum, gorunumYaz, type ListeDurumu, type Sekme } from "./listeAdres";

/** Rows drawn at first and per "Daha fazla göster": 750 rows stay light without a virtual list. */
const SAYFA = 100;
type Bicim = "satir" | "kart" | "pano";

const SEKME_TON: Record<Exclude<Sekme, "Müvekkiller">, { ton: Ton; ikon: IkonAd }> = {
  Davalar: { ton: "deniz", ikon: "scale" },
  İcra: { ton: "kum", ikon: "coins" },
  Soruşturma: { ton: "gul", ikon: "search" },
  Arabuluculuk: { ton: "yaprak", ikon: "users" },
};

const GORUNUMLER: { deger: Gorunum; ad: string }[] = [
  { deger: "hepsi", ad: "Tümü" },
  { deger: "benim", ad: "Benim" },
  { deger: "hafta", ad: "Bu hafta duruşmalı" },
  { deger: "sureli", ad: "Süresi yaklaşan" },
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
function Baglanti({ r, muvekkil, className, children }: { r: Satir; muvekkil: boolean; className: string; children: ReactNode }) {
  const no = r.kayit;
  if (!no) return <div className={className} aria-disabled="true">{children}</div>;
  return <a className={className} href={`#dosyalar?${muvekkil ? "m" : "k"}=${encodeURIComponent(no)}`}>{children}</a>;
}

function Ayrik({ parcalar }: { parcalar: (string | undefined)[] }) {
  const dolu = parcalar.filter((p): p is string => Boolean(p && p.trim()));
  return (
    <>
      {dolu.map((p, i) => (
        <Fragment key={i}>
          {i > 0 ? <span className="dl2-ayrac"> · </span> : null}
          <span>{p}</span>
        </Fragment>
      ))}
    </>
  );
}

function Hap({ durum }: { durum: string | undefined }) {
  if (!durum) return null;
  return <span className={`dl2-pill dl2-t-${durumTonu(durum)}`}>{durum}</span>;
}

function Rozet({ ad }: { ad: string | undefined }) {
  if (!ad) return null;
  // a short name from the team list ("AD", "GCB") shows as it is; a full name of a person not on the list shows its initials
  return <span className="dl2-rozet" title={ad}>{/\s/.test(ad.trim()) || ad.trim().length > 4 ? basHarf(ad) : ad.trim()}</span>;
}

function Tarih({ r, sekme, bugunIso }: { r: Satir; sekme: Sekme; bugunIso: string }) {
  const s = sonrakiBilgi(r.sonraki, bugunIso);
  if (s.ton === "yok") return <span className="dl2-tarih dl2-yok">{sekme === "İcra" ? "—" : "Duruşma yok"}</span>;
  return (
    <span className="dl2-tarih">
      <span className={`dl2-ana dl2-s-${s.ton}`}>{s.ana}</span>
      {s.alt ? <span className="dl2-alt">{s.alt}</span> : null}
    </span>
  );
}

function Ayrinti({ r }: { r: Satir }) {
  return (
    <span className="dl2-l3">
      {r.asama ? <span>Aşama: {r.asama}</span> : null}
      {r.sureli ? <span className="dl2-sure">Süre: {r.sureli}</span> : null}
      {r.buro ? <span>{r.buro}</span> : null}
    </span>
  );
}

function Baslik({ r }: { r: Satir }) {
  return <span className="dl2-l1">{r.muvekkil}{r.konu ? ` — ${r.konu}` : ""}</span>;
}

function Orta({ r }: { r: Satir }) {
  return <span className="dl2-l2"><Ayrik parcalar={[r.karsi ? `Karşı taraf: ${r.karsi}` : "", r.merci, r.esas, r.kayit]} /></span>;
}

function Kutu({ ton, ikon }: { ton: Ton; ikon: IkonAd }) {
  return <span className={`dl2-kutu dl2-t-${ton}`}><Ikon ad={ikon} /></span>;
}

/** "03.12 14:00 duruşma": the next hearing in one short line; past dates take the danger tone. */
function TarihSatiri({ r, sekme, bugunIso }: { r: Satir; sekme: Sekme; bugunIso: string }) {
  const s = sonrakiBilgi(r.sonraki, bugunIso);
  if (s.ton === "yok") return null;
  if (s.iso === null || s.gun === null) return <span className="dl2-ts dl2-s-normal">{s.ana}</span>;
  const saat = /(\d{1,2}:\d{2})/.exec(r.sonraki ?? "")?.[1];
  const gun = s.gun === 0 ? "Bugün" : s.gun === 1 ? "Yarın" : `${s.iso.slice(8, 10)}.${s.iso.slice(5, 7)}`;
  const metin = `${gun}${saat ? ` ${saat}` : ""}${sekme === "Davalar" ? " duruşma" : ""}`;
  return <span className={`dl2-ts dl2-s-${s.ton}`} title={s.alt}>{metin}</span>;
}

function SatirGorunum({ r, sekme, bugunIso }: { r: Satir; sekme: Exclude<Sekme, "Müvekkiller">; bugunIso: string }) {
  const t = SEKME_TON[sekme];
  return (
    <Baglanti r={r} muvekkil={false} className="dl2-satir">
      <Kutu ton={t.ton} ikon={t.ikon} />
      <span className="dl2-orta"><Baslik r={r} /><Orta r={r} /></span>
      <span className="dl2-sag">
        <Hap durum={r.durum} />
        <Rozet ad={r.sorumlu} />
        {r.sureli ? <span className="dl2-ts dl2-sure">Süre: {r.sureli}</span> : null}
        <TarihSatiri r={r} sekme={sekme} bugunIso={bugunIso} />
      </span>
    </Baglanti>
  );
}

function KartGorunum({ r, sekme, bugunIso }: { r: Satir; sekme: Exclude<Sekme, "Müvekkiller">; bugunIso: string }) {
  const t = SEKME_TON[sekme];
  return (
    <Baglanti r={r} muvekkil={false} className="dl2-kart">
      <span className="dl2-kart-ust"><Kutu ton={t.ton} ikon={t.ikon} /><Hap durum={r.durum} /><span className="dl2-bosluk" /><Rozet ad={r.sorumlu} /></span>
      <Baslik r={r} />
      <Orta r={r} />
      <Ayrinti r={r} />
      <Tarih r={r} sekme={sekme} bugunIso={bugunIso} />
    </Baglanti>
  );
}

function MuvekkilSatiri({ r }: { r: Satir }) {
  return (
    <Baglanti r={r} muvekkil className="dl2-satir dl2-mv">
      <Kutu ton="gok" ikon="user" />
      <span className="dl2-orta">
        <span className="dl2-l1">{r.ad}</span>
        <span className="dl2-l2"><Ayrik parcalar={[r.tur, r.telefon, r.eposta]} /></span>
        <span className="dl2-l3"><span>Derdest {r.derdest ?? ""} · Toplam {r.toplam ?? ""}</span></span>
      </span>
      <span className="dl2-sag"><Hap durum={r.durum} /><Rozet ad={r.sorumlu} /></span>
    </Baglanti>
  );
}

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

const yazIsleyen = (hedef: EventTarget | null): boolean =>
  hedef instanceof HTMLElement && (hedef.isContentEditable || ["input", "textarea", "select"].includes(hedef.localName));

export function DosyaListesi({ okuma, simdi }: { okuma: OfisIzgara | null; simdi: Date }) {
  const oturum = useOturum();
  const [d, setD] = useState<ListeDurumu>(() => adresOku(location.hash));
  const { sekme, f, sira } = d;
  const [bicim, setBicim] = useState<Bicim>(bicimOku);
  const [gosterilen, setGosterilen] = useState<{ imza: string; adet: number }>({ imza: "", adet: SAYFA });
  const ara = useRef<HTMLInputElement>(null);
  const bugunIso = bugun(simdi);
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

  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || yazIsleyen(e.target)) return;
      e.preventDefault();
      ara.current?.focus();
    };
    document.addEventListener("keydown", tus);
    return () => document.removeEventListener("keydown", tus);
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
      <div className="dl2-ust">
      <div className="dl2-arac">
        <div className="input-icon dl2-q">
          <Ikon ad="search" />
          <input ref={ara} className="input" type="search" placeholder="Ara: müvekkil, esas, mahkeme, kayıt no  ( / )" aria-label="Hızlı filtre" value={f.sorgu} onChange={(e) => suzguc({ ...f, sorgu: e.target.value })} />
        </div>
        <SuzgecPaneli f={f} onF={suzguc} secenekler={secenekler} />
        <select className="dl2-sira" aria-label="Sırala" value={sira} onChange={(e) => setD({ ...d, sira: e.target.value as Sira })}>
          <option value="sonraki">Sonraki duruşma</option>
          <option value="muvekkil">Müvekkil adı</option>
          <option value="kayit">Kayıt no</option>
        </select>
        {muv ? null : (
          <div className="dl2-bicim">
            {([["satir", "Satır"], ["kart", "Kart"], ["pano", "Pano"]] as const).map(([k, ad]) => (
              <button key={k} type="button" className="dl2-bic" aria-pressed={bicim === k} onClick={() => sec(k)}>{ad}</button>
            ))}
          </div>
        )}
        <span className="grow" />
        <span className="small faint num dl2-say" role="status">{kayitlar.length} {muv ? "müvekkil" : "dosya"}</span>
      </div>
      <div className="dl2-gorler" role="group" aria-label="Görünümler">
        {GORUNUMLER.filter((g) => !muv || g.deger === "hepsi").map((g) => (
          <button key={g.deger} type="button" className="chip lg dl2-gor" aria-pressed={f.gorunum === g.deger} onClick={() => { gorunumYaz(g.deger); suzguc({ ...f, gorunum: g.deger }); }}>{g.ad}</button>
        ))}
      </div>
      </div>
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
              <Pano kayitlar={kayitlar} bugunIso={bugunIso} imza={imza} />
            ) : etkin === "kart" ? (
              <div className="dl2-kartlar">{gorunen.map((r, i) => <KartGorunum key={`${r.kayit ?? ""}-${i}`} r={r} sekme={dosyaSekme} bugunIso={bugunIso} />)}</div>
            ) : (
              <div className="dl2-satirlar">{gorunen.map((r, i) => <SatirGorunum key={`${r.kayit ?? ""}-${i}`} r={r} sekme={dosyaSekme} bugunIso={bugunIso} />)}</div>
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

