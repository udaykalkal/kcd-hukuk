import { Fragment, useMemo, useState } from "react";
import { arabuluculukSatirlari, davaSatirlari, icraSatirlari, listeDurumu, muvekkilSatirlari, sorusturmaSatirlari, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { BOS_SUZGEC, basHarf, durumTonu, sayim, sirala, sonrakiBilgi, suz, type Gorunum, type Satir, type Sira, type Suzgec, type Ton } from "../../../alan/dosya/sorguListe";
import { bugun } from "../../../cekirdek/tarih";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { useOturum } from "../../kancalar";

const DOSYA = ["Davalar", "İcra", "Soruşturma", "Arabuluculuk", "Müvekkiller"] as const;
type Sekme = (typeof DOSYA)[number];
type Bicim = "satir" | "kart" | "pano";

const SEKME_TON: Record<Exclude<Sekme, "Müvekkiller">, { ton: Ton; ikon: IkonAd }> = {
  Davalar: { ton: "deniz", ikon: "scale" },
  İcra: { ton: "kum", ikon: "coins" },
  Soruşturma: { ton: "gul", ikon: "search" },
  Arabuluculuk: { ton: "yaprak", ikon: "users" },
};

const GORUNUMLER: { deger: Gorunum; ad: string }[] = [
  { deger: "hepsi", ad: "Tümü" },
  { deger: "benim", ad: "Benim dosyalarım" },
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

function ac(r: Satir, muvekkil: boolean): (() => void) | undefined {
  const no = r.kayit;
  if (!no) return undefined;
  return () => {
    location.hash = `dosyalar?${muvekkil ? "m" : "k"}=${encodeURIComponent(no)}`;
  };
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
  return <span className="dl2-rozet" title={ad}>{basHarf(ad)}</span>;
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

function SatirGorunum({ r, sekme, bugunIso }: { r: Satir; sekme: Exclude<Sekme, "Müvekkiller">; bugunIso: string }) {
  const t = SEKME_TON[sekme];
  const tikla = ac(r, false);
  return (
    <button type="button" className="dl2-satir" disabled={!tikla} onClick={tikla}>
      <Kutu ton={t.ton} ikon={t.ikon} />
      <span className="dl2-orta"><Baslik r={r} /><Orta r={r} /><Ayrinti r={r} /></span>
      <Hap durum={r.durum} />
      <Tarih r={r} sekme={sekme} bugunIso={bugunIso} />
      <Rozet ad={r.sorumlu} />
    </button>
  );
}

function KartGorunum({ r, sekme, bugunIso }: { r: Satir; sekme: Exclude<Sekme, "Müvekkiller">; bugunIso: string }) {
  const t = SEKME_TON[sekme];
  const tikla = ac(r, false);
  return (
    <button type="button" className="dl2-kart" disabled={!tikla} onClick={tikla}>
      <span className="dl2-kart-ust"><Kutu ton={t.ton} ikon={t.ikon} /><Hap durum={r.durum} /><span className="dl2-bosluk" /><Rozet ad={r.sorumlu} /></span>
      <Baslik r={r} />
      <Orta r={r} />
      <Ayrinti r={r} />
      <Tarih r={r} sekme={sekme} bugunIso={bugunIso} />
    </button>
  );
}

function MuvekkilSatiri({ r }: { r: Satir }) {
  const tikla = ac(r, true);
  return (
    <button type="button" className="dl2-satir dl2-mv" disabled={!tikla} onClick={tikla}>
      <Kutu ton="gok" ikon="user" />
      <span className="dl2-orta">
        <span className="dl2-l1">{r.ad}</span>
        <span className="dl2-l2"><Ayrik parcalar={[r.tur, r.telefon, r.eposta]} /></span>
        <span className="dl2-l3"><span>Derdest {r.derdest ?? ""} · Toplam {r.toplam ?? ""}</span></span>
      </span>
      <Hap durum={r.durum} />
      <Rozet ad={r.sorumlu} />
    </button>
  );
}

function Pano({ kayitlar, bugunIso }: { kayitlar: Satir[]; bugunIso: string }) {
  const sutunlar = sayim(kayitlar, "durum");
  const durumsuz = kayitlar.filter((r) => !(r.durum ?? "").trim());
  const kolon = (baslik: string, ton: Ton, liste: Satir[]) => (
    <section key={baslik} className="dl2-kolon" aria-label={baslik}>
      <h3 className={`dl2-kolon-b dl2-t-${ton}`}><span>{baslik}</span><span className="dl2-n">{liste.length}</span></h3>
      {liste.map((r, i) => {
        const tikla = ac(r, false);
        return (
          <button key={`${r.kayit ?? ""}-${i}`} type="button" className="dl2-mini" disabled={!tikla} onClick={tikla}>
            <span className="dl2-l1">{r.muvekkil}</span>
            {r.konu ? <span className="dl2-l2">{r.konu}</span> : null}
            <span className="dl2-l2">{sonrakiBilgi(r.sonraki, bugunIso).ana}</span>
          </button>
        );
      })}
    </section>
  );
  return (
    <div className="dl2-pano">
      {sutunlar.map((s) => kolon(s.deger, durumTonu(s.deger), kayitlar.filter((r) => (r.durum ?? "").trim() === s.deger)))}
      {durumsuz.length ? kolon("Durum yok", "tas", durumsuz) : null}
    </div>
  );
}

function Grup({ baslik, alan, secili, rows, tonlu, ac: degis }: { baslik: string; alan: string; secili: readonly string[]; rows: Satir[]; tonlu?: boolean; ac: (v: string) => void }) {
  const liste = sayim(rows, alan);
  if (liste.length === 0) return null;
  return (
    <fieldset className="dl2-grup">
      <legend>{baslik}</legend>
      {liste.map((s) => (
        <label key={s.deger} className="dl2-sec">
          <input type="checkbox" aria-label={s.deger} checked={secili.includes(s.deger)} onChange={() => degis(s.deger)} />
          {tonlu ? <span className={`dl2-nokta dl2-d-${durumTonu(s.deger)}`} /> : null}
          <span className="dl2-sec-ad">{s.deger}</span>
          <span className="dl2-n">{s.adet}</span>
        </label>
      ))}
    </fieldset>
  );
}

const degistir = (liste: readonly string[], v: string): string[] => (liste.includes(v) ? liste.filter((x) => x !== v) : [...liste, v]);

export function DosyaListesi({ okuma, simdi }: { okuma: OfisIzgara | null; simdi: Date }) {
  const oturum = useOturum();
  const [sekme, setSekme] = useState<Sekme>("Davalar");
  const [f, setF] = useState<Suzgec>(BOS_SUZGEC);
  const [bicim, setBicim] = useState<Bicim>(bicimOku);
  const [sira, setSira] = useState<Sira>("sonraki");
  const [panel, setPanel] = useState(false);
  const bugunIso = bugun(simdi);
  const sayilar = useMemo(() => DOSYA.map((ad) => satirlar(ad, okuma).length), [okuma]);
  const ham = useMemo(() => satirlar(sekme, okuma), [sekme, okuma]);
  const kisa = oturum.profil?.kisa;
  const ben = (kisa ? oturum.magaza?.baglanti?.ekip.find((e) => e.kisa === kisa)?.ad : "") ?? "";
  const kayitlar = useMemo(() => sirala(suz(ham, f, bugunIso, ben), sira, bugunIso), [ham, f, bugunIso, ben, sira]);
  const muv = sekme === "Müvekkiller";
  const bos = f.sorgu === "" && f.gorunum === "hepsi" && f.durumlar.length + f.sorumlular.length + f.burolar.length === 0;
  const durum = sekmeDurumu(sekme, okuma);

  function sec(b: Bicim) {
    setBicim(b);
    bicimYaz(b);
  }
  const etkin: Bicim = muv ? "satir" : bicim;

  return (
    <div className="page dl2">
      <div className="tabs" role="tablist">
        {DOSYA.map((ad, i) => (
          <button key={ad} type="button" className="tab" role="tab" aria-selected={sekme === ad} onClick={() => { setSekme(ad); setF(BOS_SUZGEC); }}>
            {ad} <span className="dl2-n">{sayilar[i]}</span>
          </button>
        ))}
      </div>
      <div className="dl2-govde">
        <button type="button" className="btn dl2-ac" aria-expanded={panel} onClick={() => setPanel((p) => !p)}>Filtreler</button>
        <aside className={`dl2-panel${panel ? " dl2-acik" : ""}`} aria-label="Filtreler">
          <h2 className="dl2-panel-b">Filtreler</h2>
          <fieldset className="dl2-grup">
            <legend>Görünümler</legend>
            {GORUNUMLER.filter((g) => !muv || g.deger === "hepsi").map((g) => (
              <button key={g.deger} type="button" className="dl2-gor" aria-pressed={f.gorunum === g.deger} onClick={() => setF({ ...f, gorunum: g.deger })}>{g.ad}</button>
            ))}
          </fieldset>
          <Grup baslik="Durum" alan="durum" secili={f.durumlar} rows={ham} tonlu ac={(v) => setF({ ...f, durumlar: degistir(f.durumlar, v) })} />
          <Grup baslik="Avukat" alan="sorumlu" secili={f.sorumlular} rows={ham} ac={(v) => setF({ ...f, sorumlular: degistir(f.sorumlular, v) })} />
          <Grup baslik="Büro" alan="buro" secili={f.burolar} rows={ham} ac={(v) => setF({ ...f, burolar: degistir(f.burolar, v) })} />
          <button type="button" className="btn dl2-temiz" disabled={bos} onClick={() => setF(BOS_SUZGEC)}>Temizle</button>
        </aside>
        <div className="dl2-liste">
          <div className="dl2-arac">
            <div className="input-icon dl2-q">
              <Ikon ad="search" />
              <input className="input" type="search" placeholder="Müvekkil, karşı taraf, mahkeme, esas, kayıt no" aria-label="Hızlı filtre" value={f.sorgu} onChange={(e) => setF({ ...f, sorgu: e.target.value })} />
            </div>
            {muv ? null : (
              <div className="dl2-bicim">
                {([["satir", "Satır"], ["kart", "Kart"], ["pano", "Pano"]] as const).map(([k, ad]) => (
                  <button key={k} type="button" className="dl2-bic" aria-pressed={bicim === k} onClick={() => sec(k)}>{ad}</button>
                ))}
              </div>
            )}
            <select className="dl2-sira" aria-label="Sıralama" value={sira} onChange={(e) => setSira(e.target.value as Sira)}>
              <option value="sonraki">Sonraki duruşma</option>
              <option value="muvekkil">Müvekkil</option>
              <option value="kayit">Kayıt no</option>
            </select>
            <span className="grow" />
            <span className="small faint num">{kayitlar.length} {muv ? "müvekkil" : "dosya"}</span>
          </div>
          {kayitlar.length === 0 ? (
            <div className="empty">
              <div className="art neutral"><Ikon ad="folder" /></div>
              {ham.length > 0 ? (
                <>
                  <h3>Bu süzgeçle eşleşen kayıt yok</h3>
                  <button type="button" className="btn" onClick={() => setF(BOS_SUZGEC)}>Süzgeci temizle</button>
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
          ) : muv ? (
            <div className="dl2-satirlar">{kayitlar.map((r, i) => <MuvekkilSatiri key={`${r.kayit ?? ""}-${i}`} r={r} />)}</div>
          ) : etkin === "pano" ? (
            <Pano kayitlar={kayitlar} bugunIso={bugunIso} />
          ) : etkin === "kart" ? (
            <div className="dl2-kartlar">{kayitlar.map((r, i) => <KartGorunum key={`${r.kayit ?? ""}-${i}`} r={r} sekme={sekme as Exclude<Sekme, "Müvekkiller">} bugunIso={bugunIso} />)}</div>
          ) : (
            <div className="dl2-satirlar">{kayitlar.map((r, i) => <SatirGorunum key={`${r.kayit ?? ""}-${i}`} r={r} sekme={sekme as Exclude<Sekme, "Müvekkiller">} bugunIso={bugunIso} />)}</div>
          )}
        </div>
      </div>
    </div>
  );
}
