import { describe, expect, it } from "vitest";
import { durusmaZamani } from "./zaman";

/** An Istanbul clock reading (UTC+3). */
const an = (s: string): Date => new Date(`${s}:00+03:00`);
const D = (saat: string | undefined, p: object = {}) => ({ tarih: "2026-11-25", ...(saat ? { saat } : {}), ...p });

describe("durusmaZamani", () => {
  it("at 15:00 the 10:35 and 12:00 hearings wait for their result, 16:00 is ahead", () => {
    const simdi = an("2026-11-25T15:00");
    expect(durusmaZamani(D("10:35"), simdi)).toBe("sonuc_bekleniyor");
    expect(durusmaZamani(D("12:00"), simdi)).toBe("sonuc_bekleniyor");
    expect(durusmaZamani(D("16:00"), simdi)).toBe("yaklasan");
  });
  it("start plus 60 minutes is the line: 59 minutes after is still ahead, 60 is waiting", () => {
    expect(durusmaZamani(D("14:00"), an("2026-11-25T14:59"))).toBe("yaklasan");
    expect(durusmaZamani(D("14:00"), an("2026-11-25T15:00"))).toBe("sonuc_bekleniyor");
  });
  it("a hearing with a result is finished at any time", () => {
    expect(durusmaZamani(D("10:35", { sonuclu: true }), an("2026-11-25T15:00"))).toBe("sonuclandi");
    expect(durusmaZamani({ tarih: "2026-12-01", sonuclu: true }, an("2026-11-25T15:00"))).toBe("sonuclandi");
  });
  it("other days: past days wait, later days are ahead; no hour: only the day counts", () => {
    expect(durusmaZamani({ tarih: "2026-11-24", saat: "10:00" }, an("2026-11-25T08:00"))).toBe("sonuc_bekleniyor");
    expect(durusmaZamani({ tarih: "2026-11-26", saat: "10:00" }, an("2026-11-25T23:30"))).toBe("yaklasan");
    expect(durusmaZamani(D(undefined), an("2026-11-25T23:30"))).toBe("yaklasan");
    expect(durusmaZamani({ tarih: "2026-11-24" }, an("2026-11-25T00:10"))).toBe("sonuc_bekleniyor");
  });
  it("the day changes at Istanbul midnight, not UTC", () => {
    expect(durusmaZamani({ tarih: "2026-11-25", saat: "09:00" }, new Date("2026-11-25T21:30:00Z"))).toBe("sonuc_bekleniyor");
  });
  it("a single-digit hour is read", () => {
    expect(durusmaZamani(D("9:30"), an("2026-11-25T11:00"))).toBe("sonuc_bekleniyor");
  });
});

describe("zamanIso / zamanOku", () => {
  it("round-trips an Istanbul reading and reads a plain day as no time", async () => {
    const { zamanIso, zamanOku } = await import("./zaman");
    const d = an("2026-11-25T15:00");
    expect(zamanIso(d)).toBe("2026-11-25T15:00");
    expect(zamanOku("2026-11-25T15:00")?.getTime()).toBe(d.getTime());
    expect(zamanOku("2026-11-25")).toBeNull();
  });
});
