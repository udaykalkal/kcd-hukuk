import { useMemo, useState } from "react";
import { ajanda, bugunGorevleri, bugunSureleri, gelenKutusu, kutucuklar, selamlama, type KutuOgesi } from "../../../alan/bugun/sorgular";
import { bugunVeriKur } from "../../../oturum/bugunVeri";
import { useKomut, useOturum } from "../../kancalar";
import { Ikon } from "../../app/Ikon";

const trGun = (iso: string): string => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");

function tercihOku(): "benim" | "herkes" {
  try {
    return localStorage.getItem("kcd2:bugunFiltre") === "benim" ? "benim" : "herkes";
  } catch {
    return "herkes";
  }
}

/**
 * The morning page (docs/spec/bugun.md): greeting, four tiles, the one inbox, the agenda, the süreler and görevler.
 * It owns no command; every button calls one of another slice or goes to the page that owns the record.
 */
export function Bugun({ simdi }: { simdi: Date }) {
  const o = useOturum();
  const komut = useKomut();
  const [filtre, setFiltre] = useState<"benim" | "herkes">(tercihOku);
  const [kutu, setKutu] = useState<"isim" | "veri">("isim");
  const [gorulen, setGorulen] = useState<ReadonlySet<string>>(new Set());
  const bagli = o.magaza !== null && o.profil !== null;
  const veri = useMemo(() => (o.magaza && o.profil ? bugunVeriKur(o.magaza, { kim: o.profil.kisa, bekleyen: o.bekleyen, pasifler: o.pasifler }) : null), [o.magaza, o.profil, o.bekleyen, o.pasifler]);
  const p = { simdi, filtre, gorulen };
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
          {["Bugün", "Süre · 14 gün", "Görev", "Karar bekleyen"].map((ad) => (
            <a className="tile" href="#bugun" key={ad}><span className="n num">—</span><span className="tl-txt"><span className="eyebrow">{ad}</span></span></a>
          ))}
        </div>
      </div>
    );
  }

  const s = selamlama(veri, p);
  const k = kutucuklar(veri, p);
  const kutuOgeleri = gelenKutusu(veri, p);
  const isimSayi = kutuOgeleri.filter((x) => x.sinif === "isim").length;
  const goster = kutuOgeleri.filter((x) => x.sinif === kutu);
  const a = ajanda(veri, p);
  const sureler = bugunSureleri(veri, p);
  const gorevler = bugunGorevleri(veri, p);
  const cumle = [s.durusmaBugun ? `bugün ${s.durusmaBugun} duruşma` : "bugün duruşma yok", s.arabuluculukBugun ? `${s.arabuluculukBugun} arabuluculuk` : null, s.enYakinSure ? `en yakın süre ${s.enYakinSure.gun === 0 ? "bugün" : `${s.enYakinSure.gun} gün sonra`}` : null].filter(Boolean).join(" · ");

  function dugme(o2: KutuOgesi, d: KutuOgesi["dugmeler"][number]) {
    if (d.komut === "sureTamamla") return <button key={d.etiket} type="button" className="btn sm" disabled={komut.calisiyor} onClick={() => void komut.calistir("sureTamamla", { kayitNo: o2.id.split(":")[1] ?? "" })}>{d.etiket}</button>;
    if (d.komut === "bildirimGerekmiyor") return <button key={d.etiket} type="button" className="btn sm" disabled={komut.calisiyor} onClick={() => void komut.calistir("bildirimGerekmiyor", { dosya: o2.dosya ?? "" })}>{d.etiket}</button>;
    if (d.komut === "benimkiniYaz" || d.komut === "tablodakiniKoru") {
      const id = o2.id.split(":").slice(1).join(":");
      return <button key={d.etiket} type="button" className="btn sm" onClick={() => void (d.komut === "benimkiniYaz" ? o.islem.benimkiniYaz(id) : o.islem.tablodakiniKoru(id))}>{d.etiket}</button>;
    }
    const hedef = d.git === "ayarlar" ? "#ayarlar" : d.komut === "durusmaSonucGir" ? "#takvim" : o2.dosya ? `#dosyalar?k=${encodeURIComponent(o2.dosya)}` : "#ayarlar";
    return <a key={d.etiket} className="btn ghost sm" href={hedef}>{d.etiket}</a>;
  }

  return (
    <div className="page bugun">
      <div className="page-h">
        <div className="grow">
          <h2>İyi günler, {s.ad}</h2>
          <p>{s.tarihUzun} · {cumle}</p>
        </div>
        <div className="seg" role="group" aria-label="Kimin işleri">
          <button type="button" aria-pressed={filtre === "benim"} onClick={() => secimDegis("benim")}>Benim</button>
          <button type="button" aria-pressed={filtre === "herkes"} onClick={() => secimDegis("herkes")}>Herkes</button>
        </div>
      </div>
      <div className="tiles">
        {([["Bugün", k.bugun], ["Süre · 14 gün", k.sure14], ["Görev", k.gorev], ["Karar bekleyen", k.kararBekleyen]] as const).map(([ad, t]) => (
          <a className="tile" href="#bugun" key={ad}>
            <span className="n num">{t.sayi}</span>
            <span className="tl-txt"><span className="eyebrow">{ad}</span><span className="s">{t.alt}</span></span>
          </a>
        ))}
      </div>
      <div className="bugun-cols">
        <div className="col-main">
          <section className="card inbox" aria-label="Karar bekleyen">
            <div className="card-h">
              <h2 className="card-t">Karar bekleyen<span className="count">{kutuOgeleri.length}</span></h2>
              <span className="grow" />
              <div className="seg" role="tablist" aria-label="Karar bekleyen filtresi">
                <button type="button" role="tab" aria-selected={kutu === "isim"} onClick={() => setKutu("isim")}>İşim<span className="count">{isimSayi}</span></button>
                <button type="button" role="tab" aria-selected={kutu === "veri"} onClick={() => setKutu("veri")}>Veri<span className="count">{kutuOgeleri.length - isimSayi}</span></button>
              </div>
            </div>
            {goster.length === 0 ? (
              <div className="empty"><div className="art"><Ikon ad="check" /></div><h3>{kutu === "isim" ? "İş tarafında karar bekleyen yok" : "Veri tarafında karar bekleyen yok"}</h3></div>
            ) : (
              <ul className="rows">
                {goster.map((x) => (
                  <li key={x.id} className="row">
                    <span className="main"><span className="t">{x.baslik}</span><span className="s">{x.alt}</span></span>
                    <span className="btn-row">
                      {x.dugmeler.map((d) => dugme(x, d))}
                      <button type="button" className="btn ghost sm" onClick={() => setGorulen((g) => new Set([...g, x.id]))}>Tamam</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card" aria-label="Ajanda">
            <div className="card-h">
              <h2 className="card-t">Ajanda<span className="count">bugün {a.bugun.length}</span></h2>
              <span className="grow" />
              <a className="btn ghost sm" href="#takvim">Takvim<Ikon ad="chevR" sm /></a>
            </div>
            <div className="card-b">
              <ol className="tl">
                {a.bugun.length === 0 ? <li className="tl-now"><span className="num">—</span><i /></li> : null}
                {a.bugun.map((x, i) => (
                  <li key={`${x.baslik}-${i}`} className={i === a.simdiKonum ? "tl-now" : undefined}>
                    <span className="num">{x.saat || "—"}</span>
                    {x.dosya ? <a href={`#dosyalar?k=${encodeURIComponent(x.dosya)}`}>{x.baslik}</a> : <span>{x.baslik}</span>}
                    {x.sonucGirilmeli ? <a className="chip warn sm" href="#takvim">Sonucu gir</a> : null}
                  </li>
                ))}
              </ol>
              {a.yarin.length ? (
                <div>
                  <h3 className="small muted">Yarın</h3>
                  <ul className="rows">{a.yarin.map((x, i) => <li key={`y-${i}`} className="row"><span className="num">{x.saat || "—"}</span><span>{x.baslik}</span></li>)}</ul>
                </div>
              ) : null}
            </div>
          </section>
        </div>
        <div className="col-side">
          <section className="card" aria-label="Süreler">
            <div className="card-h"><h2 className="card-t">Süreler<span className="count">{sureler.length}</span></h2></div>
            <div className="card-b">
              {sureler.length === 0 ? <p className="small muted">Açık süre yok.</p> : (
                <ul className="rows">
                  {sureler.map((x) => (
                    <li key={x.kayitNo} className="row">
                      <span className="main"><a className="t" href={`#dosyalar?k=${encodeURIComponent(x.dosya)}`}>{x.baslik}</a><span className="s num">{x.dosya} · {trGun(x.guvenliSonGun || x.sonGun)}{x.isaret ? ` · ${x.isaret}` : ""}</span></span>
                      <span className={`chip ${x.ton === "hata" ? "bad" : x.ton === "uyari" ? "warn" : ""} sm`}>{x.kalanGun === 0 ? "bugün" : `${x.kalanGun} gün`}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
          <section className="card" aria-label="Görevler">
            <div className="card-h"><h2 className="card-t">Görevler<span className="count">{gorevler.satirlar.length + gorevler.fazlasi}</span></h2></div>
            <div className="card-b">
              {gorevler.satirlar.length === 0 ? <p className="small muted">Açık görev yok.</p> : (
                <ul className="rows">
                  {gorevler.satirlar.map((x) => (
                    <li key={x.kayitNo} className="row">
                      <label>
                        <input type="checkbox" checked={false} disabled={!bagli || komut.calisiyor} aria-label={`${x.is} tamamlandı`} onChange={() => void komut.calistir("gorevTamamla", { gorev: x.kayitNo })} /> {x.is}
                      </label>
                      <span className={x.gecikti ? "chip bad sm" : "small muted"}>{x.son ? trGun(x.son) : ""}{x.saat ? ` ${x.saat}` : ""}</span>
                    </li>
                  ))}
                </ul>
              )}
              {gorevler.fazlasi > 0 ? <p className="small muted">+{gorevler.fazlasi} görev daha</p> : null}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
