import { expect, it } from "vitest";
import { ekDosyasiYap } from "./ekDosyasi";
import { zipGirdisi } from "./uyapOku";
import { belgeOzu } from "./belgeOzu";
it("pins the lawyer's exhibit order, duplicate source filenames and the original bytes", async () => {
  const a = new File(["İlk"], "delil.txt");
  const b = new File(["Son"], "delil.txt");
  const bytes = await ekDosyasiYap("D-0001", [
    { dosya: b, sayfa: "s. 2" },
    { dosya: a, sayfa: "" },
  ]);
  const json = JSON.parse(new TextDecoder().decode((await zipGirdisi(bytes, "ek-listesi.json"))!));
  expect(json.ekler[0]).toMatchObject({
    sira: 1,
    paketAdi: "001-delil.txt",
    sha256: await belgeOzu("Son"),
    sayfa: "s. 2",
  });
  expect(new TextDecoder().decode((await zipGirdisi(bytes, "002-delil.txt"))!)).toBe("İlk");
});
