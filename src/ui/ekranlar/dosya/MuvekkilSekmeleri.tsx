import { useMemo, useSyncExternalStore } from "react";
import { sorumluKisaYap } from "../../../alan/dosya/sorguListe";
import type { DosyaTur } from "../../../alan/dosya/sorgular";
import { bugun as bugunIso } from "../../../cekirdek/tarih";
import { belgeGorunumu, taslakSatirlari } from "../../../oturum/belgeVeri";
import { liraMetni } from "../../../cekirdek/para";
import { muvekkilMalisi } from "../../../oturum/maliVeri";
import { useYeni } from "../../app/yeniBaglam";
import { useOturum } from "../../kancalar";
import { BelgeSatirlari } from "../belge/BelgeSatirlari";
import { kayitsizMi, taslaklariDinle, taslaklarOku } from "../belge/taslakDurum";
import { KayitEylemleri } from "../ortak/KayitEylemleri";
import { SatirGorunum } from "./DosyaSatiri";
import { DriveListesi } from "./DriveListesi";
import { gorevAltSatiri, gunMetni, KAPALI_DURUM } from "./IsBlok";
import { KlasoruSimdiAc } from "./KlasoruSimdiAc";
import type { MuvekkilOzeti } from "./MuvekkilVeri";

const SEKME_AD: Record<DosyaTur, "Davalar" | "İcra" | "Soruşturma" | "Arabuluculuk"> = { dava: "Davalar", icra: "İcra", sorusturma: "Soruşturma", arabuluculuk: "Arabuluculuk" };

const BOS = (metin: string) => <p className="muted">{metin}</p>;

/** "D-0001" as a link to its page, in the muted line under a record. */
function DosyaBaglantisi({ no }: { no: string }) {
  return no ? <a href={`#dosyalar?k=${encodeURIComponent(no)}`}>{no}</a> : null;
}

/** Dosyalar: this client's dosyalar in the Dosyalar list's own row, the open ones first and the closed ones under them. */
export function DosyalarSekmesi({ ozet, ekip, simdi }: { ozet: MuvekkilOzeti; ekip: readonly { kisa: string; ad: string }[]; simdi: Date }) {
  const yeni = useYeni();
  const gun = bugunIso(simdi);
  const satirlar = useMemo(() => {
    const kisa = sorumluKisaYap(ozet.dosyalar.map((d) => d.satir), ekip);
    return ozet.dosyalar.map((d, i) => ({ ...d, satir: kisa[i] ?? d.satir }));
  }, [ozet.dosyalar, ekip]);
  const liste = (kapali: boolean) => satirlar.filter((d) => d.kapali === kapali);
  const grup = (baslik: string, kapali: boolean) => {
    const l = liste(kapali);
    if (l.length === 0) return null;
    return (
      <section aria-label={baslik}>
        <h3 className="card-t dy-alt-baslik">{baslik}<span className="count">{l.length}</span></h3>
        <div className="dl2-satirlar">
          {l.map((d) => <SatirGorunum key={`${d.tur}-${d.satir.kayit ?? ""}`} r={d.satir} sekme={SEKME_AD[d.tur]} bugunIso={gun} />)}
        </div>
      </section>
    );
  };
  if (satirlar.length === 0) {
    return (
      <div className="empty compact">
        <p>Bu müvekkilin dosyası yok.</p>
        <button type="button" className="btn sm" onClick={() => yeni.ac("Dosya")}>Yeni dosya</button>
      </div>
    );
  }
  return <div>{grup("Açık dosyalar", false)}{grup("Kapalı dosyalar", true)}</div>;
}

