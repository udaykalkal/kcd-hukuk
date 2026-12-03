import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Ikon } from "../app/Ikon";
import { bugun as bugunIso, tarihOku } from "../../cekirdek/tarih";

/** "2026-12-01" as the field shows it: "01.12.2026"; an empty or odd value gives "". */
export function tarihMetni(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : "";
}

/** Any "2026-12-03" inside a sentence written as a lawyer reads it ("03.12.2026"): for lines built from stored values. */
export function isoTarihleriYaz(metin: string): string {
  return metin.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, "$3.$2.$1");
}

/** The ISO day of a typed text (GG.AA.YYYY with a four-digit year, or YYYY-AA-GG), "" when it is not a real day (29.02.2025). */
export function tarihCoz(metin: string): string {
  const s = metin.trim();
  if (!/^(\d{1,2}[./]\d{1,2}[./]\d{4}|\d{4}-\d{2}-\d{2})$/.test(s)) return "";
  const r = tarihOku(s);
  return r.ok ? r.deger : "";
}

/** Digits typed one after the other get their dots: "01122026" gives "01.12.2026"; text with dots or dashes is left as typed. */
function bicimle(girdi: string): string {
  const s = girdi.trim();
  if (/^\d+$/.test(s)) {
    const d = s.slice(0, 8);
    return d.length > 4 ? `${d.slice(0, 2)}.${d.slice(2, 4)}.${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}.${d.slice(2)}` : d;
  }
  return s.replace(/[^\d./-]/g, "").slice(0, 10);
}

function gunEkle(iso: string, n: number): string {
  const [y = 0, a = 1, g = 1] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(y, a - 1, g + n));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const GUNLER = ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"];

/** The quick choice beside the field: "Bugün" (the default), "Dün" for a day that has passed (a service date), "Yarın" for a day to come. */
export type TarihKisayol = "bugun" | "dun" | "yarin";
const KISAYOL: Record<TarihKisayol, { ad: string; gun: number }> = { bugun: { ad: "Bugün", gun: 0 }, dun: { ad: "Dün", gun: -1 }, yarin: { ad: "Yarın", gun: 1 } };

const isoGun = (yil: number, ay: number, g: number) => `${yil}-${String(ay + 1).padStart(2, "0")}-${String(g).padStart(2, "0")}`;

/** The month grid of the small calendar: Monday first, blanks before the 1st. One day is reachable by Tab; the arrow keys move between days. */
function AyIzgarasi({ yil, ay, secili, bugun, odak, onSec, onTus }: { yil: number; ay: number; secili: string; bugun: string; odak: string; onSec: (iso: string) => void; onTus: (e: KeyboardEvent<HTMLDivElement>) => void }) {
  const ilk = (new Date(Date.UTC(yil, ay, 1)).getUTCDay() + 6) % 7;
  const gunSayisi = new Date(Date.UTC(yil, ay + 1, 0)).getUTCDate();
  const hucreler: (number | null)[] = [...Array<null>(ilk).fill(null), ...Array.from({ length: gunSayisi }, (_, i) => i + 1)];
  return (
    <div className="tarih-izgara" role="grid" aria-label={`${AYLAR[ay]} ${yil}`} onKeyDown={onTus}>
      {GUNLER.map((g) => <span key={g} className="tarih-gun-ad" role="columnheader">{g}</span>)}
      {hucreler.map((g, i) =>
        g === null ? (
          <span key={`b${i}`} />
        ) : (
          <button key={g} type="button" role="gridcell" data-iso={isoGun(yil, ay, g)} tabIndex={isoGun(yil, ay, g) === odak ? 0 : -1} className={`tarih-gun${isoGun(yil, ay, g) === secili ? " secili" : ""}${isoGun(yil, ay, g) === bugun ? " bugun" : ""}`} aria-label={`${g} ${AYLAR[ay]} ${yil}`} aria-selected={isoGun(yil, ay, g) === secili} onClick={() => onSec(isoGun(yil, ay, g))}>{g}</button>
        ),
      )}
    </div>
  );
}

/**
 * The one date field of the program (no browser date picker, which looks different on every system): a text field
 * "GG.AA.YYYY" that puts the dots in as digits are typed and says plainly when the day does not exist, a calendar button
 * inside the field, and at most one quick choice beside it (`kisayol`: "bugun" by default, "dun" for a service date,
 * "yarin" where a day to come is usual, `false` for none). `deger` and `onDegis` carry the ISO day ("2026-12-01"), or ""
 * while the field is empty or not yet a real day. The small calendar opens on the calendar button; the arrow keys move
 * between days, PageUp and PageDown between months, Enter picks, Escape closes it and returns to the button.
 */
