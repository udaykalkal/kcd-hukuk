import { describe, expect, it } from "vitest";
import { sahteDepo } from "../alan/dosya/sahteDepo";
import { asistanBaglami } from "./asistan";

/** 17-K-07: the engine's existing `sifat` input is filled from the stored field of a dava and an icra file; nothing is asked of a frozen file. */
describe("the file facts sent to the assistant carry the client's side", () => {
  const depo = (sifat: string) =>
    sahteDepo({
      dava: [{ kayit: "D-0118", durum: "Derdest", merci: "İst. 3. Asliye Hukuk", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007", sifat }],
      icra: [{ kayit: "D-0120", durum: "Derdest", merci: "İst. 2. İcra", muvekkil: "Kurgu Ltd", muvekkilNo: "M-0007", sifat: sifat ? "Borçlu" : "" }],
    });

  it("sends the stored side of a dava and of an icra file", () => {
    expect(asistanBaglami(depo("Davalı"), undefined, "2026-11-23", "D-0118").dosya?.sifat).toBe("Davalı");
    expect(asistanBaglami(depo("Davalı"), undefined, "2026-11-23", "D-0120").dosya?.sifat).toBe("Borçlu");
  });

  it("sends no side when it was not said", () => {
    expect(asistanBaglami(depo(""), undefined, "2026-11-23", "D-0118").dosya).not.toHaveProperty("sifat");
  });
});
