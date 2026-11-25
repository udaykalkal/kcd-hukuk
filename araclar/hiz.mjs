// Timings of the fake build with a large office (docs/PLAN.md 5.13): `?sahte=vitrin,buyuk` = 400 dosya, 250 müvekkil, 800 tahsilat.
// Run after `npm run sahte`. One browser (Chromium), never together with the journeys. Prints one line per measure: `ad<TAB>ms|fps|adet`.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const KOK = join(dirname(fileURLToPath(import.meta.url)), "..", "dist-sahte");
const sayfaMetni = readFileSync(join(KOK, "index.html"));

function sunucu() {
  const s = createServer((istek, yanit) => {
    const yol = (istek.url ?? "/").split("?")[0];
    if (yol === "/" || yol === "/index.html") {
      yanit.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      yanit.end(sayfaMetni);
    } else {
      yanit.writeHead(404);
      yanit.end();
    }
  });
  return new Promise((coz) => s.listen(0, "127.0.0.1", () => coz({ s, adres: `http://127.0.0.1:${s.address().port}/` })));
}

const cikti = (ad, deger, birim) => console.log(`${ad}\t${typeof deger === "number" ? Math.round(deger * 10) / 10 : deger}\t${birim}`);

async function main() {
  const { s, adres } = await sunucu();
  const tarayici = await chromium.launch();
  try {
    const baglam = await tarayici.newContext({ viewport: { width: 1366, height: 768 } });
    const sayfa = await baglam.newPage();
    sayfa.setDefaultTimeout(20_000);
    const cdp = await baglam.newCDPSession(sayfa);
    await cdp.send("Performance.enable");
    await sayfa.goto(`${adres}?sahte=vitrin,buyuk`);
    await sayfa.getByRole("button", { name: "Büroyu aç" }).waitFor();
    // the page file is read and run: script time and the first screen on a cold start
    const metrikler = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
    cikti("Sayfa betik süresi (açılış)", metrikler.ScriptDuration * 1000, "ms");
    cikti("Sayfa ilk ekran", await sayfa.evaluate(() => performance.getEntriesByType("paint").find((p) => p.name === "first-contentful-paint")?.startTime ?? 0), "ms");
    cikti("Sayfa boyutu", sayfaMetni.length, "bayt");
    await sayfa.getByRole("button", { name: "Büroyu aç" }).click();
    await sayfa.goto(`${adres}?sahte=vitrin,buyuk#ayarlar`);
    await sayfa.getByRole("button", { name: /Bağlantı ve durum/ }).click();
    await sayfa.getByLabel("Bağlantı dosyası bağlantısı").fill("baglantiDosyasiId000001");
    await sayfa.getByRole("button", { name: "Seç", exact: true }).click();
    await sayfa.getByRole("button", { name: "Tablolara bağlan" }).click();
    await sayfa.getByText("Tablolara bağlı.").waitFor();
    await sayfa.getByLabel("E-posta").fill("ayse@example.test");
    await sayfa.getByLabel("Şifre").fill("gizli1");
    await sayfa.getByRole("button", { name: "Seç", exact: true }).click();
    await sayfa.getByText("Çalışan:").waitFor();

    // Dosyalar with 400+ rows: from the hash change to the first row of the list on screen
    await sayfa.evaluate(() => { location.hash = "#bugun"; });
    await sayfa.getByText("İyi günler").waitFor();
    const t0 = Date.now();
    await sayfa.evaluate(() => { location.hash = "#dosyalar"; });
    await sayfa.locator("li.ls").first().waitFor();
    const ilk = await sayfa.evaluate(() => new Promise((c) => requestAnimationFrame(() => requestAnimationFrame(() => c(performance.now())))));
    void ilk;
    cikti("Dosyalar açılış (ilk satır)", Date.now() - t0, "ms");
    cikti("Dosyalar çizilen satır", await sayfa.locator("li.ls").count(), "adet");
    cikti("Dosyalar toplam", (await sayfa.getByText(/\d+ dosya$/).first().textContent()) ?? "", "metin");

    // scroll through the whole list: frames per second and the slowest frame
    const olcum = await sayfa.evaluate(async () => {
      const k = document.querySelector(".view");
      if (!k) return null;
      const kareler = [];
      let son = performance.now();
      let dur = false;
      const gozle = () => {
        const s = performance.now();
        kareler.push(s - son);
        son = s;
        if (!dur) requestAnimationFrame(gozle);
      };
      requestAnimationFrame(gozle);
      const bitis = performance.now() + 2500;
      const toplam = k.scrollHeight - k.clientHeight;
      await new Promise((c) => {
        const adim = () => {
          const o = Math.min(1, 1 - (bitis - performance.now()) / 2500);
          k.scrollTop = toplam * Math.max(0, o);
          if (performance.now() < bitis) requestAnimationFrame(adim);
          else c(null);
        };
        adim();
      });
      dur = true;
      const s = kareler.slice(2).sort((a, b) => a - b);
      return { fps: 1000 / (s.reduce((a, b) => a + b, 0) / s.length), enYavas: s[s.length - 1], p95: s[Math.floor(s.length * 0.95)] };
    });
    if (olcum) {
      cikti("Dosyalar kaydırma", olcum.fps, "fps");
      cikti("Dosyalar kaydırma en yavaş kare", olcum.enYavas, "ms");
    }

    for (const [ad, hash, yazi] of [["Müvekkiller", "#muvekkiller", "Müvekkiller"], ["Mali", "#mali", "Mali"]]) {
      await sayfa.evaluate(() => { location.hash = "#bugun"; });
      await sayfa.getByText("İyi günler").waitFor();
      const t = Date.now();
      await sayfa.evaluate((h) => { location.hash = h; }, hash);
      await sayfa.getByRole("heading", { name: yazi }).first().waitFor();
      await sayfa.waitForFunction(() => document.readyState === "complete");
      cikti(`${ad} açılış`, Date.now() - t, "ms");
    }
  } finally {
    await tarayici.close();
    s.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
