import { describe, expect, it } from "vitest";
import { dikkatToplami } from "./dikkatSayisi";

const bos = { sonuc: 0, geciken: 0, gozden: 0, oran: 0, oranUye: 0, vekalet: 0, veri: 0, anahtar: false };

describe("one number, one meaning", () => {
  it("the side menu and the page heading add the same kinds the same way", () => {
    expect(dikkatToplami(bos)).toBe(0);
    expect(dikkatToplami({ ...bos, sonuc: 2, geciken: 1 })).toBe(3);
    // many proposals are one line; a review pile is one line; a data finding group is one line
    expect(dikkatToplami({ ...bos, oran: 13, gozden: 9, veri: 4 })).toBe(3);
    expect(dikkatToplami({ ...bos, vekalet: 2, anahtar: true })).toBe(3);
  });
});
