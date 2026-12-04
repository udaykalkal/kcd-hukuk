import { expect, it } from "vitest";
import { zipYap } from "./disaAktar";
import { zipGirdisi } from "./uyapOku";
import { sablonuTani, sablonuDoldur, sablonAlanlariniIsaretle } from "./korunanSablon";
import { wordMetni } from "./asilKopya";
const kod = (s: string) => new TextEncoder().encode(s);
const as = zipYap([
  ["word/document.xml", kod("<w:p><w:r><w:t>{{mü</w:t></w:r><w:r><w:t>vekkil}}</w:t></w:r></w:p>")],
  ["word/header1.xml", kod("<w:p><w:r><w:t>Antet</w:t></w:r></w:p>")],
  ["word/media/logo.png", new Uint8Array([1, 2, 3])],
]);
it("marks lawyer-chosen repeated phrases and preserves the master for reuse", async () => {
  const b = zipYap([["word/document.xml", kod("<w:p><w:r><w:t>Kurgu beyan eder. Kurgu imzalar.</w:t></w:r></w:p>")]]);
  const master = await sablonuTani(b, "docx", "d");
  const hazir = await sablonAlanlariniIsaretle(b, master, [{ eski: "Kurgu", ad: "taraf" }]);
  expect(hazir.adet).toEqual([2]);
  expect(await sablonuDoldur(b, master, [])).toEqual(b);
  const sablon = await sablonuTani(hazir.sonuc, "docx", "d2");
  expect(sablon.alanlar).toEqual(["taraf"]);
  expect(
    new TextDecoder().decode(
      (await zipGirdisi(await sablonuDoldur(hazir.sonuc, sablon, ["Örnek"]), "word/document.xml"))!,
    ),
  ).toContain("Örnek beyan eder. Örnek imzalar.");
});
it("returns the exact unsigned fixed master when no slots are marked", async () => {
  const b = zipYap([["word/document.xml", kod("<w:p><w:r><w:t>Onaylı hüküm</w:t></w:r></w:p>")]]);
  const master = await sablonuTani(b, "docx", "d");
  expect(master.alanlar).toEqual([]);
  expect(await sablonuDoldur(b, master, [])).toEqual(b);
});
it("retains literal UDF formatting and remaps the following run after filling", async () => {
  const xml =
    '<template><content><![CDATA[{{ad}} SON]]></content><elements><content startOffset="0" length="6"/><content startOffset="6" length="4"/></elements></template>';
  const b = zipYap([
    ["content.xml", kod(xml)],
    ["logo.png", new Uint8Array([42])],
  ]);
  const master = await sablonuTani(b, "udf", "x");
  const out = await sablonuDoldur(b, master, ["A"]);
  const metin = new TextDecoder().decode((await zipGirdisi(out, "content.xml"))!);
  expect(metin).toContain("A SON");
  expect(metin).toContain('startOffset="1" length="4"');
  expect(await zipGirdisi(out, "logo.png")).toEqual(new Uint8Array([42]));
});
it("keeps literal CDATA endings and remaps attributes even when their order differs", async () => {
  const content =
    '<template><content><![CDATA[A]]]]><![CDATA[> {{ad}} Z]]></content><elements><content length="6" bold="true" startOffset="5"/><content length="2" startOffset="11"/></elements></template>';
  const b = zipYap([["content.xml", kod(content)]]);
  const master = await sablonuTani(b, "udf", "u");
  const out = await sablonuDoldur(b, master, ["X]]>Y"]);
  const xml = new TextDecoder().decode((await zipGirdisi(out, "content.xml"))!);
  expect(xml).toContain('length="5" bold="true" startOffset="5"');
  expect(xml).toContain('length="2" startOffset="10"');
  expect(xml).toContain("A]]]]><![CDATA[> X]]]]><![CDATA[>Y Z");
});
it("pins the package and fills split Word fields without altering static parts", async () => {
  const t = await sablonuTani(as, "docx", "id");
  expect(t.alanlar).toEqual(["müvekkil"]);
  const out = await sablonuDoldur(as, t, ["Kurgu Ltd"]);
  expect(await zipGirdisi(out, "word/header1.xml")).toEqual(await zipGirdisi(as, "word/header1.xml"));
  expect(await zipGirdisi(out, "word/media/logo.png")).toEqual(new Uint8Array([1, 2, 3]));
  expect(new TextDecoder().decode((await zipGirdisi(out, "word/document.xml"))!)).toContain("Kurgu Ltd");
  await expect(sablonuDoldur(as, { ...t, oz: "different" }, ["Kurgu Ltd"])).rejects.toThrow();
  await expect(sablonuDoldur(as, t, ["{{yeni}}"])).rejects.toThrow();
});

const word = (xml: string) => zipYap([["word/document.xml", kod(xml)]]);
const govde = async (b: Uint8Array) => new TextDecoder().decode((await zipGirdisi(b, "word/document.xml"))!);

it("a Word field may hold several lines, also when the same field stands twice in one paragraph", async () => {
  const b = word('<w:p><w:r><w:rPr><w:highlight w:val="yellow"/></w:rPr><w:t>{{olay}} ve yine {{olay}}.</w:t></w:r></w:p>');
  const m = await sablonuTani(b, "docx", "cok");
  const out = await sablonuDoldur(b, m, ["Birinci satır\r\nİkinci satır"]);
  const x = await govde(out);
  expect(x).not.toContain("{{olay}}");
  expect(x.match(/<w:br\/>/g)).toHaveLength(2);
  expect(x).not.toContain("kcd-dolu");
  expect(x).not.toMatch(/\r|\n/);
  // read again, the lines stay apart
  expect(await wordMetni(out)).toBe("Birinci satır\nİkinci satır ve yine Birinci satır\nİkinci satır.");
});
it("a draft may be taken out with open fields, each marked; saving still needs all of them", async () => {
  const b = word("<w:p><w:r><w:t>{{davacı}} / {{davalı}}</w:t></w:r></w:p>");
  const m = await sablonuTani(b, "docx", "yarim");
  await expect(sablonuDoldur(b, m, ["Kurgu", ""])).rejects.toThrow(/Her alanı doldurun/);
  const x = await govde(await sablonuDoldur(b, m, ["Kurgu", " "], { taslak: true }));
  expect(x).toContain("Kurgu");
  expect(x).toContain("[DOLDURULACAK: davalı]");
  await expect(sablonuDoldur(b, m, ["{{x}}", ""], { taslak: true })).rejects.toThrow(/\{\{/);
  await expect(sablonuDoldur(b, m, ["a\u0001", "b"])).rejects.toThrow();
});
it("a UYAP field stays one paragraph, and says so", async () => {
  const b = zipYap([["content.xml", kod('<template><content><![CDATA[{{ad}} SON]]></content><elements><content startOffset="0" length="6"/><content startOffset="6" length="4"/></elements></template>')]]);
  const m = await sablonuTani(b, "udf", "u");
  await expect(sablonuDoldur(b, m, ["Bir\nİki"])).rejects.toThrow(/UYAP şablonunda her alan tek paragraf/);
  expect((await sablonuDoldur(b, m, [""], { taslak: true })).length).toBeGreaterThan(0);
});
