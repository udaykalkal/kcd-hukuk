import assert from "node:assert/strict";
import test from "node:test";
import { hesapDayanaklariniKontrol } from "./hesapDayanaklari.mjs";

test("a PDF change waits for review; a bad download preserves the previous accepted version", async () => {
  const doc = {tablo:"kanun-test",ad:"Örnek kanun",adres:"https://example.gov.tr/law.pdf",gruplar:["Ceza"]};
  const scan = async (previous, response) => (await hesapDayanaklariniKontrol(previous, async url =>
    url === doc.adres ? response : new Response("",{status:404}), 2026, [doc]))[doc.tablo];
  const pdf = data => new Response("%PDF-1.7\n"+data+"\n%%EOF",{headers:{"content-type":"application/pdf","etag":data}});
  const first = await scan({},pdf("a"));
  assert.equal(first.hata,false);
  assert.equal(first.kabul,"");
  const old = {[doc.tablo]:{...first,kabul:first.pasaj}};
  const same = await scan(old,new Response(null,{status:304}));
  assert.equal(same.pasaj,same.kabul);
  const changed = await scan(old,pdf("b"));
  assert.notEqual(changed.pasaj,changed.kabul);
  const broken = await scan(old,new Response("not a PDF",{headers:{"content-type":"application/pdf"}}));
  assert.equal(broken.hata,true);
  assert.equal(broken.surum,first.surum);
});

test("only the verified GİB PDF yields numeric 2026 bracket proposals", async () => {
  const { gibTarifeOnerileri } = await import("./hesapDayanaklari.mjs");
  const doc = {tablo:"gib-tarife-2026",hata:false,surum:"b2cd8895fbdaaee471f305d4457d39704bd982db034a36fe0eb0ec42c5d3a6ef",adres:"https://cdn.gib.gov.tr"};
  const rows = gibTarifeOnerileri(doc);
  assert.equal(rows.length,18);
  assert.deepEqual(rows.filter(r=>r.alan === "3. dilim üst sınırı").map(r=>r.b),[1500000,1000000]);
  assert.deepEqual(gibTarifeOnerileri({...doc,surum:"replacement"}),[]);
  assert.deepEqual(gibTarifeOnerileri({...doc,hata:true}),[]);
});
