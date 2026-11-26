import { describe, expect, it } from "vitest";
import { isaretUygula, type YapiParagraf } from "./bicim";
import { htmlOku, htmlOlustur } from "./bicimHtml";
import { geriAl, gecmisBos, gecmiseEkle, GECMIS_SINIRI, yinele, YAZMA_ARASI } from "./gecmis";

const P = (id: string, metin: string, ek: Partial<YapiParagraf> = {}): YapiParagraf => ({ id, rol: "govde", metin, ...ek });

describe("htmlOlustur: the alignment the role has in the saved file", () => {
  it("with the option, every block says its role's own alignment, read from the text when no style was chosen; an alignment of its own stays apart", () => {
    const par = [P("a", "SULH HUKUK MAHKEMESİNE"), P("b", "Davacı vekili olarak aşağıdaki açıklamaları sunarım."), P("c", "Seçilmiş madde", { rol: "madde", rolSecildi: true, hiza: "sag" }), P("d", "Av. Ayşe Yılmaz")];
    const html = htmlOlustur(par, { varsayilanHiza: true });
    const hizalar = [...html.matchAll(/data-rolhiza="(\w+)"/g)].map((m) => m[1]);
    expect(hizalar).toEqual(["orta", "iki", "iki", "sag"]);
    expect(html).toContain('data-hiza="sag"');
    expect(html.match(/data-hiza=/g)).toHaveLength(1); // the default is never written as the paragraph's own alignment
    expect(htmlOlustur(par)).not.toContain("data-rolhiza");
  });
});

describe("htmlOlustur", () => {
  it("one block per paragraph with its id, role and format; marks as b, i, u; text escaped", () => {
    const par = isaretUygula([P("a", "x < y & z", { hiza: "orta", girinti: 2 })], { bas: { p: 0, o: 0 }, son: { p: 0, o: 1 } }, "k");
    const html = htmlOlustur(par);
    expect(html).toBe('<p class="bw-b" data-id="a" data-rol="govde" data-hiza="orta" data-girinti="2"><b>x</b> &lt; y &amp; z</p>');
  });

  it("empty paragraphs get a placeholder, roles get their class, lists their prefix, gaps a mark", () => {
    const html = htmlOlustur([P("a", "", { rol: "baslik" }), P("b", "bir", { liste: "numara" }), P("c", "iki", { liste: "numara" }), P("d", "Tarih [DOLDURULACAK: x]")], { bosluk: true });
    expect(html).toContain('<p class="bw-b c" data-id="a" data-rol="baslik"><br></p>');
    expect(html).toContain('data-liste="numara" data-no="2."');
    expect(html).toContain('<mark class="gap">[DOLDURULACAK: x]</mark>');
  });

  it("is read back to the same paragraphs, runs included", () => {
    let par: YapiParagraf[] = [P("a", "bir iki üç", { rol: "bolum", hiza: "sag" }), P("b", "", { liste: "madde", girinti: 1 }), P("c", "son")];
    par = isaretUygula(isaretUygula(par, { bas: { p: 0, o: 0 }, son: { p: 0, o: 3 } }, "k"), { bas: { p: 0, o: 2 }, son: { p: 0, o: 6 } }, "a");
    const oku = htmlOku(htmlOlustur(par, { bosluk: true }), { editor: true });
    expect(oku).toEqual(par.map(({ rolSecildi: _r, ...p }) => p));
  });
});

