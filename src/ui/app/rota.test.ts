import { describe, expect, it } from "vitest";
import { belgeOku, kayitOku, yerOku } from "./rota";

describe("yerOku", () => {
  it("opens Bugün when the address is empty or unknown", () => {
    expect(yerOku("")).toBe("bugun");
    expect(yerOku("#")).toBe("bugun");
    expect(yerOku("#bilinmeyen")).toBe("bugun");
  });

  it("reads the eight places and ignores anything after the name", () => {
    expect(yerOku("#ayarlar")).toBe("ayarlar");
    expect(yerOku("#mali/gelir")).toBe("mali");
    expect(yerOku("#dosyalar?x=1")).toBe("dosyalar");
    expect(yerOku("#dosyalar?k=D-0048")).toBe("dosyalar");
  });

  it("a client list or a client's page belongs to Müvekkiller; old links to them keep working", () => {
    expect(yerOku("#muvekkiller")).toBe("muvekkiller");
    expect(yerOku("#muvekkiller?m=M-0001")).toBe("muvekkiller");
    expect(yerOku("#dosyalar?m=M-0001")).toBe("muvekkiller");
    expect(yerOku("#dosyalar?sekme=M%C3%BCvekkiller")).toBe("muvekkiller");
    expect(yerOku("#dosyalar?k=D-0001&m=M-0001")).toBe("dosyalar");
  });

  it("reads an opened record without changing the place", () => {
    expect(kayitOku("#dosyalar?k=D-0048")).toEqual({ tur: "dosya", no: "D-0048" });
    expect(kayitOku("#dosyalar?m=M-0007")).toEqual({ tur: "muvekkil", no: "M-0007" });
    expect(kayitOku("#dosyalar")).toBeNull();
  });

  it("reads an in-memory draft id without leaving the place", () => {
    expect(belgeOku("#dosyalar?k=D-0048&b=b1")).toBe("b1");
    expect(belgeOku("#belgeler")).toBeNull();
  });
});