/** İş: görev, toplantı and not of the client and of its dosyalar; each row ticks, edits and removes as everywhere. */
export function IsSekmesi({ ozet, muvekkil, simdi }: { ozet: MuvekkilOzeti; muvekkil: string; simdi: Date }) {
  const yeni = useYeni();
  const gun = bugunIso(simdi);
  const gorevler = [...ozet.gorevler].sort((a, b) => Number(KAPALI_DURUM.test(a.durum.trim().toLocaleLowerCase("tr"))) - Number(KAPALI_DURUM.test(b.durum.trim().toLocaleLowerCase("tr"))));
  return (
    <div>
      <section aria-label="Görev ve toplantı">
        <div className="bel-head">
          <h3 className="card-t">Görev ve toplantı<span className="count">{gorevler.length}</span></h3>
          <span className="grow" />
          <button type="button" className="btn sm" onClick={() => yeni.ac("Görev")}>Görev ekle</button>
        </div>
        {gorevler.length === 0 ? BOS("Bu müvekkilin görevi ya da toplantısı yok.") : null}
        <ul className="rows">
          {gorevler.map((g) => {
            const alt = gorevAltSatiri({ ...g, tur: g.tur }, gun);
            const bitti = KAPALI_DURUM.test(g.durum.trim().toLocaleLowerCase("tr"));
            return (
              <li key={g.kayit} title={g.kayit} className={`row ke-satir${bitti ? " ke-bitti-satir" : ""}`}>
                <span className="dy-is-ana">
                  <span className="ke-baslik">{g.gorev}</span>
                  <span className={`small dy-is-meta${alt.gec ? " dy-is-gec" : ""}`}>{alt.metin}{alt.metin && g.dosyaNo ? " · " : ""}<DosyaBaglantisi no={g.dosyaNo} /></span>
                </span>
                <KayitEylemleri tur={g.tur === "Toplantı" ? "toplanti" : "gorev"} kayitNo={g.kayit} baslik={g.gorev} dosya={g.dosyaNo} durum={g.durum} simdi={simdi} />
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-label="Not">
        <div className="bel-head dy-alt-baslik">
          <h3 className="card-t">Not<span className="count">{ozet.notlar.length}</span></h3>
          <span className="grow" />
          <button type="button" className="btn sm" onClick={() => yeni.ac("Not", { muvekkil })}>Not ekle</button>
        </div>
        {ozet.notlar.length === 0 ? BOS("Bu müvekkilin notu yok.") : null}
        <ul className="rows">
          {ozet.notlar.map((n) => {
            const alt = [n.kim.trim(), n.tarih.trim() ? gunMetni(n.tarih) : ""].filter(Boolean).join(" · ");
            return (
              <li key={n.kayit} title={n.kayit} className="row ke-satir">
                <span className="dy-is-ana">
                  <span className="ke-baslik">{n.metin}</span>
                  <span className="small dy-is-meta">{alt}{alt && n.bagli !== muvekkil ? " · " : ""}{n.bagli !== muvekkil ? <DosyaBaglantisi no={n.bagli} /> : null}</span>
                </span>
                <KayitEylemleri tur="not" kayitNo={n.kayit} baslik={n.metin.slice(0, 40)} dosya={n.bagli} simdi={simdi} />
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/** Takvim: the coming hearings and open süreler across the client's open dosyalar, nearest first. */
export function TakvimSekmesi({ ozet, simdi }: { ozet: MuvekkilOzeti; simdi: Date }) {
  if (ozet.takvim.length === 0) return <div className="empty compact"><p>Yaklaşan duruşma ya da süre yok.</p></div>;
  return (
    <ul className="rows nx-list" aria-label="Yaklaşan duruşma ve süreler">
      {ozet.takvim.map((r) => (
        <li key={`${r.dosya}-${r.anahtar}`} className="row tall nx">
          <span className={`when num dl2-s-${r.ton}`}>{r.zaman}</span>
          <span className="main">
            <span className="t">{r.ne}</span>
            <span className="s num">{r.alt}{r.alt && !r.alt.includes(r.dosya) ? " · " : ""}{r.alt.includes(r.dosya) ? null : <DosyaBaglantisi no={r.dosya} />}</span>
          </span>
          {r.kayit && (r.tur === "durusma" || r.tur === "sure") ? <KayitEylemleri tur={r.tur} kayitNo={r.kayit} baslik={r.ne} dosya={r.dosya} simdi={simdi} /> : null}
        </li>
      ))}
    </ul>
  );
}

/** Belgeler: the client's Drive folder as it stands, and the document records of its dosyalar (with this session's unsaved drafts). */
export function BelgelerSekmesi({ ozet, muvekkil, drive, simdi }: { ozet: MuvekkilOzeti; muvekkil: string; drive: string; simdi: Date }) {
  const o = useOturum();
  const taslaklar = useSyncExternalStore(taslaklariDinle, taslaklarOku, taslaklarOku);
  const nolar = useMemo(() => new Set(ozet.dosyalar.map((d) => (d.satir.kayit ?? "").toUpperCase())), [ozet.dosyalar]);
  const satirlar = useMemo(() => {
    const bellek = taslaklar.filter((t) => kayitsizMi(t) && nolar.has(t.dosyaNo.toUpperCase())).map((t) => ({ id: t.id, ad: t.ad, dosyaNo: t.dosyaNo, tur: t.sablon }));
    const g = o.magaza && o.profil ? belgeGorunumu(o.magaza, bellek, o.profil.kisa) : null;
    const hepsi = g?.satirlar ?? taslakSatirlari(bellek, o.profil?.kisa ?? "oturum");
    return hepsi.filter((s) => s.dosya !== null && nolar.has(s.dosya.toUpperCase()));
  }, [o.magaza, o.profil, taslaklar, nolar]);
  return (
    <div>
      <h3 className="card-t dy-alt-baslik">Müvekkil klasörü</h3>
      {drive.trim() ? <DriveListesi klasor={drive} /> : (
        <p className="muted dy-bel-bos">Bu müvekkile Drive klasörü bağlanmamış. <KlasoruSimdiAc muvekkil={muvekkil} /></p>
      )}
      <h3 className="card-t dy-alt-baslik">Dosyalarındaki belgeler<span className="count">{satirlar.length}</span></h3>
      {satirlar.length === 0 ? BOS("Bu müvekkilin dosyalarında kayıtlı belge yok.") : <BelgeSatirlari satirlar={satirlar} bugun={bugunIso(simdi)} taslaklar={taslaklar} />}
    </div>
  );
}

const para = (k: number): string => `${liraMetni(k as never)} TL`;
const trGun = (iso: string): string => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");

/** Mali: the client's agreements with instalments, payments and masraf lines; only what the session's store holds. */
export function MaliSekmesi({ mali, ad = "" }: { mali: NonNullable<ReturnType<typeof muvekkilMalisi>>; ad?: string }) {
  const tahsilatlar = mali.tahsilatlar.filter((t) => !t.silindi);
  const bos = mali.anlasmalar.length === 0 && tahsilatlar.length === 0 && (mali.masraf?.satirlar.length ?? 0) === 0;
  const eslesmemis = ad === "" ? null : (
    <p className="small"><a className="link" href={`#mali?e=${encodeURIComponent(ad)}`}>Eşleşmemiş kayıtlarda ara: {ad}</a></p>
  );
  if (bos) return <div className="empty compact"><p>Bu müvekkil için anlaşma, tahsilat ya da masraf kaydı yok.</p>{eslesmemis}</div>;
  return (
    <div>
      {eslesmemis}
      <section aria-label="Anlaşmalar">
        <h3 className="card-t dy-alt-baslik">Anlaşmalar<span className="count">{mali.anlasmalar.length}</span></h3>
        {mali.anlasmalar.length === 0 ? BOS("Anlaşma yok.") : null}
        <ul className="rows">
          {mali.anlasmalar.map((a) => (
            <li key={a.kayitNo} className="row tall">
              <span className="main">
                <span className="t">{a.tur || a.kayitNo} · {para(a.tutar)}</span>
                <span className="s num">{a.kayitNo} · ödenen %{a.odenenOran}{a.dosya ? " · " : ""}<DosyaBaglantisi no={a.dosya} />{a.taksitler.length ? ` · ${a.taksitler.length} taksit` : ""}</span>
                {a.taksitler.filter((t) => t.durum !== "Ödendi").map((t) => <span key={t.no} className="s num">Taksit {t.no}: {trGun(t.vade)} · {para(t.tutar)} · {t.durum}</span>)}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Tahsilatlar">
        <h3 className="card-t dy-alt-baslik">Tahsilatlar<span className="count">{tahsilatlar.length}</span></h3>
        {tahsilatlar.length === 0 ? BOS("Tahsilat yok.") : null}
        <ul className="rows">
          {tahsilatlar.map((t) => (
            <li key={t.kayitNo} className="row">
              <span className="main"><span className="t">{para(t.net)}</span><span className="s num">{trGun(t.tarih)}{t.aciklama ? ` · ${t.aciklama}` : ""}</span></span>
            </li>
          ))}
        </ul>
      </section>
      {mali.masraf ? (
        <section aria-label="Masraflar">
          <h3 className="card-t dy-alt-baslik">Masraflar<span className="count">{mali.masraf.satirlar.length}</span></h3>
          {mali.masraf.satirlar.length === 0 ? BOS("Masraf kaydı yok.") : <p className="small">Avans {para(mali.masraf.avans)} · masraf {para(mali.masraf.gider)} · bakiye {para(mali.masraf.bakiye)}</p>}
          <ul className="rows">
            {mali.masraf.satirlar.filter((s) => !s.silindi).map((s) => (
              <li key={s.kayitNo} className="row">
                <span className="main"><span className="t">{s.nevi || s.aciklama || s.kayitNo}</span><span className="s num">{trGun(s.tarih)}{s.aciklama && s.nevi ? ` · ${s.aciklama}` : ""}{s.dosyaNo ? " · " : ""}<DosyaBaglantisi no={s.dosyaNo} /></span></span>
                <span className="num">{s.gider !== null ? `− ${para(s.gider)}` : s.gelir !== null ? `+ ${para(s.gelir)}` : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