describe("htmlOku (paste)", () => {
  it("keeps bold, italic, underline and a list; drops fonts, colours, sizes, classes and styles", () => {
    const word =
      '<html><head><style>p{color:red}</style></head><body><!--StartFragment--><p class="MsoNormal" style="font-family:Calibri;color:#f00;font-size:20pt">Sayın <b>Hâkim</b>, <font face="Arial" size="5" color="red">talep</font> <span style="font-size:9pt">ederiz</span> <em>kesin</em> <u>olarak</u>.</p>' +
      '<ul><li>bir</li><li><strong>iki</strong></li></ul><!--EndFragment--></body></html>';
    const r = htmlOku(word);
    expect(r).toEqual([
      { metin: "Sayın Hâkim, talep ederiz kesin olarak.", parcalar: [{ metin: "Sayın " }, { metin: "Hâkim", k: true }, { metin: ", talep ederiz " }, { metin: "kesin", i: true }, { metin: " " }, { metin: "olarak", a: true }, { metin: "." }] },
      { metin: "bir", liste: "madde" },
      { metin: "iki", liste: "madde", parcalar: [{ metin: "iki", k: true }] },
    ]);
  });

  it("never lets scripts, handlers, iframes or styles through; the text of a script is not text", () => {
    const r = htmlOku('<p onclick="x()">a<script>alert(1)</script><iframe src="//e"></iframe><style>b{}</style>b<img src=x onerror=alert(1)></p><svg><text>zararlı</text></svg><div>c</div>');
    expect(r.map((p) => p.metin)).toEqual(["ab", "c"]);
    expect(JSON.stringify(r)).not.toMatch(/alert|onclick|zararlı|script/);
  });

  it("reads alignment from text-align and numbered, nested lists", () => {
    const r = htmlOku('<p style="text-align:center">orta</p><div align="right">sağ</div><p style="text-align: justify">iki yana</p><ol><li>bir<ol><li>alt</li></ol></li><li>iki</li></ol>');
    expect(r.map((p) => [p.metin, p.hiza, p.liste, p.girinti])).toEqual([
      ["orta", "orta", undefined, undefined],
      ["sağ", "sag", undefined, undefined],
      ["iki yana", "iki", undefined, undefined],
      ["bir", undefined, "numara", undefined],
      ["alt", undefined, "numara", 1],
      ["iki", undefined, "numara", undefined],
    ]);
  });

  it("collapses white space, decodes entities, starts a paragraph at a br and drops empty ones", () => {
    const r = htmlOku("<p>a&nbsp;&nbsp;\n  b &amp; c &#252;</p><p>&nbsp;</p><p>x<br>y</p>bare <b>text</b>");
    expect(r.map((p) => p.metin)).toEqual(["a b & c ü", "x", "y", "bare text"]);
  });

  it("Google Docs style: a b with font-weight normal is not bold, a span with font-weight 700 is", () => {
    const r = htmlOku('<b style="font-weight:normal"><p><span style="font-weight:700">kalın</span> düz</p></b>');
    expect(r[0]?.parcalar).toEqual([{ metin: "kalın", k: true }, { metin: " düz" }]);
  });

  it("gives nothing for markup without text", () => {
    expect(htmlOku("<p></p><div> </div>")).toEqual([]);
  });
});

describe("gecmis", () => {
  const an = (n: number) => ({ par: [P("a", String(n))], secim: null });

  it("typing within the pause is one step; a pause or another kind of change starts a new one", () => {
    let g = gecmisBos<YapiParagraf>();
    g = gecmiseEkle(g, an(0), "yaz", 1000);
    g = gecmiseEkle(g, an(1), "yaz", 1100);
    g = gecmiseEkle(g, an(2), "yaz", 1200);
    expect(g.geri).toHaveLength(1);
    g = gecmiseEkle(g, an(3), "yaz", 1200 + YAZMA_ARASI + 1);
    expect(g.geri).toHaveLength(2);
    g = gecmiseEkle(g, an(4), "bicim", 1300 + YAZMA_ARASI);
    expect(g.geri).toHaveLength(3);
  });

  it("undo and redo walk the snapshots and a new change clears the redo side", () => {
    let g = gecmisBos<YapiParagraf>();
    g = gecmiseEkle(g, an(0), "bicim", 1);
    g = gecmiseEkle(g, an(1), "bicim", 2);
    const u1 = geriAl(g, an(2));
    expect(u1?.anlik).toEqual(an(1));
    const u2 = geriAl(u1?.g ?? g, an(1));
    expect(u2?.anlik).toEqual(an(0));
    expect(geriAl(u2?.g ?? g, an(0))).toBeNull();
    const r = yinele(u2?.g ?? g, an(0));
    expect(r?.anlik).toEqual(an(1));
    expect(gecmiseEkle(r?.g ?? g, an(1), "bicim", 3).ileri).toHaveLength(0);
    expect(yinele(gecmisBos<YapiParagraf>(), an(0))).toBeNull();
  });

  it("keeps at least 50 steps", () => {
    let g = gecmisBos<YapiParagraf>();
    for (let i = 0; i < 300; i++) g = gecmiseEkle(g, an(i), "bicim", i);
    expect(GECMIS_SINIRI).toBeGreaterThanOrEqual(50);
    expect(g.geri).toHaveLength(GECMIS_SINIRI);
  });
});

describe("hostile input (audit L-02, L-03)", () => {
  it("escapes every attribute of a paragraph, even a tampered value", () => {
    const kotu = 'x" onfocus="alert(1)';
    const h = htmlOlustur([{ metin: "a", hiza: kotu as never, girinti: kotu as never, liste: kotu as never }]);
    expect(h).not.toMatch(/"\s*onfocus=/);
    expect(h.match(/onfocus=/g)?.length ?? 0).toBe(3);
    expect(h).not.toMatch(/data-(?:hiza|girinti|liste)="[^"]*"[^>]*\sonfocus="/);
  });

  it("cuts a pasted page at 2 MB or 100,000 tags, so a huge clipboard cannot freeze the editor", () => {
    const cok = htmlOku("<p>x</p>".repeat(300_000));
    expect(cok.length).toBeLessThan(300_000);
    expect(cok.length).toBeGreaterThan(10_000);
  });

  it("reads a tag-bomb in seconds, not minutes: unfinished tags up to the 2 MB cap", () => {
    const t0 = Date.now();
    htmlOku('<a "'.repeat(500_000));
    expect(Date.now() - t0).toBeLessThan(4000);
  });
});
