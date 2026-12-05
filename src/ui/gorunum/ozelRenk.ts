import type { Palet } from "../ekranlar/ayarlar/tercih";

/** Initial value of the editor comes from the selected theme's token. */
export function paletRengi(palet: Palet): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--renk-" + palet).trim();
}

function kontrastRengi(rgb: number[], koyu: boolean): string {
  // For light surfaces and white primary-button labels use a dark accent.
  // The dark theme needs a light accent against both its surface and black labels.
  for (let adim = 0; adim <= 100; adim++) {
    const renk = rgb.map(x => Math.round(x + ((koyu ? 255 : 0) - x) * adim / 100));
    const [r, g, b] = renk.map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
    const parlaklik = .2126 * r! + .7152 * g! + .0722 * b!;
    if (koyu ? parlaklik >= .33 : parlaklik <= .15) return "rgb(" + renk.join(" ") + ")";
  }
  throw new Error("Renk aralığı geçersiz");
}

export function ozelRengiUygula(kok: HTMLElement, hex?: string): void {
  const alanlar = ["--accent", "--accent-solid", "--accent-fill"];
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) {
    for (const alan of alanlar) kok.style.removeProperty(alan);
    delete kok.dataset.ozel;
    return;
  }
  kok.dataset.ozel = "";   // the side menu follows the colour through this mark (tokens.css)
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const renk = "light-dark(" + kontrastRengi(rgb, false) + ", " + kontrastRengi(rgb, true) + ")";
  for (const alan of alanlar) kok.style.setProperty(alan, alan === "--accent-fill" ? hex : renk);
}
