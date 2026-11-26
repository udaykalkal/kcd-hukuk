// node --test hizmet/aktarici/zip.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zipAc, zipYaz } from "./zip.mjs";

const DOSYALAR = [["not.json", Buffer.from('{"a":"İstanbul ğüş"}')], ["tablolar/1 Büro/5 EKİP.json", Buffer.from("x".repeat(100_000))], ["bos.json", Buffer.alloc(0)]];

test("what goes in comes out, with Turkish names, and the file is compressed", () => {
  const zip = zipYaz(DOSYALAR, new Date("2026-11-26T10:20:30Z"));
  const cikti = zipAc(zip);
  assert.deepEqual([...cikti.keys()], DOSYALAR.map(([ad]) => ad));
  for (const [ad, veri] of DOSYALAR) assert.ok(cikti.get(ad).equals(veri), ad);
  assert.ok(zip.length < 2000);
});

test("an ordinary unzip program accepts the file", (t) => {
  const klasor = mkdtempSync(join(tmpdir(), "zip-"));
  writeFileSync(join(klasor, "a.zip"), zipYaz(DOSYALAR));
  let cikti;
  try {
    cikti = execFileSync("python3", ["-I", "-c", "import sys,zipfile\nz=zipfile.ZipFile(sys.argv[1])\nassert z.testzip() is None\nprint('|'.join(z.namelist()))", join(klasor, "a.zip")], { encoding: "utf8" });
  } catch (e) {
    if (e.code === "ENOENT") return t.skip("python3 yok");
    throw e;
  }
  assert.equal(cikti.trim(), DOSYALAR.map(([ad]) => ad).join("|"));
});

test("a damaged, cut or foreign file is refused whole", () => {
  const zip = zipYaz(DOSYALAR);
  const bozuk = (b) => assert.throws(() => zipAc(b), (e) => e.kod === "zip_bozuk");
  bozuk(Buffer.from("bu bir zip değil"));
  bozuk(Buffer.alloc(0));
  bozuk(zip.subarray(0, zip.length - 30));
  const degisik = Buffer.from(zip);
  degisik[40] ^= 0xff;
  bozuk(degisik);
  assert.throws(() => zipAc(zip, { sinir: 50 }), (e) => e.kod === "zip_bozuk");
});
