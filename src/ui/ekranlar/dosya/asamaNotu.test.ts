import { describe, expect, it } from "vitest";
import { asamaNotu } from "./asamaNotu";

describe("why the step bar cannot be tapped (publish 1.21)", () => {
  it("says it is closed, or that the record has no stage field; nothing when it can be set", () => {
    expect(asamaNotu({ kapali: true, alanVar: true, neden: "Sulh" })).toBe("Dosya kapandı · Sulh");
    expect(asamaNotu({ kapali: false, alanVar: false, neden: "" })).toBe("Aşama buradan değiştirilemiyor: bu kayıtta aşama alanı yok.");
    expect(asamaNotu({ kapali: false, alanVar: true, neden: "" })).toBeUndefined();
  });
});
