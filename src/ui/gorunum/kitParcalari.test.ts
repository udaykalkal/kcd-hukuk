import { readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Nothing new slips in looking different: every visible native
 * element of src/ui is drawn through the kit part that exists for it. A list row is ListeSatiri, a status is Kapsul, an
 * on/off setting is Anahtar, a table is the kit table, a field carries the kit field class, a button one of the known kinds.
 */
const KOK = fileURLToPath(new URL("../", import.meta.url));
const dosyalar = (klasor: string): string[] =>
  readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    if (statSync(yol).isDirectory()) return dosyalar(yol);
    return /\.tsx$/.test(ad) && !/\.test\.tsx$/.test(ad) ? [yol] : [];
  });
const KAYNAKLAR = dosyalar(KOK).map((yol) => ({ ad: relative(KOK, yol), metin: readFileSync(yol, "utf8") }));

/** The classes of an element's className (a plain string, a template or an expression's string parts). */
function siniflar(nitelik: string): string[] | null {
  const m = /className=(?:"([^"]*)"|\{`([^`]*)`\}|\{([^}]*)\})/.exec(nitelik);
  if (!m) return null;
  const ham = m[1] ?? m[2] ?? [...(m[3] ?? "").matchAll(/"([^"]*)"/g)].map((x) => x[1]).join(" ");
  return ham.replace(/\$\{[^}]*\}/g, " ").split(/\s+/).filter(Boolean);
}

function ogeler(etiket: string): { ad: string; nitelik: string }[] {
  return KAYNAKLAR.flatMap((k) => [...k.metin.matchAll(new RegExp(`<${etiket}\\b([^>]{0,500})`, "g"))].map((m) => ({ ad: k.ad, nitelik: m[1] ?? "" })));
}

/** The kinds of button the kit draws. A new kind is added here only. */
const DUGME_TURLERI = new Set([
  "btn", "chip", "mi", "tab", "ls-ana", "rk-kutu", "fab", "tab-daha", "profile", "rail-search", "sekme", "th", "choice", "kalem",
  "grup", "set-item", "set-geri", "secili", "sinif", "c.uyari", "yildiz", "tarih-gun", "yn-kutu", "mm-yildiz",
  // screen parts whose look is written in their own css file
  "ag-belge-ac", "ag-link", "ag-tog", "as2-x", "bs-klasor", "bw-ad-d", "bw-kt", "bw-menu-d", "dy-bel-ac", "dy-devam",
  "ke-takvim", "mpk-kontrol-d", "mpk-oto", "muv-kart", "muv-meta-oge", "tkv-ay-dugme", "tkv-ay-no-dugme", "tkv-bildirim",
  "nav-sayi", "palet-ekle", "as-son-satir", "ayar-gelismis-baslik", "tkv-cakisma-satiri", "tkv-daha", "tkv-oge", "tkv-tur", "tkv-yazi", "tkv-yeni-gun", "cb-dugme", "mali-ay-chip", "mali-b-kunye", "bg-sg", "mali-b-serit", "dk-serit-dugme", "dk-ana", "gd-satir", "ak-bos-dugme", "mali-ay-cift", "hk-hesap-ad", "bl-tablo-ad", "mali-b-rakam-d",
]);

describe("every visible native element uses its kit part", () => {
  it("no list is drawn with the old row markup: a list row is ListeSatiri (ds/Liste)", () => {
    const ESKI = new Set(["rows", "row", "dl2-satir", "dd-satir", "bg-row", "dl2-satirlar", "bg-rows"]);
    const kotu = ["li", "div", "ul", "a", "span"].flatMap((e) => ogeler(e)).filter((o) => (siniflar(o.nitelik) ?? []).some((c) => ESKI.has(c))).map((o) => o.ad);
    expect(kotu).toEqual([]);
  });

  it("no status pill outside Kapsul: the old pill classes are gone", () => {
    const kotu = KAYNAKLAR.filter((k) => /\b(dl2-pill|tur-chip|dl2-rozet|dl2-kutu|dd-kutu)\b/.test(k.metin)).map((k) => k.ad);
    expect(kotu).toEqual([]);
  });

  it("every on/off switch is the kit's Anahtar: role=switch lives only in ds/Anahtar.tsx", () => {
    const kotu = KAYNAKLAR.filter((k) => k.ad !== join("ds", "Anahtar.tsx") && /role="switch"/.test(k.metin)).map((k) => k.ad);
    expect(kotu).toEqual([]);
  });

  it("every table is the kit table (grid or ayar-tablo)", () => {
    const kotu = ogeler("table").filter((o) => !/\b(grid|ayar-tablo)\b/.test(o.nitelik)).map((o) => o.ad);
    expect(kotu).toEqual([]);
  });

  it("every textarea and every text field with a class carries the kit field class", () => {
    const tur = (n: string) => /type="(checkbox|radio|hidden|file|range|color)"/.test(n);
    const kotu = [
      ...ogeler("textarea").filter((o) => !(siniflar(o.nitelik) ?? ["textarea"]).includes("textarea")),
      ...ogeler("input").filter((o) => !tur(o.nitelik) && siniflar(o.nitelik) !== null && !(siniflar(o.nitelik) ?? []).some((c) => c === "input" || c === "bg-onay")),
    ].map((o) => `${o.ad}: ${o.nitelik.slice(0, 80)}`);
    expect(kotu).toEqual([]);
  });

  it("every button with a class is one of the kit's kinds", () => {
    const kotu = ogeler("button")
      .map((o) => ({ ad: o.ad, s: siniflar(o.nitelik) }))
      .filter((o) => o.s !== null && o.s.length > 0 && !o.s.some((c) => DUGME_TURLERI.has(c)))
      .map((o) => `${o.ad}: ${(o.s ?? []).join(" ")}`);
    expect(kotu).toEqual([]);
  });
});
