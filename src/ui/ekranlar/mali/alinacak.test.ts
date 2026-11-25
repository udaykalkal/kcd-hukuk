import { describe, expect, it } from "vitest";
import { alinacakKutusu } from "./alinacak";

describe("the masraf balance tile says which way the money goes", () => {
  it("more charged on than collected: 'Alınacak', owed, so it is marked", () => {
    expect(alinacakKutusu(5_000)).toEqual({ ad: "Alınacak", deger: 5_000, borc: true });
  });
  it("more advance collected than charged on: 'Avans fazlası' as a plain positive figure, never a red minus", () => {
    expect(alinacakKutusu(-6_845_924)).toEqual({ ad: "Avans fazlası", deger: 6_845_924, borc: false });
  });
  it("even: 'Alınacak' 0, not marked", () => {
    expect(alinacakKutusu(0)).toEqual({ ad: "Alınacak", deger: 0, borc: false });
  });
});
