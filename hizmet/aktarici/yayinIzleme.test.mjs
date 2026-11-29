import { test } from "node:test";
import assert from "node:assert/strict";
import { yayinKurallari, yayinlariKontrol } from "./yayinIzleme.mjs";
test("an official section change keeps the last reviewed text, source failure cannot acknowledge it", async () => {
  const kurallar = yayinKurallari(
    JSON.stringify([{ tablo: "harc", adres: "https://example.gov.tr/tarife", bas: "Tarife A", son: "Kaynakça" }]),
  );
  const oku = (s) => async () => new Response(s, { headers: { "content-type": "text/html" } });
  const a = await yayinlariKontrol(kurallar, {}, oku("Tarife A 100 TL Kaynakça"));
  assert.equal(a.harc.pasaj, "Tarife A 100 TL");
  a.harc.kabul = a.harc.pasaj;
  const b = await yayinlariKontrol(kurallar, a, oku("Tarife A 120 TL Kaynakça"));
  assert.notEqual(b.harc.surum, a.harc.surum);
  assert.equal(b.harc.kabul, a.harc.pasaj);
  const c = await yayinlariKontrol(kurallar, b, oku("layout changed"));
  assert.equal(c.harc.hata, true);
  assert.equal(c.harc.kabul, a.harc.pasaj);
  assert.throws(() => yayinKurallari(JSON.stringify([{ ...kurallar[0], adres: "https://example.test/tarife" }])));
});
