import { useEffect, useMemo, useState } from "react";
import { bugunuBol } from "../../../alan/bugun/bol";
import { gelenKutusu, ikiHafta, selamlama, type Satir } from "../../../alan/bugun/sorgular";
import { kayitAnahtari } from "../../../cekirdek/kayit";
import { bugun as bugunIso } from "../../../cekirdek/tarih";
import { bugunVeriKur } from "../../../oturum/bugunVeri";
import { ofisIzgara } from "../../../oturum/ortak";
import { gazeteGetir, type GazeteMadde } from "../../../servis/gazete";
import { useOturum, useSorgu } from "../../kancalar";
import { KayitEylemleri, type EylemSonucu, type EylemTuru } from "../ortak/KayitEylemleri";

const GUN_ADI = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const AY_ADI = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const SAYFA_ESIK = 50;
const GUNDEM_SINIR = 12;

const gunNo = (iso: string): number => Number(iso.slice(8, 10));
const ayAdi = (iso: string): string => AY_ADI[Number(iso.slice(5, 7)) - 1] ?? "";
const haftaGunu = (iso: string): number => new Date(`${iso}T12:00:00Z`).getUTCDay();
const trGun = (iso: string): string => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");

function aralik(a: string, b: string): string {
  if (a === b) return `${gunNo(a)} ${ayAdi(a)}`;
  if (a.slice(0, 7) === b.slice(0, 7)) return `${gunNo(a)}–${gunNo(b)} ${ayAdi(a)}`;
  return `${gunNo(a)} ${ayAdi(a)}–${gunNo(b)} ${ayAdi(b)}`;
}

function bas(ad: string): string {
  const kelimeler = ad.trim().split(/\s+/).filter((k) => k !== "");
  if (kelimeler.length === 1) return (kelimeler[0] ?? "").slice(0, 3).toLocaleUpperCase("tr");
  return kelimeler.map((k) => k.charAt(0)).join("").slice(0, 3).toLocaleUpperCase("tr");
}

function tercihOku(): "benim" | "herkes" {
  try {
    return localStorage.getItem("kcd2:bugunFiltre") === "benim" ? "benim" : "herkes";
  } catch {
    return "herkes";
  }
}

function kaydir(id: string) {
  document.getElementById(id)?.scrollIntoView?.({ behavior: "smooth", block: "start" });
}

/** The kind a row of the agenda is to the actions: an arabuluculuk row is a meeting when it is a görev row (G-), else a hearing. */
function eylemTuru(x: Satir): EylemTuru {
  if (x.tur === "arabuluculuk") return x.kayitNo.toUpperCase().startsWith("G-") ? "toplanti" : "durusma";
  return x.tur;
}

const TUR_ETIKET: Record<Satir["tur"], string> = { durusma: "Duruşma", sure: "Süre", toplanti: "Toplantı", gorev: "Görev", arabuluculuk: "Arabuluculuk" };
function ton(s: Satir): string {
  if (s.tur === "durusma") return "deniz";
  if (s.tur === "toplanti") return "gok";
  if (s.tur === "arabuluculuk") return "yaprak";
  if (s.tur === "gorev") return "tas";
  return s.acil === "kirmizi" ? "kiremit" : s.acil === "sari" ? "gul" : "kum";
}

type Gazete =
  | { faz: "okunuyor" }
  | { faz: "hata"; metin: string }
  | { faz: "hazir"; tarih: string; maddeler: GazeteMadde[] };

/**
 * The morning page: what I have today and in the next two weeks (durusma, süre, meeting, görev), what is overdue, and
 * on the right the day's Resmî Gazete titles. It owns no command; a görev is ticked with the görev slice's command.
 */
/** How many overdue rows show before "Tümünü göster". */
const GECIKEN_ILK = 5;
/** Titles about the laws and work of a law office: shown before the rest of the day's gazette. */
const ONCELIKLI = /muhakeme|icra|iflas|avukat|baro|noter|hâkim|savcı|yargı|adalet|arabulucu|tebligat|harç|iş kanunu|borçlar|ticaret kanunu|tüketici|kira|infaz|ceza|vergi usul|kişisel veri|anayasa mahkemesi/i;

