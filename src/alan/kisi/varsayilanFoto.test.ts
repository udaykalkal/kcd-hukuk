import { describe, expect, it } from "vitest";
import { varsayilanFoto } from "./varsayilanFoto";

const dosya = (ad: string): string | null => varsayilanFoto(ad)?.split("/").pop() ?? null;

describe("the built-in portrait is found by the written name", () => {
  it("full names, with or without the second surname", () => {
    expect(dosya("Asena Doğan")).toBe("asena-dogan.jpg");
    expect(dosya("Av. Asena Doğan Kalkal")).toBe("asena-dogan.jpg");
    expect(dosya("Şelen Kolan İmir")).toBe("selen-kolan.jpg");
    expect(dosya("Gökçe Coşkuner Bayram")).toBe("gokce-coskuner.jpg");
    expect(dosya("Ahmet Bayram")).toBe("ahmet-bayram.jpg");
  });
  it("capital İ and dotless ı, ş, ğ, extra spaces and the Av. prefix do not matter", () => {
    expect(dosya("ŞELEN  KOLAN   İMİR")).toBe("selen-kolan.jpg");
    expect(dosya("  av.  gökçe   coşkuner ")).toBe("gokce-coskuner.jpg");
    expect(dosya("GÖKÇE COŞKUNER")).toBe("gokce-coskuner.jpg");
    expect(dosya("ASENA DOĞAN")).toBe("asena-dogan.jpg");
    expect(dosya("selen kolan")).toBe("selen-kolan.jpg");
  });
  it("first name plus the first letter of the surname", () => {
    expect(dosya("Ahmet B.")).toBe("ahmet-bayram.jpg");
    expect(dosya("Gökçe C")).toBe("gokce-coskuner.jpg");
  });
  it("never by first name alone, and an unknown name has none", () => {
    expect(varsayilanFoto("Ahmet")).toBeNull();
    expect(varsayilanFoto("Av. Asena")).toBeNull();
    expect(varsayilanFoto("Ahmet Yılmaz")).toBeNull();
    expect(varsayilanFoto("Ahmet Kaya")).toBeNull();
    expect(varsayilanFoto("Ayşe Demir")).toBeNull();
    expect(varsayilanFoto("")).toBeNull();
    expect(varsayilanFoto("Av.")).toBeNull();
  });
});
