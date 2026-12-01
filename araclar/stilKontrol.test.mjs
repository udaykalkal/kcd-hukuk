// Tests of the style check (araclar/stilKontrol.mjs): control heights (19-DS-10), radius and type from tokens (19-DS-11).
import { describe, expect, it } from "vitest";
import { stilDenetle, stilSay } from "./stilKontrol.mjs";

const dosya = (metin, yol = "src/ui/gorunum/x.css") => [{ yol, metin }];
const hatalar = (metin, istisna = {}) => stilDenetle(dosya(metin), istisna);

describe("stilKontrol: control heights", () => {
  it("a control with a raw pixel height fails, and says which", () => {
    const h = hatalar(".btn { height: 36px; }");
    expect(h).toHaveLength(1);
    expect(h[0]).toMatch(/x\.css.*\.btn.*height: 36px/);
  });
  it("min-height counts too, and so does a button, input or select by tag", () => {
    expect(hatalar(".form button { min-height: 40px; }")).toHaveLength(1);
    expect(hatalar("select { height: 30px; }")).toHaveLength(1);
  });
  it("the three tokens pass: 28, 32, 44", () => {
    expect(hatalar(".btn { height: var(--h-btn); } .btn.sm { height: var(--h-sm); } .tab { min-height: var(--h-touch); } .input { height: var(--h-field); } .seg { min-height: var(--h-ctl); }")).toEqual([]);
  });
  it("auto, 100% and a 1px hidden input pass", () => {
    expect(hatalar(".btn.link { height: auto; } .ara input { height: 100%; } .switch input { height: 1px; }")).toEqual([]);
  });
  it("a calc on a token is not a token", () => {
    expect(hatalar(".btn.sm { height: calc(var(--h-btn) - 4px); }")).toHaveLength(1);
  });
  it("a rule inside @media is checked as well", () => {
    expect(hatalar("@media (max-width: 600px) { .btn { height: 40px; } }")).toHaveLength(1);
  });
  it("things that are not a control's own height pass: an icon in a button, a pseudo-element, a switch, a text area, a list row", () => {
    expect(hatalar(".btn .ic { height: 16px; } .mi::after { height: 4px; } input[role=\"switch\"] { height: 22px; } input[type=\"checkbox\"] { height: 20px; } .textarea { min-height: 84px; } .row { height: 40px; }")).toEqual([]);
  });
  it("only the last part of a selector decides: .btn-row .gap is not a button", () => {
    expect(hatalar(".btn .gap { height: 10px; }")).toEqual([]);
  });
});

describe("stilKontrol: radius and type from tokens", () => {
  it("a raw radius fails; a token, 0, 50% and a calc on a token pass", () => {
    expect(hatalar(".a { border-radius: 7px; }")).toHaveLength(1);
    expect(hatalar(".a { border-radius: 999px; }")).toHaveLength(1);
    expect(hatalar(".a { border-radius: var(--r-card); } .b { border-radius: 0; } .c { border-radius: 50%; } .d { border-radius: calc(var(--r-ctl) - 1px); } .e { border-radius: var(--r-menu) var(--r-menu) 0 0; }")).toEqual([]);
  });
  it("a raw font size fails; a token, inherit and 1em pass", () => {
    expect(hatalar(".a { font-size: 13.5px; }")).toHaveLength(1);
    expect(hatalar(".a { font-size: .8em; }")).toHaveLength(1);
    expect(hatalar(".a { font-size: var(--fs-14); } .b { font-size: inherit; } .c { font-size: 1em; } .d { font-size: max(1rem, var(--fs-paper)); }")).toEqual([]);
  });
});

describe("stilKontrol: the list of today's exceptions", () => {
  it("a file may have as many as its exception count says, and one more fails", () => {
    const css = ".btn { height: 36px; } .btn.a { height: 37px; }";
    expect(stilDenetle(dosya(css), { "src/ui/gorunum/x.css": { yukseklik: 2 } })).toEqual([]);
    expect(stilDenetle(dosya(css), { "src/ui/gorunum/x.css": { yukseklik: 1 } })).toHaveLength(1);
  });
  it("counts per kind", () => {
    expect(stilSay(dosya(".btn { height: 36px; border-radius: 7px; font-size: 13.5px; }"))).toEqual({ "src/ui/gorunum/x.css": { yukseklik: 1, yaricap: 1, yazi: 1 } });
  });
  it("a comment is not code", () => {
    expect(hatalar("/* .btn { height: 36px; } */ .a { color: red; }")).toEqual([]);
  });
});