export function TarihAlani({ id, deger, onDegis, simdi, kisayol = true, takvim = true, etiket }: { id: string; deger: string; onDegis: (iso: string) => void; simdi?: Date; kisayol?: boolean | TarihKisayol; takvim?: boolean; etiket?: string }) {
  const [metin, setMetin] = useState(() => tarihMetni(deger));
  const [dokunuldu, setDokunuldu] = useState(false);
  const [acik, setAcik] = useState(false);
  const [gorunen, setGorunen] = useState<{ yil: number; ay: number } | null>(null);
  const [odak, setOdak] = useState("");
  const odakIste = useRef(false);
  const kap = useRef<HTMLDivElement>(null);
  const uyari = useId();
  const bugun = bugunIso(simdi ?? new Date());
  const kisayolTur: TarihKisayol | null = kisayol === false ? null : kisayol === true ? "bugun" : kisayol;

  // a value set from outside (a form cleared for "bir tane daha", an edit window opening) replaces the text
  useEffect(() => {
    if (deger !== tarihCoz(metin)) setMetin(tarihMetni(deger));
    // only a change of the value itself matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deger]);
  // keyboard moves put the focus on the lit day once it is drawn
  useEffect(() => {
    if (!acik || !odakIste.current) return;
    odakIste.current = false;
    kap.current?.querySelector<HTMLElement>(`[data-iso="${odak}"]`)?.focus();
  }, [acik, odak, gorunen]);

  const gecerli = tarihCoz(metin);
  const tam = /^\d{1,2}[./]\d{1,2}[./]\d{4}$/.test(metin.trim()) || /^\d{4}-\d{2}-\d{2}$/.test(metin.trim());
  const hata = metin.trim() === "" ? "" : gecerli ? "" : tam ? `${metin.trim()} diye bir gün yok.` : dokunuldu ? "Günü GG.AA.YYYY olarak yazın." : "";

  function yaz(m: string) {
    setMetin(m);
    onDegis(tarihCoz(m));
  }
  const sec = (iso: string) => {
    setMetin(tarihMetni(iso));
    onDegis(iso);
    setAcik(false);
    kap.current?.querySelector<HTMLElement>("button[aria-expanded]")?.focus();
  };
  function odakla(iso: string) {
    setOdak(iso);
    setGorunen({ yil: Number(iso.slice(0, 4)), ay: Number(iso.slice(5, 7)) - 1 });
    odakIste.current = true;
  }
  function takvimAc() {
    if (acik) {
      setAcik(false);
      return;
    }
    const k = gecerli || bugun;
    setGorunen({ yil: Number(k.slice(0, 4)), ay: Number(k.slice(5, 7)) - 1 });
    setOdak(k);
    odakIste.current = true;
    setAcik(true);
  }
  const kay = (n: number) => {
    if (!gorunen) return;
    const d = new Date(Date.UTC(gorunen.yil, gorunen.ay + n, 1));
    setGorunen({ yil: d.getUTCFullYear(), ay: d.getUTCMonth() });
    setOdak(isoGun(d.getUTCFullYear(), d.getUTCMonth(), 1));
  };
  function izgaraTus(e: KeyboardEvent<HTMLDivElement>) {
    const adim: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const n = adim[e.key];
    if (n !== undefined) {
      e.preventDefault();
      odakla(gunEkle(odak, n));
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      const d = new Date(Date.UTC(Number(odak.slice(0, 4)), Number(odak.slice(5, 7)) - 1 + (e.key === "PageUp" ? -1 : 1), 1));
      const son = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
      odakla(isoGun(d.getUTCFullYear(), d.getUTCMonth(), Math.min(Number(odak.slice(8, 10)), son)));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const [y = 0, a = 1] = [Number(odak.slice(0, 4)), Number(odak.slice(5, 7))];
      odakla(isoGun(y, a - 1, e.key === "Home" ? 1 : new Date(Date.UTC(y, a, 0)).getUTCDate()));
    }
  }

  return (
    <div className="tarih-alani" ref={kap}>
      <div className="tarih-sira">
        <div className="tarih-alan">
          <input
            id={id}
            className="input tarih-girdi"
            inputMode="numeric"
            autoComplete="off"
            placeholder="GG.AA.YYYY" // katman: baslik-degil
            maxLength={10}
            {...(etiket ? { "aria-label": etiket } : {})}
            aria-invalid={hata ? true : undefined}
            aria-describedby={hata ? uyari : undefined}
            value={metin}
            onChange={(e) => yaz(bicimle(e.target.value))}
            onBlur={() => {
              setDokunuldu(true);
              const g = tarihCoz(metin);
              if (g) setMetin(tarihMetni(g));
            }}
          />
          {takvim ? <button type="button" className="btn ghost icon sm tarih-takvim" aria-expanded={acik} aria-haspopup="dialog" aria-label="Takvimden seç" onClick={takvimAc}><Ikon ad="calendar" sm /></button> : null}
        </div>
        {kisayolTur ? <button type="button" className="btn ghost sm tarih-kisayol" onClick={() => sec(gunEkle(bugun, KISAYOL[kisayolTur].gun))}>{KISAYOL[kisayolTur].ad}</button> : null}
      </div>
      {hata ? <p id={uyari} role="alert" className="small bad tarih-hata">{hata}</p> : null}
      {acik && gorunen ? (
        <div className="tarih-pencere" role="dialog" aria-label="Takvimden gün seç" onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            setAcik(false);
            e.currentTarget.parentElement?.querySelector<HTMLElement>("button[aria-expanded]")?.focus();
          }
        }}>
          <div className="tarih-baslik">
            <button type="button" className="btn ghost icon sm" aria-label="Önceki ay" onClick={() => kay(-1)}><Ikon ad="chevL" sm /></button>
            <span aria-live="polite">{AYLAR[gorunen.ay]} {gorunen.yil}</span>
            <button type="button" className="btn ghost icon sm" aria-label="Sonraki ay" onClick={() => kay(1)}><Ikon ad="chevR" sm /></button>
          </div>
          <AyIzgarasi yil={gorunen.yil} ay={gorunen.ay} secili={gecerli} bugun={bugun} odak={odak} onSec={sec} onTus={izgaraTus} />
        </div>
      ) : null}
    </div>
  );
}
