import { sonrakiBilgi } from "../../../alan/dosya/sorguListe";
import { gorunenEsas, gorunenMahkeme } from "../../../alan/yazim/sorgular";
import { gunYaz } from "../../../cekirdek/sure";
import { durusmaGorunen } from "../../../servis/goster";
import type { AcikSure } from "../../../alan/sure/sorgular";
import { durusmaZamani, zamanOku } from "../../../alan/takvim/sorgular";

/** `acil`: today, tomorrow or overdue. `yakin`: within a week. `normal`: later. The same words as the list. */
export type SiraTonu = "acil" | "yakin" | "normal" | "bekliyor";

export interface SiraSatiri {
  anahtar: string;
  /** What the row is, and its own kayıt no; empty for the "sonraki" cell, which is no record. */
  tur: "durusma" | "sure" | "sonraki";
  kayit: string;
  /** The date (and time) as the office reads it. */
  zaman: string;
  ne: string;
  alt: string;
  ton: SiraTonu;
  /** Days from today, for ordering. */
  gun: number;
  /** A hearing whose hour has passed with no result: it is not "next", it waits for "Sonucu gir". */
  bekliyor?: boolean;
  /** The row's name before the "waiting" wording replaced it (the window titles of its actions). */
  ad?: string;
}

const ton = (gun: number): SiraTonu => (gun <= 1 ? "acil" : gun <= 7 ? "yakin" : "normal");

/**
 * What comes next on one dosya: the coming hearings, else the "sonraki" cell, and the open deadlines, nearest first.
 * A hearing of today whose hour (plus an hour) has passed with no result comes first as "waiting for its result" and is
 * never the next thing. `bugunIso` may carry the time ("2026-11-25T15:00"); with the day only, no hour has passed.
 * Pure: the rows the page already holds go in.
 */
export function siradakiler(
  durusmalar: readonly Record<string, string>[],
  sonrakiHucre: string,
  sureler: readonly AcikSure[],
  bugunIso: string,
): SiraSatiri[] {
  const satirlar: SiraSatiri[] = [];
  const an = zamanOku(bugunIso);
  for (const d of durusmalar) {
    const b = sonrakiBilgi(d.tarih, bugunIso);
    const gun = b.gun ?? 9999;
    const sonuclu = (d.sonuc ?? "") !== "" || (d.sonucTur ?? "") !== "";
    if (an && b.iso && gun === 0 && durusmaZamani({ tarih: b.iso, ...(d.saat ? { saat: d.saat } : {}), sonuclu }, an) === "sonuc_bekleniyor") {
      const mahkeme = gorunenMahkeme(d.mahkeme ?? "");
      const ne = mahkeme ? `Duruşma · ${mahkeme}` : "Duruşma";
      satirlar.push({
        anahtar: `d-${d.kayit || d.tarih}-${d.saat ?? ""}`,
        tur: "durusma",
        kayit: d.kayit ?? "",
        zaman: `bugün ${d.saat ?? ""}`.trim(),
        ne: "Duruşmanın sonucu bekleniyor",
        alt: [mahkeme, gorunenEsas(d.esas ?? "")].filter(Boolean).join(" · "),
        ton: "bekliyor",
        gun: 0,
        bekliyor: true,
        ad: ne,
      });
      continue;
    }
    satirlar.push({
      anahtar: `d-${d.kayit || d.tarih}-${d.saat ?? ""}`,
      tur: "durusma",
      kayit: d.kayit ?? "",
      zaman: [d.tarih, d.saat].filter(Boolean).join(" "),
      ne: d.mahkeme ? `Duruşma · ${gorunenMahkeme(d.mahkeme)}` : "Duruşma",
      alt: [gorunenEsas(d.esas ?? ""), durusmaGorunen(d)].filter(Boolean).join(" · "),
      ton: ton(gun),
      gun,
    });
  }
  const b = sonrakiBilgi(sonrakiHucre, bugunIso);
  if (durusmalar.length === 0 && b.ton !== "yok" && b.ton !== "gecmis") {
    const gun = b.gun ?? 9999;
    satirlar.push({ anahtar: "sonraki", tur: "sonraki", kayit: "", zaman: sonrakiHucre.trim(), ne: "Sonraki tarih", alt: b.alt, ton: b.gun === null ? "normal" : ton(gun), gun });
  }
  for (const s of sureler) {
    const iso = s.guvenli || s.sonGun;
    satirlar.push({
      anahtar: `s-${s.kayitNo || s.baslik}`,
      tur: "sure",
      kayit: s.kayitNo,
      zaman: gunYaz(iso),
      ne: `Süre · ${s.baslik}`,
      alt: s.kalanGun < 0 ? `${-s.kalanGun} gün geçti` : s.kalanGun === 0 ? "Bugün son gün" : `${s.kalanGun} gün kaldı`,
      ton: ton(s.kalanGun),
      gun: s.kalanGun,
    });
  }
  return satirlar.sort((a, c) => Number(c.bekliyor ?? false) - Number(a.bekliyor ?? false) || a.gun - c.gun);
}
