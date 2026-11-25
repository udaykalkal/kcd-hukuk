import type { DosyaGorev, DosyaNot } from "../../../alan/kayit/sorgular";
import { KayitEylemleri } from "../ortak/KayitEylemleri";
import { gorevAltSatiri, gunMetni, KAPALI_DURUM } from "./IsBlok";
import type { TakvimSatiri as TakvimKaydi } from "./MuvekkilVeri";

/** "D-0001" as a link to its page, in the muted line under a record. */
export function DosyaBaglantisi({ no }: { no: string }) {
  return no ? <a href={`#dosyalar?k=${encodeURIComponent(no)}`}>{no}</a> : null;
}

/**
 * The one row of a görev or toplantı: title, the muted line (last day, who has it, the dosya it is for) and the record's own
 * actions. The dosya's İş block and the client's İş tab both draw it, so a task looks and acts the same everywhere.
 */
export function GorevSatiri({ g, gun, simdi, dosya, dosyaBagi = false }: { g: DosyaGorev; gun: string; simdi?: Date | undefined; dosya: string; dosyaBagi?: boolean }) {
  const alt = gorevAltSatiri(g, gun);
  const bitti = KAPALI_DURUM.test(g.durum.trim().toLocaleLowerCase("tr"));
  return (
    <li title={g.kayit} className={`row ke-satir${bitti ? " ke-bitti-satir" : ""}`}>
      <span className="dy-is-ana">
        <span className="ke-baslik">{g.gorev}</span>
        {alt.metin || (dosyaBagi && dosya) ? (
          <span className={`small dy-is-meta${alt.gec ? " dy-is-gec" : ""}`}>
            {alt.metin}
            {alt.metin && dosyaBagi && dosya ? " · " : ""}
            {dosyaBagi ? <DosyaBaglantisi no={dosya} /> : null}
          </span>
        ) : null}
      </span>
      <KayitEylemleri tur={g.tur === "Toplantı" ? "toplanti" : "gorev"} kayitNo={g.kayit} baslik={g.gorev} dosya={dosya} durum={g.durum} simdi={simdi} />
    </li>
  );
}

/** The one row of a not: the text, who and when, and the record's own actions. `bagli` shows the dosya it hangs on when that is not the page's own record. */
export function NotSatiri({ n, dosya, simdi, bagli = "" }: { n: DosyaNot; dosya: string; simdi?: Date | undefined; bagli?: string }) {
  const alt = [n.kim.trim(), n.tarih.trim() ? gunMetni(n.tarih) : ""].filter(Boolean).join(" · ");
  return (
    <li title={n.kayit} className="row ke-satir">
      <span className="dy-is-ana">
        <span className="ke-baslik">{n.metin}</span>
        {alt || bagli ? (
          <span className="small dy-is-meta">
            {alt}
            {alt && bagli ? " · " : ""}
            {bagli ? <DosyaBaglantisi no={bagli} /> : null}
          </span>
        ) : null}
      </span>
      <KayitEylemleri tur="not" kayitNo={n.kayit} baslik={n.metin.slice(0, 40)} dosya={dosya} simdi={simdi} />
    </li>
  );
}

/** The one row of the coming hearing or süre: its day in the urgency tone, what it is, where, and the record's own actions. */
export function TakvimSatiri({ r, simdi }: { r: TakvimKaydi; simdi?: Date | undefined }) {
  return (
    <li className="row tall nx">
      <span className={`when num dl2-s-${r.ton}`}>{r.zaman}</span>
      <span className="main">
        <span className="t">{r.ne}</span>
        <span className="s num">
          {r.alt}
          {r.alt && !r.alt.includes(r.dosya) ? " · " : ""}
          {r.alt.includes(r.dosya) ? null : <DosyaBaglantisi no={r.dosya} />}
        </span>
      </span>
      {r.kayit && (r.tur === "durusma" || r.tur === "sure") ? <KayitEylemleri tur={r.tur} kayitNo={r.kayit} baslik={r.ne} dosya={r.dosya} simdi={simdi} /> : null}
    </li>
  );
}