export function Bugun({ simdi }: { simdi: Date }) {
  const o = useOturum();
  const okuma = useSorgu(ofisIzgara);
  const [filtre, setFiltre] = useState<"benim" | "herkes">(tercihOku);
  const [gorulen, setGorulen] = useState<ReadonlySet<string>>(new Set());
  const [eskiAcik, setEskiAcik] = useState(false);
  // the overdue list never pushes today off the screen: five rows, the rest on request
  const [gecikenAcik, setGecikenAcik] = useState(false);
  const [eskiSayi, setEskiSayi] = useState(SAYFA_ESIK);
  const [gazete, setGazete] = useState<Gazete>({ faz: "okunuyor" });
  // what was finished on this page stays on it, struck through, until the page is left; then it leaves the open lists
  const [yapilan, setYapilan] = useState<Readonly<Record<string, { satir: Satir; bolum: string; gun: string; sira: number }>>>({});
  const veri = useMemo(() => {
    if (!o.magaza || !o.profil) return null;
    const v = bugunVeriKur(o.magaza, { kim: o.profil.kisa, bekleyen: o.bekleyen, pasifler: o.pasifler });
    // a record moved to the archive stays in its tab: it no longer counts as a live row of the agenda
    const emekli = new Set(okuma?.emekli ?? []);
    const canli = (no: string): boolean => !emekli.has(kayitAnahtari(no));
    return { ...v, gorevler: v.gorevler.filter((g) => canli(g.kayitNo)), sureler: v.sureler.filter((x) => canli(x.kayitNo)), durusmalar: v.durusmalar.filter((d) => canli(d.kayitNo)) };
  }, [o.magaza, o.profil, o.bekleyen, o.pasifler, okuma]);
  const p = { simdi, filtre, gorulen };
  const gunIso = bugunIso(simdi);

  useEffect(() => {
    let iptal = false;
    setGazete({ faz: "okunuyor" });
    // The made-up office build has no relay and no network: the service answers with its own refusal instead of a failed request.
    const getir: typeof fetch = import.meta.env.MODE === "sahte" ? () => Promise.reject(new Error("no network")) : fetch;
    void gazeteGetir(gunIso, import.meta.env.DEV, getir).then((s) => {
      if (iptal) return;
      setGazete(s.ok ? { faz: "hazir", tarih: s.tarih, maddeler: s.maddeler } : { faz: "hata", metin: s.metin });
    });
    return () => {
      iptal = true;
    };
  }, [gunIso]);

  const secimDegis = (f: "benim" | "herkes") => {
    setFiltre(f);
    try {
      localStorage.setItem("kcd2:bugunFiltre", f);
    } catch {
      /* the choice then lasts until the page is closed */
    }
  };

  if (!veri) {
    return (
      <div className="page bugun">
        <div className="page-h"><div className="grow"><h2>İyi günler</h2><p>Tablolara bağlanın ve kim olduğunuzu seçin.</p></div></div>
        <div className="tiles">
          {["Bugün", "Bu hafta", "Süre · 14 gün", "Geciken"].map((ad) => (
            <a className="tile" href="#bugun" key={ad}><span className="n num">—</span><span className="tl-txt"><span className="eyebrow">{ad}</span></span></a>
          ))}
        </div>
      </div>
    );
  }

  const s = selamlama(veri, p);
  const h = ikiHafta(veri, p);
  const eskiler = gelenKutusu(veri, p).filter((x) => x.tur === "sonuc");
  // a day whose only row was finished here stays on the page, with that row struck through
  const gunDolu = (g: (typeof h.gunler)[number]): boolean => g.satirlar.length > 0 || Object.values(yapilan).some((y) => y.bolum === g.gun);
  const dolu = h.gunler.filter(gunDolu);
  const bloklar: ({ tur: "gun"; gun: (typeof h.gunler)[number] } | { tur: "bos"; metin: string })[] = [];
  let bosBas = "";
  let bosSon = "";
  const bosKapat = () => {
    if (bosBas !== "") bloklar.push({ tur: "bos", metin: `${aralik(bosBas, bosSon)} · boş` });
    bosBas = "";
  };
  for (const g of h.gunler) {
    if (!gunDolu(g)) {
      if (bosBas === "") bosBas = g.gun;
      bosSon = g.gun;
    } else {
      bosKapat();
      bloklar.push({ tur: "gun", gun: g });
    }
  }
  bosKapat();

  const gundemSirali =
    gazete.faz === "hazir"
      ? gazete.maddeler
          // what a law office reads first: court decisions, then changes to the laws it works with every day. A title is
          // not tied to single dosyalar here: matching a word of the title to a dosya's subject named cases that had
          // nothing to do with it.
          .map((m, i) => ({ m, i, sira: m.bolum === "Yargı" ? 0 : ONCELIKLI.test(m.baslik) ? 1 : 2 }))
          .sort((a, b) => a.sira - b.sira || a.i - b.i)
          .slice(0, GUNDEM_SINIR)
      : [];

  const hatirla = (x: Satir, bolum: string, sira: number) => (r: EylemSonucu) =>
    setYapilan((m) => {
      const { [x.kayitNo]: _, ...kalan } = m;
      return r === "tamam" ? { ...kalan, [x.kayitNo]: { satir: x, bolum, gun: gunIso, sira } } : kalan;
    });
  /** The open rows of a part of the page, then the ones finished here that the sheet no longer lists as open. */
  const yapilanlarla = (bolum: string, acik: readonly Satir[]): { satir: Satir; yapildi: boolean }[] => {
    const liste = acik.map((satir) => ({ satir, yapildi: false }));
    // A finished row stays where it was: a row that jumps away under the hand makes the next tick land on another görev.
    for (const y of Object.values(yapilan).filter((y) => y.bolum === bolum && !acik.some((a) => a.kayitNo === y.satir.kayitNo)).sort((a, b) => a.sira - b.sira))
      liste.splice(Math.min(y.sira, liste.length), 0, { satir: y.satir, yapildi: true });
    return liste;
  };

  function satirGor(x: Satir, bolum: string, yapildi = false, sira = 0) {
    const geciken = bolum === "geciken";
    const t = ton(x);
    const baslik = x.dosya ? <a className="bg-t bg-bag" href={`#dosyalar?k=${encodeURIComponent(x.dosya)}`}>{x.baslik}</a> : <span className="bg-t">{x.baslik}</span>;
    return (
      <li key={`${x.tur}-${x.kayitNo}`} className={`bg-row${x.dosya ? " bg-link" : ""}${yapildi ? " ke-bitti-satir" : ""}`}>
        <span className="bg-saat num">{x.saat || "—"}</span>
        <span className={`bg-tur bg-t-${t}`}>{TUR_ETIKET[x.tur]}</span>
        <span className="bg-main">{baslik}{x.alt || yapildi ? <span className="bg-alt">{yapildi ? `Tamamlandı ${trGun(yapilan[x.kayitNo]?.gun ?? gunIso).slice(0, 5)}` : x.alt}</span> : null}</span>
        <span className="bg-end">
          {filtre === "herkes" && x.sorumlu ? <span className="bg-kim" title={x.sorumlu}>{bas(x.sorumlu)}</span> : null}
          {geciken && x.dosya ? <a className="btn ghost sm bg-ust" href={`#dosyalar?k=${encodeURIComponent(x.dosya)}`}>Dosyayı aç</a> : null}
          <KayitEylemleri tur={eylemTuru(x)} kayitNo={x.kayitNo} baslik={x.baslik} {...(x.dosya ? { dosya: x.dosya } : {})} yapildi={yapildi} simdi={simdi} onDegisti={hatirla(x, bolum, sira)} />
        </span>
      </li>
    );
  }

  /** One day's rows. Today splits in two when an hour has passed: "Sonuç bekleniyor" (result first), then "Sırada". */
  function gunSatirlari(gun: string, satirlar: readonly Satir[]) {
    const liste = yapilanlarla(gun, satirlar);
    const goster = (l: typeof liste) => <ul className="bg-rows">{l.map((y, i) => satirGor(y.satir, gun, y.yapildi, i))}</ul>;
    if (gun !== gunIso) return goster(liste);
    const bekNo = new Set(bugunuBol(liste.map((y) => y.satir), gunIso, simdi).bekleyen.map((r) => r.kayitNo));
    if (bekNo.size === 0) return goster(liste);
    const bek = liste.filter((y) => bekNo.has(y.satir.kayitNo));
    const sirada = liste.filter((y) => !bekNo.has(y.satir.kayitNo));
    return (
      <>
        <h4 className="bg-alt-baslik bg-bekliyor">Sonuç bekleniyor</h4>
        {goster(bek)}
        {sirada.length > 0 ? <h4 className="bg-alt-baslik">Sırada</h4> : null}
        {sirada.length > 0 ? goster(sirada) : null}
      </>
    );
  }

  const kutular = [
    { ad: "Bugün", sayi: h.sayilar.bugun, alt: "kayıt", git: dolu[0]?.gun === gunIso ? `bg-gun-${gunIso}` : "bg-ajanda", ton: "" },
    { ad: "Bu hafta", sayi: h.sayilar.buHafta, alt: "kayıt", git: "bg-ajanda", ton: "" },
    { ad: "Süre · 14 gün", sayi: h.sayilar.sure14, alt: "açık süre", git: "bg-ajanda", ton: "" },
    { ad: "Geciken", sayi: h.sayilar.geciken, alt: "süre ve görev", git: h.sayilar.geciken > 0 ? "bg-geciken" : "bg-ajanda", ton: h.sayilar.geciken > 0 ? " bad" : "" },
  ];

  return (
    <div className="page bugun">
      <div className="page-h">
        <div className="grow">
          <h2>İyi günler, {s.ad}</h2>
          <p>{s.tarihUzun}</p>
        </div>
        <div className="seg" role="group" aria-label="Kimin işleri">
          <button type="button" aria-pressed={filtre === "benim"} onClick={() => secimDegis("benim")}>Benim</button>
          <button type="button" aria-pressed={filtre === "herkes"} onClick={() => secimDegis("herkes")}>Herkes</button>
        </div>
      </div>
      <div className="tiles">
        {kutular.map((t) => (
          <button type="button" className={`tile bg-tile${t.ton}`} key={t.ad} onClick={() => kaydir(t.git)}>
            <span className="n num">{t.sayi}</span>
            <span className="tl-txt"><span className="eyebrow">{t.ad}</span><span className="s">{t.alt}</span></span>
          </button>
        ))}
      </div>
      <div className="bg-cols">
        <div className="bg-sol" id="bg-ajanda">
          {h.geciken.length > 0 || Object.values(yapilan).some((y) => y.bolum === "geciken") ? (
            <section className="card bg-geciken" id="bg-geciken" aria-label="Geciken">
              <div className="card-h"><h2 className="card-t">Geciken<span className="count">{h.geciken.length}</span></h2></div>
              <ul className="bg-rows">{yapilanlarla("geciken", gecikenAcik ? h.geciken : h.geciken.slice(0, GECIKEN_ILK)).map((y, i) => satirGor(y.satir, "geciken", y.yapildi, i))}</ul>
              {h.geciken.length > GECIKEN_ILK ? (
                <button type="button" className="btn ghost sm bg-daha" aria-expanded={gecikenAcik} onClick={() => setGecikenAcik(!gecikenAcik)}>
                  {gecikenAcik ? "Daha az göster" : `Tümünü göster (${h.geciken.length})`}
                </button>
              ) : null}
            </section>
          ) : null}
          <section className="bg-ajanda" aria-label="Ajanda">
            {dolu.length === 0 ? <p className="bg-bos-tum">Önümüzdeki iki hafta için kayıt yok.</p> : null}
            {dolu.length > 0
              ? bloklar.map((b) =>
                  b.tur === "bos" ? (
                    <p key={b.metin} className="bg-bos">{b.metin}</p>
                  ) : (
                    <div key={b.gun.gun} className={`bg-gun${[0, 6].includes(haftaGunu(b.gun.gun)) ? " bg-hsonu" : ""}`} id={`bg-gun-${b.gun.gun}`}>
                      <h3 className="bg-gun-h">
                        <span>{b.gun.etiket ? `${b.gun.etiket} · ` : ""}{GUN_ADI[haftaGunu(b.gun.gun)]} {gunNo(b.gun.gun)} {ayAdi(b.gun.gun)}</span>
                        {[0, 6].includes(haftaGunu(b.gun.gun)) ? <span className="bg-hs">hafta sonu</span> : null}
                        <span className="count">{b.gun.satirlar.length} kayıt</span>
                      </h3>
                      {gunSatirlari(b.gun.gun, b.gun.satirlar)}
                    </div>
                  ),
                )
              : null}
          </section>
          {h.eskiDurusma > 0 ? (
            <div className="bg-not">
              <span>{h.eskiDurusma} eski duruşmanın sonucu girilmemiş</span>
              <button type="button" className="btn ghost sm" aria-expanded={eskiAcik} onClick={() => setEskiAcik((a) => !a)}>{eskiAcik ? "Gizle" : "Göster"}</button>
            </div>
          ) : null}
          {eskiAcik && eskiler.length > 0 ? (
            <section className="card" aria-label="Eski duruşmalar">
              <ul className="rows">
                {eskiler.slice(0, eskiSayi).map((x) => (
                  <li key={x.id} className="row">
                    <span className="main"><span className="t">{x.baslik}</span><span className="s">{x.alt}</span></span>
                    <span className="btn-row">
                      <a className="btn ghost sm" href="#takvim">Sonucu gir</a>
                      <button type="button" className="btn ghost sm" onClick={() => setGorulen((g) => new Set([...g, x.id]))}>Tamam</button>
                    </span>
                  </li>
                ))}
              </ul>
              {eskiler.length > eskiSayi ? <div className="card-b"><button type="button" className="btn sm" onClick={() => setEskiSayi((n) => n + SAYFA_ESIK)}>Daha fazla</button></div> : null}
            </section>
          ) : null}
          {h.veriBulgu > 0 ? (
            <div className="bg-not">
              <a href="#ayarlar">{h.veriBulgu} veri bulgusu · Ayarlar › Bağlantı ve durum</a>
            </div>
          ) : null}
        </div>
        <aside className="card bg-gundem" aria-label="Hukuki gündem">
          <div className="card-h">
            <h2 className="card-t">Hukuki gündem</h2>
            <span className="grow" />
            <a className="btn ghost sm" href="#hukuk">Tümü</a>
          </div>
          <div className="card-b">
            {gazete.faz === "okunuyor" ? <p className="small muted">Okunuyor…</p> : null}
            {gazete.faz === "hata" ? <p className="small muted" role="status">{gazete.metin}</p> : null}
            {gazete.faz === "hazir" ? <p className="small muted">Resmî Gazete · {trGun(gazete.tarih)}</p> : null}
            {gazete.faz === "hazir" && gundemSirali.length === 0 ? <p className="small muted">Bugün için başlık yok.</p> : null}
            {gundemSirali.length > 0 ? (
              <ul className="bg-gl">
                {gundemSirali.map(({ m, sira }) => (
                  <li key={m.id}>
                    <span className="bg-gtur">{m.bolum === "Yargı" ? "Yargı" : m.tur}</span>
                    <span className="bg-gbas">{m.baslik}</span>
                    {sira === 1 ? <span className="bg-gchip"><span className="chip accent sm">Büroyu ilgilendirebilir</span></span> : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
