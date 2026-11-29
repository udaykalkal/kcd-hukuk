import assert from "node:assert/strict";
import test from "node:test";
import { gazeteEtki, hesapGazeteleri } from "./hesapGazete.mjs";
const sayfa = (gun, ad = "Asgari Ücret Tespit Komisyonu Kararı") =>
  '<a href="' + gun.replaceAll("-", "") + '-1.pdf">' + ad + "</a>";
test("wage, omnibus, extraordinary issue and unclassified notices remain available for review", () => {
  assert.ok(gazeteEtki(sayfa("2030-02-02"), "2030-02-02").gruplar.includes("İş hukuku"));
  assert.equal(gazeteEtki(sayfa("2030-02-02", "Bazı Kanunlarda Değişiklik"), "2030-02-02").gruplar.length, 9);
  assert.equal(gazeteEtki(sayfa("2030-02-02", "Sınav Yönetmeliği"), "2030-02-02").gruplar.length, 0);
  assert.ok(
    gazeteEtki(sayfa("2030-02-02") + " 2. mükerrer sayılı Resmî Gazete yayımlanmıştır.", "2030-02-02").pasaj.includes(
      "mükerrer",
    ),
  );
  assert.equal(gazeteEtki(sayfa("2030-02-01"), "2030-02-02"), null);
});
test("an outage retains last approved contents, backfills days, then reopens revised issues", async () => {
  const getir = async (url) => new Response(sayfa(url.slice(-12, -4), "Bilirkişi Asgari Ücret Tarifesi"));
  const a = await hesapGazeteleri({}, getir, "2030-02-02"),
    id = "rg-2030-02-02";
  a[id].kabul = a[id].pasaj;
  const b = await hesapGazeteleri(a, async () => new Response("", { status: 503 }), "2030-02-06");
  assert.ok(b["rg-2030-02-04"].hata);
  const c = await hesapGazeteleri(b, getir, "2030-02-06");
  assert.equal(c[id].kabul, a[id].pasaj);
  assert.equal(c["rg-2030-02-04"].hata, false);
  const d = await hesapGazeteleri(
    a,
    async (url) => new Response(sayfa(url.slice(-12, -4), "Yeni Vergi Tarifesi")),
    "2030-02-03",
  );
  assert.notEqual(d[id].kabul, d[id].pasaj);
});
