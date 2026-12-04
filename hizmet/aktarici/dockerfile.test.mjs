// Every relay module the server loads must be copied into the container (Dockerfile copies files one by one).
// Found 25.11.2026: yedek.mjs was imported by tabloDeposu.mjs but not copied, so the deployed server crashed on start.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const burasi = dirname(fileURLToPath(import.meta.url));
const docker = readFileSync(join(burasi, "../../Dockerfile"), "utf8");

function yerelModuller(dosya, gorulen = new Set()) {
  if (gorulen.has(dosya)) return gorulen;
  gorulen.add(dosya);
  const metin = readFileSync(join(burasi, dosya), "utf8");
  for (const m of metin.matchAll(/(?:from|import)\s*\(?\s*"\.\/([^"]+\.mjs)"/g)) yerelModuller(m[1], gorulen);
  return gorulen;
}

test("every module the relay imports is copied into the container", () => {
  const eksik = [...yerelModuller("aktarici.mjs")].filter((m) => !docker.includes(`hizmet/aktarici/${m}`));
  assert.deepEqual(eksik, []);
});

test("the letter shapes the PDF writer reads are copied into the container, with their licence", () => {
  assert.match(docker, /COPY hizmet\/aktarici\/yazi \.\/yazi/);
  const yazilar = readdirSync(join(burasi, "yazi"));
  assert.ok(yazilar.includes("LICENSE"));
  assert.equal(yazilar.filter((a) => a.endsWith(".woff")).length, 8);
});
