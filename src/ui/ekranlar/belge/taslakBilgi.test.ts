import { describe, expect, it } from "vitest";
import { taslaktanBilgi } from "./taslakBilgi";

const p = (rol: string, metin: string) => ({ rol, metin });
const dilekce = [
  p("baslik", "İSTANBUL 3. İŞ MAHKEMESİ’NE"),
  p("taraf", "ESAS NO\t: 2026/145 E."),
  p("taraf", "DAVACI\t: Ayşe Örnek (T.C. 123), Deneme Mah. İstanbul"),
  p("taraf", "VEKİLİ\t: Av. Selim Kaya"),
  p("taraf", "DAVALI\t: Deniz Lojistik A.Ş., Ankara"),
  p("govde", "DAVALI : bu satır gövdededir."),
];

describe("taslaktanBilgi: a finished draft fills the new file or client (publish 1.8)", () => {
  it("reads the court, the esas and the parties; a party that is a client becomes the client and the other the other side", () => {
    expect(taslaktanBilgi(dilekce, [{ kayit: "M-0001", ad: "AYŞE ÖRNEK" }])).toEqual({ mahkeme: "İSTANBUL 3. İŞ MAHKEMESİ", esas: "2026/145", muvekkil: "M-0001", karsi: "Deniz Lojistik A.Ş.", ad: "Ayşe Örnek" });
    expect(taslaktanBilgi(dilekce, [{ kayit: "M-0002", ad: "Deniz Lojistik A.Ş." }])).toMatchObject({ muvekkil: "M-0002", karsi: "Ayşe Örnek" });
  });
  it("with no party among the clients it offers only the first party's name for a new client, never a guessed side", () => {
    expect(taslaktanBilgi(dilekce, [])).toEqual({ mahkeme: "İSTANBUL 3. İŞ MAHKEMESİ", esas: "2026/145", ad: "Ayşe Örnek" });
  });
  it("leaves unfilled blanks out", () => {
    expect(taslaktanBilgi([p("baslik", "[DOLDURULACAK: mahkeme] MAHKEMESİNE"), p("taraf", "DAVACI : [DOLDURULACAK: ad]")], [])).toEqual({});
  });
});
