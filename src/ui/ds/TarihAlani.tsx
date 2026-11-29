import { useEffect, useId, useState } from "react";
import { bugun as bugunIso, tarihOku } from "../../cekirdek/tarih";

/** "2026-12-01" as the field shows it: "01.12.2026"; an empty or odd value gives "". */
export function tarihMetni(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : "";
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

/** The month grid of the small calendar: Monday first, blanks before the 1st. */
function AyIzgarasi({ yil, ay, secili, bugun, onSec }: { yil: number; ay: number; secili: string; bugun: string; onSec: (iso: string) => void }) {
  const ilk = (new Date(Date.UTC(yil, ay, 1)).getUTCDay() + 6) % 7;
  const gunSayisi = new Date(Date.UTC(yil, ay + 1, 0)).getUTCDate();
  const hucreler: (number | null)[] = [...Array<null>(ilk).fill(null), ...Array.from({ length: gunSayisi }, (_, i) => i + 1)];
  const iso = (g: number) => `${yil}-${String(ay + 1).padStart(2, "0")}-${String(g).padStart(2, "0")}`;
  return (
    <div className="tarih-izgara" role="grid" aria-label={`${AYLAR[ay]} ${yil}`}>
      {GUNLER.map((g) => <span key={g} className="tarih-gun-ad" role="columnheader">{g}</span>)}
      {hucreler.map((g, i) =>
        g === null ? (
          <span key={`b${i}`} />
        ) : (
          <button key={g} type="button" role="gridcell" className={`tarih-gun${iso(g) === secili ? " secili" : ""}${iso(g) === bugun ? " bugun" : ""}`} aria-label={`${g} ${AYLAR[ay]} ${yil}`} aria-selected={iso(g) === secili} onClick={() => onSec(iso(g))}>{g}</button>
        ),
      )}
    </div>
  );
}

/**
 * The one date field of the program (no browser date picker, which looks different on every system): a text field
 * "GG.AA.YYYY" that puts the dots in as digits are typed and says plainly when the day does not exist, "Bugün" and
 * "Yarın" buttons, and a small calendar that opens on request. `deger` and `onDegis` carry the ISO day ("2026-12-01"),
 * or "" while the field is empty or not yet a real day.
 */
export function TarihAlani({ id, deger, onDegis, simdi, kisayol = true, takvim = true, etiket }: { id: string; deger: string; onDegis: (iso: string) => void; simdi?: Date; kisayol?: boolean; takvim?: boolean; etiket?: string }) {
  const [metin, setMetin] = useState(() => tarihMetni(deger));
  const [dokunuldu, setDokunuldu] = useState(false);
  const [acik, setAcik] = useState(false);
  const [gorunen, setGorunen] = useState<{ yil: number; ay: number } | null>(null);
  const uyari = useId();
  const bugun = bugunIso(simdi ?? new Date());

  // a value set from outside (a form cleared for "bir tane daha", an edit window opening) replaces the text
  useEffect(() => {
    if (deger !== tarihCoz(metin)) setMetin(tarihMetni(deger));
    // only a change of the value itself matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deger]);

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
  };
  function takvimAc() {
    if (!acik) {
      const k = gecerli || bugun;
      setGorunen({ yil: Number(k.slice(0, 4)), ay: Number(k.slice(5, 7)) - 1 });
    }
    setAcik(!acik);
  }
  const kay = (n: number) => {
    if (!gorunen) return;
    const d = new Date(Date.UTC(gorunen.yil, gorunen.ay + n, 1));
    setGorunen({ yil: d.getUTCFullYear(), ay: d.getUTCMonth() });
  };

  return (
    <div className="tarih-alani">
      <div className="tarih-sira">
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
        {kisayol ? (
          <>
            <button type="button" className="btn ghost sm" onClick={() => sec(bugun)}>Bugün</button>
            <button type="button" className="btn ghost sm" onClick={() => sec(gunEkle(bugun, 1))}>Yarın</button>
          </>
        ) : null}
        {takvim ? <button type="button" className="btn ghost sm" aria-expanded={acik} aria-label="Takvimden seç" onClick={takvimAc}>Takvim</button> : null}
      </div>
      {hata ? <p id={uyari} role="alert" className="small bad tarih-hata">{hata}</p> : null}
      {acik && gorunen ? (
        <div className="tarih-pencere" role="dialog" aria-label="Takvimden gün seç" onKeyDown={e => {
          if(e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            setAcik(false);
            e.currentTarget.parentElement?.querySelector<HTMLElement>('button[aria-expanded]')?.focus();
          }
        }}>
          <div className="tarih-baslik">
            <button type="button" className="btn ghost sm" aria-label="Önceki ay" onClick={() => kay(-1)}>‹</button>
            <span>{AYLAR[gorunen.ay]} {gorunen.yil}</span>
            <button type="button" className="btn ghost sm" aria-label="Sonraki ay" onClick={() => kay(1)}>›</button>
          </div>
          <AyIzgarasi yil={gorunen.yil} ay={gorunen.ay} secili={gecerli} bugun={bugun} onSec={sec} />
        </div>
      ) : null}
    </div>
  );
}
