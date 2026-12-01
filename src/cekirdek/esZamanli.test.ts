import { describe, expect, it } from "vitest";
import { esZamanliKos } from "./esZamanli";

const bekle = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

describe("esZamanliKos", () => {
  it("never runs more than the limit at once and keeps the order of the results", async () => {
    let acik = 0;
    let enCok = 0;
    const sonuc = await esZamanliKos([1, 2, 3, 4, 5, 6, 7], 2, async (x, i) => {
      acik++;
      enCok = Math.max(enCok, acik);
      await bekle(x % 2 === 0 ? 8 : 2);
      acik--;
      return `${i}:${x * 10}`;
    });
    expect(enCok).toBe(2);
    expect(sonuc).toEqual(["0:10", "1:20", "2:30", "3:40", "4:50", "5:60", "6:70"]);
  });
  it("an empty list gives an empty list, a limit below one still runs one at a time", async () => {
    expect(await esZamanliKos([], 2, async () => 1)).toEqual([]);
    let acik = 0;
    let enCok = 0;
    await esZamanliKos([1, 2, 3], 0, async () => {
      acik++;
      enCok = Math.max(enCok, acik);
      await bekle(1);
      acik--;
    });
    expect(enCok).toBe(1);
  });
  it("a failure rejects and no new item is started afterwards", async () => {
    const baslayan: number[] = [];
    await expect(
      esZamanliKos([1, 2, 3, 4, 5, 6], 1, async (x) => {
        baslayan.push(x);
        if (x === 2) throw new Error("kırıldı");
        return x;
      }),
    ).rejects.toThrow("kırıldı");
    expect(baslayan).toEqual([1, 2]);
  });
});
