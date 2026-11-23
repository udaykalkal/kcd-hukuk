import { describe, expect, it } from "vitest";
import { sahteClaude, type ClaudeHost } from "./claude";
import { plugKur, sec, type Aday, type PlugGirdi } from "./plug";
import { sheetsClaude, type SheetsPlug } from "./sheets";
import { sheetsSahte } from "./sheets.sahte";

const DOSYA = "baglanti";

function dolu(): SheetsPlug {
  const f = sheetsSahte();
  f.dosyaKur(DOSYA, "Bağlantı", { sekme1: [["a"]] });
  return f;
}
/** A connector that can describe a file but cannot read a range (an export-only connector). */
function ihracOnly(): SheetsPlug {
  const d = dolu();
  return { ...d, oku: async () => ({ ok: false, kod: "baglanti_yok" as const }) };
}

const MODEL: ClaudeHost = sahteClaude("c");
const ANAHTAR: ClaudeHost = sahteClaude("k");

function girdi(o: Partial<PlugGirdi>): PlugGirdi {
  return { dosya: DOSYA, sheets: { claude: null, rest: null }, restKod: null, claudeModel: null, anahtarModel: null, ...o };
}

describe("one page, three ways to run", () => {
  it("Claude artifact: connectors for Sheets, Claude for the model", async () => {
    const claude = dolu();
    const p = await plugKur(girdi({ sheets: { claude, rest: null }, claudeModel: MODEL }));
    expect(p.sheets.kaynak).toBe("claude");
    expect(p.sheets.plug).toBe(claude);
    expect(p.model.kaynak).toBe("claude");
  });

  it("local page: Google sign-in for Sheets, an API key for the model", async () => {
    const rest = dolu();
    const p = await plugKur(girdi({ sheets: { claude: sheetsClaude(), rest }, anahtarModel: ANAHTAR }));
    expect(p.sheets.kaynak).toBe("rest");
    expect(p.sheets.denemeler).toEqual([{ kaynak: "claude", kod: "baglanti_yok" }, { kaynak: "rest", kod: null }]);
    expect(p.model.kaynak).toBe("anahtar");
  });

  it("combined: connectors for Sheets and an API key for the model when no Claude model exists", async () => {
    const claude = dolu();
    const p = await plugKur(girdi({ sheets: { claude, rest: dolu() }, anahtarModel: ANAHTAR }));
    expect(p.sheets.kaynak).toBe("claude");
    expect(p.model.kaynak).toBe("anahtar");
  });

  it("combined: an export-only connector is passed over for the sign-in", async () => {
    const rest = dolu();
    const p = await plugKur(girdi({ sheets: { claude: ihracOnly(), rest }, claudeModel: MODEL }));
    expect(p.sheets.kaynak).toBe("rest");
    expect(p.sheets.denemeler[0]).toEqual({ kaynak: "claude", kod: "baglanti_yok" });
    expect(p.model.kaynak).toBe("claude");
  });

  it("a sign-in that is not done is passed over with its reason", async () => {
    const p = await plugKur(girdi({ sheets: { claude: null, rest: dolu() }, restKod: "giris_yok" }));
    expect(p.sheets.plug).toBeNull();
    expect(p.sheets.denemeler).toEqual([{ kaynak: "rest", kod: "giris_yok" }]);
  });

  it("nothing available: both plugs stay empty and no source is invented", async () => {
    const p = await plugKur(girdi({}));
    expect(p.sheets).toEqual({ plug: null, kaynak: null, denemeler: [] });
    expect(p.model).toEqual({ plug: null, kaynak: null, denemeler: [] });
  });
});

describe("the person's choice", () => {
  it("a named source is used when ready", async () => {
    const rest = dolu();
    const p = await plugKur(girdi({ sheets: { claude: dolu(), rest }, tercih: { sheets: "rest" } }));
    expect(p.sheets.kaynak).toBe("rest");
  });

  it("a named source that is not ready is not silently replaced", async () => {
    const p = await plugKur(girdi({ sheets: { claude: dolu(), rest: dolu() }, restKod: "giris_yok", tercih: { sheets: "rest" } }));
    expect(p.sheets.plug).toBeNull();
    expect(p.sheets.denemeler).toEqual([{ kaynak: "rest", kod: "giris_yok" }]);
  });

  it("a named source that does not exist on this host is reported", async () => {
    const p = await plugKur(girdi({ sheets: { claude: dolu(), rest: null }, tercih: { sheets: "rest" } }));
    expect(p.sheets).toEqual({ plug: null, kaynak: null, denemeler: [{ kaynak: "rest", kod: "baglanti_yok" }] });
  });
});

describe("sec", () => {
  it("treats a throwing probe as not ready and tries the next", async () => {
    const adaylar: Aday<string>[] = [
      { kaynak: "claude", plug: "a", hazir: async () => { throw new Error("x"); } },
      { kaynak: "rest", plug: "b", hazir: async () => ({ ok: true, deger: undefined }) },
    ];
    expect(await sec(adaylar)).toEqual({ plug: "b", kaynak: "rest", denemeler: [{ kaynak: "claude", kod: "baglanti_yok" }, { kaynak: "rest", kod: null }] });
  });

  it("proves Sheets with a real range read, so an empty file fails", async () => {
    const f = sheetsSahte();
    f.dosyaKur(DOSYA, "Boş", {});
    const p = await plugKur(girdi({ sheets: { claude: f, rest: null } }));
    expect(p.sheets.denemeler).toEqual([{ kaynak: "claude", kod: "sekme_yok" }]);
  });
});
