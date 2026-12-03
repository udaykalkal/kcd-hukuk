import type { DosyaGorev, DosyaNot } from "../../../alan/kayit/sorgular";
import { KisiAvatar } from "../../app/KisiAvatar";
import { Rozet } from "../../ds";
import { KayitSatiri } from "./KayitSatiri";
import { KayitEylemleri } from "../ortak/KayitEylemleri";
import { EskiHesapSatiri } from "../hukuk/EskiHesapSatiri";
import { notuGoster } from "../../../servis/hesapSonuc";
import { gorevAltSatiri, gunMetni, KAPALI_DURUM } from "./IsBlok";
import type { TakvimSatiri as TakvimKaydi } from "./MuvekkilVeri";

/** "D-0001" as a link to its page, in the muted line under a record. */
export function DosyaBaglantisi({ no }: { no: string }) {
  return no ? <a href={`#dosyalar?k=${encodeURIComponent(no)}`}>{no}</a> : null;
}

/**
 * The one row of a görev or toplantı: the kind's bar, title, the muted line (last day, who has it, the dosya it is for) and
 * the record's own actions. The dosya's İş block and the client's İş tab both draw it, so a task looks and acts the same everywhere.
 */
export function GorevSatiri({ g, gun, simdi, dosya, dosyaBagi = false }: { g: DosyaGorev; gun: string; simdi?: Date | undefined; dosya: string; dosyaBagi?: boolean }) {
  // who has it is the small picture at the right, not words in the muted line
  const alt = gorevAltSatiri({ ...g, sorumlu: "" }, gun);
  const bitti = KAPALI_DURUM.test(g.durum.trim().toLocaleLowerCase("tr"));
  return (
    <KayitSatiri
      sinif={bitti ? "ke-satir ke-bitti-satir bitti" : "ke-satir"}
      ipucu={g.kayit}
      ton={g.tur === "Toplantı" ? "toplanti" : "gorev"}
      baslik={g.gorev}
      alt={
        alt.metin || (dosyaBagi && dosya) ? (
          <span className={alt.gec ? "dy-is-gec" : undefined}>
            {alt.metin}
            {alt.metin && dosyaBagi && dosya ? " · " : ""}
            {dosyaBagi ? <DosyaBaglantisi no={dosya} /> : null}
          </span>
        ) : undefined
      }
      sag={g.sorumlu.trim() ? <KisiAvatar kisi={g.sorumlu} boyut="sm" /> : null}
      eylemler={<KayitEylemleri tur={g.tur === "Toplantı" ? "toplanti" : "gorev"} kayitNo={g.kayit} baslik={g.gorev} dosya={dosya} durum={g.durum} simdi={simdi} />}
    />
  );
}

/** The one row of a not: the text, who and when, and the record's own actions. `bagli` shows the dosya it hangs on when that is not the page's own record. */
export function NotSatiri({ n, dosya, simdi, bagli = "" }: { n: DosyaNot; dosya: string; simdi?: Date | undefined; bagli?: string }) {
  const alt = n.tarih.trim() ? gunMetni(n.tarih) : "";
  return (
    <KayitSatiri
      sinif="ke-satir"
      ipucu={n.kayit}
      ton="kum"
      baslik={notuGoster(n.metin)}
      alt={
        alt || bagli ? (
          <span>
            {alt}
            {alt && bagli ? " · " : ""}
            {bagli ? <DosyaBaglantisi no={bagli} /> : null}
          </span>
        ) : undefined
      }
      sag={n.kim.trim() ? <KisiAvatar kisi={n.kim} boyut="sm" /> : null}
      // a saved calculation whose table period was replaced says so once, quietly (it draws nothing for any other note)
      {...(n.tur?.startsWith("hesap|") ? { ek: <EskiHesapSatiri not={{ tur: n.tur, metin: n.metin }} /> } : {})}
      eylemler={<KayitEylemleri tur="not" kayitNo={n.kayit} baslik={n.metin.slice(0, 40)} dosya={dosya} simdi={simdi} />}
    />
  );
}

/** The one row of the coming hearing or süre: what it is, where, its day in a capsule of the kind's colour, and the record's own actions. */
export function TakvimSatiri({ r, simdi }: { r: TakvimKaydi; simdi?: Date | undefined }) {
  const ton = r.tur === "sure" ? "sure" : "durusma";
  return (
    <KayitSatiri
      ton={ton}
      baslik={r.ne}
      alt={
        <span>
          {r.alt}
          {r.alt && !r.alt.includes(r.dosya) ? " · " : ""}
          {r.alt.includes(r.dosya) ? null : <DosyaBaglantisi no={r.dosya} />}
        </span>
      }
      sag={<Rozet ton={ton === "sure" ? "red" : "blue"}>{r.zaman}</Rozet>}
      eylemler={r.kayit && (r.tur === "durusma" || r.tur === "sure") ? <KayitEylemleri tur={r.tur} kayitNo={r.kayit} baslik={r.ne} dosya={r.dosya} simdi={simdi} /> : null}
    />
  );
}
