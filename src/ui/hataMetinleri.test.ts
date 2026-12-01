import { describe, expect, it } from "vitest";
import { hataMetni } from "../cekirdek/hata";

describe("16-U-06 · the two plain texts of release 2.16", () => {
  it("a restore that cannot take its safety copy first says why, in plain words", () => {
    expect(hataMetni("yedek_once_alinamadi")).toBe("Geri yüklemeden önce güvenlik kopyası alınamadı: mevcut kayıtlar çok büyük.");
  });
  it("an empty model answer has its own plain text, whatever name it arrives under", () => {
    expect(hataMetni("bos_yanit")).toBe("Model boş yanıt verdi. Yeniden deneyin.");
    expect(hataMetni("model_bos_yanit")).toMatch(/Model boş yanıt verdi/);
  });
});
