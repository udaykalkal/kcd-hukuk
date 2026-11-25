import { describe, expect, it } from "vitest";
import { birlesenHedef, gecerliCozucu, gecerliMuvekkilNo } from "./gecerli";

const k = (kayitNo: string, durum = "Aktif", not = "") => ({ kayitNo, durum, not });
const git = (a: string) => `→ ${a} ile birleştirildi (25.11.2026, AY)`;

describe("gecerliMuvekkilNo", () => {
  it("a number that is not merged stays", () => {
    expect(gecerliMuvekkilNo("M-0001", [k("M-0001")])).toBe("M-0001");
    expect(gecerliMuvekkilNo("M-0777", [k("M-0001")])).toBe("M-0777");
  });
  it("a merged record resolves to the one it went into", () => {
    const l = [k("M-0001"), k("M-0002", "Birleştirildi", `eski not\n${git("M-0001")}`)];
    expect(gecerliMuvekkilNo("M-0002", l)).toBe("M-0001");
    expect(gecerliMuvekkilNo("m-0002", l)).toBe("M-0001");
  });
  it("a chain is followed to its end", () => {
    const l = [k("M-0003"), k("M-0002", "Birleştirildi", git("M-0003")), k("M-0001", "Birleştirildi", git("M-0002"))];
    expect(gecerliMuvekkilNo("M-0001", l)).toBe("M-0003");
  });
  it("a loop is ignored: the number stays", () => {
    const l = [k("M-0001", "Birleştirildi", git("M-0002")), k("M-0002", "Birleştirildi", git("M-0001"))];
    expect(gecerliMuvekkilNo("M-0001", l)).toBe("M-0001");
    expect(gecerliMuvekkilNo("M-0002", l)).toBe("M-0002");
  });
  it("a target that is not in the list leaves the number", () => {
    expect(gecerliMuvekkilNo("M-0002", [k("M-0002", "Birleştirildi", git("M-0099"))])).toBe("M-0002");
  });
  it("a record that is not marked merged is not followed even if its note has the line", () => {
    expect(gecerliMuvekkilNo("M-0002", [k("M-0001"), k("M-0002", "Aktif", git("M-0001"))])).toBe("M-0002");
  });
  it("the last line wins when a record was merged twice; the resolver is reusable", () => {
    const l = [k("M-0001"), k("M-0003"), k("M-0002", "Birleştirildi", `${git("M-0001")}\n${git("M-0003")}`)];
    const c = gecerliCozucu(l);
    expect(c("M-0002")).toBe("M-0003");
    expect(c("M-0002")).toBe("M-0003");
    expect(birlesenHedef("Birleştirildi", git("M-0001"))).toBe("M-0001");
    expect(birlesenHedef("Aktif", git("M-0001"))).toBeNull();
  });
});
