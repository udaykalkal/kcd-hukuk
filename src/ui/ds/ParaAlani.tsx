import { kurusOku } from "../../cekirdek/para";

/**
 * What a typed or pasted amount becomes while it is typed: whole lira grouped by dots, a comma, at most two decimals.
 * "12500" gives "12.500" and "12.500,5" stays. Typed, a dot is always a thousand separator; pasted (`yapistirma`), a dot
 * with one or two digits after it ("12500.5") is a decimal point. Anything that is not a digit is dropped.
 */
export function paraBicimle(girdi: string, yapistirma = false): string {
  let s = girdi.replace(/[\s ₺]|TL/gi, "");
  let tam: string;
  let ondalik: string | null = null;
  const virgul = s.indexOf(",");
  if (virgul >= 0) {
    tam = s.slice(0, virgul);
    ondalik = s.slice(virgul + 1).replace(/[^\d]/g, "").slice(0, 2);
  } else {
    const son = s.lastIndexOf(".");
    const sonrasi = son >= 0 ? s.slice(son + 1) : "";
    // typed: a dot is always a thousand separator (deleting one digit of "12.500" must give "1.250"); pasted: "12.5" and
    // "12.50" are decimals, "12.500" is a thousand
    if (yapistirma && son > 0 && /^\d{1,2}$/.test(sonrasi)) {
      tam = s.slice(0, son);
      ondalik = sonrasi;
    } else {
      tam = s;
    }
  }
  s = tam.replace(/[^\d]/g, "").replace(/^0+(?=\d)/, "");
  const grup = s.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return ondalik === null ? grup : `${grup === "" ? "0" : grup},${ondalik}`;
}

/** The amount in kuruş, or null when the text is empty or not an amount. */
export function paraKurus(metin: string): number | null {
  if (!metin.trim()) return null;
  const k = kurusOku(metin.endsWith(",") ? metin.slice(0, -1) : metin);
  return k.ok ? k.deger : null;
}

/** An amount of kuruş as the field shows it: "12.500,00". */
export function kurusMetni(kurus: number): string {
  const tam = Math.floor(Math.abs(kurus) / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${tam},${String(Math.abs(kurus) % 100).padStart(2, "0")}`;
}

/**
 * The one money field of the program: a "TL" suffix, grouping while typing, two decimals at most, right-aligned
 * tabular figures. `deger` is the text shown ("12.500,5"); `paraKurus(deger)` gives the kuruş the commands take.
 * A trailing comma is kept while typing; on leaving the field a whole amount gets ",00" only if `tamla` is set.
 */
export function ParaAlani({ id, deger, onDegis, etiket, tamla = false, ...ek }: { id: string; deger: string; onDegis: (metin: string) => void; etiket?: string; tamla?: boolean; "aria-describedby"?: string; "aria-invalid"?: true }) {
  return (
    <span className="para-alani">
      <input
        id={id}
        className="input para-girdi"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0,00"
        {...(etiket ? { "aria-label": etiket } : {})}
        {...ek}
        value={deger}
        onChange={(e) => onDegis(paraBicimle(e.target.value))}
        onPaste={(e) => {
          const metin = e.clipboardData.getData("text");
          const el = e.currentTarget;
          // a paste into the middle of typed digits goes through the ordinary typing path
          if (!metin || (el.value && !(el.selectionStart === 0 && el.selectionEnd === el.value.length))) return;
          e.preventDefault();
          onDegis(paraBicimle(metin, true));
        }}
        onBlur={() => {
          if (!tamla) return;
          const k = paraKurus(deger);
          if (k !== null) onDegis(kurusMetni(k));
        }}
      />
      <span className="para-tl" aria-hidden="true">TL</span>
    </span>
  );
}
