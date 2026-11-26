import { describe, expect, it } from "vitest";
import { denetle } from "./katman.mjs";
import { sayfaDenetle } from "./boyut.mjs";
import { renkDenetle } from "./renk.mjs";

const tek = (yol, metin) => denetle([{ yol, metin }]);

describe("katman", () => {
  it("allows downward imports", () => {
    expect(tek("src/veri/oku.ts", 'import { x } from "../google/sheets";\nimport { k } from "../cekirdek/para";').hatalar).toEqual([]);
  });

  it("refuses upward imports", () => {
    expect(tek("src/cekirdek/para.ts", 'import { x } from "../google/sheets";').hatalar[0]).toMatch(/cekirdek\/ → google\//);
    expect(tek("src/gizlilik/hazirla.ts", 'import { o } from "../oturum/depo";').hatalar).toHaveLength(1);
  });

  it("lets alan import veri types only", () => {
    expect(tek("src/alan/dosya/kapat.ts", 'import type { Plan } from "../../veri/plan";').hatalar).toEqual([]);
    expect(tek("src/alan/dosya/kapat.ts", 'import { yurut } from "../../veri/yurutucu";').hatalar).toHaveLength(1);
  });

  it("lets ui import alan queries but not planners", () => {
    expect(tek("src/ui/ekranlar/Dosyalar.tsx", 'import { dosyaListesi } from "../../alan/dosya/sorgular";').hatalar).toEqual([]);
    expect(tek("src/ui/ekranlar/Dosyalar.tsx", 'import { dosyaKapat } from "../../alan/dosya/kapat";').hatalar).toHaveLength(1);
    expect(tek("src/ui/ekranlar/Dosyalar.tsx", 'import { oku } from "../../google/sheets";').hatalar).toHaveLength(1);
  });

  it("keeps React inside ui", () => {
    expect(tek("src/oturum/kanca.ts", 'import { useState } from "react";').hatalar[0]).toMatch(/React/);
    expect(tek("src/ui/kancalar/useOturum.ts", 'import { useState } from "react";').hatalar).toEqual([]);
  });

  it("refuses writes to window", () => {
    expect(tek("src/oturum/x.ts", "window.MOTOR = {};").hatalar).toHaveLength(1);
    expect(tek("src/oturum/x.ts", "if (window.claude === undefined) {}").hatalar).toEqual([]);
  });

  it("keeps connector tool names in google", () => {
    expect(tek("src/veri/x.ts", 'await mcp.callTool("Google Sheets", "get_values", {});').hatalar.length).toBeGreaterThan(0);
    expect(tek("src/google/sheets.ts", 'await mcp.callTool("Google Sheets", "get_values", {});').hatalar).toEqual([]);
  });

  it("keeps column headings in sema", () => {
    expect(tek("src/alan/dosya/kapat.ts", 'const h = "KAPANIŞ TARİHİ";').hatalar[0]).toMatch(/sema/);
    expect(tek("src/sema/davalar.ts", 'const h = "KAPANIŞ TARİHİ";').hatalar).toEqual([]);
    expect(tek("src/ui/x.tsx", 'const t = "DEFTERE TAŞI"; // katman: baslik-degil').hatalar).toEqual([]);
    expect(tek("src/ui/x.tsx", 'const t = "PDF";').hatalar).toEqual([]);
  });

  it("ignores comments", () => {
    expect(tek("src/veri/x.ts", "// callTool is only in google/\nconst a = 1;").hatalar).toEqual([]);
  });

  it("warns above 400 lines", () => {
    expect(tek("src/veri/uzun.ts", "const a = 1;\n".repeat(401)).uyarilar).toHaveLength(1);
  });
});

describe("boyut", () => {
  it("passes a small self-contained page", () => {
    expect(sayfaDenetle('<html><svg xmlns="http://www.w3.org/2000/svg"></svg></html>').hatalar).toEqual([]);
  });

  it("refuses external requests, mock names and the Gmail send tool", () => {
    expect(sayfaDenetle('<script src="https://cdn.example.com/x.js"></script>').hatalar).toHaveLength(1);
    expect(sayfaDenetle("window.__mockKontrol").hatalar).toHaveLength(1);
    expect(sayfaDenetle('"send_email"').hatalar).toHaveLength(1);
  });

  it("refuses a page over the limit", () => {
    expect(sayfaDenetle("a".repeat(3_670_017)).hatalar[0]).toMatch(/sınır/);
  });

  it("refuses the made-up office in the published page", () => {
    expect(sayfaDenetle('["ayse@example.test"]').hatalar.join(" ")).toMatch(/sahte ofis/);
    expect(sayfaDenetle("Kurgu Ltd").hatalar.join(" ")).toMatch(/sahte ofis/);
    expect(sayfaDenetle("const a = sahteKaynak(x)").hatalar.join(" ")).toMatch(/sahte/);
  });

  it("refuses the dev sheet cache and a direct gazette fetch (links to official sites are allowed)", () => {
    expect(sayfaDenetle('fetch("/okuma.json")').hatalar.join(" ")).toMatch(/okuma/);
    // official-site addresses are allowed as link text (Hukuki gündem links) but never fetched by the page itself
    expect(sayfaDenetle('const u = "https://www.resmigazete.gov.tr/eskiler/2026/11/20261126.htm"').hatalar).toEqual([]);
    expect(sayfaDenetle('fetch("https://www.resmigazete.gov.tr/eskiler/2026/11/20261126.htm")').hatalar.join(" ")).toMatch(/resmî site/);
    // a real external RESOURCE (script/img/css from any host) is still refused
    expect(sayfaDenetle('<img src="https://www.resmigazete.gov.tr/a.png">').hatalar.join(" ")).toMatch(/dış/);
  });
});

describe("renk", () => {
  it("allows hex colours only in tokens.css", () => {
    expect(renkDenetle([{ yol: "src/ui/gorunum/tokens.css", metin: ":root { --ink: #1F2421; }" }])).toEqual([]);
    expect(renkDenetle([{ yol: "src/ui/gorunum/screens.css", metin: ".a { color: var(--ink); }" }])).toEqual([]);
    expect(renkDenetle([{ yol: "src/ui/gorunum/screens.css", metin: ".a { color: #fff; }" }])).toHaveLength(1);
    expect(renkDenetle([{ yol: "src/ui/app/Logo.tsx", metin: '<rect fill="#141b2d" />' }])).toHaveLength(1);
  });
  it("ignores comments, links and test files", () => {
    expect(renkDenetle([{ yol: "src/ui/gorunum/a.css", metin: "/* was #E4E9F8 */" }])).toEqual([]);
    expect(renkDenetle([{ yol: "src/ui/app/Kabuk.tsx", metin: 'href="#dosyalar" x="&#39;"' }])).toEqual([]);
    expect(renkDenetle([{ yol: "src/ui/app/Kabuk.test.tsx", metin: "const c = '#fff';" }])).toEqual([]);
  });
});
