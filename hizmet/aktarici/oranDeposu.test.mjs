import test from "node:test";
import assert from "node:assert/strict";
import { oranDeposu } from "./oranDeposu.mjs";
test("a restarted relay recovers review state and stale concurrent writers cannot replace it", async () => {
  const docs = new Map();
  let rev = 0;
  const db = {
    belge: async (p) => (docs.has(p) ? { ok: true, belge: docs.get(p) } : { ok: true, yok: true }),
    yazdir: async (f) => {
      const writes = f("root"),
        pre = writes[0].currentDocument;
      if (rev === 0 ? pre.exists !== false : pre.updateTime !== String(rev)) return { ok: false, kod: "cakisma" };
      rev++;
      for (const w of writes) docs.set(w.update.name.slice(5), { fields: w.update.fields, updateTime: String(rev) });
      return { ok: true, sonuclar: [{ updateTime: String(rev) }] };
    },
  };
  const a = oranDeposu(db, "deneme"),
    ilk = await a.oku();
  assert.equal(ilk.veri, null);
  const v = await a.yaz({ yayinlar: { a: { kabul: "2" } } }, null);
  assert.deepEqual((await oranDeposu(db, "deneme").oku()).veri, { yayinlar: { a: { kabul: "2" } } });
  await a.yaz({ yayinlar: { a: { kabul: "3" } } }, v);
  await assert.rejects(a.yaz({}, v));
  assert.equal((await a.oku()).veri.yayinlar.a.kabul, "3");
});
