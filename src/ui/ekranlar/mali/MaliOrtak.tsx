import { trKarsilastir } from "../../../cekirdek/sirala";
import { MakbuzKesildi } from "./MakbuzKesildi";
import { TarihGir } from "./TarihGir";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { satirlar as maliSatirlari, SORUMLUSUZ } from "../../../alan/mali/sorgular";
import type { MaliGirdi, MaliSatir, MaliSecenek, Para, Secim } from "../../../alan/mali/tip";
import { csvMetni } from "../../../cekirdek/csv";
import { bugun as bugunIso } from "../../../cekirdek/tarih";
import { gelirOkundu, maliGirdisi } from "../../../oturum/maliPano";
import { Pencere, SayfaliListe, TarihAlani } from "../../ds";
import { Ikon } from "../../app/Ikon";
import { useOturum } from "../../kancalar";
import { AcilirMenu, MenuOgesi } from "../ortak/AcilirMenu";
import { FiltrePaneli, type FiltreGrubu } from "../ortak/FiltrePaneli";
import { DONEMLER, donemAraligi, durumAdresi, durumOku, gunMetni, kurusMetni, paraMetni, type DonemId, type MaliDurum } from "./maliDurum";
import { EYLEM_IKONU } from "../../ikonHaritasi";

/** The page's state, kept in the address (`#mali?s=…&d=…`): tab, period, filters, view, sort, search. */
export function useMaliDurum(): [MaliDurum, (k: Partial<MaliDurum>) => void] {
  const [durum, setDurum] = useState<MaliDurum>(() => durumOku(location.hash));
  const son = useRef(durum);
  son.current = durum;
  useEffect(() => {
    const dinle = () => setDurum(durumOku(location.hash));
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, []);
  const guncelle = useCallback((k: Partial<MaliDurum>) => {
    const d = son.current;
    const y = { ...d, ...k, ...(k.p === false ? { es: null } : {}) };
    if (k.p === true && !d.p) history.pushState({ maliPencere: true }, "", durumAdresi(y));
    else if (k.p === false && d.p && (history.state as { maliPencere?: boolean } | null)?.maliPencere) {
      // the pop-up was opened by a step of its own: closing it is Back, so Back and Close are the same thing
      history.back();
    } else history.replaceState(history.state, "", durumAdresi(y));
    son.current = y;
    setDurum(y);
  }, []);
  return [durum, guncelle];
}

/** The rows every Mali view reads, and the period and filters cutting them. `okundu` is false for a person the Gelir file is not shared with. */
export function useMaliVeri(simdi: Date, durum: MaliDurum): { girdi: MaliGirdi | null; okundu: boolean; secenek: MaliSecenek; bugun: string } {
  const o = useOturum();
  const m = o.magaza;
  const bugun = bugunIso(simdi);
  const girdi = useMemo(() => (m && o.profil ? maliGirdisi(m) : null), [m, o.profil]);
  const okundu = m !== null && gelirOkundu(m);
  const { donem, bas, bit, buro, sorumlu } = durum;
  const secenek = useMemo<MaliSecenek>(() => ({ ...donemAraligi({ donem, bas, bit }, bugun), ...(buro.length ? { buro } : {}), ...(sorumlu.length ? { sorumlu } : {}), simdi: bugun }), [donem, bas, bit, buro, sorumlu, bugun]);
  return { girdi, okundu, secenek, bugun };
}

/** The filter groups of the "Filtreler" panel: the büros and sorumlus the office's müvekkiller carry, with how many. */
export function filtreGruplari(girdi: MaliGirdi | null, durum: MaliDurum): FiltreGrubu[] {
  const say = (l: readonly string[]): { deger: string; adet: number }[] => {
    const h = new Map<string, number>();
    for (const x of l) h.set(x, (h.get(x) ?? 0) + 1);
    return [...h.entries()].sort(([a], [b]) => trKarsilastir(a, b)).map(([deger, adet]) => ({ deger, adet }));
  };
  const muv = girdi?.muvekkiller ?? [];
  const sor = [...muv.map((m) => m.sorumlu.trim()), ...(girdi?.tahsilatlar ?? []).map((t) => t.sorumlu.trim()), ...(girdi?.masraflar ?? []).map((x) => x.sorumlu.trim())].filter(Boolean);
  const sorSay = say(sor);
  return [
    { id: "buro", ad: "Büro", secili: durum.buro, secenekler: say(muv.flatMap((m) => m.buro)) },
    { id: "sorumlu", ad: "Avukat", secili: durum.sorumlu, secenekler: [...sorSay, ...(sorSay.length ? [{ deger: SORUMLUSUZ, adet: muv.filter((m) => m.sorumlu.trim() === "").length }] : [])] },
  ];
}

export const MaliFiltre = ({ girdi, durum, guncelle, ek }: { girdi: MaliGirdi | null; durum: MaliDurum; guncelle: (k: Partial<MaliDurum>) => void; ek?: ReactNode }) => (
  <FiltrePaneli gruplar={filtreGruplari(girdi, durum)} onDegis={(id, secili) => guncelle(id === "buro" ? { buro: secili } : { sorumlu: secili })} onTemizle={() => guncelle({ buro: [], sorumlu: [] })} ek={ek} />
);

/** The period switch: Bu ay · Bu yıl · Geçen yıl · Tümü · iki tarih arası (two day fields). */
export function DonemSecici({ durum, guncelle }: { durum: MaliDurum; guncelle: (k: Partial<MaliDurum>) => void }) {
  return (
    <>
      <select className="select sm" aria-label="Dönem" value={durum.donem} onChange={(e) => guncelle({ donem: e.target.value as DonemId })}>
        {DONEMLER.map((d) => <option key={d.id} value={d.id}>{d.ad}</option>)}
      </select>
      {durum.donem === "aralik" ? (
        <>
          <TarihAlani id="mali-bas" etiket="Başlangıç günü" deger={durum.bas} onDegis={(bas) => guncelle({ bas })} kisayol={false} takvim={false} />
          <TarihAlani id="mali-bit" etiket="Bitiş günü" deger={durum.bit} onDegis={(bit) => guncelle({ bit })} kisayol={false} takvim={false} />
        </>
      ) : null}
    </>
  );
}

/** An amount, written as the page writes it: zero as "—", in plain ink (only an owed balance is coloured, and says so in words). */
export function Tutar({ p }: { p: Para | number }) {
  return <span className="num">{typeof p === "number" ? kurusMetni(p) : paraMetni(p)}</span>;
}

/** The ⋯ of a ledger row: the one place a row can be removed; the answer carries "Geri al". */
export function SatirMenusu({ ad, onSil, onDuzenle, ekler = [] }: { ad: string; onSil: () => void; onDuzenle?: () => void; ekler?: readonly { ad: string; calis: () => void }[] }) {
  return (
    <AcilirMenu etiket="⋯" ad={`${ad} işlemleri`} sinif="btn ghost sm">
      {(kapat) => (
        <>
          {onDuzenle ? <MenuOgesi ikon={EYLEM_IKONU.duzenle} onClick={() => { kapat(); onDuzenle(); }}>Düzenle</MenuOgesi> : null}
          {ekler.map((e) => <MenuOgesi key={e.ad} ikon={EYLEM_IKONU.tamamla} onClick={() => { kapat(); e.calis(); }}>{e.ad}</MenuOgesi>)}
          <MenuOgesi ikon="arsiv" tehlikeli onClick={() => { kapat(); onSil(); }}>Sil…</MenuOgesi>
        </>
      )}
    </AcilirMenu>
  );
}

/** The file the page builds itself: no server, no address, nothing sent. */
export function csvIndir(ad: string, metin: string): void {
  const url = URL.createObjectURL(new Blob([metin], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = ad;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const muvAdresi = (no: string): string => `#dosyalar?m=${encodeURIComponent(no)}&s=mali`;
export { muvAdresi };

/**
 * The rows behind a figure in a window: search, 50 a page, the total of what is listed, "CSV indir". Rows that are listed but
 * not counted (silindi, iptal, iade) are struck and left out of the total.
 */
export function SatirlarPenceresi({ baslik, secim, girdi, secenek, onKapat }: { baslik: string; secim: Secim; girdi: MaliGirdi; secenek: MaliSecenek; onKapat: () => void }) {
  const satirlar = useMemo(() => maliSatirlari(girdi, secenek, secim), [girdi, secenek, secim]);
  const toplam = useMemo(() => {
    const p: Para = {};
    for (const s of satirlar) if (!s.sayilmaz) p[s.kod] = (p[s.kod] ?? 0) + s.tutar;
    return p;
  }, [satirlar]);
  const tutar = (s: MaliSatir): string => paraMetni({ [s.kod]: s.tutar });
  const indir = () => csvIndir("mali-satirlar.csv", csvMetni(["Tarih", "Tür", "Kayıt", "Müvekkil", "Dosya", "Açıklama", "Tutar", "Sayılmaz"], satirlar.map((s) => [gunMetni(s.tarih, s.ay), s.tur, s.kayitNo, s.ad, s.dosyaNo, s.aciklama, tutar(s), s.sayilmaz ? "evet" : ""])));
  return (
    <Pencere baslik={baslik} altBaslik={`${satirlar.length.toLocaleString("tr-TR")} kayıt`} boyut="L" onKapat={onKapat} alt={<><span className="small grow">Toplam: <Tutar p={toplam} /></span><button type="button" className="btn" onClick={indir}>CSV indir</button><button type="button" className="btn primary" onClick={onKapat}>Kapat</button></>}>
      <SayfaliListe
        etiket={baslik}
        ogeler={satirlar}
        bos="Bu rakamın arkasında kayıt yok."
        metin={(s) => `${s.ad} ${s.kayitNo} ${s.aciklama} ${s.dosyaNo} ${s.tur} ${gunMetni(s.tarih, s.ay)}`}
        satirlar={(sayfa) => (
          <div className="grid-box mali-tablo">
            <table className="grid" aria-label={`${baslik}: kayıtlar`}>
              <thead><tr>{["Tarih", "Tür", "Müvekkil", "Dosya", "Açıklama", "Tutar"].map((b, i) => <th key={b} className={i === 5 ? "r" : ""}><div className="th">{b}</div></th>)}</tr></thead>
              <tbody>
                {sayfa.map((s) => (
                  <tr key={s.id} className={s.sayilmaz ? "mali-sayilmaz" : ""}>
                    <td className="num">{secim.hedef === "tarihsiz" && !s.sayilmaz ? <TarihGir tur={s.tur} kayitNo={s.kayitNo} ad={`${s.ad || s.tur} ${s.kayitNo}`} /> : gunMetni(s.tarih, s.ay) || "Tarih yok"}</td>
                    <td>{s.tur}{s.sayilmaz ? " (sayılmaz)" : ""}{secim.hedef === "esmmKesilmemis" && s.tur === "Tahsilat" && !s.sayilmaz ? <> <MakbuzKesildi kayitNo={s.kayitNo} ad={`${s.ad || s.tur} ${s.kayitNo}`} /></> : null}</td>
                    <td>{s.muvekkilNo ? <a href={muvAdresi(s.muvekkilNo)}>{s.ad || "Müvekkil"}</a> : <a href="#mali?s=eslesmemis">{s.ad || "Eşleşmemiş"}</a>}</td>
                    <td className="num">{s.dosyaNo ? <a href={`#dosyalar?k=${encodeURIComponent(s.dosyaNo)}`}>{s.dosyaNo}</a> : ""}</td>
                    <td>{s.aciklama}</td>
                    <td className="num r"><Tutar p={{ [s.kod]: s.tutar }} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      />
    </Pencere>
  );
}

/** The small lock that says amounts stay on this screen; beside the period select, once per tab. */
export function MaliKilit() {
  return <span className="mali-kilit" role="img" title="Tutarlar bu ekranda kalır, modele gitmez." aria-label="Tutarlar bu ekranda kalır, modele gitmez."><Ikon ad="lock" sm /></span>;
}
