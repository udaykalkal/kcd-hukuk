import { liraMetni } from "../../../cekirdek/para";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { IkiSatir, Para, Rozet, Tablo, tintOf, type TabloSutun } from "../../ds";
import type { TahsilatOn } from "./MaliFormlari";

/** The agreement as the table needs it (what `anlasmaSuz` returns). */
interface Anlasma {
  kayitNo: string;
  muvekkilNo: string;
  muvekkil: string;
  tur: string;
  tutar: number;
  odenenOran: number;
  dosya?: string | undefined;
  taksitler: readonly { no: string; vade: string; tutar: number; durum: string }[];
}

/** One line of the table: an agreement, or one of its instalments right under it. */
type Satir = { tur: "anlasma"; id: string; a: Anlasma } | { tur: "taksit"; id: string; a: Anlasma; t: Anlasma["taksitler"][number] };

const para = (k: number): string => `${liraMetni(k as never)} TL`;
const gun = (iso: string): string => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : "");
/** What is paid: the instalments that are, else the agreement's own paid share. */
const odenen = (a: Anlasma): number => (a.taksitler.length > 0 ? a.taksitler.filter((t) => t.durum === "Ödendi").reduce((n, t) => n + t.tutar, 0) : Math.round((a.tutar * a.odenenOran) / 100));
const gecikti = (a: Anlasma): boolean => a.taksitler.some((t) => t.durum === "Gecikti");

/**
 * Mali › Anlaşmalar as the shared table (`mali-B.png`, "Kalan alacak" look): the client's initials, the agreement, the total, what is
 * paid and what remains right-aligned, a payment bar that is green and turns red with "Gecikti" when an instalment is late. Each
 * instalment is a line under its agreement with its own "Ödendi".
 */
export function AnlasmaTablosu({ anlasmalar, ode }: { anlasmalar: readonly Anlasma[]; ode: (on: TahsilatOn) => void }) {
  const satirlar: Satir[] = anlasmalar.flatMap((a) => [
    { tur: "anlasma" as const, id: a.kayitNo, a },
    ...a.taksitler.map((t) => ({ tur: "taksit" as const, id: `${a.kayitNo}/${t.no}`, a, t })),
  ]);
  const sutunlar: readonly TabloSutun<Satir>[] = [
    {
      id: "anlasma",
      baslik: "Anlaşma",
      satirBasi: true,
      hucre: (s) => s.tur === "anlasma"
        ? <IkiSatir harfler={s.a.muvekkil} ton={tintOf(s.a.muvekkilNo || s.a.muvekkil)} baslik={gorunenTaraf(s.a.muvekkil)} alt={`${s.a.kayitNo} · ${s.a.tur}`} />
        : <span className="an-taksit-ad">Taksit {s.t.no}<span className="small muted"> · {gun(s.t.vade)}</span></span>,
    },
    { id: "toplam", baslik: "Toplam", sag: true, hucre: (s) => <Para metin={para(s.tur === "anlasma" ? s.a.tutar : s.t.tutar)} /> },
    { id: "odenen", baslik: "Ödenen", sag: true, hucre: (s) => (s.tur === "anlasma" ? <Para metin={para(odenen(s.a))} ton="good" /> : <Rozet ton={s.t.durum === "Ödendi" ? "green" : s.t.durum === "Gecikti" ? "red" : "grey"}>{s.t.durum}</Rozet>) },
    { id: "kalan", baslik: "Kalan", sag: true, hucre: (s) => (s.tur === "anlasma" ? <Para metin={para(Math.max(0, s.a.tutar - odenen(s.a)))} {...(gecikti(s.a) ? { ton: "bad" as const } : {})} /> : "") },
    {
      id: "durum",
      baslik: "Ödeme",
      alta: true,
      hucre: (s) => {
        if (s.tur === "taksit") {
          const t = s.t;
          return t.durum !== "Ödendi" ? <button type="button" className="btn ghost sm" onClick={() => ode({ muvekkil: s.a.muvekkilNo, anlasma: s.a.kayitNo, taksit: t.no, tutar: liraMetni(t.tutar as never), ...(s.a.dosya ? { dosya: s.a.dosya } : {}) })}>Ödendi</button> : null;
        }
        const yuzde = s.a.tutar > 0 ? Math.round((odenen(s.a) * 100) / s.a.tutar) : s.a.odenenOran;
        return (
          <span className="an-odeme">
            <span className="mali-b-cubuk" role="img" aria-label={`Ödenen %${yuzde}`}><i className={gecikti(s.a) ? "gecikti" : ""} style={{ width: `${Math.max(3, yuzde)}%` }} /></span>
            {gecikti(s.a) ? <Rozet ton="red">Gecikti</Rozet> : <span className="small muted num">%{yuzde}</span>}
          </span>
        );
      },
    },
  ];
  return <Tablo ad="mali-anlasmalar" etiket="Anlaşmalar" sutunlar={sutunlar} satirlar={satirlar} anahtar={(s) => s.id} />;
}
