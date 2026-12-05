import { describe, expect, it } from "vitest";
import { isaretciSec } from "../../../oturum/isaretci";
import { sahteOturum } from "../../../oturum/sahteOturum";
import { istekOnayi, onayDeposu } from "./ofisOnaylari";

describe("2.35 Y2: screen path istekOnayi reaches drafting notes by paper kind", () => {
  it("passes B8 for Şablonsuz labour dava dilekçesi and Dava Dilekçesi.docx template", async () => {
    const t = sahteOturum({ kimlik: "ayse@example.test" });
    await isaretciSec(t.depo, "baglantiDosyasiId000001", () => "u0", new Date("2026-12-05T09:00:00Z"));
    await t.oturum.ac();
    const depo = onayDeposu(t.oturum.al().magaza);
    expect(depo).not.toBeNull();

    const sablonsuz = istekOnayi(depo, {
      is: "yaz",
      soru: "işçilik alacağı için kıdem tazminatı dava dilekçesi yaz",
      sablonAd: "",
      dosyaNo: undefined,
      bugun: "2026-12-05",
    });
    expect((sablonsuz.belgeNotlari ?? []).join(" ")).toContain("arabuluculuk son tutanağına yer ver");

    const sablonlu = istekOnayi(depo, {
      is: "yaz",
      soru: "işçilik alacağı için kıdem tazminatı yaz",
      sablonAd: "Dava Dilekçesi.docx",
      dosyaNo: undefined,
      bugun: "2026-12-05",
    });
    expect((sablonlu.belgeNotlari ?? []).join(" ")).toContain("arabuluculuk son tutanağına yer ver");
  });
});
