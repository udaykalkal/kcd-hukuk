import assert from "node:assert/strict";
import test from "node:test";
import { asgariOnerileri } from "./asgariKaynak.mjs";
const kaynak = (tutar = "12.345,67", donem = "01/07/2030 - 31/12/2030") =>
  "<p>" +
  donem +
  "</p><h4>ASGARİ ÜCRETİN NETİNİN HESABI (TL / AY)</h4><table><tr><td>ASGARİ ÜCRET</td><td>" +
  tutar +
  "</td></tr><tr><td>NET ASGARİ ÜCRET</td><td>9.000,00</td></tr></table>";
test("gross monthly amount with an explicit valid interval and unambiguous cells", () => {
  const [o] = asgariOnerileri(kaynak());
  assert.equal(o.b, 12345.67);
  assert.equal(o.a, "2030-07-01");
  assert.equal(o.bitis, "2030-12-31");
  for (const x of [
    kaynak("1,5"),
    kaynak("12.345,67", "31/02/2030 - 31/12/2030"),
    kaynak().replace("<td>ASGARİ ÜCRET", "<td>GÜNLÜK ÜCRET"),
    kaynak() + kaynak("22.222,22"),
  ])
    assert.equal(asgariOnerileri(x), null);
});

test("adjacent published wage periods remain independent approval proposals", () => {
  const first = kaynak("12.000,00", "01/01/2030 - 30/06/2030");
  const next = kaynak();
  assert.deepEqual(asgariOnerileri(first + first + next).map(row => row.b), [12000, 12345.67]);
  assert.equal(asgariOnerileri(first + kaynak("12.000,00", "30/06/2030 - 31/12/2030")), null);
});
