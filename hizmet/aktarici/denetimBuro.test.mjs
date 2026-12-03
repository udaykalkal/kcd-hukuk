// node --test hizmet/aktarici/denetimBuro.test.mjs
// R-37: the office stage-task list (AYARLAR key asamaGorevleri) is written by any member through the relay.
import test from "node:test";
import assert from "node:assert/strict";
import * as K from "./koruma.mjs";

const AYAR_SATIRLARI = [["ANAHTAR", "DEĞER"], ["tema", '"acik"'], ["asamaGorevleri", '{"dava|Dilekçeler":["Harç yatır"]}']];
const oku = async (aralik) => AYAR_SATIRLARI.slice(0, Number(/(\d+)$/.exec(aralik)?.[1] ?? 0));
const denetle = (yazimlar, yonetici) => K.baglantiYazimlariDenetle({ yazimlar, yonetici, kisi: "ayse@example.test", oku });

test("R-37: a member cannot write asamaGorevleri on the connection file (new row)", async () => {
  const s = await denetle([{ aralik: "'AYARLAR'!A20:B20", degerler: [["asamaGorevleri", "{}"]] }], false);
  assert.deepEqual([s.ok, s.kod], [false, "baglanti_yazma_yasak"]);
});

test("R-37: a member cannot overwrite the value cell of the existing asamaGorevleri row", async () => {
  const s = await denetle([{ aralik: "'AYARLAR'!B3", degerler: [["{}"]] }], false);
  assert.deepEqual([s.ok, s.kod], [false, "baglanti_yazma_yasak"]);
});

test("R-37: the yönetici still can", async () => {
  const s = await denetle([{ aralik: "'AYARLAR'!B3", degerler: [["{}"]] }], true);
  assert.equal(s.ok, true);
});
