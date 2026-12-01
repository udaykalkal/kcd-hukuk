import { readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A button dimmed with only a hover tip (`disabled` + `title`) tells a phone user nothing. Every file with such a button
 * must also draw the reason as a line (`NedenSatiri`, or `FormAlt`, which draws it under the form buttons), unless it is
 * listed here with the reason it needs none.
 */
const KOK = fileURLToPath(new URL("../", import.meta.url));
const dosyalar = (klasor: string): string[] =>
  readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    if (statSync(yol).isDirectory()) return dosyalar(yol);
    return /\.tsx$/.test(ad) && !/\.test\.tsx$/.test(ad) ? [yol] : [];
  });

/** Dimmed because the office is open for reading only: a page-wide state, not a missing answer beside one button. */
const OKUMA_DURUMU = new Set([
  "ekranlar/takvim/SonucsuzDurusmalar.tsx", "ekranlar/takvim/TakvimSayfa.tsx", "ekranlar/dosya/MuvekkilMali.tsx",
  "ekranlar/dosya/MuvekkilBilgiler.tsx", "ekranlar/dosya/DosyaMali.tsx", "ekranlar/ayarlar/BirlestirCifti.tsx", "ekranlar/dosya/SureBlok.tsx",
]);
/** The same page already says it in words, or the tip only explains what the button does. */
const BASKA_YERDE_SOYLENIR = new Set([
  "app/Giris.tsx", "ekranlar/ayarlar/Zeka.tsx", "ekranlar/mali/MaliSayfa.tsx", "ekranlar/belge/BelgeOnizleme.tsx",
  "ekranlar/ortak/OtomatikListe.tsx", "ekranlar/asistan/AsistanKonusma.tsx", "ekranlar/belge/BelgeParagraf.tsx",
  "ekranlar/belge/KagitEditor.tsx", "ekranlar/belge/KagitAraclari.tsx", // the toolbar moved here from KagitEditor (17-U-02): its dimmed Geri al / Yinele buttons are visible state
]);

describe("a dimmed button with a hover tip also has the reason as a visible line", () => {
  it("every file with `disabled={…}` and `title=` on one button draws NedenSatiri or FormAlt, or is listed above", () => {
    const kotu: string[] = [];
    for (const yol of dosyalar(KOK)) {
      const ad = relative(KOK, yol).replace(/\\/g, "/");
      const metin = readFileSync(yol, "utf8");
      const var_ = [...metin.matchAll(/<button\b([^>]{0,600})/g)].some((m) => /disabled=\{/.test(m[1] ?? "") && /\btitle=/.test(m[1] ?? ""));
      if (!var_) continue;
      if (/NedenSatiri|<FormAlt\b/.test(metin) || OKUMA_DURUMU.has(ad) || BASKA_YERDE_SOYLENIR.has(ad)) continue;
      kotu.push(ad);
    }
    expect(kotu).toEqual([]);
  });
});
