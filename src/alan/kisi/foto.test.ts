import { describe, expect, it } from "vitest";
import { FOTO_EN_COK, fotoAdresi, fotoOkunabilir, fotoReferansiMi, fotoBayti, fotoBoyutSorunu, fotoDegeriGecerli, fotoDosyaSorunu, fotoImzasi, fotoSigdir, kareKirp } from "./foto";

const kucuk = `data:image/jpeg;base64,${"QUJD".repeat(100)}`;

describe("the chosen file", () => {
  it("takes JPEG, PNG and WebP within 5 MB", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) expect(fotoDosyaSorunu({ type, size: 1000 })).toBeNull();
  });
  it("refuses SVG, GIF, documents, an empty file and an oversize one in plain Turkish", () => {
    expect(fotoDosyaSorunu({ type: "image/svg+xml", size: 1000 })).toMatch(/JPEG, PNG veya WebP/);
    expect(fotoDosyaSorunu({ type: "image/gif", size: 1000 })).toMatch(/JPEG, PNG veya WebP/);
    expect(fotoDosyaSorunu({ type: "application/pdf", size: 1000 })).toMatch(/JPEG, PNG veya WebP/);
    expect(fotoDosyaSorunu({ type: "image/png", size: 0 })).toMatch(/boş/);
    expect(fotoDosyaSorunu({ type: "image/png", size: 5 * 1024 * 1024 + 1 })).toMatch(/5 MB/);
  });
});

describe("the stored value", () => {
  it("is empty, or a small base64 picture of an allowed type", () => {
    expect(fotoDegeriGecerli("")).toBe(true);
    expect(fotoDegeriGecerli(kucuk)).toBe(true);
    expect(fotoDegeriGecerli("data:image/webp;base64,QUJD")).toBe(true);
  });
  it("is never SVG, a script, a plain address or too long", () => {
    expect(fotoDegeriGecerli("data:image/svg+xml;base64,QUJD")).toBe(false);
    expect(fotoDegeriGecerli("data:text/html;base64,QUJD")).toBe(false);
    expect(fotoDegeriGecerli("https://example.test/a.jpg")).toBe(false);
    expect(fotoDegeriGecerli("data:image/png;base64,<svg onload=x>")).toBe(false);
    expect(fotoDegeriGecerli(`data:image/jpeg;base64,${"A".repeat(FOTO_EN_COK)}`)).toBe(false);
  });
});

describe("the square crop", () => {
  it("takes the whole short side, centred, at zoom 1", () => {
    expect(kareKirp(900, 1125, 1, 0, 0)).toEqual({ sx: 0, sy: 112.5, kenar: 900 });
    expect(kareKirp(400, 400, 1, 0, 0)).toEqual({ sx: 0, sy: 0, kenar: 400 });
  });
  it("zooms in and moves, and never leaves the picture", () => {
    expect(kareKirp(1000, 1000, 2, 0, 0)).toEqual({ sx: 250, sy: 250, kenar: 500 });
    expect(kareKirp(1000, 1000, 2, -1, 1)).toEqual({ sx: 0, sy: 500, kenar: 500 });
    expect(kareKirp(1000, 1000, 2, -9, 9)).toEqual({ sx: 0, sy: 500, kenar: 500 });
    expect(kareKirp(1000, 1000, 99, 0, 0).kenar).toBe(250);
    expect(kareKirp(1000, 1000, 0.1, 0, 0).kenar).toBe(1000);
  });
});

describe("making it small", () => {
  it("lowers the quality first, then the side, until it fits 30 KB", () => {
    const cagrilar: string[] = [];
    const v = fotoSigdir((kalite, kenar) => {
      cagrilar.push(`${kenar}@${kalite}`);
      return `data:image/webp;base64,${"A".repeat(Math.round(kalite * kenar * 200))}`;
    });
    expect(v).not.toBeNull();
    expect(fotoBayti(v ?? "")).toBeLessThanOrEqual(30 * 1024);
    expect(cagrilar[0]).toBe("256@0.86");
  });
  it("gives null when nothing fits", () => {
    expect(fotoSigdir(() => `data:image/webp;base64,${"A".repeat(60000)}`)).toBeNull();
  });
});

describe("what the file really is", () => {
  it("reads JPEG, PNG and WebP from the first bytes; anything else, SVG text included, is nothing", () => {
    expect(fotoImzasi(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0]))).toBe("image/jpeg");
    expect(fotoImzasi(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
    expect(fotoImzasi(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]))).toBe("image/webp");
    expect(fotoImzasi(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))).toBeNull();
    expect(fotoImzasi(new TextEncoder().encode("GIF89a......"))).toBeNull();
    expect(fotoImzasi(new Uint8Array(0))).toBeNull();
  });
  it("refuses a picture that is too small, too big, or did not decode", () => {
    expect(fotoBoyutSorunu(800, 600)).toBeNull();
    expect(fotoBoyutSorunu(63, 900)).toMatch(/çok küçük/);
    expect(fotoBoyutSorunu(9000, 900)).toMatch(/çok büyük/);
    expect(fotoBoyutSorunu(0, 0)).toMatch(/açılamadı/);
  });
});

describe("the reference form `foto:<id>` (contract C-foto, 17-K-06)", () => {
  it("is 8 to 40 letters, digits, dash or underscore after `foto:`", () => {
    for (const ok of ["foto:abcd1234", "foto:A-b_9xyz", `foto:${"a".repeat(40)}`]) expect(fotoReferansiMi(ok), ok).toBe(true);
    for (const kotu of ["foto:abc", `foto:${"a".repeat(41)}`, "foto:ab cd123", "foto:../../x1234", "foto:abcd1234/x", "FOTO:abcd1234", "foto:", "abcd1234", " foto:abcd1234", "foto:abcd1234\n"]) expect(fotoReferansiMi(kotu), kotu).toBe(false);
  });

  it("is readable (kept when the team table is read) but is not a value a person may write yet", () => {
    expect(fotoOkunabilir("foto:abcd1234")).toBe(true);
    expect(fotoOkunabilir(kucuk)).toBe(true);
    expect(fotoOkunabilir("")).toBe(true);
    expect(fotoOkunabilir("https://example.test/a.jpg")).toBe(false);
    expect(fotoDegeriGecerli("foto:abcd1234")).toBe(false);
  });

  it("gives screens one displayable address for either form", () => {
    expect(fotoAdresi(kucuk)).toBe(kucuk);
    expect(fotoAdresi("foto:abcd1234")).toBe("/aktarici/foto/abcd1234");
    expect(fotoAdresi("")).toBe("");
    expect(fotoAdresi("foto:x")).toBe("");
    expect(fotoAdresi("javascript:alert(1)")).toBe("");
    expect(fotoAdresi("data:image/svg+xml;base64,QUJD")).toBe("");
  });
});
