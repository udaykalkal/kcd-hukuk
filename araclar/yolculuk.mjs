// Browser journeys on the FAKE build (docs/MIMARI.md §11): `dist-sahte/index.html` served from a local port, run in
// WebKit and Chromium one after the other. Never two browser suites at once. Run after `vite build --mode sahte --outDir dist-sahte`.
import { availableParallelism } from "node:os";
import { createServer } from "node:http";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { chromium, webkit } from "playwright";

const KOK = join(dirname(fileURLToPath(import.meta.url)), "..", "dist-sahte");
const SURE_SINIRI = 15_000;
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
/** The pages the accessibility check opens (U13): a hash address and a word that shows the page has been drawn. */
const AXE_SAYFALARI = [
  ["#bugun", /Hukuki gündem/], // 2.21: Bugün has no greeting; its last line is the closed "Hukuki gündem"
  ["#dosyalar", /Dosyalar/],
  ["#muvekkiller", /Müvekkiller/],
  ["#dosyalar?k=D-0001", /D-0001/],
  ["#takvim", /Takvim/],
  ["#mali", /Mali/],
  ["#belgeler", /Belgeler/],
  ["#hukuk", /Süre hesabı/],
  ["#asistan", /Gelir tutarı, T\.C\., telefon|Soru gönderilmez/],
  ["#ayarlar", /Ayarlar/],
  ["#ayarlar?g=ofis", /Ofis onayları/],
  ["#ayarlar?g=asistan", /Model ve içtihat/],
  ["#ayarlar?g=veri", /Sürüm notları/],
];

/** Serves the one built file. Nothing else exists, so any other request is a failure. */
function sunucu() {
  const sayfa = readFileSync(join(KOK, "index.html"));
  const s = createServer((istek, yanit) => {
    const yol = (istek.url ?? "/").split("?")[0];
    if (yol === "/" || yol === "/index.html") {
      yanit.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      yanit.end(sayfa);
    } else {
      if (process.env.YOLCULUK_AYRINTI) console.error(`    404: ${istek.method} ${istek.url}`);
      yanit.writeHead(404);
      yanit.end();
    }
  });
  return new Promise((coz) => s.listen(0, "127.0.0.1", () => coz({ s, adres: `http://127.0.0.1:${s.address().port}/` })));
}

function bekle(kosul, ad) {
  if (!kosul) throw new Error(`BEKLENEN OLMADI: ${ad}`);
}

/**
 * Opens a fresh device (empty storage), gathers console errors, page errors and every request that is not the page itself.
 * @param {import("playwright").Browser} tarayici
 */
async function yeniCihaz(tarayici, adres, arama = "") {
  const baglam = await tarayici.newContext({ viewport: { width: 1280, height: 900 } });
  const sayfa = await baglam.newPage();
  sayfa.setDefaultTimeout(SURE_SINIRI);
  const sorunlar = [];
  sayfa.on("console", (m) => m.type() === "error" && sorunlar.push(`konsol: ${m.text()}`));
  sayfa.on("pageerror", (e) => sorunlar.push(`sayfa hatası: ${e.message}`));
  sayfa.on("request", (r) => {
    if (!r.url().startsWith(adres) && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) sorunlar.push(`dış istek: ${r.url()}`);
  });
  await sayfa.goto(`${adres}${arama}`);
  return { baglam, sayfa, sorunlar };
}

async function ayarlarBaglanti(sayfa) {
  const u = new URL(sayfa.url());
  u.hash = "#ayarlar";
  // right after a reload the page may still be starting and take the route back to its first page: ask again
  for (let deneme = 1; ; deneme++) {
    await sayfa.goto(u.toString());
    try {
      await sayfa.getByRole("tab", { name: /Veri ve bakım/ }).click({ timeout: deneme < 3 ? 4000 : 15000 });
      return;
    } catch (e) {
      if (deneme >= 3) throw e;
      await sayfa.reload();
    }
  }
}

/** A fresh visit of a file's page, with the narrow window's side sheet put away. */
async function dosyayaGit(sayfa, adres) {
  await sayfa.evaluate(() => { location.hash = "#bugun"; });
  await sayfa.waitForTimeout(200);
  await sayfa.evaluate((h) => { location.hash = h; }, adres);
  await sayfa.waitForTimeout(400);
  if (await sayfa.getByRole("dialog", { name: "Dosya paneli" }).isVisible().catch(() => false)) await sayfa.keyboard.press("Escape");
}

/** A new paper the way a lawyer asks for it: "Ekle › Belge" on the file, "Şablonsuz", the words, then "Belge olarak aç". */
async function asistanlaBelge(sayfa, dosyaNo, soz) {
  await dosyayaGit(sayfa, `#dosyalar?k=${dosyaNo}`);
  await sayfa.locator(".dyh-araclar").getByRole("button", { name: "Ekle", exact: true }).click();
  await sayfa.getByRole("menuitem", { name: "Belge", exact: true }).click();
  await sayfa.getByRole("menuitem", { name: "Şablonsuz", exact: true }).click();
  await sayfa.getByLabel("Asistana yazın").fill(soz);
  await sayfa.getByRole("button", { name: "Gönder", exact: true }).click();
  await sayfa.getByRole("button", { name: "Belge olarak aç" }).last().click();
  await sayfa.locator(".docwin .paper, .docwin [contenteditable]").first().waitFor();
}

/** A device that is connected and has a person at the keyboard (the made-up office, person AY). */
async function baglanVeKisi(sayfa) {
  await ayarlarBaglanti(sayfa);
  await sayfa.getByRole("button", { name: "Bağlan", exact: true }).click();
  // the test copy chooses its made-up person as soon as the records are read
  await sayfa.getByText(/Kayıtlar .*okundu/).waitFor();
}

/** On the page of D-0001: İşlemler → Kapat → the reason → the form's button. */
async function dosyayiKapat(sayfa, adres, neden) {
  const u = new URL(sayfa.url());
  u.hash = "#dosyalar?k=D-0001";
  await sayfa.goto(u.toString());
  await sayfa.getByRole("button", { name: "İşlemler" }).click();
  await sayfa.getByRole("menuitem", { name: "Dosyayı kapat", exact: true }).click();
  const form = sayfa.getByRole("dialog", { name: "Dosyayı kapat" });
  await form.getByLabel("Neden").fill(neden);
  await form.getByRole("button", { name: "Dosyayı kapat", exact: true }).click();
}

/** A made-up UYAP paper (.udf): a zip with one stored entry, content.xml, its text in CDATA. No real names. */
function udfYap(metin) {
  const xml = Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><template format_id="1.8"><content><![CDATA[${metin}]]></content><properties/></template>`, "utf8");
  const ad = Buffer.from("content.xml", "utf8");
  const yerel = Buffer.alloc(30);
  yerel.writeUInt32LE(0x04034b50, 0);
  yerel.writeUInt32LE(xml.length, 18);
  yerel.writeUInt32LE(xml.length, 22);
  yerel.writeUInt16LE(ad.length, 26);
  const merkez = Buffer.alloc(46);
  merkez.writeUInt32LE(0x02014b50, 0);
  merkez.writeUInt32LE(xml.length, 20);
  merkez.writeUInt32LE(xml.length, 24);
  merkez.writeUInt16LE(ad.length, 28);
  const son = Buffer.alloc(22);
  son.writeUInt32LE(0x06054b50, 0);
  son.writeUInt16LE(1, 8);
  son.writeUInt16LE(1, 10);
  son.writeUInt32LE(46 + ad.length, 12);
  son.writeUInt32LE(30 + ad.length + xml.length, 16);
  return Buffer.concat([yerel, ad, xml, merkez, ad, son]);
}

/** Each journey: a name and a function (browser, address). It throws on the first thing that is not true. */
const YOLCULUKLAR = [
  {
    ad: "yeni cihaz → Bağlan → Dosyalar ofisin dosyalarını gösterir",
    async calis(tarayici, adres) {
      // `kisisiz`: nobody is chosen, so the connect panel stays on screen to be read
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=kisisiz");
      // empty start: no rows, chip says not connected, nothing requested from Google
      await sayfa.goto(`${adres}?sahte=kisisiz#dosyalar`);
      bekle((await sayfa.locator(`a[href="#dosyalar?k=D-0001"]`).count()) === 0, "bağlanmadan satır görünmemeli");
      bekle((await sayfa.getByText("Bağlı değil").count()) > 0, "çip 'Bağlı değil' demeli");
      // the office is already named: only connect
      await ayarlarBaglanti(sayfa);
      await sayfa.getByRole("button", { name: "Bağlan", exact: true }).click();
      await sayfa.getByText("Kayıtlara bağlı.").waitFor();
      bekle((await sayfa.getByText("Dosya listesi").count()) > 0, "dosya listesi satırı");
      const rapor = sayfa.getByRole("region", { name: "Veri raporu" });
      await rapor.waitFor();
      bekle(((await rapor.textContent()) ?? "").includes("0 bulgu"), "temiz ofiste kuru rapor 0 bulgu demeli");
      // Dosyalar shows the office's file, and the retired one stays hidden
      await sayfa.goto(`${adres}?sahte=kisisiz#dosyalar`);
      await sayfa.locator(`a[href="#dosyalar?k=D-0001"]`).first().waitFor();
      bekle((await sayfa.locator(`a[href="#dosyalar?k=D-0002"]`).count()) === 0, "silinenler tablosundaki D-0002 görünmemeli");
      await baglam.close();
      return sorunlar;
    },
  },
  {
    ad: "yenileme: büro ve kişi hatırlanır, kayıtlar boşalır",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres);
      await ayarlarBaglanti(sayfa);
      await sayfa.getByRole("button", { name: "Bağlan", exact: true }).click();
      await sayfa.getByText(/Kayıtlar .*okundu/).waitFor();
      await sayfa.reload();
      await sayfa.getByRole("tab", { name: /Veri ve bakım/ }).click();
      await sayfa.getByRole("button", { name: "Bağlan", exact: true }).waitFor();
      bekle((await sayfa.getByText("Bu adreste büronun kayıtlarına ulaşılamıyor").count()) === 0, "büro hatırlanmalı");
      bekle((await sayfa.getByRole("textbox", { name: /dosya/i }).count()) === 0, "dosya sorulmamalı");
      await sayfa.goto(`${adres}#dosyalar`);
      bekle((await sayfa.locator(`a[href="#dosyalar?k=D-0001"]`).count()) === 0, "yenileme kayıtları boşaltmalı, kendiliğinden bağlanmamalı");
      const depo = await sayfa.evaluate(() => JSON.stringify(Object.entries(localStorage)));
      bekle(!depo.includes("gizli1"), "şifre cihazda saklanmamalı");
      await baglam.close();
      return sorunlar;
    },
  },
  {
    ad: "Google'a ulaşılamıyor: hiçbir şey gösterilmez",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=ulasilamaz");
      await ayarlarBaglanti(sayfa);
      await sayfa.getByRole("button", { name: "Bağlan", exact: true }).click();
      await sayfa.getByText(/Büro kayıtlarına ulaşılamadı/).first().waitFor();
      await sayfa.goto(`${adres}?sahte=ulasilamaz#dosyalar`);
      bekle((await sayfa.locator(`a[href="#dosyalar?k=D-0001"]`).count()) === 0, "satır görünmemeli");
      await baglam.close();
      return sorunlar;
    },
  },
  {
    ad: "kayıtlara kimse hizmet edemiyor: Google girişi yapılmadı",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=kaynakYok");
      await ayarlarBaglanti(sayfa);
      await sayfa.getByRole("button", { name: "Bağlan", exact: true }).click();
      await sayfa.getByText("Google girişi yapılmadı.").first().waitFor();
      await baglam.close();
      return sorunlar;
    },
  },
  {
    ad: "bir dosya bulunamıyor: yalnız o dosya boş kalır, yeniden denenebilir",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=haric:gelir,kisisiz");
      await ayarlarBaglanti(sayfa);
      await sayfa.getByRole("button", { name: "Bağlan", exact: true }).click();
      await sayfa.getByText("Kayıtlara bağlı.").waitFor();
      const gelir = sayfa.locator("li", { hasText: "Gelir" });
      await gelir.getByRole("button", { name: "Yeniden dene" }).waitFor();
      bekle(((await sayfa.locator("li", { hasText: "Dosya listesi" }).textContent()) ?? "").includes("kayıt"), "öteki dosyalar okunmalı");
      await baglam.close();
      return sorunlar;
    },
  },
  {
    ad: "okuma sürerken 'Okunuyor · n / m' görünür ve düğme kapanır",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=yavas,kisisiz");
      await ayarlarBaglanti(sayfa);
      await sayfa.getByRole("button", { name: "Bağlan", exact: true }).click();
      await sayfa.getByRole("status").filter({ hasText: /Okunuyor · \d+ \/ / }).waitFor();
      bekle(await sayfa.getByRole("button", { name: "Bağlan", exact: true }).isDisabled(), "okurken düğme kapalı olmalı");
      await sayfa.getByText("Kayıtlara bağlı.").waitFor();
      await baglam.close();
      return sorunlar;
    },
  },
  {
    ad: "bir form hücresine ulaşır, Geri al onu geri koyar",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres);
      await baglanVeKisi(sayfa);
      await dosyayiKapat(sayfa, adres, "Sulh");
      const bildirim = sayfa.getByRole("status", { name: "Komut sonucu" });
      await bildirim.waitFor();
      bekle(((await bildirim.textContent()) ?? "").includes("Kaydedildi"), "Kaydedildi demeli");
      await sayfa.locator(".dyh-numara").getByText("Kapandı").waitFor();
      await sayfa.getByRole("button", { name: "Geri al" }).click();
      await sayfa.getByText("Geri alındı").waitFor();
      // U10: a running dosya (Derdest) draws no durum chip, so "back to Derdest" is the Kapandı chip going away
      await sayfa.locator(".dyh-numara").getByText("Kapandı").waitFor({ state: "detached" });
      bekle((await sayfa.locator(".dyh-numara").getByText("Derdest").count()) === 0, "Derdest için çip çizilmemeli");
      bekle((await sayfa.getByRole("button", { name: "Geri al" }).count()) === 0, "geri alınanın geri alması sunulmamalı");
      await baglam.close();
      return sorunlar;
    },
  },
  {
    ad: "başkası hücreyi değiştirmiş: çakışma gösterilir, Kayıttakini koru bırakır",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres);
      await baglanVeKisi(sayfa);
      await sayfa.evaluate(() => localStorage.setItem("kcd2:sahte:elle", JSON.stringify([{ rol: "dosya", sekme: "DAVALAR", satir: 2, sutun: 4, deger: "İstinaf" }])));
      await dosyayiKapat(sayfa, adres, "Sulh");
      const uyari = sayfa.getByRole("alert", { name: "Komut sonucu" });
      await uyari.waitFor();
      const metin = (await uyari.textContent()) ?? "";
      bekle(metin.includes('kayıtta "İstinaf"') && metin.includes('sizin "Kapandı"'), "iki değer de görünmeli");
      bekle((await sayfa.locator(".dyh-numara").getByText("Kapandı").count()) === 0, "çakışmada sayfa Kapandı dememeli");
      await sayfa.getByRole("button", { name: "Kayıttakini koru" }).click();
      await uyari.waitFor({ state: "detached" });
      await sayfa.locator(".dyh-numara").getByText("İstinaf").waitFor();
      await baglam.close();
      return sorunlar;
    },
  },
  {
    ad: "ağ yok: değişiklik listeye girer, sayfa yenilenince listede durur, ağ gelince yazılır",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres);
      await baglanVeKisi(sayfa);
      await sayfa.evaluate(() => localStorage.setItem("kcd2:sahte:yazHatasi", "1"));
      await dosyayiKapat(sayfa, adres, "Sulh");
      const bildirim = sayfa.getByRole("alert", { name: "Komut sonucu" });
      await bildirim.waitFor();
      bekle(((await bildirim.textContent()) ?? "").includes("Yazılamadı, listeye alındı"), "listeye alındı demeli");
      // the page is closed and opened again: the pointer, the person and the waiting list are on this device
      await sayfa.evaluate(() => localStorage.removeItem("kcd2:sahte:yazHatasi"));
      await sayfa.reload();
      await ayarlarBaglanti(sayfa);
      await sayfa.getByRole("button", { name: "Bağlan", exact: true }).click();
      await sayfa.getByText(/Kayıtlar (.* )?okundu/).first().waitFor();
      // the list survives the reload; once the page is connected again the network is back, so the page may already
      // have written the item by itself before the panel is looked at: both are right, the dosya page decides
      const panel = sayfa.getByRole("region", { name: "Yazılmayı bekleyenler" });
      const goruldu = await panel.waitFor({ timeout: 4000 }).then(() => true, () => false);
      if (goruldu) {
        bekle(((await panel.textContent()) ?? "").includes("D-0001 · durum → Kapandı"), "liste yenilemeden sonra da durmalı");
        // the button opens after the list's own countdown; if the page writes the item first, the panel leaves by itself
        await panel.getByRole("button", { name: "Yeniden dene" }).click().catch(() => undefined);
        await panel.waitFor({ state: "detached" });
      }
      const u = new URL(sayfa.url());
      u.hash = "#dosyalar?k=D-0001";
      await sayfa.goto(u.toString());
      await sayfa.locator(".dyh-numara").getByText("Kapandı").waitFor();
      await baglam.close();
      return sorunlar;
    },
  },
  {
    ad: "Yeni müvekkil: menüden açılır, satırına ulaşır, sonucu söyler",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres);
      await baglanVeKisi(sayfa);
      const u = new URL(sayfa.url());
      u.hash = "#dosyalar";
      await sayfa.goto(u.toString());
      await sayfa.getByRole("button", { name: "Yeni", exact: true }).click();
      await sayfa.getByRole("menuitem", { name: "Müvekkil", exact: true }).click();
      const menu = sayfa.getByRole("dialog", { name: "Yeni" });
      const form = menu.getByRole("form", { name: "Yeni müvekkil" });
      await form.getByLabel("Ad / unvan").fill("Mavi Gıda A.Ş.");
      await form.getByRole("button", { name: "Müvekkili kaydet" }).click();
      const bildirim = sayfa.getByRole("status", { name: "Komut sonucu" });
      await bildirim.waitFor();
      bekle(((await bildirim.textContent()) ?? "").includes("Müvekkil eklendi · M-0289"), "yeni numarayı söylemeli");
      await menu.waitFor({ state: "detached" });
      u.hash = "#dosyalar?m=M-0289";
      await sayfa.goto(u.toString());
      await sayfa.getByRole("heading", { name: "Mavi Gıda A.Ş." }).waitFor();
      await baglam.close();
      return sorunlar;
    },
  },
  {
    ad: "Takvim: yeni duruşma tabloya ve takvime gider, takvim uyarısı çıkmaz, hafta sonu onay ister",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres);
      await baglanVeKisi(sayfa);
      const u = new URL(sayfa.url());
      u.hash = "#takvim";
      await sayfa.goto(u.toString());
      // a working day about three weeks ahead, whatever day the journey runs
      const gun = new Date(Date.now() + 21 * 86_400_000);
      while (gun.getUTCDay() === 0 || gun.getUTCDay() === 6) gun.setUTCDate(gun.getUTCDate() + 1);
      const iso = gun.toISOString().slice(0, 10);
      const form = async () => {
        // the page has no add button of its own (19-UB-11): the shell's "Yeni", the Duruşma tile, then the dosya is chosen ("Neyle ilgili?")
        await sayfa.getByRole("button", { name: "Yeni", exact: true }).first().click();
        await sayfa.getByRole("menuitem", { name: "Duruşma", exact: true }).click();
        const pen = sayfa.getByRole("dialog", { name: "Yeni" });
        await pen.getByRole("combobox", { name: "Neyle ilgili?" }).fill("D-0001");
        await pen.getByRole("listbox").getByRole("option").first().click();
        const f = pen.getByRole("form", { name: "Yeni duruşma" });
        await f.getByLabel("Tarih").fill(iso);
        await f.getByLabel("Saat").fill("10:30");
        return f;
      };
      const f = await form();
      await f.getByRole("button", { name: "Duruşmayı kaydet" }).click();
      const bildirim = sayfa.getByRole("status", { name: "Komut sonucu" });
      await bildirim.getByText(/Duruşma eklendi/).waitFor();
      bekle(((await bildirim.textContent()) ?? "").includes("Duruşma eklendi"), "Duruşma eklendi demeli");
      // the calendars are equal: the page shows no warning line
      bekle((await sayfa.getByText(/Takvim'e ulaşılamıyor/).count()) === 0, "eşitken takvim uyarısı çıkmamalı");
      // the same day and hour again for the same dosya is refused in plain words
      const g = await form();
      await g.getByRole("button", { name: "Duruşmayı kaydet" }).click();
      await sayfa.getByRole("alert", { name: "Komut sonucu" }).getByText(/aynı gün ve saatte/).waitFor();
      await baglam.close();
      return sorunlar;
    },
  },
  {
    ad: "UYAP: bırakılan UDF tanınır, dosyası seçilir, onaylanınca süre dosyada görünür",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres);
      await baglanVeKisi(sayfa);
      const u = new URL(sayfa.url());
      u.hash = "#hukuk";
      await sayfa.goto(u.toString());
      await sayfa.getByRole("tab", { name: "UYAP" }).click();
      const metin = "T.C.\nİSTANBUL 3. ASLİYE TİCARET MAHKEMESİ\nESAS NO : 2025/123\nBİLİRKİŞİ RAPORU\nDAVACI : Örnek Gıda A.Ş.\nRAPOR TARİHİ : 18.11.2026";
      await sayfa.getByLabel("UYAP evrakı").setInputFiles({ name: "rapor.udf", mimeType: "application/octet-stream", buffer: udfYap(metin) });
      const liste = sayfa.getByRole("region", { name: "Gelen evrak" });
      const satir = liste.getByRole("button").first();
      await satir.getByText("Bilirkişi raporu · İst. 3. Asliye Ticaret").waitFor();
      bekle(((await satir.textContent()) ?? "").includes("2025/123 Esas"), "esas no okunmalı");
      await satir.click();
      const pencere = sayfa.getByRole("dialog", { name: /Bilirkişi raporu/ });
      await pencere.getByRole("button", { name: /^D-0001/ }).click();
      const oneri = pencere.getByRole("region", { name: "Öneriler" });
      await oneri.getByRole("switch", { name: /Süre: Bilirkişi raporuna itiraz/ }).waitFor();
      // a working day two days ago, whatever day the journey runs
      const gun = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
      await oneri.getByLabel("Tebliğ tarihi?").fill(gun.split("-").reverse().join("."));
      await oneri.getByText(/tebliğ sayılır/).waitFor();
      await oneri.getByRole("checkbox", { name: "Evraktan kontrol ettim" }).check();
      await oneri.getByRole("button", { name: "Onayla ve kaydet" }).click();
      const bildirim = sayfa.getByRole("status", { name: "Komut sonucu" });
      await bildirim.getByText(/UYAP evrakı işlendi/).waitFor();
      await pencere.waitFor({ state: "detached" });
      await liste.getByText("Onaylandı").waitFor();
      u.hash = "#dosyalar?k=D-0001";
      await sayfa.goto(u.toString());
      await sayfa.getByText("Bilirkişi raporuna itiraz").first().waitFor();
      await baglam.close();
      return sorunlar;
    },
  },
  {
    ad: "Belge iş akışı: telefonda karşılaştırma, müzakere kararı, bağlı rapor ve sürüm",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=model");
      try {
        await baglanVeKisi(sayfa);
        await asistanlaBelge(sayfa, "D-0001", "Kira sözleşmesi hazırla");
        await sayfa.setViewportSize({width:390,height:844});
        const panel = sayfa.getByRole("dialog",{name:"Belge paneli"});
        // 19-F1: the comparison is a sheet of the ⋯ menu's "Belge işlemleri", not a folded part of a tab
        await sayfa.locator(".docwin .bw-diger").click();
        await sayfa.getByRole("menuitem",{name:"Belge işlemleri"}).click();
        await sayfa.getByRole("menuitem",{name:"İki belgeyi karşılaştır…"}).click();
        const sayfaKutu = sayfa.getByRole("dialog",{name:"İki belgeyi karşılaştır"});
        // 19-SON-05: the pickers are the program's own drop areas; the browser input sits behind each (id + "-girdi")
        const koy = (ad,isim,metin) => sayfaKutu.locator(ad === "Önceki sürüm" ? "#di-eski-girdi" : "#di-yeni-girdi").setInputFiles({name:isim,mimeType:"text/plain",buffer:Buffer.from(metin)});
        await koy("Önceki sürüm","orijinal.txt","1. Bedel 30 gün.\n2. Teslim Ankara.");
        await koy("Yeni sürüm","teklif.txt","2. Teslim Ankara.\n1. Bedel 60 gün.");
        await sayfaKutu.getByRole("button",{name:"Farkları göster"}).click();
        await sayfaKutu.getByText("2 metin farkı",{exact:true}).waitFor();
        await sayfaKutu.getByText(/Değişti ·/).click();
        await sayfaKutu.getByLabel("İnceleme kararı").first().selectOption("Müzakere gerekli");
        await sayfaKutu.getByRole("button",{name:"Karşılaştırma raporu oluştur"}).click();
        // the page title is the shell's now (the window no longer repeats it): wait for the new draft by its name
        await sayfa.locator(".docwin .paper, .docwin [contenteditable]").first().waitFor();
        await sayfa.waitForFunction(() => /Karşılaştırma raporu/.test(document.body.innerText));
        const belgeSekmesi = panel.getByRole("tab",{name:"Sürümler",exact:true});
        await sayfa.waitForTimeout(600);
        if (!(await belgeSekmesi.isVisible())) await sayfa.locator(".docwin .yan-dugme").click();
        await belgeSekmesi.click();
        await panel.getByRole("button",{name:"Sürüm al",exact:true}).click();
        await panel.getByLabel("Sürüm adı (isteğe bağlı)").fill("Müzakere taslağı");
        await panel.getByRole("button",{name:"Kaydet",exact:true}).click();
        await panel.getByRole("button",{name:"v2 ile karşılaştır"}).click();
        await panel.getByText("Paragraf metinleri aynı.").waitFor();
        await panel.getByRole("button",{name:"v2 içeriğini yeni sürüm olarak geri yükle"}).click();
        await panel.getByText(/v3 · Sürümden geri alındı/).waitFor();
        return sorunlar;
      } finally { await baglam.close(); }
    },
  },
  {
    ad: "Emsal bul: sorular → puanlı adaylar → karar → Dilekçeye ekle → Atıf kontrolü",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=model");
      await baglanVeKisi(sayfa);
      await asistanlaBelge(sayfa, "D-0001", "Kira bedelinin tespiti davasında kiracının itirazına cevap dilekçesi yaz");
      await sayfa.getByRole("tab", { name: "İçtihat" }).click();
      await sayfa.getByRole("button", { name: "Emsal bul" }).click();
      await sayfa.getByLabel("1. hukuki soru").waitFor();
      await sayfa.getByRole("button", { name: "Ara ve puanla" }).click();
      const kart = sayfa.locator("section.em-liste").first();
      // the score is the sum of the rubric's parts, the side is named, the estimate is labelled
      await kart.getByText("85", { exact: true }).waitFor();
      bekle((await kart.getByText("Lehe", { exact: true }).count()) === 1, "lehe kapsülü");
      bekle((await sayfa.getByText(/Puan Asistan’ın tahminidir/).count()) === 1, "tahmin notu");
      await kart.getByText("Yargıtay 3. HD, 12.01.2026, E. 2025/10, K. 2026/5").click();
      const karar = sayfa.getByRole("dialog", { name: "Yargıtay 3. HD, 12.01.2026, E. 2025/10, K. 2026/5" });
      await karar.getByText("İlgili bölüm 1 / 1").waitFor();
      await karar.getByRole("button", { name: "Dilekçeye ekle" }).click();
      await karar.waitFor({ state: "detached" });
      await sayfa.getByText("Yargıtay 3. HD, 12.01.2026, E. 2025/10, K. 2026/5: “Kira bedelinin tespiti davasında kiracının itirazı yerindedir.”").first().waitFor();
      bekle((await kart.getByText("Eklendi", { exact: true }).count()) === 1, "aday eklendi durumunda");
      await sayfa.getByRole("button", { name: "Atıf kontrolü" }).click();
      await sayfa.getByText("1 atıf için künye ve alıntı kontrolü tamamlandı. Hukuki dayanağı avukat değerlendirir.").waitFor();
      await baglam.close();
      return sorunlar;
    },
  },
  {
    ad: "Dosyanın Asistan paneli: /emsal → sorular dosyadan → aday → Dosyanın emsallerine ekle → Konuşmaya dön",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=model");
      await baglanVeKisi(sayfa);
      const u = new URL(sayfa.url());
      u.hash = "#dosyalar?k=D-0001";
      await sayfa.goto(u.toString());
      const panel = sayfa.getByRole("complementary", { name: "Dosya paneli" });
      // the lawyer types the slash word and chooses it with Enter; the precedent steps open beside the conversation
      await panel.getByLabel("Asistana yazın").fill("/emsal");
      await panel.getByLabel("Asistana yazın").press("Enter");
      await panel.getByRole("button", { name: "Emsal bul" }).click();
      await panel.getByLabel("1. hukuki soru").waitFor();
      await panel.getByRole("button", { name: "Ara ve puanla" }).click();
      const kart = panel.locator("section.em-liste").first();
      await kart.getByText("85", { exact: true }).waitFor();
      bekle((await panel.getByRole("button", { name: "Taslağa ekle" }).count()) === 0, "taslak yokken Taslağa ekle görünmemeli");
      await kart.getByRole("button", { name: "Dosyanın emsallerine ekle" }).first().click();
      await kart.getByText("Eklendi", { exact: true }).waitFor();
      await panel.getByRole("button", { name: "Konuşmaya dön" }).click();
      await panel.getByLabel("Asistana yazın").waitFor();
      await baglam.close();
      return sorunlar;
    },
  },
  {
    ad: "Asistan: düz yazı gider, /komut tek tur için çip kurar, yazılan yazı kutuda kalır",
    async calis(tarayici, adres) {
      const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=model");
      await baglanVeKisi(sayfa);
      const u = new URL(sayfa.url());
      u.hash = "#asistan";
      await sayfa.goto(u.toString());
      const kutu = sayfa.getByLabel("Asistana yazın");
      await kutu.fill("Kira artış oranı nedir?");
      await sayfa.getByRole("button", { name: "Gönder", exact: true }).click();
      await sayfa.getByText("Kaynaklar:").first().waitFor();
      // ＋, the “Web’de ara” switch (2.22.3, off) and send; a command sets one chip and leaves the typed words
      bekle((await sayfa.getByRole("group", { name: "Yazma denetimleri" }).getByRole("button").count()) === 3 && (await sayfa.getByRole("button", { name: "Web’de ara" }).getAttribute("aria-pressed")) === "false", "kutuda ＋, kapalı “Web’de ara” ve Gönder olmalı");
      await kutu.fill("kira alacağı /eksik");
      await kutu.press("Enter");
      await sayfa.getByRole("button", { name: "Görevi kaldır: Eksikleri bul" }).waitFor();
      bekle((await kutu.inputValue()) === "kira alacağı", "yazılan yazı kutuda kalmalı");
      await baglam.close();
      return sorunlar;
    },
  },
];

/**
 * Known findings of screens another change is still rebuilding. They are listed by page and part of the selector, so this
 * list only ever shrinks: delete a line when its screen is fixed. (Empty since the chart's controls left the drawing, 2.17.)
 */
const AXE_BEKLEYEN = {};

/** Only "serious" and "critical" findings fail the run; the rest are reported by axe's own tools, not here. */
async function axeDenetle(sayfa, ad) {
  const yoksay = AXE_BEKLEYEN[ad] ?? [];
  await sayfa.addScriptTag({ content: AXE });
  const sonuc = await sayfa.evaluate(async (yoksay) => {
    // eslint-disable-next-line no-undef
    const r = await axe.run(document, { resultTypes: ["violations"] });
    return r.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .map((v) => ({ ...v, nodes: v.nodes.filter((n) => !yoksay.some((y) => n.target.join(" ").includes(y))) }))
      .filter((v) => v.nodes.length > 0)
      .map((v) => ({ kural: v.id, etki: v.impact, say: v.nodes.length, ornek: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) }));
  }, yoksay);
  if (sonuc.length) throw new Error(`${ad}: ${sonuc.map((v) => `${v.kural} (${v.etki}, ${v.say}): ${v.ornek.join(" ; ")}`).join(" | ")}`);
}

// 16-U-03: the Geçmiş tab of a file lists what the office recorded on it, newest first, with a filter
YOLCULUKLAR.push({
  ad: "Dosya sayfası: Geçmiş sekmesi dosyanın hareketlerini listeler, süzgeç çalışır",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres);
    await baglanVeKisi(sayfa);
    await sayfa.evaluate(() => { location.hash = "#dosyalar?k=D-0001"; });
    await sayfa.getByRole("tab", { name: "Geçmiş" }).click();
    // the kinds live behind one "Filtre" entry (point 9)
    const suzgec = sayfa.getByRole("button", { name: /^Filtre/ });
    await suzgec.waitFor();
    await suzgec.click();
    const adlar = (await sayfa.getByRole("menuitem").allTextContents()).map((t) => t.trim());
    bekle(adlar.join("|") === "Tümü|Duruşma|Süre|Görev|Belge|Not", `süzgeç satırları: ${adlar.join("|")}`);
    await sayfa.keyboard.press("Escape");
    bekle((await sayfa.getByText("Bu dosyada henüz kayıtlı bir hareket yok.").count()) === 0, "D-0001 için hareketler görünmeli");
    const tumu = await sayfa.locator(".dosya-in .tab-body li.ls").count();
    bekle(tumu > 0, "en az bir hareket satırı");
    await suzgec.click();
    await sayfa.getByRole("menuitem", { name: "Duruşma", exact: true }).click();
    const durusma = await sayfa.locator(".dosya-in .tab-body li.ls").count();
    const bos = await sayfa.getByText("Bu dosyada duruşma kaydı yok.").count();
    bekle(durusma <= tumu && (durusma > 0 || bos === 1), "Duruşma süzgeci hareketleri daraltır; hiç yoksa bunu söyler");
    await baglam.close();
    return sorunlar;
  },
});

// 16-U-13: a calculator opens from the file's İşlemler menu, named in the address, with the file in it
YOLCULUKLAR.push({
  ad: "Dosya sayfası: İşlemler › Hesapla grubundan hesap aracı dosyayla açılır",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres);
    await baglanVeKisi(sayfa);
    await sayfa.evaluate(() => { location.hash = "#dosyalar?k=D-0001"; });
    await sayfa.getByRole("button", { name: "İşlemler" }).click();
    const menu = sayfa.getByRole("menu");
    await menu.getByRole("menuitem", { name: "Hesapla", exact: true }).click();
    const baglantilar = await menu.locator("a[role=menuitem]").count();
    bekle(baglantilar > 0 && baglantilar <= 8, `Hesapla listesinde en çok sekiz satır: ${baglantilar}`);
    await menu.getByRole("menuitem", { name: "Harçlar" }).click();
    await sayfa.getByRole("region", { name: "Harçlar" }).waitFor();
    const hash = await sayfa.evaluate(() => location.hash);
    bekle(hash.includes("modul=harc") && hash.includes("dosya=D-0001"), `adres hesabı ve dosyayı adlandırır: ${hash}`);
    await baglam.close();
    return sorunlar;
  },
});

YOLCULUKLAR.push({
  ad: "erişilebilirlik (axe): Bugün, Dosyalar, dosya sayfası, Takvim, Mali, Ayarlar'da ciddi ya da kritik ihlal yok",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres);
    await baglanVeKisi(sayfa);
    const ihlaller = [];
    // the pages are judged at rest: otherwise whatever the last click left the pointer over is judged in its hover colours
    await sayfa.mouse.move(0, 0);
    for (const [hash, kelime] of AXE_SAYFALARI) {
      await sayfa.evaluate((h) => { location.hash = h; }, hash);
      await sayfa.getByText(kelime).first().waitFor();
      await sayfa.waitForTimeout(300);
      try {
        await axeDenetle(sayfa, hash);
        // a button that is a link must stay readable while the pointer is on it
        if (hash === "#mali") {
          // 2.22: the notices are lines in the window "Dosyaya bağlanmamış kayıtlar" (opened from the banner above the chart): the button-links are there to hover
          await sayfa.getByRole("button", { name: /Gözden geçir ›$/ }).click();
          await sayfa.locator('a.btn[href*="p=eslesmemis"]').last().hover();
          await sayfa.waitForTimeout(300);
          await axeDenetle(sayfa, hash);
          await sayfa.mouse.move(0, 0);
          await sayfa.keyboard.press("Escape");
        }
      } catch (e) {
        ihlaller.push(e instanceof Error ? e.message : String(e));
      }
    }
    await baglam.close();
    if (ihlaller.length) throw new Error(ihlaller.join(" || "));
    return sorunlar;
  },
});

// an amount must never be cut off: found as “1.000,00 U” on the wide Mali summary, two currencies in one tile
YOLCULUKLAR.push({
  ad: "Mali özet: tutarlar kutularına sığar (geniş ve dar)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin");
    await baglanVeKisi(sayfa);
    await sayfa.evaluate(() => { location.hash = "#mali"; });
    await sayfa.locator(".mali-ozet .mali-toplamlar .rk-deger").first().waitFor();
    for (const genislik of [1280, 1024, 375]) {
      await sayfa.setViewportSize({ width: genislik, height: 800 });
      await sayfa.waitForTimeout(300);
      const tasan = await sayfa.evaluate(() =>
        [...document.querySelectorAll(".mali-ozet .rk-kutu .rk-deger, .mali-ozet .card .mali-b-tutar .num")]
          .filter((el) => {
            const kutu = el.closest(".rk-kutu, .card").getBoundingClientRect();
            const yazi = document.createRange();
            yazi.selectNodeContents(el);
            return yazi.getBoundingClientRect().right > kutu.right + 0.5;
          })
          .map((el) => el.textContent));
      bekle(tasan.length === 0, `${genislik} genişlikte kutudan taşan tutar: ${tasan.join(" | ")}`);
    }
    await baglam.close();
    return sorunlar;
  },
});

// publish 1.13: on a phone no page scrolls sideways and no menu opens past an edge
YOLCULUKLAR.push({
  ad: "Telefon: hiçbir sayfa yana kaymaz, hiçbir menü ekran dışına açılmaz",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin");
    await baglanVeKisi(sayfa);
    await sayfa.setViewportSize({ width: 390, height: 780 });
    let acilan = 0;
    const bulgu = [];
    for (const yer of ["#bugun", "#dosyalar", "#dosyalar?k=D-0001", "#muvekkiller", "#takvim", "#belgeler", "#mali", "#hukuk", "#ayarlar"]) {
      await sayfa.evaluate((h) => { location.hash = h; }, yer);
      await sayfa.waitForTimeout(500);
      const en = await sayfa.evaluate(() => document.scrollingElement.scrollWidth);
      if (en > 391) bulgu.push(`${yer}: sayfa ${en} piksel genişliğinde`);
      const dugmeler = sayfa.locator("button.bw-menu-d:visible:not([disabled])");
      for (let i = 0; i < Math.min(8, await dugmeler.count()); i++) {
        await dugmeler.nth(i).click();
        const menu = sayfa.locator(".bw-pop");
        await menu.waitFor();
        await sayfa.waitForTimeout(250);
        const r = await menu.boundingBox();
        acilan++;
        if (!r || r.x < 0 || r.y < 0 || r.x + r.width > 391 || r.y + r.height > 781) bulgu.push(`${yer}: ${i + 1}. menü ekran dışında ${JSON.stringify(r)}`);
        await sayfa.keyboard.press("Escape");
      }
    }
    bekle(acilan >= 3, `yalnız ${acilan} menü açılabildi`);
    bekle(bulgu.length === 0, bulgu.join(" | "));
    await baglam.close();
    return sorunlar;
  },
});

// 19-SON-01: the phone pass. A file's header buttons carry their names, a row's second line and the Mali tables are not cut
YOLCULUKLAR.push({
  ad: "Telefon: dosya başlığı adlı düğmelerle, Mali tabloları ve liste altyazıları kesilmeden",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,model");
    await baglanVeKisi(sayfa);
    await sayfa.setViewportSize({ width: 390, height: 780 });
    await sayfa.evaluate(() => { location.hash = "#dosyalar?k=D-0007"; });
    await sayfa.locator(".dyh-araclar .yan-dugme").waitFor();
    const adlar = await sayfa.evaluate(() => [...document.querySelectorAll(".dyh-araclar .yan-dugme, .dyh-araclar .dyh-daha")].map((b) => b.textContent.trim()));
    bekle(adlar.length === 2 && adlar.every((a) => a.length > 0), `başlıktaki işaret düğmeleri adsız: ${JSON.stringify(adlar)}`);
    // 2.21: "Sorumluya göre" is a closed line under Müvekkile göre; opened, its table fits its box too
    await sayfa.evaluate(() => { location.hash = "#mali?s=muvekkil"; });
    await sayfa.locator("summary", { hasText: "Sorumluya göre" }).click();
    await sayfa.locator('table[aria-label="Sorumluya göre"]').waitFor();
    const tasan = await sayfa.evaluate(() => [...document.querySelectorAll(".mali-tablo")].filter((k) => k.scrollWidth > k.clientWidth + 1).map((k) => k.querySelector("table")?.getAttribute("aria-label")));
    bekle(tasan.length === 0, `Mali özet: kutudan taşan tablo: ${tasan.join(", ")}`);
    await sayfa.getByRole("tab", { name: "Gelir" }).click();
    await sayfa.getByText("En çok ödeyen müvekkiller").first().waitFor();
    const tasan2 = await sayfa.evaluate(() => [...document.querySelectorAll('.mali-tablo:has(table[aria-label="En çok ödeyen müvekkiller"])')].filter((k) => k.scrollWidth > k.clientWidth + 1).length);
    bekle(tasan2 === 0, "En çok ödeyen müvekkiller tablosu kutudan taşıyor");
    await baglam.close();
    return sorunlar;
  },
});

const TUM_TARAYICILAR = [
  ["webkit", webkit],
  ["chromium", chromium],
];
// the publish check runs one browser per job (YOLCULUK_TARAYICI=webkit|chromium) so each stays inside its time limit; locally both run
const TARAYICILAR = process.env.YOLCULUK_TARAYICI ? TUM_TARAYICILAR.filter(([ad]) => ad === process.env.YOLCULUK_TARAYICI) : TUM_TARAYICILAR;

YOLCULUKLAR.push({
  ad: "19-AS-03: sayfa hiçbir geniş pencerede pencereden geniş olmaz (1440, 1680, 2000: Bugün, panel açık dosya sayfası, Asistan)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,model");
    await baglanVeKisi(sayfa);
    for (const en of [1440, 1680, 2000]) {
      await sayfa.setViewportSize({ width: en, height: 900 });
      for (const hash of ["#bugun", "#dosyalar?k=D-0001", "#asistan"]) {
        const u = new URL(sayfa.url());
        u.hash = hash;
        await sayfa.goto(u.toString());
        await sayfa.locator(".yeni-dugme").waitFor();
        const o = await sayfa.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth, yeni: document.querySelector(".yeni-dugme")?.getBoundingClientRect().right ?? 0 }));
        bekle(o.sw === o.w, `${hash} ${en}: sayfa ${o.sw} px, pencere ${o.w} px`);
        bekle(o.yeni <= o.w, `${hash} ${en}: Yeni düğmesi pencerenin dışına taşıyor (${Math.round(o.yeni)} > ${o.w})`);
      }
    }
    await baglam.close();
    return sorunlar;
  },
});

YOLCULUKLAR.push({
  ad: "2.19.1: asistan listesi (＋ ve yazılan /) kesilmez, kutunun üstüne binmez, pencereden taşmaz (1280×720, 1440×900, 390; dosya paneli ve Asistan sayfası)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,model");
    await baglanVeKisi(sayfa);
    for (const [en, boy] of [[1280, 720], [1440, 900], [390, 844]]) {
      await sayfa.setViewportSize({ width: en, height: boy });
      for (const hash of ["#dosyalar?k=D-0007", "#asistan"]) {
        for (const yol of ["slash", "arti"]) {
          await sayfa.evaluate((h) => { location.hash = h; }, hash);
          await sayfa.waitForTimeout(300);
          const kutu = sayfa.getByLabel("Asistana yazın");
          if (!(await kutu.isVisible().catch(() => false))) await sayfa.locator(".dyh-araclar").getByRole("button", { name: "Asistan" }).first().click().catch(() => undefined);
          await kutu.waitFor();
          if (yol === "slash") {
            await kutu.click();
            await sayfa.keyboard.type("/");
          } else {
            await sayfa.getByRole("button", { name: "Kaynak ekle" }).click();
          }
          const liste = sayfa.getByRole("menu", { name: "Kaynak ekle" });
          await liste.waitFor();
          await sayfa.waitForTimeout(250);
          const ad = `${hash} ${en}×${boy} ${yol}`;
          const o = await sayfa.evaluate(() => {
            const dik = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
            const l = document.querySelector(".bst-katman");
            const lr = dik(l);
            const kutular = [document.querySelector("textarea.bst-yazi"), document.querySelector(".bst-dugme"), document.querySelector(".bst-denetim .send")].filter(Boolean).map(dik);
            const ogeler = [...l.querySelectorAll('[role="menuitem"]')].filter((e) => { const r = dik(e); return r.b > lr.t + 1 && r.t < lr.b - 1; });
            const uc = [ogeler[0], ogeler[ogeler.length - 1]].filter(Boolean);
            const kesik = uc.filter((e) => { const r = dik(e); const x = (r.l + r.r) / 2; const y = Math.min(Math.max((r.t + r.b) / 2, lr.t + 2), lr.b - 2); return !document.elementsFromPoint(x, y).some((n) => n === e || e.contains(n)); }).length;
            const kesisir = kutular.filter((k) => lr.l < k.r && lr.r > k.l && lr.t < k.b && lr.b > k.t).length;
            return { lr, kutular: kutular.length, kesisir, kesik, ogeSayisi: ogeler.length, vw: window.innerWidth, vh: window.innerHeight, sayfa: l.classList.contains("bst-sayfa") };
          });
          bekle(o.ogeSayisi > 0, `${ad}: listede görünen satır yok`);
          bekle(o.lr.t >= -1 && o.lr.b <= o.vh + 1 && o.lr.l >= -1 && o.lr.r <= o.vw + 1, `${ad}: liste pencereden taşıyor ${JSON.stringify(o.lr)}`);
          bekle(o.kesik === 0, `${ad}: listenin satırı bir üst kutu tarafından kesiliyor`);
          if (!o.sayfa) bekle(o.kesisir === 0, `${ad}: liste kutunun metnine ya da düğmelerine biniyor`);
          await sayfa.keyboard.press("Escape");
        }
      }
    }
    await baglam.close();
    return sorunlar;
  },
});

// 2.20-UB: every calculator of the catalogue (74) and the three packages is opened from a file, the way the file's menu opens it: no error,
// the one way back to the file, the form, and, with the golden's inputs handed in as "Yeni oranla karşılaştır" hands them, the ledger
// shows a main figure (a calculator that needs an office table, which the made-up office does not hold, says which table instead).
const HESAP_PAKET_ORNEK = {
  "iscilik-paketi": { ciplak: "30.000,00", giris: "2020-02-03", cikis: "2026-03-02", kidemIste: "evet", ihbarIste: "evet", harcIste: "evet", harcTuru: "pesin", giderIste: "evet", taraf: "2", vekaletIste: "evet" },
  "icra-paketi": { ana: "250.000,00", tur: "yasal", faizBas: "2025-01-10", takip: "2025-03-03", hesap: "2026-03-20", evre: "once" },
  "kira-paketi": { mevcut: "20.000,00", yenileme: "2026-03-20", donemBasi: "2026-03-20", davaTarihi: "2026-04-01", artisSarti: "yok", kesinlesme: "2026-10-01", sonAy: "2026-12-01", faizBitis: "2026-11-23", vadeli: "hayir", faiz: "yasal" },
};
YOLCULUKLAR.push({
  ad: "Hesapla: 74 hesap ve 3 paket dosyadan açılır; yol, form ve ana tutar (ya da hangi tablo eksik) görünür",
  async calis(tarayici, adres) {
    const altin = join(KOK, "..", "src", "alan", "hesap", "altin");
    const idler = readdirSync(altin).filter((d) => d.endsWith(".json")).map((d) => d.slice(0, -5)).sort();
    bekle(idler.length === 74, `altın dosyalar 74 olmalı: ${idler.length}`);
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres);
    await baglanVeKisi(sayfa);
    const hatalar = [];
    const tum = [...idler.map((id) => ({ id, ...(() => { const a = JSON.parse(readFileSync(join(altin, `${id}.json`), "utf8")); const g = a.girdi ?? {}; return g.alanlar ? { girdi: g.alanlar, listeler: g.listeler ?? {} } : { girdi: g, listeler: {} }; })() })), ...Object.entries(HESAP_PAKET_ORNEK).map(([id, girdi]) => ({ id, girdi, listeler: {} }))];
    const icraTuru = new Set(["faiz-kismi", "kamu-gecikme", "icra-dosya", "icra-vekalet", "tahsil-harci", "nafaka-kira", "ihale", "sira-cetveli", "icra-paketi"]);
    for (const { id, girdi, listeler } of tum) {
      const no = icraTuru.has(id) ? "İ-0002" : "D-0007";
      // WebKit refuses address changes past about 100 in 10 seconds (each move of the program writes two); no person is that fast
      const ara = sayfa.waitForTimeout(330);
      try {
        await sayfa.evaluate(([i, g, l, n]) => {
          sessionStorage.setItem("kcd2:hesapAktar", JSON.stringify({ id: i, girdi: g, eskiSonuc: "", listeler: l }));
          // the entry that is left is the file's, as when its menu opens the calculator ("Back" leads there)
          history.pushState(null, "", `#dosyalar?k=${encodeURIComponent(n)}`);
          location.hash = `#hukuk?s=hesap&modul=${i}&dosya=${encodeURIComponent(n)}`;
        }, [id, girdi, listeler, no]);
        const bolum = sayfa.locator("section.hk-sayfa").first();
        await bolum.waitFor();
        await sayfa.locator(`section.hk-sayfa .hc`).first().waitFor({ timeout: 8000 });
        const o = await sayfa.evaluate((n) => {
          const b = document.querySelector("section.hk-sayfa");
          const geri = [...b.querySelectorAll("a")].filter((a) => a.textContent.includes(n)).length;
          const form = b.querySelectorAll("input, select, textarea").length;
          const buyuk = b.querySelector(".hc-buyuk")?.textContent ?? "";
          const red = b.querySelector(".hc-red")?.textContent ?? "";
          return { geri, form, buyuk, red, tablo: b.querySelectorAll(".hk-tablo-eksik").length, hata: b.querySelectorAll("[role=alert]").length, iki: [...b.querySelectorAll("button")].filter((x) => x.textContent === "← Hesaplamalar").length };
        }, no);
        if (o.geri !== 1) throw new Error(`dosyaya dönüş ${o.geri} kez`);
        if (o.iki) throw new Error("iki geri düğmesi");
        if (o.form < 1) throw new Error("form yok");
        if (!o.buyuk && !o.tablo && !/girilmedi/.test(o.red)) throw new Error(`ana tutar yok, red: ${o.red}`);
      } catch (e) {
        hatalar.push(`${id}: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
      }
      await ara;
    }
    await baglam.close();
    if (hatalar.length) throw new Error(`${hatalar.length} / 77: ${hatalar.join(" | ")}`);
    return sorunlar;
  },
});

// 2.20-UB: ONE control column on the calculator form: every control has the same left and right edge, a switch ends on the same right
// edge, a hint starts at its control's left edge (1 px tolerance), at a computer's width and at a phone's.
YOLCULUKLAR.push({
  ad: "Hesapla: formda tek kontrol sütunu (icra-dosya, kidem, faiz-kismi, iscilik-paketi; 1440 ve 390)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres);
    await baglanVeKisi(sayfa);
    const hatalar = [];
    for (const [en, boy] of [[1440, 900], [390, 844]]) {
      await sayfa.setViewportSize({ width: en, height: boy });
      for (const [id, no] of [["icra-dosya", "İ-0002"], ["kidem", "D-0007"], ["faiz-kismi", "İ-0002"], ["iscilik-paketi", "D-0007"]]) {
        await sayfa.evaluate(([i, n]) => { location.hash = `#hukuk?s=hesap&modul=${i}&dosya=${encodeURIComponent(n)}`; }, [id, no]);
        await sayfa.locator("section.hk-sayfa .fk-s").first().waitFor();
        await sayfa.waitForTimeout(250);
        const o = await sayfa.evaluate(() => {
          const x = (e) => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left * 10) / 10, r: Math.round(r.right * 10) / 10 }; };
          const satirlar = [...document.querySelectorAll("section.hk-sayfa .fk-s")];
          const kontroller = [];
          const ipucu = [];
          const anahtar = [];
          for (const s of satirlar) {
            const c = s.querySelector(".fk-c");
            if (!c) continue;
            const k = [...c.children].find((e) => e.matches(".input, .select, .para-alani, .tarih-alani, .hg-tablodan, textarea"));
            if (s.classList.contains("fk-tam")) { const a = c.querySelector(".anahtar"); if (a) anahtar.push(x(a)); continue; }
            if (!k || !k.offsetParent) continue;
            kontroller.push(x(k));
            const n = c.querySelector(".fk-n");
            if (n && n.offsetParent) ipucu.push({ n: x(n).l, k: x(k).l });
          }
          return { kontroller, ipucu, anahtar };
        });
        const ad = `${id} ${en}`;
        const farkli = (a) => a.reduce((t, v) => (t.some((u) => Math.abs(u - v) <= 1) ? t : [...t, v]), []);
        const sol = farkli(o.kontroller.map((k) => k.l));
        const sag = farkli([...o.kontroller.map((k) => k.r), ...o.anahtar.map((k) => k.r)]);
        if (o.kontroller.length < 3) hatalar.push(`${ad}: yalnız ${o.kontroller.length} kontrol ölçüldü`);
        if (sol.length > 1) hatalar.push(`${ad}: ${sol.length} farklı sol kenar ${sol}`);
        if (sag.length > 1) hatalar.push(`${ad}: ${sag.length} farklı sağ kenar ${sag}`);
        const kay = o.ipucu.filter((i) => Math.abs(i.n - i.k) > 1);
        if (kay.length) hatalar.push(`${ad}: ${kay.length} ipucu kontrolün sol kenarında başlamıyor`);
        console.log(`    ölçü ${ad}: ${o.kontroller.length} kontrol, sol ${sol}, sağ ${sag}, ${o.ipucu.length} ipucu`);
      }
    }
    await baglam.close();
    if (hatalar.length) throw new Error(hatalar.join(" | "));
    return sorunlar;
  },
});

// 2.20-UA-05: every overlay of the assistant, opened every way, in every place it lives, at the sizes of a lawyer's screen.
// Inside the window, not cut by a parent (the first and the last visible row answer to a click), not over the box's own text or controls.

/** Where the assistant's box lives: the file's side panel, the Asistan page, the document window's Asistan tab. */
const ASISTAN_YERLERI = [
  ["dosya paneli", async (sayfa) => {
    // from another page, so a draft left open full page in the file is closed
    await sayfa.evaluate(() => { location.hash = "#bugun"; });
    await sayfa.waitForTimeout(200);
    await sayfa.evaluate(() => { location.hash = "#dosyalar?k=D-0007"; });
    await sayfa.waitForTimeout(300);
    const kutu = sayfa.getByLabel("Asistana yazın");
    if (!(await kutu.isVisible().catch(() => false))) await sayfa.locator(".dyh-araclar").getByRole("button", { name: "Asistan" }).first().click().catch(() => undefined);
    await kutu.waitFor();
  }],
  ["Asistan sayfası", async (sayfa) => {
    await sayfa.evaluate(() => { location.hash = "#asistan"; });
    await sayfa.waitForTimeout(300);
    await sayfa.getByLabel("Asistana yazın").waitFor();
  }],
  ["belge penceresi", async (sayfa) => {
    await asistanlaBelge(sayfa, "D-0007", "Kira sözleşmesi hazırla");
    // the draft's own full window (the place measured here): opened from the file's list of drafts, the one way there is
    await sayfa.evaluate(() => { location.hash = "#bugun"; });
    await sayfa.waitForTimeout(200);
    await dosyayaGit(sayfa, "#dosyalar?k=D-0007");
    await sayfa.getByRole("tab", { name: /^Belgeler/ }).first().click();
    await sayfa.locator(".dy-yigin ul.lk-l button.kr-ana").last().click();
    await sayfa.locator(".dosya-editor .docwin .paper, .dosya-editor .docwin [contenteditable]").first().waitFor();
    await sayfa.waitForTimeout(500);
    const kutu = sayfa.getByLabel("Asistana yazın");
    if (!(await kutu.isVisible().catch(() => false))) {
      const yan = sayfa.locator(".docwin .yan-dugme");
      if (await yan.isVisible().catch(() => false)) await yan.click();
      await sayfa.getByRole("tab", { name: "Asistan", exact: true }).first().click().catch(() => undefined);
    }
    await kutu.waitFor();
  }],
];

/** What the page says about the box and the overlay that is open now. Everything in device pixels of the window. */
function katmanOlcusu() {
  const dik = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const gorunur = (e) => { const r = e.getBoundingClientRect(); const st = getComputedStyle(e); return r.width > 0 && r.height > 0 && st.visibility !== "hidden" && st.display !== "none"; };
  const yazi = [...document.querySelectorAll("textarea.bst-yazi")].find(gorunur);
  if (!yazi) return { yok: true };
  const kok = yazi.closest(".bst-kok");
  const kutular = [yazi, kok.querySelector(".bst-dugme"), kok.querySelector(".bst-denetim .send"), kok.querySelector(".bst-satir")].filter(Boolean).map((e) => ({ ad: e.className.toString().split(" ")[0], ...dik(e) }));
  const gizlilik = kok.querySelector(".bst-gizlilik");
  const kesisir = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  const vw = window.innerWidth, vh = window.innerHeight;
  const ikiUc = (liste, kutu) => {
    const kr = dik(kutu);
    const gorunenler = liste.filter((e) => { const r = dik(e); return r.b > kr.t + 1 && r.t < kr.b - 1 && r.r > 0 && r.l < vw; });
    return [gorunenler[0], gorunenler[gorunenler.length - 1]].filter(Boolean);
  };
  const kesik = (uc, kutu) => { const kr = dik(kutu); return uc.filter((e) => { const r = dik(e); const x = Math.min(Math.max((r.l + r.r) / 2, 1), vw - 1); const y = Math.min(Math.max((r.t + r.b) / 2, kr.t + 2, 1), Math.min(kr.b - 2, vh - 1)); return !document.elementsFromPoint(x, y).some((n) => n === e || e.contains(n)); }).length; };
  const katman = document.querySelector(".bst-katman");
  const belgePaneli = kok.querySelector(".bst-kaynaklar");
  const yr = dik(yazi);
  const nokta = document.elementsFromPoint((yr.l + yr.r) / 2, (yr.t + yr.b) / 2);
  // the privacy line's lowest words must be really on the screen, not only inside the window: a panel's own edge cut them
  const gizlilikKesik = gizlilik ? (() => { const r = gizlilik.getClientRects(); const son = r[r.length - 1]; if (!son) return false; const x = (son.left + son.right) / 2; const y = son.bottom - 3; return y > vh || !document.elementsFromPoint(Math.min(Math.max(x, 1), vw - 1), y).some((n) => gizlilik.contains(n)); })() : false;
  const cikti = { yazi: yr, yaziGorunur: nokta[0] === yazi, vw, vh, kok: dik(kok), kutular, gizlilik: gizlilik ? dik(gizlilik) : null, gizlilikKesik };
  if (katman) {
    const kr = dik(katman);
    const ogeler = [...katman.querySelectorAll('[role="menuitem"]')];
    cikti.katman = { r: kr, oge: ogeler.length, kesik: kesik(ikiUc(ogeler, katman), katman), biner: kutular.filter((k) => kesisir(kr, k)).map((k) => k.ad), sayfa: katman.classList.contains("bst-sayfa"), duzenli: katman.scrollHeight <= katman.clientHeight + 1 || getComputedStyle(katman).overflowY !== "visible" };
  }
  if (belgePaneli) {
    const satirlar = [...belgePaneli.querySelectorAll("label, button.chip, .chip")];
    const liste = belgePaneli.querySelector("ul, .bst-oneri-liste") ?? belgePaneli;
    cikti.belgePaneli = { r: dik(belgePaneli), satir: satirlar.length, kesik: kesik(ikiUc(satirlar, liste), liste) };
  }
  return cikti;
}

function katmanDenetle(ad, o, tur, yazarak = false) {
  bekle(!o.yok, `${ad}: kutu görünmüyor`);
  if (tur === "menu") {
    bekle(o.katman, `${ad}: liste açılmadı`);
    const k = o.katman;
    bekle(k.oge > 0, `${ad}: listede görünen satır yok`);
    bekle(k.r.t >= -1 && k.r.b <= o.vh + 1 && k.r.l >= -1 && k.r.r <= o.vw + 1, `${ad}: liste pencereden taşıyor ${JSON.stringify(k.r)}`);
    bekle(k.kesik === 0, `${ad}: listenin ilk ya da son satırı bir üst kutu tarafından kesiliyor`);
    // 02-ASISTAN §3.6 (changed by the owner's delegation, 02.12.2026): opened with ＋ on a phone it is the sheet at the foot; opened by typing "/" it sits above the box
    if (yazarak && o.vw <= 600) {
      bekle(!k.sayfa, `${ad}: yazılırken liste ekran dibindeki sayfa olmamalı`);
      // 2.22.2: the Asistan page's first screen starts at the top (the box under the header), so there is no room above it: the list opens under the box then
      const kutuAlti = Math.max(...o.kutular.map((x) => x.b));
      bekle(k.r.b <= o.yazi.t + 1 || (o.yazi.t < 200 && k.r.t >= kutuAlti - 1), `${ad}: yazılırken liste kutunun üstünde (ya da kutu sayfanın başındaysa altında) değil ${JSON.stringify(k.r)}`);
      bekle(o.yaziGorunur, `${ad}: yazılan metnin ortasını liste örtüyor`);
      bekle(k.r.b - k.r.t <= o.vh * 0.4 + 1, `${ad}: yazılırken liste görünen yüksekliğin yüzde 40'ından uzun`);
    } else if (k.sayfa) bekle(k.r.b >= o.vh - 1 && k.r.b - k.r.t <= o.vh * 0.6 + 1, `${ad}: telefondaki sayfa ekranın dibine oturmuyor ya da yüzde 60'tan uzun ${JSON.stringify(k.r)}`);
    else bekle(k.biner.length === 0, `${ad}: liste kutunun metnine ya da düğmelerine biniyor (${k.biner.join(", ")})`);
  } else {
    bekle(o.belgePaneli, `${ad}: belge listesi açılmadı`);
    const b = o.belgePaneli;
    bekle(b.r.t >= -1 && b.r.b <= o.vh + 1 && b.r.l >= -1 && b.r.r <= o.vw + 1, `${ad}: belge listesi pencereden taşıyor ${JSON.stringify(b.r)}`);
    bekle(b.kesik === 0, `${ad}: belge listesinin ilk ya da son satırı kesiliyor`);
    bekle(o.kok.t >= -1 && o.kok.b <= o.vh + 1, `${ad}: kutu pencereden taşıyor ${JSON.stringify(o.kok)}`);
    for (const k of o.kutular) bekle(k.t >= -1 && k.b <= o.vh + 1, `${ad}: kutunun ${k.ad} parçası pencereden taşıyor`);
    if (o.gizlilik) bekle(o.gizlilik.b <= o.vh + 1, `${ad}: kutunun altındaki gizlilik satırı pencerenin altında kalıyor`);
    bekle(!o.gizlilikKesik, `${ad}: kutunun altındaki gizlilik satırı panelin kenarında kesiliyor ${JSON.stringify(o.gizlilik)}`);
  }
}

YOLCULUKLAR.push({
  ad: "2.20-UA-05: asistanın katmanları (＋, /, Değiştir kademeleri, belge sayısı listesi) her yoldan açılır; kesilmez, binmez, taşmaz (1280×720, 1000×560, 390; dosya paneli, Asistan sayfası, belge penceresi)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,model");
    await baglanVeKisi(sayfa);
    const sifirla = async () => {
      await sayfa.keyboard.press("Escape");
      const x = sayfa.getByRole("button", { name: /^Görevi kaldır/ });
      if (await x.isVisible().catch(() => false)) await x.click();
      const kutu = sayfa.getByLabel("Asistana yazın");
      await kutu.fill("");
    };
    // a task that needs documents may open the document picker at once (on the Asistan page): it is closed, the task stays
    const gorevSec = async (komut) => {
      const kutu = sayfa.getByLabel("Asistana yazın");
      await kutu.click();
      await sayfa.keyboard.type(komut);
      await sayfa.keyboard.press("Enter");
      await sayfa.waitForTimeout(300);
      if (await sayfa.locator(".scrim").first().isVisible().catch(() => false)) {
        await sayfa.keyboard.press("Escape");
        if (await sayfa.locator(".scrim").first().isVisible().catch(() => false)) await sayfa.locator(".scrim").getByRole("button", { name: /Kapat|Vazgeç|×/ }).first().click();
        await sayfa.locator(".scrim").first().waitFor({ state: "hidden" });
      }
    };
    const olculen = [];
    const olc = async (ad, tur, yazarak = false) => { await sayfa.waitForTimeout(250); katmanDenetle(ad, await sayfa.evaluate(katmanOlcusu), tur, yazarak); olculen.push(ad); };
    let adim = "";
    try {
      for (const [en, boy] of [[1280, 720], [1000, 560], [390, 844], [390, 500]]) {
        await sayfa.setViewportSize({ width: en, height: boy });
        for (const [yer, ac] of ASISTAN_YERLERI) {
          adim = `${yer} ${en}×${boy} açılış`;
          await ac(sayfa);
          const kutu = sayfa.getByLabel("Asistana yazın");
          // the panel's own name stays one readable line, however many buttons stand beside it
          const baslik = await sayfa.evaluate(() => { const h = [...document.querySelectorAll(".sheet-h h2")].find((e) => e.getClientRects().length); return h ? { yazi: h.textContent, en: Math.round(h.getBoundingClientRect().width), boy: Math.round(h.getBoundingClientRect().height), tasma: h.scrollWidth - h.clientWidth } : null; });
          bekle(yer !== "dosya paneli" || (en >= 600 ? !baslik || baslik.en >= 56 : Boolean(baslik) && baslik.en >= 56 && baslik.boy <= 48 && baslik.tasma <= 0), `${yer} ${en}×${boy}: panel başlığı tek satırda okunmuyor ${JSON.stringify(baslik)}`);
          const ad = (n) => { adim = `${yer} ${en}×${boy} ${n}`; return adim; };
          // ＋ and a typed "/": the one list
          await sayfa.getByRole("button", { name: "Kaynak ekle" }).click();
          await sayfa.getByRole("menu", { name: "Kaynak ekle" }).waitFor();
          await olc(ad("＋"), "menu");
          await sifirla();
          await kutu.click();
          await sayfa.keyboard.type("/");
          await sayfa.getByRole("menu", { name: "Kaynak ekle" }).waitFor();
          await olc(ad("/"), "menu", true);
          await sifirla();
          // the writing job asks its one thing at once: "Şablonsuz" or "Şablonla", then the templates; "Değiştir" asks it again
          await gorevSec("/dilekçe");
          await sayfa.getByRole("menuitem", { name: "Şablonla", exact: true }).waitFor();
          await olc(ad("dilekçe: başlangıç"), "menu");
          await sayfa.getByRole("menuitem", { name: "Şablonla", exact: true }).click();
          await olc(ad("dilekçe: şablon"), "menu");
          await sifirla();
          await gorevSec("/dilekçe");
          await sayfa.getByRole("menuitem", { name: "Şablonsuz", exact: true }).click();
          await sayfa.getByRole("button", { name: "Değiştir", exact: true }).click();
          await sayfa.getByRole("menu", { name: "Kaynak ekle" }).waitFor();
          await olc(ad("Değiştir: başlangıç"), "menu");
          await sifirla();
          await gorevSec("/rapor");
          await sayfa.getByRole("button", { name: "Değiştir", exact: true }).click();
          await sayfa.getByRole("menu", { name: "Kaynak ekle" }).waitFor();
          await olc(ad("Değiştir: rapor"), "menu");
          await sifirla();
          // the documents behind the count (only where a file's folder is read)
          await gorevSec("/özet");
          const say = sayfa.getByRole("button", { name: /belge$/ });
          if (await say.isVisible().catch(() => false)) {
            await say.click();
            await sayfa.locator(".bst-kaynaklar label").first().waitFor();
            await olc(ad("belge sayısı"), "belge");
            await sayfa.getByRole("button", { name: "Değiştir", exact: true }).click();
            await sayfa.getByRole("menu", { name: "Kaynak ekle" }).waitFor();
            await olc(ad("belge sayısı açıkken Değiştir"), "menu");
          }
          await sifirla();
        }
      }
    } catch (e) {
      if (e instanceof Error && !e.message.startsWith("BEKLENEN OLMADI")) throw new Error(`${adim}: ${e.message.split("\n")[0]}`);
      throw e;
    }
    if (process.env.YOLCULUK_AYRINTI) console.log(`    ölçülen katmanlar: ${olculen.length}`);
    // the box of a file lists its folder's documents behind the count: that list must have been measured in the file's panel at every size
    for (const en of [1280, 1000, 390]) bekle(olculen.some((a) => a.startsWith(`dosya paneli ${en}×`) && a.endsWith("belge sayısı")), `dosya paneli ${en}: belge sayısı listesi hiç ölçülmedi`);
    bekle(olculen.length >= 3 * 3 * 5, `yalnız ${olculen.length} katman ölçüldü`);
    await baglam.close();
    return sorunlar;
  },
});

/** The open window of a screen: inside the viewport, nothing wider than its box, and the page itself did not grow sideways. */
function pencereOlcusu() {
  const p = [...document.querySelectorAll(".cmd.pencere")].at(-1);
  if (!p) return null;
  const r = p.getBoundingClientRect();
  const g = p.querySelector(".pencere-g");
  const z = p.parentElement?.getBoundingClientRect();
  // `zemin` and `belge` say where the backdrop and the document stand, so a failure names its cause
  return { sol: r.left, sag: r.right, ust: r.top, alt: r.bottom, gw: window.innerWidth, gh: window.innerHeight, tasma: g ? g.scrollWidth - g.clientWidth : 0, sayfa: document.documentElement.scrollWidth - window.innerWidth, zemin: z ? [Math.round(z.top), Math.round(z.bottom), getComputedStyle(p.parentElement).position] : null, belge: [document.documentElement.clientHeight, document.documentElement.scrollHeight, Math.round(window.scrollY), Math.round(window.visualViewport?.height ?? -1)], kayma: [p.parentElement.scrollTop, p.parentElement.scrollHeight, p.parentElement.clientHeight], bicim: (() => { const c = getComputedStyle(p); const z2 = getComputedStyle(p.parentElement); return { donusum: c.transform, canlandirma: c.animationName, durum: p.getAnimations().map((a) => `${a.animationName ?? ''}:${a.playState}:${Math.round(Number(a.currentTime) || 0)}`), yukseklik: c.height, azami: c.maxHeight, ust: c.marginTop, zeminGoster: z2.display, hiza: `${z2.alignItems}/${z2.alignContent}/${z2.placeItems}`, dolgu: z2.padding, sinif: p.className, zeminSinif: p.parentElement.className, cocuk: p.parentElement.children.length }; })() };
}

YOLCULUKLAR.push({
  ad: "2.20-UB-2: oran önerileri (tek ve toplu), tablo düzenleyici, Ofis onayları ve Avukat onayları pencereleri her yoldan açılır; pencereden taşmaz, yana kaymaz (1280×720, 1000×560, 390)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,yonetici,kimlikli,gazete,oran");
    // the journey's server is no relay: the İçtihat machine's wake-up call (made by a signed-in copy) is answered here as a relay would
    await sayfa.route("**/aktarici/ictihat/uyan", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    await baglanVeKisi(sayfa);
    let adim = "";
    const denetle = async (ad) => {
      adim = ad;
      await sayfa.waitForTimeout(300);
      // a sheet slides in: measure it where it comes to rest. The build machine's WebKit can leave an entry animation
      // "running" at time 0 for ever (seen 02.12.2026: kenar-in:running:0), so the entry animations are taken to their end first.
      await sayfa.evaluate(() => { for (const a of document.getAnimations()) { try { a.finish(); } catch { /* an endless one has no end */ } } });
      let o = await sayfa.evaluate(pencereOlcusu);
      for (let i = 0; i < 30; i += 1) {
        await sayfa.waitForTimeout(100);
        const y = await sayfa.evaluate(pencereOlcusu);
        const durdu = o && y && Math.abs(o.ust - y.ust) < 0.5 && Math.abs(o.alt - y.alt) < 0.5 && Math.abs(o.sol - y.sol) < 0.5;
        o = y;
        if (durdu) break;
      }
      bekle(o, `${ad}: pencere yok`);
      bekle(o.sol >= -1 && o.sag <= o.gw + 1 && o.ust >= -1 && o.alt <= o.gh + 1, `${ad}: pencere görünür alandan taşıyor ${JSON.stringify(o)}`);
      bekle(o.tasma <= 1, `${ad}: pencerenin içeriği yana taşıyor (${o.tasma} px)`);
      bekle(o.sayfa <= 1, `${ad}: sayfa yana kaydı (${o.sayfa} px)`);
    };
    const kapat = async () => { await sayfa.keyboard.press("Escape"); await sayfa.waitForTimeout(150); };
    // 2.20.1: in the decision sheet every sentence starts on ONE left edge, the two buttons sit on one right edge and one line on every row
    // (under 520 px the buttons go under the sentence, left-aligned, on the sentence's own left edge)
    const hizala = async (ad, en) => {
      const o = await sayfa.evaluate(() => {
        const satirlar = [...document.querySelectorAll(".cmd.pencere .ok-satir")];
        return satirlar.map((li) => {
          const c = li.querySelector(".ok-c").getBoundingClientRect();
          const d = li.querySelector(".ok-dugme").getBoundingClientRect();
          const b = [...li.querySelectorAll(".ok-dugme button")].map((x) => x.getBoundingClientRect());
          return { csol: c.left, cust: c.top, calt: c.bottom, dsol: d.left, dsag: d.right, dust: d.top, bustler: b.map((x) => Math.round(x.top)), bsirasi: b.map((x) => Math.round(x.left)), ad: [...li.querySelectorAll(".ok-dugme button")].map((x) => x.textContent) };
        });
      });
      bekle(o.length >= 2, `${ad}: karar satırı yok (${o.length})`);
      const tek = (f, ne) => { const k = new Set(o.map((x) => Math.round(f(x)))); bekle(k.size === 1, `${ad}: ${ne} tek hizada değil: ${[...k].join(", ")}`); };
      tek((x) => x.csol, "cümlelerin sol kenarı");
      bekle(o.every((x) => x.ad.join() === "Kaydet,Yanlış" && x.bustler.every((t) => t === x.bustler[0]) && x.bsirasi[0] < x.bsirasi[1]), `${ad}: iki düğme aynı sırada ve aynı satırda değil`);
      if (en > 599) {
        tek((x) => x.dsag, "düğme gruplarının sağ kenarı");
        tek((x) => x.dust - x.cust, "düğmelerin cümleye göre yüksekliği");
      } else {
        tek((x) => x.dsol, "düğme gruplarının sol kenarı");
        bekle(o.every((x) => Math.abs(x.dsol - x.csol) <= 1 && x.dust >= x.calt - 1), `${ad}: düğmeler cümlenin altında, aynı sol kenarda değil`);
      }
    };
    try {
      for (const [en, boy] of [[1280, 720], [1000, 560], [390, 844]]) {
        await sayfa.setViewportSize({ width: en, height: boy });
        // a real device opens the page at its own size: load it afresh at this size, so nothing is measured against the previous window
        await sayfa.reload();
        await baglanVeKisi(sayfa);
        const e = `${en}×${boy}`;
        // from the shell's calm line: the sheet, then the bulk list
        await sayfa.evaluate(() => { location.hash = "#bugun"; });
        // 2.21: the calm line is gone from the top; the sheet opens from the Hukuk count, Bugün and Resmî tablolar (all ask with this event)
        await sayfa.evaluate(() => window.dispatchEvent(new Event("kcd:oranKarariAc")));
        await sayfa.getByRole("dialog", { name: "Resmî oran önerileri" }).waitFor();
        await denetle(`${e} kabuktan karar penceresi`);
        await hizala(`${e} karar penceresi`, en);
        await sayfa.getByRole("button", { name: /^Hepsini kaydet \(/ }).first().click();
        await sayfa.locator(".toplu-liste").waitFor();
        await denetle(`${e} toplu liste (kaydedilecekler)`);
        await kapat();
        // from Resmî tablolar: the line, a table's editor
        await sayfa.evaluate(() => { location.hash = "#hukuk?s=resmi"; });
        await sayfa.getByRole("button", { name: "İncele", exact: true }).last().waitFor();
        await sayfa.getByRole("button", { name: "İncele", exact: true }).last().click();
        await denetle(`${e} tablolardan karar penceresi`);
        await hizala(`${e} tablolardan karar penceresi`, en);
        await kapat();
        await sayfa.getByRole("button", { name: "Yasal faiz" }).click();
        await sayfa.getByRole("dialog", { name: "Yasal faiz" }).waitFor();
        await denetle(`${e} tablo düzenleyici (gün)`);
        await sayfa.getByRole("button", { name: "Tarifenin tamamını yapıştır" }).click();
        await denetle(`${e} tablo düzenleyici (toplu yapıştır)`);
        await kapat();
        // Ayarlar › Ofis: the two bulk windows
        await sayfa.evaluate(() => { location.hash = "#ayarlar?g=ofis"; });
        await sayfa.getByRole("button", { name: /Ofis onayları/ }).click();
        await sayfa.getByRole("dialog", { name: "Ofis onayları" }).waitFor();
        await sayfa.getByRole("button", { name: "Onaylanabilenlerin hepsini incele" }).click();
        await sayfa.getByRole("dialog", { name: "Onaylanabilenlerin hepsi" }).waitFor();
        await denetle(`${e} ofis onayları toplu liste`);
        await kapat();
        await kapat();
        await sayfa.getByRole("button", { name: /Avukat onayları/ }).click();
        await sayfa.getByRole("dialog", { name: "Avukat onayları" }).waitFor();
        await denetle(`${e} avukat onayları`);
        await kapat();
      }
    } catch (e) {
      if (e instanceof Error && !e.message.startsWith("BEKLENEN OLMADI")) throw new Error(`${adim}: ${e.message.split("\n")[0]}`);
      throw e;
    }
    await baglam.close();
    return sorunlar;
  },
});

/**
 * 2.21-DS: measures where things start and end. Returns, for the part of the page under `secici` (the whole page when it matches
 * nothing), the left and right x of the labels, the controls, the footer buttons of a window and the cells of a list or table,
 * one array per kind, each value to a hundredth of a pixel. A kind that holds more than one value (1 px apart) is misaligned:
 * `genis(liste)` is the spread. Entry animations must be finished first (`denetle` below shows how): this helper only reads.
 */
export async function kenarOlc(sayfa, secici) {
  return sayfa.evaluate((kok) => {
    const ana = document.querySelector(kok) ?? document;
    const d = (x) => Math.round(x * 100) / 100;
    const kutu = (el) => el.getBoundingClientRect();
    const alanlar = [...ana.querySelectorAll(".form-alani, .fk-s")];
    const etiketli = alanlar.filter((a) => a.querySelector(".form-etiket, .fk-e"));
    const denetim = alanlar.map((a) => a.querySelector(".form-denetim, .fk-c")?.firstElementChild).filter(Boolean);
    const alt = [...ana.querySelectorAll(".pencere-a")].map((a) => [...a.querySelectorAll(".btn")].at(-1)).filter(Boolean);
    const tablolar = [...ana.querySelectorAll("table")];
    const hucre = [];
    for (const t of tablolar) {
      const kolonlar = [];
      for (const tr of t.querySelectorAll("tr:not(.tablo-grup)")) [...tr.children].forEach((c, i) => { (kolonlar[i] ??= []).push(d(kutu(c).left)); });
      kolonlar.forEach((k, i) => { (hucre[i] ??= []).push(...k); });
    }
    return {
      etiketSol: etiketli.map((a) => d(kutu(a.querySelector(".form-etiket, .fk-e")).left)),
      // a row with no label (a switch with its own words) uses both columns: its left edge is the label column's, its right edge is the controls'
      denetimSol: etiketli.map((a) => a.querySelector(".form-denetim, .fk-c")?.firstElementChild).filter(Boolean).map((e) => d(kutu(e).left)),
      denetimSag: denetim.map((e) => d(kutu(e).right)),
      altSag: alt.map((e) => d(kutu(e).right)),
      hucreSol: hucre,
      sayfaTasma: document.documentElement.scrollWidth - window.innerWidth,
    };
  }, secici);
}
/** The spread of a set of x values: 0 for none or one. */
export const genis = (liste) => (liste.length ? Math.max(...liste) - Math.min(...liste) : 0);

YOLCULUKLAR.push({
  ad: "2.21-DS: galeri: etiketler, denetimler, alt düğmeler ve liste hücreleri tek hizada (1440×900 ve 390×844, açık ve koyu, Klasik mavi ve Grafit)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?galeri");
    let adim = "";
    const bitir = async () => {
      await sayfa.waitForTimeout(250);
      // entry animations are taken to their end before anything is measured (the build machine's WebKit can leave them at time 0)
      await sayfa.evaluate(() => { for (const a of document.getAnimations()) { try { a.finish(); } catch { /* an endless one has no end */ } } });
      await sayfa.waitForTimeout(100);
    };
    try {
      for (const [en, boy] of [[1440, 900], [390, 844]]) {
        for (const tema of ["light", "dark"]) {
          for (const palet of ["klasik", "grafit"]) {
            const e = `${en}×${boy} ${tema} ${palet}`;
            adim = e;
            await sayfa.setViewportSize({ width: en, height: boy });
            await sayfa.goto(`${adres}?galeri`);
            await sayfa.evaluate(([t, p]) => { document.documentElement.dataset.theme = t; document.documentElement.dataset.palet = p; }, [tema, palet]);
            await sayfa.getByRole("heading", { name: "Dosyalar", level: 1 }).waitFor();
            await bitir();
            const o = await kenarOlc(sayfa, ".galeri-sayfa");
            bekle(o.sayfaTasma <= 1, `${e}: sayfa yana kaydı (${o.sayfaTasma} px)`);
            bekle(o.etiketSol.length >= 5 && o.denetimSol.length >= 6, `${e}: form alanları ölçülemedi (${o.etiketSol.length}/${o.denetimSol.length})`);
            const tek = (ne, l) => bekle(genis(l) <= 1, `${e}: ${ne} tek hizada değil: ${[...new Set(l)].join(", ")}`);
            tek("etiketlerin sol kenarı", o.etiketSol);
            tek("denetimlerin sol kenarı", o.denetimSol);
            tek("denetimlerin sağ kenarı", o.denetimSag);
            if (en < 600) tek("etiket ile denetimin sol kenarı (etiket üstte)", [...o.etiketSol, ...o.denetimSol]);
            else bekle(Math.min(...o.denetimSol) > Math.max(...o.etiketSol) + 40, `${e}: etiket sütunu ile denetim sütunu ayrı değil`);
            bekle(o.hucreSol.length >= 5, `${e}: tablo sütunları ölçülemedi`);
            o.hucreSol.forEach((k, i) => tek(`${i + 1}. sütunun hücre başlangıcı`, k));
            // the real window: footer buttons end on the controls' right edge
            await sayfa.goto(`${adres}?galeri&pencere`);
            await sayfa.evaluate(([t, p]) => { document.documentElement.dataset.theme = t; document.documentElement.dataset.palet = p; }, [tema, palet]);
            await sayfa.getByRole("dialog", { name: "Tahsilat ekle" }).waitFor();
            await bitir();
            const w = await kenarOlc(sayfa, ".cmd.pencere");
            bekle(w.denetimSag.length === 3 && w.altSag.length === 1, `${e} pencere: ölçülemedi (${w.denetimSag.length}/${w.altSag.length})`);
            tek("pencere: denetimlerin sol kenarı", w.denetimSol);
            tek("pencere: denetimlerin sağ kenarı", w.denetimSag);
            tek("pencere: alt düğmenin sağ kenarı ile denetimlerin sağ kenarı", [...w.denetimSag, ...w.altSag]);
          }
        }
      }
    } catch (x) {
      if (x instanceof Error && !x.message.startsWith("BEKLENEN OLMADI")) throw new Error(`${adim}: ${x.message.split("\n").slice(0, process.env.YOLCULUK_AYRINTI ? 8 : 1).join(" ")}`);
      throw x;
    }
    await baglam.close();
    return sorunlar;
  },
});

YOLCULUKLAR.push({
  ad: "2.21-C: kabuk, Yeni menüsü, Asistan, Ayarlar ve pencereler (bir dolu düğme, pencere ekrana sığar, iki formda kenarlar tek hizada)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,yonetici,kimlikli,gazete,oran");
    // the journey's server is no relay: the İçtihat answers are given here as a relay would
    await sayfa.route("**/aktarici/ictihat/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: r.request().url().endsWith("/makine") ? '{"durum":"kapali"}' : '{"kaynaklar":[]}' }));
    let adim = "";
    const bitir = async () => {
      await sayfa.waitForTimeout(250);
      await sayfa.evaluate(() => { for (const a of document.getAnimations()) { try { a.finish(); } catch { /* an endless one has no end */ } } });
      await sayfa.waitForTimeout(100);
    };
    const git = async (hash) => { await sayfa.evaluate((h) => { location.hash = h; }, hash); await bitir(); };
    /** The open window: one filled button, inside the viewport, no sideways page. */
    const pencereSinavi = async (ne) => {
      const o = await sayfa.evaluate(() => {
        const p = document.querySelector(".cmd.pencere");
        if (!p) return null;
        const r = p.getBoundingClientRect();
        return { dolu: p.querySelectorAll(".btn.primary, .btn.danger.dolu").length, sol: r.left, ust: r.top, sag: r.right, alt: r.bottom, en: window.innerWidth, boy: window.innerHeight, tasma: document.documentElement.scrollWidth - window.innerWidth };
      });
      bekle(o !== null, `${adim} ${ne}: pencere yok`);
      bekle(o.dolu <= 1, `${adim} ${ne}: ${o.dolu} dolu düğme`);
      bekle(o.sol >= -1 && o.ust >= -1 && o.sag <= o.en + 1 && o.alt <= o.boy + 1, `${adim} ${ne}: pencere ekrana sığmıyor (${Math.round(o.sol)},${Math.round(o.ust)},${Math.round(o.sag)},${Math.round(o.alt)} / ${o.en}×${o.boy})`);
      bekle(o.tasma <= 1, `${adim} ${ne}: sayfa yana kaydı (${o.tasma} px)`);
      return o;
    };
    try {
      await baglanVeKisi(sayfa);
      // the shell: no title in the top line, a count only where something waits, Yeni is one filled button
      adim = "kabuk 1280×720";
      await sayfa.setViewportSize({ width: 1280, height: 720 });
      await git("#bugun");
      bekle((await sayfa.locator(".topbar h1").count()) === 0, "üst çizgide sayfa başlığı tekrarlanmamalı");
      bekle((await sayfa.locator(".yeni-dugme.primary").count()) === 1, "tek dolu Yeni düğmesi olmalı");
      bekle((await sayfa.locator('[role="status"][aria-label="Resmî oran önerileri"]').count()) === 0, "üst çizgide resmî oran satırı kalmamalı");
      for (const [en, boy] of [[1280, 720], [1000, 560], [390, 844]]) {
        adim = `${en}×${boy}`;
        await sayfa.setViewportSize({ width: en, height: boy });
        await git("#bugun");
        // the Yeni menu: twelve kinds in three groups; a kind opens its own form window
        await (en < 600 ? sayfa.locator(".fab") : sayfa.getByRole("button", { name: "Yeni", exact: true }).first()).click();
        const menu = sayfa.getByRole("menu", { name: "Yeni" });
        await menu.waitFor();
        bekle((await menu.getByRole("menuitem").count()) === 13, `${adim}: Yeni menüsü 13 çeşit göstermeli`);
        await menu.getByRole("menuitem", { name: "Görev", exact: true }).click();
        await sayfa.getByRole("dialog", { name: "Yeni" }).waitFor();
        await bitir();
        await pencereSinavi("Yeni görev");
        await sayfa.keyboard.press("Escape");
        await sayfa.getByRole("dialog").waitFor({ state: "detached" });
        // Ayarlar: tabs, one setting per line, no sideways page; the two forms measured
        await git("#ayarlar?g=ben");
        await sayfa.getByRole("tablist", { name: "Ayarlar sayfaları" }).waitFor();
        const ben = await kenarOlc(sayfa, ".ayar");
        bekle(ben.sayfaTasma <= 1, `${adim}: Ayarlar yana kaydı (${ben.sayfaTasma} px)`);
        await git("#ayarlar?g=asistan");
        await sayfa.getByRole("button", { name: "Anahtar ekle", exact: true }).first().click();
        await sayfa.getByRole("dialog", { name: "Anahtar ekle" }).waitFor();
        await bitir();
        await pencereSinavi("Anahtar ekle");
        const w = await kenarOlc(sayfa, ".cmd.pencere");
        bekle(genis(w.denetimSag) <= 1, `${adim}: Anahtar ekle: denetimlerin sağ kenarı tek hizada değil`);
        bekle(w.altSag.length === 1 && w.denetimSag.every((x) => Math.abs(x - w.altSag[0]) <= 1), `${adim}: Anahtar ekle: alt düğme denetimlerin sağ kenarında bitmiyor`);
        await sayfa.keyboard.press("Escape");
        await sayfa.getByRole("dialog").waitFor({ state: "detached" });
        await git("#ayarlar?g=ofis");
        await sayfa.getByRole("button", { name: "Kişi ekle", exact: true }).first().click();
        await sayfa.getByRole("dialog", { name: "Kişi ekle" }).waitFor();
        await bitir();
        await pencereSinavi("Kişi ekle");
        const k = await kenarOlc(sayfa, ".cmd.pencere");
        bekle(genis(k.denetimSag) <= 1, `${adim}: Kişi ekle: denetimlerin sağ kenarı tek hizada değil`);
        bekle(k.altSag.length === 1 && k.denetimSag.every((x) => Math.abs(x - k.altSag[0]) <= 1), `${adim}: Kişi ekle: alt düğme denetimlerin sağ kenarında bitmiyor`);
        await sayfa.keyboard.press("Escape");
        await sayfa.getByRole("dialog").waitFor({ state: "detached" });
        // the Asistan page: greeting and the box, nothing sideways
        await git("#asistan");
        await sayfa.getByRole("heading", { level: 1 }).waitFor();
        const a = await kenarOlc(sayfa, ".as3-sayfa");
        bekle(a.sayfaTasma <= 1, `${adim}: Asistan yana kaydı (${a.sayfaTasma} px)`);
      }
      // one screen in the dark
      adim = "koyu 1440×900";
      await sayfa.setViewportSize({ width: 1440, height: 900 });
      await sayfa.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
      await git("#ayarlar?g=ben");
      const d = await kenarOlc(sayfa, ".ayar");
      bekle(d.sayfaTasma <= 1, "koyu: Ayarlar yana kaydı");
    } catch (x) {
      if (x instanceof Error && !x.message.startsWith("BEKLENEN OLMADI")) throw new Error(`${adim}: ${x.message.split("\n").slice(0, process.env.YOLCULUK_AYRINTI ? 6 : 1).join(" ")}`);
      throw x;
    }
    await baglam.close();
    return sorunlar;
  },
});

YOLCULUKLAR.push({
  ad: "2.21-A: Bugün, Dosyalar, dosya sayfası ve Müvekkiller: başlık, sekmeler, kartlar ve tablo sütunları tek sol kenarda, yana kayma yok (1440×900 ve 390×844, açık; Bugün koyu da)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,model,yonetici,kimlikli,gazete,oran&v=1");
    // the shell's case-law pulse asks the host; the static test server has no such route
    await sayfa.route("**/aktarici/ictihat/uyan", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    let adim = "";
    const bitir = async () => {
      await sayfa.waitForTimeout(300);
      await sayfa.evaluate(() => { for (const a of document.getAnimations()) { try { a.finish(); } catch { /* an endless one has no end */ } } });
      await sayfa.waitForTimeout(100);
    };
    const git = async (hash, bekleyen) => {
      await sayfa.evaluate((h) => { location.hash = h; }, hash);
      await sayfa.locator(bekleyen).first().waitFor();
      await bitir();
    };
    const sol = (secici) => sayfa.evaluate((q) => { const e = document.querySelector(q); return e ? Math.round(e.getBoundingClientRect().left * 100) / 100 : null; }, secici);
    const kartOlc = (kok) => sayfa.evaluate((k) => {
      const ana = document.querySelector(k) ?? document;
      const r = (x) => Math.round(x * 100) / 100;
      const gor = (liste) => [...liste].filter((e) => e.getBoundingClientRect().width > 0);
      const kartlar = gor(ana.querySelectorAll(".lk, .tablo-kap")).filter((e) => !e.parentElement?.closest(".lk, .tablo-kap"));
      return {
        kartSol: kartlar.map((e) => r(e.getBoundingClientRect().left)),
        baslikIc: gor(ana.querySelectorAll(".lk > .lk-h > .lk-t")).map((e) => r(e.getBoundingClientRect().left - e.closest(".lk").getBoundingClientRect().left)),
        // the last money column of each row (a ledger may carry two: amount, then balance)
        para: gor(ana.querySelectorAll("tr")).map((tr) => ((innerWidth < 600 ? tr.querySelector("td.muv-h-tutar") : null) ?? [...tr.querySelectorAll("td.sag, td.r")].at(-1))).filter(Boolean).map((e) => r(e.getBoundingClientRect().right)),
      };
    }, kok);
    const alt = (secici) => sayfa.evaluate((q) => { const e = document.querySelector(q); return e ? Math.round(e.getBoundingClientRect().bottom * 100) / 100 : null; }, secici);
    const ust = (secici) => sayfa.evaluate((q) => { const e = document.querySelector(q); return e ? Math.round(e.getBoundingClientRect().top * 100) / 100 : null; }, secici);
    try {
      await baglanVeKisi(sayfa);
      for (const [en, boy, tema] of [[1440, 900, "light"], [1440, 900, "dark"], [390, 844, "light"]]) {
        const e = `${en}×${boy} ${tema}`;
        adim = e;
        await sayfa.setViewportSize({ width: en, height: boy });
        await sayfa.evaluate((t) => { document.documentElement.dataset.theme = t; }, tema);
        const tek = (ne, l) => bekle(l.every((x) => x !== null) && genis(l) <= 1, `${e}: ${ne} tek sol kenarda değil: ${l.join(", ")}`);
        const tasma = async (ad) => { const o = await kenarOlc(sayfa, "main, .page, body"); bekle(o.sayfaTasma <= 1, `${e} ${ad}: sayfa yana kaydı (${o.sayfaTasma} px)`); return o; };

        // Bugün: the title, the flow card and the gündem line start on one edge; the flow and the attention list start on one top
        await git("#bugun", ".bugun .ak, .bugun .bg-bos-tum");
        tek("Bugün: başlık, akış ve gündem satırı", [await sol(".bugun .sayfa-basligi h1"), await sol(".bugun .ak"), await sol(".bugun .gd")]);
        if (en >= 1200 && (await sayfa.locator(".bugun .dk").count()) > 0) bekle(Math.abs((await ust(".bugun .ak")) - (await ust(".bugun .dk"))) <= 1, `${e}: Bugün: akış ile Dikkat bekleyenler aynı üstte değil`);
        await tasma("Bugün");
        for (const g of ["Hafta"]) {
          await sayfa.getByRole("radio", { name: g, exact: true }).click();
          await bitir();
          tek(`Bugün ${g}: başlık ve akış`, [await sol(".bugun .sayfa-basligi h1"), await sol(".bugun .ak")]);
          await tasma(`Bugün ${g}`);
        }
        await sayfa.getByRole("radio", { name: "Gün", exact: true }).click();
        if (tema === "dark") continue;

        // Dosyalar: title, tabs, tool line and table start on one edge; every table column starts on its own one value
        await git("#dosyalar", ".dl2 table");
        tek("Dosyalar: başlık, sekmeler, araç satırı ve tablo", [await sol(".dl2 .sayfa-basligi h1"), await sol(".dl2 .sekmeler"), await sol(".dl2 .lc"), await sol(".dl2 .tablo-kap")]);
        if (en >= 600) {
          const o = await kenarOlc(sayfa, ".dl2 .tablo-kap");
          bekle(o.hucreSol.length >= 5, `${e}: Dosyalar: sütunlar ölçülemedi (${o.hucreSol.length})`);
          o.hucreSol.forEach((k, i) => bekle(genis(k) <= 1, `${e}: Dosyalar: ${i + 1}. sütunun hücre başlangıcı tek değil: ${[...new Set(k)].join(", ")}`));
        }
        await tasma("Dosyalar");

        // the file page: header, tabs, stage line and the two cards on one edge; the two cards end on one bottom
        await git("#dosyalar?k=D-0001", ".dyh-baslik");
        tek("Dosya: başlık, sekmeler, aşama satırı ve kartlar", [await sol(".dyh-baslik"), await sol(".dosya-in .sekme-sar"), await sol(".dy-asama-yer"), await sol(".dy-ozet-izgara")]);
        if (en >= 1200) {
          // 2.21.1: the two cards start on one top and each is as tall as its content (they are not stretched to one bottom)
          const b = await sayfa.evaluate(() => [...document.querySelectorAll(".dy-ozet-izgara > .lk")].map((x) => Math.round(x.getBoundingClientRect().top * 100) / 100));
          bekle(b.length === 2 && genis(b) <= 1, `${e}: Dosya: iki kart aynı üstte başlamıyor: ${b.join(", ")}`);
        }
        await tasma("Dosya sayfası");
        for (const sekme of ["Belgeler", "İş", "Mali", "Geçmiş", "Bilgiler"]) {
          await sayfa.getByRole("tab", { name: new RegExp(`^${sekme}`) }).click();
          await bitir();
          tek(`Dosya ${sekme}: başlık ve sekmeler`, [await sol(".dyh-baslik"), await sol(".dosya-in .sekme-sar")]);
          await tasma(`Dosya ${sekme}`);
          // every card of the tab on the page's edge; the titles inside the cards one offset from their card; money right-aligned on one edge
          const k = await kartOlc(".dosya-in .tab-body");
          tek(`Dosya ${sekme}: kartlar ve sayfa`, [await sol(".dyh-baslik"), ...k.kartSol]);
          bekle(genis(k.baslikIc) <= 1, `${e}: Dosya ${sekme}: kart başlıkları kartın içinde tek hizada değil: ${[...new Set(k.baslikIc)].join(", ")}`);
          bekle(genis(k.para) <= 1, `${e}: Dosya ${sekme}: tutarlar tek sağ kenarda değil: ${[...new Set(k.para)].join(", ")}`);
          const o2 = await kenarOlc(sayfa, ".dosya-in .tab-body");
          bekle(genis(o2.etiketSol) <= 1, `${e}: Dosya ${sekme}: form etiketleri tek hizada değil`);
          bekle(genis(o2.denetimSol) <= 1, `${e}: Dosya ${sekme}: değerler tek hizada değil`);
          o2.hucreSol.forEach((c, i) => bekle(genis(c) <= 1, `${e}: Dosya ${sekme}: ${i + 1}. sütunun hücre başlangıcı tek değil`));
        }

        // Müvekkiller and the client page
        await git("#muvekkiller", ".dl2 table");
        tek("Müvekkiller: başlık, sekmeler, araç satırı ve tablo", [await sol(".dl2 .sayfa-basligi h1"), await sol(".dl2 .sekmeler"), await sol(".dl2 .lc"), await sol(".dl2 .tablo-kap")]);
        if (en >= 600) {
          const o = await kenarOlc(sayfa, ".dl2 .tablo-kap");
          bekle(o.hucreSol.length >= 5, `${e}: Müvekkiller: sütunlar ölçülemedi (${o.hucreSol.length})`);
          o.hucreSol.forEach((k, i) => bekle(genis(k) <= 1, `${e}: Müvekkiller: ${i + 1}. sütunun hücre başlangıcı tek değil: ${[...new Set(k)].join(", ")}`));
        }
        await tasma("Müvekkiller");
        await git("#dosyalar?m=M-0001", ".muv-page .dyh-baslik");
        tek("Müvekkil sayfası: başlık ve sekmeler", [await sol(".muv-page .dyh-baslik"), await sol(".muv-page .sekme-sar")]);
        await tasma("Müvekkil sayfası");
        for (const sekme of ["Genel", "Dosyalar", "İş", "Takvim", "Belgeler", "Mali", "Bilgiler"]) {
          const t = sayfa.getByRole("tab", { name: new RegExp(`^${sekme}`) });
          if ((await t.count()) === 0) continue;
          await t.click();
          await bitir();
          tek(`Müvekkil ${sekme}: başlık ve sekmeler`, [await sol(".muv-page .dyh-baslik"), await sol(".muv-page .sekme-sar")]);
          await tasma(`Müvekkil ${sekme}`);
          const k = await kartOlc(".muv-page .tab-body");
          if (sekme !== "Genel") tek(`Müvekkil ${sekme}: kartlar ve sayfa`, [await sol(".muv-page .dyh-baslik"), ...k.kartSol]);
          bekle(genis(k.baslikIc) <= 1, `${e}: Müvekkil ${sekme}: kart başlıkları kartın içinde tek hizada değil: ${[...new Set(k.baslikIc)].join(", ")}`);
          bekle(genis(k.para) <= 1, `${e}: Müvekkil ${sekme}: tutarlar tek sağ kenarda değil: ${[...new Set(k.para)].join(", ")}`);
          const o2 = await kenarOlc(sayfa, ".muv-page .tab-body");
          bekle(genis(o2.etiketSol) <= 1, `${e}: Müvekkil ${sekme}: form etiketleri tek hizada değil`);
          // each table of the tab apart (a ledger and an agreements table do not share columns)
          const tablolar = await sayfa.evaluate(() => [...document.querySelectorAll(".muv-page .tab-body table")].filter((t) => t.getBoundingClientRect().width > 0).map((t) => {
            const kol = [];
            for (const tr of t.querySelectorAll("tr:not(.tablo-grup):not(.muv-toplam)")) [...tr.children].forEach((c, i) => { if (c.colSpan === 1 && getComputedStyle(c).display !== "none") (kol[i] ??= []).push(Math.round(c.getBoundingClientRect().left * 100) / 100); });
            return kol;
          }));
          // on a phone a row is two lines (no columns): only the money edge above is measured
          if (en >= 600) tablolar.forEach((t, n) => t.forEach((c, i) => bekle(genis(c) <= 1, `${e}: Müvekkil ${sekme}: ${n + 1}. tablonun ${i + 1}. sütununun hücre başlangıcı tek değil`)));
        }

        // Takvim keeps its structure: only the foundations must not break it
        await git("#takvim", ".tk");
        await tasma("Takvim");
      }
    } catch (x) {
      if (x instanceof Error && !x.message.startsWith("BEKLENEN OLMADI")) throw new Error(`${adim}: ${x.message.split("\n")[0]}`);
      throw x;
    }
    await baglam.close();
    return sorunlar;
  },
});

YOLCULUKLAR.push({
  ad: "2.21-B: Mali, Hukuk (Hesapla, hesap sayfası, Resmî tablolar) ve Belgeler: sayfa başlığı, sekmeler, kartlar ve tablo sütunları tek sol kenarda, yana kayma ve taşma yok (1440×900 ve 390×844, açık; biri koyu)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,yonetici,kimlikli,gazete,oran");
    await sayfa.route("**/aktarici/ictihat/uyan", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    let adim = "";
    const bitir = async () => {
      await sayfa.waitForTimeout(350);
      await sayfa.evaluate(() => { for (const a of document.getAnimations()) { try { a.finish(); } catch { /* an endless one has no end */ } } });
      await sayfa.waitForTimeout(100);
    };
    const ekranlar = [
      ["#mali", ".mali-b", "Mali · Özet"],
      ["#mali?s=gelir", ".mali-hareket", "Mali · Gelir"],
      ["#hukuk?s=hesap", ".hk-katalog", "Hukuk · Hesapla"],
      ["#hukuk?s=hesap&modul=fazlamesai", ".hk-iki", "Hukuk · hesap sayfası"],
      ["#hukuk?s=resmi", ".rt-tablo", "Hukuk · Resmî tablolar"],
      ["#belgeler", ".bl-tablo", "Belgeler"],
    ];
    try {
      await baglanVeKisi(sayfa);
      for (const [en, boy] of [[1440, 900], [390, 844]]) {
        for (const [hash, kutu, ad] of ekranlar) {
          for (const tema of en === 1440 ? ["light", "dark"] : ["light"]) {
            const e = `${ad} ${en}×${boy} ${tema}`;
            adim = e;
            await sayfa.setViewportSize({ width: en, height: boy });
            await sayfa.evaluate((h) => { location.hash = h; }, hash);
            // the program's own theme (as the DS journey sets it), not the browser's media switch
            await sayfa.evaluate((t) => { document.documentElement.dataset.theme = t; }, tema);
            await sayfa.locator(kutu).first().waitFor();
            await bitir();
            const o = await sayfa.evaluate(([k, genis]) => {
              const d = (x) => Math.round(x * 100) / 100;
              const sol = (el) => (el ? d(el.getBoundingClientRect().left) : null);
              const sayfaKok = document.querySelector(".page");
              const baslik = sayfaKok?.querySelector(".sayfa-basligi-metin") ?? sayfaKok?.querySelector(".hk-ust-metin, .hk-ust");
              const sekme = sayfaKok?.querySelector(".sekme-sar");
              const kart = sayfaKok?.querySelector(k)?.closest(".card, .tablo-kap, .lk, .hk-iki") ?? sayfaKok?.querySelector(k);
              const taşan = [...document.querySelectorAll(".page *")].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.right > window.innerWidth + 1 && !x.closest(".tablo-kaydir, .sekmeler, [aria-hidden='true']"); }).slice(0, 3).map((x) => `${x.tagName}.${String(x.className).slice(0, 30)}`);
              // each column of each table of the page starts on one x (desktop): the rows' cells, group heading rows left out
              const kolonlar = [];
              if (genis) for (const t of document.querySelectorAll(".page table")) {
                const k2 = [];
                for (const tr of t.querySelectorAll("tr:not(.tablo-grup)")) [...tr.children].forEach((c, i) => { (k2[i] ??= []).push(d(c.getBoundingClientRect().left)); });
                kolonlar.push(...k2);
              }
              return { baslikSol: sol(baslik), sekmeSol: sol(sekme), kartSol: sol(kart), taşan, tasma: document.documentElement.scrollWidth - window.innerWidth, kolonlar };
            }, [kutu, en >= 900]);
            bekle(o.tasma <= 1, `${e}: sayfa yana kaydı (${o.tasma} px)`);
            bekle(o.taşan.length === 0, `${e}: ekranın sağından taşan öğe: ${o.taşan.join(", ")}`);
            if (en >= 900 && o.baslikSol !== null && o.sekmeSol !== null) {
              bekle(Math.abs(o.baslikSol - o.sekmeSol) <= 1, `${e}: sayfa başlığı (${o.baslikSol}) ile sekmeler (${o.sekmeSol}) aynı sol kenarda değil`);
              bekle(o.kartSol === null || Math.abs(o.baslikSol - o.kartSol) <= 1, `${e}: sayfa başlığı (${o.baslikSol}) ile ilk kart/tablo (${o.kartSol}) aynı sol kenarda değil`);
            }
            for (const [i, k] of o.kolonlar.entries()) bekle(genis(k) <= 1, `${e}: ${i + 1}. sütunun hücreleri tek sol kenarda değil: ${[...new Set(k)].join(", ")}`);
          }
        }
      }
    } catch (x) {
      if (x instanceof Error && !x.message.startsWith("BEKLENEN OLMADI")) throw new Error(`${adim}: ${x.message.split("\n")[0]}`);
      throw x;
    }
    await baglam.close();
    return sorunlar;
  },
});

YOLCULUKLAR.push({
  ad: "2.21-SON: onay, seçici, tarih ve saat, toplu ve ayar pencereleri (bir dolu düğme, kenarlar tek hizada, ekrana sığar), her ana sayfada en çok bir dolu düğme, tarihte ISO yok",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,model,yonetici,kimlikli,gazete,oran&v=1");
    await sayfa.route("**/aktarici/ictihat/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: r.request().url().endsWith("/makine") ? '{"durum":"kapali"}' : '{"kaynaklar":[]}' }));
    let adim = "";
    const bitir = async () => {
      await sayfa.waitForTimeout(250);
      await sayfa.evaluate(() => { for (const a of document.getAnimations()) { try { a.finish(); } catch { /* an endless one has no end */ } } });
      await sayfa.waitForTimeout(100);
    };
    const git = async (hash) => { await sayfa.evaluate((h) => { location.hash = h; }, hash); await bitir(); };
    /** The open window: exactly one filled button, inside the viewport, no sideways page. */
    const pencereSinavi = async (ne) => {
      const o = await sayfa.evaluate(() => {
        const p = [...document.querySelectorAll(".cmd.pencere")].at(-1);
        if (!p) return null;
        const r = p.getBoundingClientRect();
        return { dolu: p.querySelectorAll(".btn.primary, .btn.danger.dolu").length, sol: r.left, ust: r.top, sag: r.right, alt: r.bottom, en: window.innerWidth, boy: window.innerHeight, tasma: document.documentElement.scrollWidth - window.innerWidth };
      });
      bekle(o !== null, `${adim} ${ne}: pencere yok`);
      bekle(o.dolu <= 1, `${adim} ${ne}: ${o.dolu} dolu düğme`);
      bekle(o.sol >= -1 && o.ust >= -1 && o.sag <= o.en + 1 && o.alt <= o.boy + 1, `${adim} ${ne}: pencere ekrana sığmıyor (${Math.round(o.sol)},${Math.round(o.ust)},${Math.round(o.sag)},${Math.round(o.alt)} / ${o.en}×${o.boy})`);
      bekle(o.tasma <= 1, `${adim} ${ne}: sayfa yana kaydı (${o.tasma} px)`);
      return o;
    };
    /** A form window's edges: labels on one left, controls on one left and one right, the footer button ends on the controls' right edge. */
    const formKenari = async (ne) => {
      const w = await kenarOlc(sayfa, ".cmd.pencere");
      if (w.etiketSol.length > 0 && sayfa.viewportSize().width >= 600) {
        bekle(genis(w.etiketSol) <= 1, `${adim} ${ne}: etiketlerin sol kenarı tek hizada değil`);
        bekle(genis(w.denetimSol) <= 1, `${adim} ${ne}: denetimlerin sol kenarı tek hizada değil`);
        bekle(genis(w.denetimSag) <= 1, `${adim} ${ne}: denetimlerin sağ kenarı tek hizada değil`);
        if (w.altSag.length === 1) bekle(w.denetimSag.every((x) => Math.abs(x - w.altSag[0]) <= 1), `${adim} ${ne}: alt düğme denetimlerin sağ kenarında bitmiyor (alt ${w.altSag}, denetim ${w.denetimSag})`);
      }
    };
    const kapatPencere = async () => {
      await sayfa.keyboard.press("Escape");
      await sayfa.waitForTimeout(150);
      if ((await sayfa.locator(".cmd.pencere").count()) > 0) await sayfa.keyboard.press("Escape");
      await sayfa.locator(".cmd.pencere").first().waitFor({ state: "detached" });
    };
    try {
      await baglanVeKisi(sayfa);
      // every main page: at most one filled button outside windows (the shell's Yeni), no ISO date in the text
      adim = "ana sayfalar 1440×900";
      await sayfa.setViewportSize({ width: 1440, height: 900 });
      for (const hash of ["#bugun", "#dosyalar", "#muvekkiller", "#takvim", "#belgeler", "#mali", "#mali?s=anlasma", "#hukuk", "#asistan", "#dosyalar?k=D-0001"]) {
        await git(hash);
        const dolu = await sayfa.evaluate(() => [...document.querySelectorAll(".btn.primary, .btn.danger.dolu")].filter((b) => !b.closest(".cmd.pencere") && b.getClientRects().length > 0).map((b) => (b.textContent ?? "").trim()));
        bekle(dolu.length <= 1, `${hash}: ${dolu.length} dolu düğme görünüyor (${dolu.join(" | ")})`);
        const iso = await sayfa.evaluate(() => (document.body.innerText.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? []).slice(0, 3));
        bekle(iso.length === 0, `${hash}: ISO tarih görünüyor (${iso.join(", ")})`);
      }
      // the side menu's Bugün count is the page's own number
      await git("#bugun");
      const yan = await sayfa.evaluate(() => { const m = /^(\d+) dikkat bekleyen/.exec(document.querySelector('.nav-sayi[aria-label$="dikkat bekleyen"]')?.getAttribute("aria-label") ?? ""); return m ? Number(m[1]) : 0; });
      const sayfaSayi = await sayfa.evaluate(() => { const h = [...document.querySelectorAll("h2, h3")].find((e) => /Dikkat bekleyenler/.test(e.textContent ?? "")); const m = /(\d+)/.exec((h?.parentElement?.textContent ?? "").replace(/Dikkat bekleyenler/, "")); return m ? Number(m[1]) : 0; });
      bekle(yan === sayfaSayi, `Bugün sayısı yanda ${yan}, sayfada ${sayfaSayi}: aynı olmalı`);
      for (const [en, boy] of [[1280, 720], [1000, 560], [390, 844]]) {
        adim = `${en}×${boy}`;
        await sayfa.setViewportSize({ width: en, height: boy });
        // Dosyayı kapat
        await git("#dosyalar?k=D-0001");
        await sayfa.getByRole("button", { name: "İşlemler" }).first().click();
        await sayfa.getByRole("menuitem", { name: "Dosyayı kapat", exact: true }).click();
        await sayfa.getByRole("dialog", { name: "Dosyayı kapat" }).waitFor();
        await bitir();
        await pencereSinavi("Dosyayı kapat");
        bekle((await sayfa.locator(".cmd.pencere .onay-konu").count()) === 1, `${adim}: Dosyayı kapat: dosya adı ve kutusu yok`);
        bekle((await sayfa.locator(".cmd.pencere .kapanir-kalir .kapanir").count()) === 1 && (await sayfa.locator(".cmd.pencere .kapanir-kalir .kalir").count()) === 1, `${adim}: Dosyayı kapat: Kapanır / Kalır kutuları yok`);
        bekle((await sayfa.locator(".cmd.pencere .btn.danger.dolu").count()) === 1, `${adim}: Dosyayı kapat: tek kırmızı dolu düğme yok`);
        await formKenari("Dosyayı kapat");
        await kapatPencere();
        // Yeni › Duruşma: the file picker with kind tiles, the date field with its calendar, the clock field
        await git("#bugun");
        await (en < 600 ? sayfa.locator(".fab") : sayfa.getByRole("button", { name: "Yeni", exact: true }).first()).click();
        await sayfa.getByRole("menu", { name: "Yeni" }).getByRole("menuitem", { name: "Duruşma", exact: true }).click();
        await sayfa.getByRole("dialog", { name: "Yeni" }).waitFor();
        await bitir();
        const dosyaAlani = sayfa.locator(".cmd.pencere input[role=combobox]").first();
        bekle((await dosyaAlani.count()) === 1, `${adim}: dosya seçici yok`);
        await dosyaAlani.fill("a");
        await sayfa.locator(".cmd.pencere [role=option]").first().waitFor();
        bekle((await sayfa.locator(".cmd.pencere [role=option] .kutucuk, .cmd.pencere [role=option] .bas-harfler").count()) > 0, `${adim}: seçici satırlarında tür kutusu / baş harf yok`);
        await dosyaAlani.fill("");
        bekle((await sayfa.locator(".cmd.pencere .saat-simge").count()) >= 1, `${adim}: saat alanında simge yok`);
        // by keyboard: WebKit at 1000×560 never finishes its own scroll-into-view of the small icon inside the short window
        await sayfa.getByRole("button", { name: "Takvimden seç" }).first().focus();
        await sayfa.keyboard.press("Enter");
        await sayfa.locator(".tarih-pencere").waitFor();
        await bitir();
        bekle((await sayfa.locator(".tarih-pencere .tarih-gun.bugun, .tarih-pencere .tarih-gun.secili").count()) >= 1, `${adim}: takvimde bugün işaretli değil`);
        bekle((await sayfa.locator(".tarih-pencere [aria-label=\"Önceki ay\"]").count()) === 1 && (await sayfa.locator(".tarih-pencere [aria-label=\"Sonraki ay\"]").count()) === 1, `${adim}: takvimde ay okları yok`);
        await pencereSinavi("Yeni duruşma");
        await kapatPencere();
        // the bulk list of the rate proposals
        await sayfa.evaluate(() => window.dispatchEvent(new Event("kcd:oranKarariAc")));
        await sayfa.getByRole("dialog", { name: "Resmî oran önerileri" }).waitFor();
        await bitir();
        await sayfa.getByRole("button", { name: /^Hepsini kaydet \(/ }).first().click();
        await sayfa.locator(".toplu-liste").waitFor();
        await bitir();
        await pencereSinavi("Hepsini kaydet");
        bekle((await sayfa.locator(".cmd.pencere .toplu-satir").count()) >= 1, `${adim}: toplu listede satır yok`);
        const sag = await sayfa.evaluate(() => [...document.querySelectorAll(".cmd.pencere .toplu-deger")].map((e) => Math.round(e.getBoundingClientRect().right)));
        bekle(genis(sag) <= 1, `${adim}: toplu listede değerlerin sağ kenarı tek hizada değil`);
        bekle((await sayfa.locator(".cmd.pencere .pencere-a .btn").last().textContent() ?? "").match(/\d/) !== null, `${adim}: toplu pencerenin düğmesi sayıyı söylemiyor`);
        await kapatPencere();
        // settings windows
        await git("#ayarlar?g=veri");
        await sayfa.getByText("Gelişmiş", { exact: true }).first().click();
        for (const [satir, pencere] of [["Bakım anahtarı", "Bakım anahtarı"], ["Temiz başlangıç", "Temiz başlangıç"]]) {
          const dugme = sayfa.getByText(satir, { exact: true }).first();
          if ((await dugme.count()) === 0) continue;
          await dugme.click();
          await sayfa.getByRole("dialog", { name: pencere }).waitFor();
          await bitir();
          await pencereSinavi(pencere);
          await formKenari(pencere);
          await kapatPencere();
        }
        await git("#ayarlar?g=asistan");
        const anahtarYenile = sayfa.getByRole("button", { name: /Anahtarı yenile|Anahtar menüsü|Diğer işlemler/ });
        if ((await anahtarYenile.count()) > 0) {
          await anahtarYenile.first().click();
          const yenile = sayfa.getByRole("menuitem", { name: "Anahtarı yenile" });
          if ((await yenile.count()) > 0) {
            await yenile.first().click();
            await sayfa.getByRole("dialog", { name: "Anahtarı yenile" }).waitFor();
            await bitir();
            await pencereSinavi("Anahtarı yenile");
            await formKenari("Anahtarı yenile");
            await kapatPencere();
          } else await sayfa.keyboard.press("Escape");
        }
      }
      // the calculator: a table-fed value and "Değiştir" end on the controls' right edge; helper links start at the control's left
      adim = "hesap 1440×900";
      await sayfa.setViewportSize({ width: 1440, height: 900 });
      await git("#hukuk?s=hesap&modul=kidem");
      await sayfa.locator(".hg-tablodan").first().waitFor();
      const hs = await sayfa.evaluate(() => {
        const t = document.querySelector(".hg-tablodan");
        const d = [...document.querySelectorAll(".fk-c > .input, .fk-c > .para-alani, .fk-c > .tarih-alani, .fk-c > .hk-gun")][0];
        const l = document.querySelector(".fk-c > .btn.link:not([aria-label])");
        return { tabloSag: t?.getBoundingClientRect().right ?? 0, tabloIc: t?.lastElementChild?.getBoundingClientRect().right ?? 0, denetimSag: d?.getBoundingClientRect().right ?? 0, linkSol: l?.getBoundingClientRect().left ?? 0, denetimSol: d?.getBoundingClientRect().left ?? 0 };
      });
      bekle(Math.abs(hs.tabloIc - hs.denetimSag) <= 1, `hesap: tablodan okunan değer ve Değiştir denetimin sağ kenarında bitmiyor (${hs.tabloIc} / ${hs.denetimSag})`);
      if (hs.linkSol) bekle(Math.abs(hs.linkSol - hs.denetimSol) <= 1, `hesap: yardımcı bağlantı denetimin sol kenarında başlamıyor (${hs.linkSol} / ${hs.denetimSol})`);
      // the file page with the panel open: the top line ends left of the panel (1440 and 1280, also widened)
      for (const en of [1440, 1280]) {
        adim = `dosya paneli ${en}`;
        await sayfa.setViewportSize({ width: en, height: 900 });
        await git("#dosyalar?k=D-0001");
        const sonuc = await sayfa.evaluate(() => {
          const y = document.querySelector(".yeni-dugme");
          const p = document.querySelector(".yan-panel");
          if (!y || !p || y.getClientRects().length === 0) return null;
          return { yeniSag: y.getBoundingClientRect().right, panelSol: p.getBoundingClientRect().left };
        });
        if (sonuc) bekle(sonuc.yeniSag <= sonuc.panelSol + 1, `${adim}: Yeni düğmesi panelin üstüne biniyor (${Math.round(sonuc.yeniSag)} > ${Math.round(sonuc.panelSol)})`);
      }
    } catch (x) {
      if (x instanceof Error && !x.message.startsWith("BEKLENEN OLMADI")) throw new Error(`${adim}: ${x.message.split("\n").slice(0, process.env.YOLCULUK_AYRINTI ? 8 : 1).join(" ")}`);
      throw x;
    }
    await baglam.close();
    return sorunlar;
  },
});

/**
 * 2.21.1 sweep: what the page shows right now, measured. Returns the failures as text lines (empty = clean):
 * two visible buttons whose boxes overlap; a header row whose buttons differ in height or centre line (> 1 px); more than one
 * filled button outside open windows; two visible buttons on one screen with the same label.
 */
function dugmeOlcusu() {
  const gorunur = (e) => {
    if (e.closest("[hidden], [inert]")) return false;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || e.getClientRects().length === 0) return false;
    if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) return false;
    for (let a = e; a; a = a.parentElement) {
      const st = getComputedStyle(a);
      if (st.visibility === "hidden" || st.display === "none" || Number(st.opacity) === 0) return false;
    }
    return true;
  };
  const ad = (e) => (e.getAttribute("aria-label") || e.textContent || e.getAttribute("title") || "").replace(/\s+/g, " ").trim() || `<${e.tagName.toLowerCase()}.${[...e.classList].join(".")}>`;
  // an open window (a sheet) is the only thing that can be pressed: what lies under it is not looked at
  const pencere = [...document.querySelectorAll('[aria-modal="true"], .cmd.pencere')].filter(gorunur).at(-1);
  const tum = [...document.querySelectorAll('button, a.btn, [role="button"], select')].filter((e) => gorunur(e) && (!pencere || pencere.contains(e)));
  const dugmeler = tum.filter((e) => e.tagName !== "SELECT");
  const alt = document.querySelector(".tabbar");
  const altUst = alt && alt.getClientRects().length > 0 ? alt.getBoundingClientRect().top : Infinity;
  // what of a box is on show: a page button under the phone's fixed tab bar is not (it scrolls under it)
  const kutu = (e) => {
    const r = e.getBoundingClientRect();
    const sayfadaMi = e.closest(".view") !== null;
    const bottom = sayfadaMi ? Math.min(r.bottom, altUst) : r.bottom;
    return { left: r.left, right: r.right, top: r.top, bottom, width: r.width, height: r.height, gorunen: Math.max(0, bottom - r.top) };
  };
  const hatalar = [];
  // 1. overlap (a box inside another one is a part of it, not a second button)
  for (let i = 0; i < tum.length; i++) {
    for (let j = i + 1; j < tum.length; j++) {
      const a = tum[i], b = tum[j];
      if (a.contains(b) || b.contains(a)) continue;
      const x = kutu(a), y = kutu(b);
      if (x.gorunen < 2 || y.gorunen < 2) continue;
      const en = Math.min(x.right, y.right) - Math.max(x.left, y.left);
      const boy = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
      if (en > 1 && boy > 1) hatalar.push(`üst üste: "${ad(a)}" ve "${ad(b)}"`);
    }
  }
  // 2. header rows: one height, one centre line
  for (const satir of document.querySelectorAll(".sayfa-basligi-eylem, .dyh-araclar, .yan-kafa-eylem, .as-ust")) {
    // a segmented control or the day strip is one control: it is measured as a whole
    const birim = (e) => e.closest(".seg, .segment, .bg-serit-gun") ?? e;
    const cocuklar = [...new Set([...satir.querySelectorAll('button, a.btn, select')].filter((e) => gorunur(e) && !e.closest(".pop")).map(birim))];
    if (cocuklar.length < 2) continue;
    // a row that has to wrap is read line by line; on one line: one height, one centre line, an icon-only button is square
    const orta = (e) => { const k = e.getBoundingClientRect(); return k.top + k.height / 2; };
    const satirlar = [];
    for (const e of [...cocuklar].sort((p, q) => orta(p) - orta(q))) {
      const son = satirlar.at(-1);
      if (son && Math.abs(orta(e) - orta(son[0])) < e.getBoundingClientRect().height / 2) son.push(e);
      else satirlar.push([e]);
    }
    // a label that does not fit, or a button pushed over the window's edge
    for (const k of cocuklar) {
      if (k.scrollWidth > k.clientWidth + 1 && k.clientWidth > 0 && k.tagName !== "SELECT") hatalar.push(`yazı kesiliyor: "${ad(k)}" (${k.scrollWidth} > ${k.clientWidth})`);
      if (k.getBoundingClientRect().right > window.innerWidth + 1 || k.getBoundingClientRect().left < -1) hatalar.push(`pencereden taşıyor: "${ad(k)}"`);
    }
    for (const l of satirlar) {
      const h0 = l[0].getBoundingClientRect().height;
      for (const k of l.slice(1)) {
        const hk = k.getBoundingClientRect().height;
        // the day strip of Bugün is a weekday initial above a 30 px circle: taller than a button by design, measured on its centre line only
        const serit = (e) => e.classList.contains("bg-serit-gun");
        if (!serit(k) && !serit(l[0]) && Math.abs(hk - h0) > 1) hatalar.push(`satır boyu: "${ad(l[0])}" ${h0.toFixed(1)} px, "${ad(k)}" ${hk.toFixed(1)} px`);
        else if (Math.abs(orta(k) - orta(l[0])) > 1) hatalar.push(`satır orta çizgisi: "${ad(l[0])}" ve "${ad(k)}" (${Math.abs(orta(k) - orta(l[0])).toFixed(1)} px fark)`);
      }
      for (const k of l) {
        const r = k.getBoundingClientRect();
        if (k.classList.contains("icon") && !k.textContent.trim() && Math.abs(r.width - r.height) > 1) hatalar.push(`simge düğmesi kare değil: "${ad(k)}" ${r.width.toFixed(1)}×${r.height.toFixed(1)}`);
      }
    }
  }
  // 3. one filled button outside open windows
  const dolu = dugmeler.filter((e) => (e.matches(".btn.primary, .btn.danger.dolu, .fab")) && !e.closest(".cmd.pencere, [role='dialog']:not(.yan-sayfa)"));
  if (dolu.length > 1) hatalar.push(`${dolu.length} dolu düğme: ${dolu.map((e) => `"${ad(e)}"`).join(", ")}`);
  // 4. the same label twice (the rows of a list or table repeat their own actions, so those are not compared)
  const sayim = new Map();
  for (const e of dugmeler) {
    if (e.closest("table, ul, ol, [role=list], [role=listitem], [role=row], [role=tablist], [role=grid], .pop, .menu")) continue;
    // an action that repeats once per row of a card (same structure as its sibling) is the row's own
    let tekrar = false;
    for (let a = e.parentElement, n = 0; a && n < 5 && !tekrar; a = a.parentElement, n++) {
      const kardes = [...(a.parentElement?.children ?? [])].filter((k) => k !== a && k.tagName === a.tagName && k.className === a.className && a.className !== "");
      tekrar = kardes.length > 0;
    }
    if (tekrar) continue;
    const t = ad(e);
    sayim.set(t, [...(sayim.get(t) ?? []), e]);
  }
  for (const [t, l] of sayim) if (l.length > 1) hatalar.push(`aynı ad iki düğmede: "${t}" (${l.length})`);
  return hatalar;
}

YOLCULUKLAR.push({
  ad: "2.21.1-dugme: her ana sayfa ve sekme, panel kapalı ve açık, 1440×900, 1280×720, 390×844 (düğmeler üst üste binmez, satırlar tek boyda ve tek orta çizgide, en çok bir dolu düğme, aynı adlı iki düğme yok)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,model,yonetici,kimlikli,gazete,oran&v=1");
    await sayfa.route("**/aktarici/ictihat/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: r.request().url().endsWith("/makine") ? '{"durum":"kapali"}' : '{"kaynaklar":[]}' }));
    const sessiz = async () => {
      await sayfa.waitForTimeout(250);
      await sayfa.evaluate(() => { for (const a of document.getAnimations()) { try { a.finish(); } catch { /* an endless one has no end */ } } });
      await sayfa.waitForTimeout(80);
    };
    const git = async (hash) => { await sayfa.evaluate((h) => { location.hash = h; }, hash); await sessiz(); };
    const hatalar = [];
    let bakilan = 0;
    const bak = async (ne) => {
      bakilan++;
      const l = await sayfa.evaluate(dugmeOlcusu);
      for (const h of new Set(l)) { hatalar.push(`${ne}: ${h}`); console.error(`    ✗ ${ne}: ${h}`); }
    };
    /** Looks at the page, then at each tab of its first tab list (the tab is clicked, so the page shows that tab's own header). */
    const sayfaVeSekmeler = async (hash, ne, sekmeAdlari = null) => {
      await git(hash);
      await bak(ne);
      // an open side sheet (narrow window) covers the tabs: the sheet itself is what is looked at
      if ((await sayfa.locator(".yan-sayfa").count()) > 0) return;
      const adlar = sekmeAdlari ?? (await sayfa.evaluate(() => [...(document.querySelector(".view [role=tablist]")?.querySelectorAll("[role=tab]") ?? [])].map((t) => (t.textContent ?? "").trim())));
      for (const t of adlar) {
        const sekme = sayfa.locator(".view [role=tablist]").first().getByRole("tab").filter({ hasText: t }).first();
        if ((await sekme.count()) === 0 || !(await sekme.isVisible())) continue;
        await sekme.click();
        await sessiz();
        await bak(`${ne} › ${t}`);
      }
    };
    try {
      await baglanVeKisi(sayfa);
      for (const [en, boy] of [[1440, 900], [1280, 720], [390, 844]]) {
        await sayfa.setViewportSize({ width: en, height: boy });
        const g = `${en}×${boy}`;
        for (const [hash, ad] of [["#bugun", "Bugün"], ["#dosyalar", "Dosyalar"], ["#muvekkiller", "Müvekkiller"], ["#takvim", "Takvim"], ["#belgeler", "Belgeler"], ["#mali", "Mali"], ["#hukuk", "Hukuk"], ["#asistan", "Asistan"], ["#ayarlar", "Ayarlar"]]) {
          await sayfaVeSekmeler(hash, `${g} ${ad}`);
        }
        // 2.22.1: an open conversation of the Asistan page has its header ("‹ Asistan", "Yeni konuşma"); measured like every header row
        await git("#asistan");
        await sayfa.locator("#as-in").fill("Bugünkü asgari ücret nedir, internette ara");
        // 2.22.3: the web is searched only with the switch on
        await sayfa.getByRole("button", { name: "Web’de ara" }).click();
        await sayfa.getByRole("button", { name: "Gönder" }).click();
        await sayfa.locator(".as-ust").waitFor();
        await sayfa.getByText("Web'de arandı").waitFor();
        await sessiz();
        await bak(`${g} Asistan (konuşma açık)`);
        bekle((await sayfa.locator('.as-ust button[aria-label="Yeni konuşma"]').count()) === 1 && (await sayfa.locator(".as-ust .as-geri").innerText()) === "‹ Asistan", `${g} Asistan: başlıkta "‹ Asistan" ve "Yeni konuşma" olmalı`);
        bekle((await sayfa.locator('.as2-web a[target="_blank"]').count()) >= 1, `${g} Asistan: Web'de arandı kaynakları yeni sekmede açılan bağlantılar olmalı`);
        await sayfa.locator(".as-ust .as-geri").click();
        await sessiz();
        bekle((await sayfa.locator(".as-ust").count()) === 0 && (await sayfa.getByRole("region", { name: "Son konuşmalar" }).count()) === 1, `${g} Asistan: "‹ Asistan" başlangıç ekranına ve "Son konuşmalar" listesine dönmeli`);
        await bak(`${g} Asistan (başlangıç)`);
        // the client page and the file page: every tab; the file page with the Asistan panel closed and open
        await sayfaVeSekmeler("#dosyalar?m=M-0001", `${g} Müvekkil sayfası`);
        // one conversation in the file's Asistan, so that after the file is opened again "Geçmiş" has something to list
        if (en === 1440) {
          await git("#dosyalar?k=D-0001");
          if ((await sayfa.locator(".yan-panel:not(.kapali), .yan-sayfa").count()) === 0) { await sayfa.locator("button.yan-dugme").first().click(); await sessiz(); }
          await sayfa.locator("#as-in").fill("Kira alacağı için hangi süre geçerli");
          await sayfa.getByRole("button", { name: "Gönder" }).click();
          await sayfa.locator(".yan-panel .ag-msgs .card-b").waitFor();
          await sayfa.waitForTimeout(1800);
          await git("#bugun");
        }
        for (const panel of ["kapalı", "açık", "geniş"]) {
          await git("#dosyalar?k=D-0001");
          const acik = await sayfa.evaluate(() => !!document.querySelector(".yan-panel:not(.kapali), .yan-sayfa"));
          if (panel === "kapalı" && acik) {
            await sayfa.locator(".yan-kapat, .yan-sayfa .sheet-h > .btn:last-child").first().click();
            await sessiz();
          } else if (panel !== "kapalı" && !acik) {
            await sayfa.locator("button.yan-dugme").first().click();
            await sessiz();
          }
          if (panel === "geniş" && (await sayfa.locator(".yan-genislet").count()) > 0) { await sayfa.locator(".yan-genislet").click(); await sessiz(); }
          if (en >= 1280 && panel !== "kapalı") {
            bekle((await sayfa.locator('.yan-kafa-eylem button[aria-label="Geçmiş"]').count()) === 1, `${g} panel ${panel}: Geçmiş düğmesi panel başlığında yok`);
            const yeniSira = await sayfa.evaluate(() => { const b = [...document.querySelectorAll(".yan-kafa-eylem button")].map((x) => x.getAttribute("aria-label") || ""); return [b.indexOf("Yeni konuşma"), b.indexOf("Geçmiş")]; });
            bekle(yeniSira[0] >= 0 && yeniSira[0] < yeniSira[1], `${g} panel ${panel}: "Yeni konuşma" simgesi "Geçmiş"ten önce, panel başlığında olmalı`);
            bekle((await sayfa.locator(".ag-selam").count()) === 1, `${g} panel ${panel}: dosya yeniden açılınca panel boş selamlama göstermeli`);
          }
          await sayfaVeSekmeler(sayfa.url().slice(sayfa.url().indexOf("#")), `${g} Dosya sayfası (panel ${panel})`);
        }
      }
    } catch (x) {
      if (x instanceof Error && !x.message.startsWith("BEKLENEN OLMADI")) throw new Error(`${x.message.split("\n").slice(0, 8).join(" ")}`);
      throw x;
    }
    await baglam.close();
    console.log(`    2.21.1-dugme: ${bakilan} ekran bakıldı, ${hatalar.length} hata`);
    if (hatalar.length > 0) throw new Error(`${hatalar.length} düğme hatası (ilki: ${hatalar[0]})`);
    return sorunlar;
  },
});

/**
 * 2.21.1-hiza: for every card on the page (a `.lk`, `.card`, `.rk` or any other white rounded box) measures the left x of its heading,
 * of the first visible thing in each row, of each separator, and the right x of value cells (a row's end). One left value per card
 * (1 px), one right value per card. Returns one line per broken card.
 */
export async function hizaOlc(sayfa) {
  return sayfa.evaluate(() => {
    const d = (x) => Math.round(x * 100) / 100;
    const gor = (e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== "hidden" && c.display !== "none"; };
    const DISI = "button, a, input, select, textarea, label, .btn, .rozet, .kapsul, .kutucuk, .rk-kutu, .muv-kart, .avt, table, tr, td, th, li, summary";
    const adaylar = [...document.querySelectorAll("main *, .pencere")].filter((e) => {
      if (e.matches(DISI) && !e.matches(".tablo-kap")) return false;
      const r = e.getBoundingClientRect();
      if (r.width < 180 || r.height < 36) return false;
      const c = getComputedStyle(e);
      if (!(parseFloat(c.borderTopLeftRadius) >= 8)) return false;
      const zemin = c.backgroundColor !== "rgba(0, 0, 0, 0)" && c.backgroundColor !== "transparent";
      return zemin && (c.boxShadow !== "none" || parseFloat(c.borderTopWidth) > 0) && gor(e);
    });
    const kartlar = adaylar.filter((e) => !adaylar.some((o) => o !== e && o.contains(e)));
    const ilk = (satir) => {
      for (const e of satir.querySelectorAll("*")) {
        if (e.matches(".ls-ana, .kr-ana, .ls-orta") || !gor(e)) continue;
        const kendi = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (e.children.length === 0 || kendi || e.matches(".kutucuk, .avt, .bas-harfler, .ls-cubuk, .btn, .input, .select, .rozet, .kapsul, input, button, svg")) return e.getBoundingClientRect().left;
      }
      return null;
    };
    const sorunlar = [];
    for (const k of kartlar) {
      const kr = k.getBoundingClientRect();
      const baslik = [...k.querySelectorAll(".lk-t, .rk-t, .card-t, h2, h3, h4")].find((h) => gor(h) && h.getBoundingClientRect().top - kr.top < 70);
      const ad = (baslik?.textContent ?? [...k.classList].join(".")).trim().slice(0, 40);
      const aralik = (l) => (l.length ? Math.max(...l.map((x) => x[1])) - Math.min(...l.map((x) => x[1])) : 0);
      const dizi = (l) => [...new Set(l.map((x) => x[1]))].join(",");
      const sol = []; const sag = []; const metin = [];
      if (baslik) sol.push(["başlık", d(baslik.getBoundingClientRect().left + parseFloat(getComputedStyle(baslik).paddingLeft))]);
      const satirlar = [...k.querySelectorAll(".ls, .fk-s, .form-alani, .kv > dt, .dy-bel-satir, .dd-kart, tbody tr:not(.tablo-grup), .dy-sira-satir, .dy-son li")].filter((e) => gor(e) && !e.parentElement?.closest(".ls, .fk-s, .form-alani, .dy-bel-satir, .dd-kart, tbody tr, .dy-sira-satir"));
      for (const r of satirlar) {
        const tr = r.matches("tr");
        const sat = tr ? [...r.children].find(gor) : r;
        const x = tr ? sat.getBoundingClientRect().left + parseFloat(getComputedStyle(sat).paddingLeft) : ilk(r);
        if (x !== null) sol.push(["satır", d(x)]);
        if (!tr) {
          const rr = r.getBoundingClientRect();
          const on = getComputedStyle(r, "::before");
          if (on.content !== "none" && on.position === "absolute" && parseFloat(on.height) <= 2) sol.push(["ayraç", d(rr.left + parseFloat(on.left))]);
          else { const c = getComputedStyle(r); if (parseFloat(c.borderTopWidth) > 0 || parseFloat(c.borderBottomWidth) > 0) sol.push(["ayraç", d(rr.left)]); }
          // a child line under the row (its own buttons, a note) starts where the row's title starts
          const alt = r.querySelector(":scope > .ls-ek > *, :scope > .ls-e > *");
          const bas = r.querySelector(".ls-t");
          if (alt && bas && gor(alt) && gor(bas) && alt.getBoundingClientRect().top > bas.getBoundingClientRect().bottom - 2) metin.push(["başlık", d(bas.getBoundingClientRect().left)], ["alt satır", d(alt.getBoundingClientRect().left)]);
          const e = r.querySelector(":scope > .ls-e");
          const v = e && gor(e) ? e : r.querySelector(".ls-sag");
          if (v && gor(v)) sag.push(["değer", d(v.getBoundingClientRect().right)]);
        }
        if (tr) { const h = (innerWidth < 600 ? r.querySelector("td.muv-h-tutar") : null) ?? [...r.querySelectorAll("td.sag, td.r")].filter(gor).at(-1); if (h) sag.push(["değer", d(h.getBoundingClientRect().right - parseFloat(getComputedStyle(h).paddingRight))]); }
      }
      for (const dd of k.querySelectorAll(".kv > dd.num, .form-denetim > *")) if (gor(dd) && !dd.matches(".input, .select, .para-alani, .tarih-alani, .tarih-sira, .hk-gun, textarea, .aramali, .anahtar, .btn, .form-yardim") && !dd.closest(".form-alani")?.querySelector("input, select, textarea") && dd.textContent.trim()) { const aralik = document.createRange(); aralik.selectNodeContents(dd); sag.push(["değer", d(aralik.getBoundingClientRect().right)]); }
      // a card is only as tall as its content: nothing but padding under the last thing in it (no stretched, empty bottoms)
      let icerikAlt = kr.top;
      for (const e of k.querySelectorAll("*")) if (gor(e) && getComputedStyle(e).position !== "absolute") icerikAlt = Math.max(icerikAlt, e.getBoundingClientRect().bottom);
      const bosAlt = kr.bottom - icerikAlt;
      if (bosAlt > 40 && !k.matches(".pencere, .tablo-kap, .tkv-hafta, .tkv-ay")) sorunlar.push(`«${ad}» altında ${d(bosAlt)} px boşluk (kart içeriğinden uzun)`);
      if (aralik(metin) > 1) sorunlar.push(`«${ad}» alt satır metin kenarında değil: ${dizi(metin)}`);
      if (aralik(sol) > 1 || aralik(sag) > 1) {
        const tur = (l, t) => dizi(l.filter((x) => x[0] === t));
        sorunlar.push(`«${ad}» sol[başlık ${tur(sol, "başlık")} | satır ${tur(sol, "satır")} | ayraç ${tur(sol, "ayraç")}]${aralik(sag) > 1 ? ` sağ[${dizi(sag)}]` : ""}`);
      }
    }
    return { kart: kartlar.length, sorunlar };
  });
}

/** Opens every page and tab and returns the broken cards as lines "viewport page › tab: card". */
async function hizaTara(sayfa, genislik, yukseklik) {
  const cikti = [];
  const bitir = async () => {
    await sayfa.waitForTimeout(350);
    await sayfa.evaluate(() => { for (const a of document.getAnimations()) { try { a.finish(); } catch { /* endless */ } } });
    await sayfa.waitForTimeout(80);
  };
  const olc = async (yer) => {
    const o = await hizaOlc(sayfa);
    if (process.env.YOLCULUK_HIZA) console.error(`  kart ${o.kart} · ${genislik} ${yer}`);
    for (const x of o.sorunlar) cikti.push(`${genislik}×${yukseklik} ${yer}: ${x}`);
    return o;
  };
  const sayfalar = ["#bugun", "#dosyalar", "#dosyalar?k=D-0001", "#muvekkiller", "#dosyalar?m=M-0001", "#takvim", "#belgeler", "#mali", "#hukuk", "#asistan", "#ayarlar", "#ayarlar?g=ofis", "#ayarlar?g=asistan", "#ayarlar?g=veri"];
  for (const h of sayfalar) {
    await sayfa.evaluate((x) => { location.hash = x; }, h);
    await sayfa.waitForTimeout(500);
    await bitir();
    if (h === "#takvim") { const liste = sayfa.getByRole("radio", { name: /Liste/ }); if ((await liste.count()) > 0) { await liste.first().click(); await bitir(); await olc(`${h} › Liste`); } }
    if (h.startsWith("#ayarlar")) {
      // every folded part (Gelişmiş) opened, then measured again
      const ac = await sayfa.evaluate(() => { let n = 0; for (const x of document.querySelectorAll("main details:not([open])")) { x.open = true; n++; } return n; });
      if (ac > 0) { await bitir(); await olc(`${h} › açık`); }
    }
    const adlar = await sayfa.evaluate(() => [...(document.querySelector("main [role=tablist]")?.querySelectorAll("[role=tab]") ?? [])].filter((t) => t.getBoundingClientRect().width > 0).map((t) => t.textContent.trim()));
    if (adlar.length === 0) { await olc(h); continue; }
    const sekmeler = h.startsWith("#ayarlar") ? [] : adlar;
    if (h.startsWith("#ayarlar")) await olc(h);
    for (let i = 0; i < sekmeler.length; i++) {
      const t = sayfa.locator("main [role=tablist]").first().locator("[role=tab]").nth(i);
      await t.click();
      await bitir();
      await olc(`${h} › ${sekmeler[i].replace(/\d+$/, "")}`);
    }
  }
  return cikti;
}

YOLCULUKLAR.push({
  ad: "2.21.1-hiza: her kartta başlık, satırların ilk öğesi ve ayraçlar tek sol kenarda, değerler tek sağ kenarda (1440×900 ve 390×844)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,model,yonetici,kimlikli,gazete,oran&v=1");
    try {
      await baglanVeKisi(sayfa);
      const hepsi = [];
      for (const [en, boy] of [[1440, 900], [390, 844]]) {
        await sayfa.setViewportSize({ width: en, height: boy });
        hepsi.push(...(await hizaTara(sayfa, en, boy)));
      }
      if (hepsi.length) {
        console.error(`HİZA: ${hepsi.length} kart hizasız\n${hepsi.join("\n")}`);
        bekle(false, `2.21.1-hiza: ${hepsi.length} kart hizasız (ilki: ${hepsi[0]})`);
      }
    } catch (x) {
      if (x instanceof Error && !x.message.startsWith("BEKLENEN OLMADI")) throw new Error(`${x.message.split("\n")[0]}`);
      throw x;
    }
    await baglam.close();
    // the service of the İçtihat machine does not exist in the made-up office: its 404s are no finding of this measurement
    return sorunlar.filter((x) => !x.startsWith("konsol: Failed to load resource"));
  },
});

// ---------- 2.22-ekran: the screens of release 2.22 (lane U) ----------
// Each step collects its findings (never stops at the first) and the journey reports them all. Widths of the sweep: 1440, 1280, 1000, 390.
const EKRAN_GENISLIKLER = [[1440, 900], [1280, 800], [1000, 800], [390, 844]];

/** File › Özet: the summary never goes past its card (while the answer is awaited, as a draft, once saved) at every width. */
async function ekranOzetTasmaz(sayfa, hatalar) {
  await sayfa.evaluate(() => { location.hash = "#dosyalar?k=D-0001"; });
  await sayfa.getByRole("region", { name: "Dava özeti" }).waitFor();
  const olc = (durum, en) => sayfa.evaluate(([durum, en]) => {
    const kart = document.querySelector('[aria-label="Dava özeti"]');
    const r = kart.getBoundingClientRect();
    const tasan = [...kart.querySelectorAll("*")].filter((e) => { const x = e.getBoundingClientRect(); return x.width > 0 && (x.right > r.right + 0.5 || x.left < r.left - 0.5); }).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]}`);
    const yana = document.documentElement.scrollWidth > innerWidth + 1;
    return [...(tasan.length ? [`Özet ${en}px ${durum}: karttan taşan ${tasan.slice(0, 3).join(", ")}`] : []), ...(yana ? [`Özet ${en}px ${durum}: sayfa yana kayıyor`] : [])];
  }, [durum, en]);
  let ilk = true;
  for (const [en, boy] of EKRAN_GENISLIKLER) {
    await sayfa.setViewportSize({ width: en, height: boy });
    await sayfa.getByRole("button", { name: /Özeti yaz|Güncelle/ }).click();
    await sayfa.waitForTimeout(500);
    hatalar.push(...(await olc("yazılırken", en)));
    await sayfa.getByRole("textbox", { name: "Dava özeti" }).waitFor({ timeout: 8000 });
    hatalar.push(...(await olc("taslak", en)));
    // the first width saves the text; the others leave the draft (the same text cannot be saved twice) and look at what is kept
    if (ilk) await sayfa.getByRole("button", { name: "Kaydet", exact: true }).click();
    else await sayfa.getByRole("button", { name: "Vazgeç", exact: true }).click();
    await sayfa.getByRole("button", { name: /Güncelle|Düzenle/ }).first().waitFor();
    hatalar.push(...(await olc("kaydedildi", en)));
    ilk = false;
  }
}

/** File › Özet: no "Son işlemler"; Dava özeti on the left and wider, Sıradaki its own card on the right; on a phone Sıradaki comes first. */
async function ekranOzetYerlesim(sayfa, hatalar) {
  for (const [en, boy] of EKRAN_GENISLIKLER) {
    await sayfa.setViewportSize({ width: en, height: boy });
    await sayfa.evaluate(() => { location.hash = "#dosyalar?k=D-0001"; });
    await sayfa.getByRole("region", { name: "Dava özeti" }).waitFor();
    const o = await sayfa.evaluate(() => {
      const k = (ad) => { const e = document.querySelector(`[aria-label="${ad}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return { sol: Math.round(r.left), ust: Math.round(r.top), en: Math.round(r.width) }; };
      return { son: !!document.querySelector('[aria-label="Son işlemler"]'), ozet: k("Dava özeti"), sira: k("Sıradaki duruşma, süre ve görevler"), siraKart: !!document.querySelector('[aria-label="Dava özeti"] [aria-label="Sıradaki duruşma, süre ve görevler"]'), oda: Math.round(document.querySelector(".dy-ozet-kap")?.getBoundingClientRect().width ?? 0) };
    });
    if (o.son) hatalar.push(`Özet ${en}px: "Son işlemler" hâlâ var`);
    if (!o.ozet || !o.sira) { hatalar.push(`Özet ${en}px: Dava özeti ya da Sıradaki kartı yok`); continue; }
    if (o.siraKart) hatalar.push(`Özet ${en}px: Sıradaki, Dava özeti kartının içinde`);
    const iki = o.oda >= 760; // two columns follow the room the page has (an open Asistan panel narrows it)
    if (iki && !(o.ozet.sol < o.sira.sol && Math.abs(o.ozet.ust - o.sira.ust) <= 1)) hatalar.push(`Özet ${en}px: iki kart yan yana ve aynı üst çizgide değil (${JSON.stringify(o)})`);
    if (iki && !(o.ozet.en > o.sira.en)) hatalar.push(`Özet ${en}px: Dava özeti Sıradaki'nden geniş değil (${o.ozet.en} ≤ ${o.sira.en})`);
    if (!iki && en <= 600 && !(o.sira.ust < o.ozet.ust)) hatalar.push(`Özet ${en}px: telefonda Sıradaki önce gelmiyor`);
  }
}

/** The printed client report: every section's text starts on one left edge; the next-date box holds the date and the step and section 3 does not repeat them. */
async function ekranRaporSol(sayfa, hatalar) {
  await sayfa.setViewportSize({ width: 1280, height: 900 });
  await sayfa.evaluate(() => { location.hash = "#dosyalar?k=D-0001"; });
  await sayfa.getByRole("button", { name: "Müvekkil raporu" }).click();
  await sayfa.getByRole("dialog", { name: "Müvekkil raporu" }).getByRole("button", { name: "Yazdır / PDF" }).click();
  await sayfa.locator(".hk-rapor").waitFor({ state: "attached" });
  await sayfa.emulateMedia({ media: "print" });
  // 2.22.1: a short report is exactly one page (never a blank second one); the note stands in the page foot, small, grey and centred, with no rule of its own
  await sayfa.emulateMedia({ media: "print" });
  // page.pdf exists only in headless Chromium (the check is skipped in WebKit)
  const pdf = sayfa.context().browser()?.browserType().name() === "chromium" ? await sayfa.pdf({ preferCSSPageSize: true, printBackground: true }) : null;
  const sayfaSayisi = pdf ? (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length : 1;
  if (sayfaSayisi !== 1) hatalar.push(`Müvekkil raporu: kısa rapor ${sayfaSayisi} sayfa basıyor (1 olmalı)`);
  const ayak = await sayfa.evaluate(() => {
    const not = document.querySelector(".hk-rapor .hk-r-ayak .hk-gizlilik");
    if (!not) return null;
    const st = getComputedStyle(not);
    return { punto: Math.round(parseFloat(st.fontSize) * 0.75 * 10) / 10, ortali: st.textAlign === "center", cizgi: parseFloat(st.borderTopWidth), imzaAltinda: !!document.querySelector(".hk-r-son .hk-gizlilik"), sonda: not.closest(".hk-r-ayak")?.parentElement?.lastElementChild === not.closest(".hk-r-ayak") };
  });
  if (!ayak) hatalar.push("Müvekkil raporu: uyarı notu sayfa altında (.hk-r-ayak) değil");
  else if (ayak.punto !== 7.5 || !ayak.ortali || ayak.cizgi !== 0 || ayak.imzaAltinda || !ayak.sonda) hatalar.push(`Müvekkil raporu: uyarı notu 7,5 pt, ortalı, çizgisiz ve imzanın altında değil olmalı (${JSON.stringify(ayak)})`);
  const o = await sayfa.evaluate(() => {
    const sol = (e) => { const r = document.createRange(); r.selectNodeContents(e); return Math.round(r.getBoundingClientRect().left * 10) / 10; };
    const kok = document.querySelector(".hk-rapor");
    const ad = (e) => e.closest("section, dl, .hk-r-one, .hk-r-son, p")?.className || e.tagName.toLowerCase();
    const kenarlar = [...kok.querySelectorAll(".hk-r-bolum h2, .hk-r-bolum p, .hk-r-bolum li, .hk-r-one strong, .hk-r-kunye dt, .hk-r-metin")].filter((e) => e.getClientRects().length).map((e) => ({ ad: `${e.tagName.toLowerCase()}.${ad(e)}`, sol: sol(e) }));
    const kutu = kok.querySelector(".hk-r-one");
    const tarih = kutu?.querySelector("strong")?.textContent ?? "";
    const tekrar = tarih ? [...kok.querySelectorAll(".hk-r-bolum")].filter((b) => b.textContent.includes(tarih)).length : 0;
    return { kenarlar, kutu: !!kutu, tarih, tekrar, son: !!kok.querySelector(".hk-r-son"), bolumler: kok.querySelectorAll(".hk-r-bolum").length };
  });
  await sayfa.emulateMedia({ media: "screen" });
  await sayfa.mouse.click(5, 5);
  const ilk = o.kenarlar[0]?.sol ?? 0;
  const kayan = o.kenarlar.filter((k) => Math.abs(k.sol - ilk) > 1);
  if (kayan.length) hatalar.push(`Müvekkil raporu: bölümler tek sol kenarda değil (${ilk}px'e karşı ${kayan.slice(0, 3).map((k) => `${k.ad} ${k.sol}`).join(", ")})`);
  if (!o.kutu) hatalar.push("Müvekkil raporu: 'Sıradaki önemli tarih' kutusu yok");
  if (o.kutu && o.tekrar > 0) hatalar.push(`Müvekkil raporu: kutudaki tarih (${o.tarih}) bölümlerde yeniden yazılmış`);
  if (!o.son) hatalar.push("Müvekkil raporu: kapanış bloğu (son paragraf, imza, not) tek parça değil");
}

/**
 * Lists: (1) the next hearing's tint sits inside the hairlines' left and right edges (same box as the row beside it); (2) on every row of
 * a day list the person, the tick, "Dosyayı aç" and "⋯" sit at the same x; (3) a meta line ("Görev · … · 2025/39 E.") never starts a wrapped
 * line with "·" and a court file number stays on one line. Measured on Bugün (Gün, Hafta), Takvim › Liste, Dosyalar, Müvekkiller
 * and the file page's tabs.
 */
async function ekranMetaOlc(sayfa, yer, en) {
  return sayfa.evaluate(([yer, en]) => {
    const bulgu = [];
    const gor = (e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== "hidden" && c.display !== "none"; };
    for (const el of document.querySelectorAll(".ak-alt, .dk-alt, .ls-a, .dy-sira-alt, .mali-b-meta, .kr .ls-a")) {
      if (!gor(el)) continue;
      const yazi = (el.textContent || "").trim();
      if (!yazi.includes("·") && !/\d\/\d+\s+[A-ZÇĞİÖŞÜ]\./.test(yazi)) continue;
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let ust = null;
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const t = n.textContent || "";
        for (let i = 0; i < t.length; i++) {
          if (/\s/.test(t[i])) continue;
          const r = document.createRange();
          r.setStart(n, i); r.setEnd(n, i + 1);
          const k = r.getClientRects()[0];
          if (!k) continue;
          if (ust !== null && Math.abs(k.top - ust) > 4 && t[i] === "·") bulgu.push(`${yer} ${en}px: satır «·» ile başlıyor: «${yazi.slice(0, 50)}»`);
          ust = k.top;
        }
      }
      for (const es of el.querySelectorAll(".mt-es")) if (es.getClientRects().length > 1) bulgu.push(`${yer} ${en}px: esas numarası bölünüyor: «${es.textContent}»`);
    }
    return bulgu;
  }, [yer, en]);
}

async function ekranBugunHiza(sayfa, hatalar, en) {
  const olc = (gorunum) => sayfa.evaluate((gorunum) => {
    const bulgu = [];
    const sol = (e) => Math.round(e.getBoundingClientRect().left * 10) / 10;
    const sag = (e) => Math.round(e.getBoundingClientRect().right * 10) / 10;
    // the tint of the next hearing against the hairline box of the row beside it
    for (const t of document.querySelectorAll(".ak-siradaki")) {
      const kom = t.nextElementSibling ?? t.previousElementSibling;
      if (kom && (Math.abs(sol(t) - sol(kom)) > 0.6 || Math.abs(sag(t) - sag(kom)) > 0.6)) bulgu.push(`${gorunum}: sıradaki satırın zemini çizgilerin kenarında değil (zemin ${sol(t)}–${sag(t)}, çizgi ${sol(kom)}–${sag(kom)})`);
      const baslik = t.closest(".ak-gun")?.querySelector(".ak-gun-h");
      if (baslik && Math.abs(sol(t) - sol(baslik)) > 0.6) bulgu.push(`${gorunum}: sıradaki satırın zemini gün başlığının kenarında değil`);
    }
    // the columns of the right side: one x on every row
    const kolon = { kisi: [], tik: [], menu: [], ac: [] };
    for (const r of document.querySelectorAll(".ak-satir")) {
      const k = r.querySelector(".ak-k-kisi .avt, .ak-k-kisi"); if (k && k.getBoundingClientRect().width) kolon.kisi.push(sol(k));
      const tk = r.querySelector(".ke-onay"); if (tk) kolon.tik.push(sol(tk));
      const m = r.querySelector(".ke-menu"); if (m) kolon.menu.push(sol(m));
      const a = r.querySelector(".ak-k-uc > *"); if (a) kolon.ac.push(sag(a));
    }
    for (const [ad, l] of Object.entries(kolon)) if (l.length > 1 && Math.max(...l) - Math.min(...l) > 0.6) bulgu.push(`${gorunum}: «${ad}» sütunu satırlarda aynı x'te değil (${[...new Set(l)].join(", ")})`);
    // 2.22.1: empty days are one quiet row, never a block of their own; the day list is read at 1100 px at most; the strip is Apple's (initial over a 30 px circle)
    if (document.body.textContent.includes("Bu gün için iş yok.")) bulgu.push(`${gorunum}: «Bu gün için iş yok.» bloğu hâlâ var`);
    for (const g of document.querySelectorAll(".ak-gun:not(.ak-bos-gun)")) if (!g.querySelector(".ak-satir")) bulgu.push(`${gorunum}: boş gün kendi başlığıyla duruyor`);
    const bosSatirlar = [...document.querySelectorAll(".ak-bos-satir")].map((e) => e.textContent.replace(/\s+/g, " ").trim());
    for (const t of bosSatirlar) if (!/^(Bugün · .+ · iş yok|.+ · boş)$/.test(t)) bulgu.push(`${gorunum}: boş gün satırı beklenen biçimde değil: «${t}»`);
    const sol0 = document.querySelector(".bg-sol");
    if (sol0 && sol0.getBoundingClientRect().width > 1100.5) bulgu.push(`${gorunum}: gün listesi 1100 px'ten geniş (${Math.round(sol0.getBoundingClientRect().width)})`);
    for (const b of document.querySelectorAll(".bg-sg")) {
      const h = b.querySelector(".bg-sg-h"), n = b.querySelector(".bg-sg-n");
      if (!h || !n || (h.textContent || "").length !== 1) { bulgu.push(`${gorunum}: gün şeridi düğmesi baş harf + sayı değil`); break; }
      const r = n.getBoundingClientRect();
      if (Math.abs(r.width - 30) > 1 || Math.abs(r.height - 30) > 1) { bulgu.push(`${gorunum}: gün şeridi sayısı 30 px daire değil (${r.width}×${r.height})`); break; }
      if (b.getAttribute("aria-pressed") === "true" && getComputedStyle(n).backgroundColor === "rgba(0, 0, 0, 0)") bulgu.push(`${gorunum}: seçili gün dolu daire değil`);
    }
    return bulgu;
  }, gorunum);
  await sayfa.evaluate(() => { location.hash = "#bugun"; });
  await sayfa.getByRole("region", { name: "Ajanda" }).waitFor();
  for (const [ad, adi] of [["Gün", "Gün"], ["Hafta", "Hafta"]]) {
    await sayfa.getByRole("radio", { name: ad, exact: true }).click();
    await sayfa.waitForTimeout(250);
    hatalar.push(...(await olc(`Bugün ${adi} ${en}px`)));
    hatalar.push(...(await ekranMetaOlc(sayfa, `Bugün ${adi}`, en)));
  }
  await sayfa.getByRole("radio", { name: "Gün", exact: true }).click();
}

async function ekranListeHiza(sayfa, hatalar, en) {
  for (const [yer, hash] of [["Dosyalar", "#dosyalar"], ["Müvekkiller", "#muvekkiller"], ["Dosya sayfası", "#dosyalar?k=D-0001"], ["Müvekkil sayfası", "#dosyalar?m=M-0001"], ["Takvim", "#takvim"]]) {
    await sayfa.evaluate((h) => { location.hash = h; }, hash);
    await sayfa.waitForTimeout(450);
    if (hash === "#takvim") { const liste = sayfa.getByRole("radio", { name: /Liste/ }); if ((await liste.count()) > 0) { await liste.first().click(); await sayfa.waitForTimeout(250); } }
    hatalar.push(...(await ekranMetaOlc(sayfa, yer, en)));
    const sekmeler = await sayfa.evaluate(() => [...(document.querySelector("main [role=tablist]")?.querySelectorAll("[role=tab]") ?? [])].filter((t) => t.getBoundingClientRect().width > 0).length);
    if (hash.startsWith("#dosyalar?")) for (let i = 0; i < sekmeler; i++) {
      await sayfa.locator("main [role=tablist]").first().locator("[role=tab]").nth(i).click();
      await sayfa.waitForTimeout(250);
      hatalar.push(...(await ekranMetaOlc(sayfa, `${yer} sekme ${i + 1}`, en)));
    }
  }
}

/**
 * Hesapla: the optional day fields (Hesap günü, Tarife günü …) that lane H added sit in the one control column of their form: same left
 * and right edge as the other controls (1440; and at 390 for every calculator that has one).
 */
async function ekranGunAlanlari(sayfa, hatalar) {
  const altin = join(KOK, "..", "src", "alan", "hesap", "altin");
  const idler = readdirSync(altin).filter((d) => d.endsWith(".json")).map((d) => d.slice(0, -5)).sort();
  const icraTuru = new Set(["faiz-kismi", "kamu-gecikme", "icra-dosya", "icra-vekalet", "tahsil-harci", "nafaka-kira", "ihale", "sira-cetveli", "icra-paketi"]);
  const olc = (ad) => sayfa.evaluate((ad) => {
    const x = (e) => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left * 10) / 10, r: Math.round(r.right * 10) / 10 }; };
    const kon = []; let gun = 0; const bulgu = [];
    for (const s of document.querySelectorAll("section.hk-sayfa .fk-s")) {
      if (s.classList.contains("fk-tam")) continue;
      const c = s.querySelector(".fk-c"); if (!c) continue;
      const k = [...c.children].find((e) => e.matches(".input, .select, .para-alani, .tarih-alani, textarea"));
      if (!k || !k.offsetParent) continue;
      const etiket = (s.querySelector("label, .fk-e, .fk-ad")?.textContent ?? s.textContent ?? "").trim();
      const g = k.matches(".tarih-alani") && /(günü|tarihi|tarifesi)/i.test(etiket) && !/^(Tarih|Evre|Tutar)$/.test(etiket);
      if (g) gun++;
      kon.push({ ...x(k), g });
    }
    if (kon.length >= 2) {
      const ref = kon.filter((k) => !k.g);
      for (const k of kon.filter((q) => q.g)) if (ref.some((r) => Math.abs(r.l - k.l) > 1 || Math.abs(r.r - k.r) > 1)) bulgu.push(`${ad}: gün alanı öteki alanlarla aynı sütunda değil (${k.l}–${k.r})`);
    }
    return { gun, bulgu };
  }, ad);
  const gunlu = [];
  for (const [en, boy, secili] of [[1440, 900, idler], [390, 844, null]]) {
    await sayfa.setViewportSize({ width: en, height: boy });
    for (const id of secili ?? gunlu) {
      await sayfa.evaluate(([i, n]) => { location.hash = `#hukuk?s=hesap&modul=${i}&dosya=${encodeURIComponent(n)}`; }, [id, icraTuru.has(id) ? "İ-0002" : "D-0007"]);
      // WebKit refuses address changes past about 100 in 10 seconds (each move of the program writes two); no person is that fast
      const ara = sayfa.waitForTimeout(230);
      try { await sayfa.locator("section.hk-sayfa .fk-s").first().waitFor({ timeout: 3000 }); } catch { await ara; continue; }
      await ara;
      await sayfa.waitForTimeout(60);
      const o = await olc(`${id} ${en}px`);
      if (o.gun > 0 && en === 1440) gunlu.push(id);
      hatalar.push(...o.bulgu);
    }
  }
  if (gunlu.length < 10) hatalar.push(`Hesapla: gün alanı olan hesap ${gunlu.length} bulundu (en az 10 beklenir)`);
}

YOLCULUKLAR.push({
  ad: "2.22-ekran: Mali, dosya Özeti, müvekkil raporu, Bugün ve satır hizası (1440, 1280, 1000, 390)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,model,yonetici,kimlikli,gazete,oran,uzunozet&v=1");
    const hatalar = [];
    try {
      await baglanVeKisi(sayfa);
      await ekranOzetYerlesim(sayfa, hatalar);
      await ekranOzetTasmaz(sayfa, hatalar);
      await ekranRaporSol(sayfa, hatalar);
      await ekranGunAlanlari(sayfa, hatalar);
      for (const [en, boy] of EKRAN_GENISLIKLER) {
        await sayfa.setViewportSize({ width: en, height: boy });
        await ekranBugunHiza(sayfa, hatalar, en);
        await ekranListeHiza(sayfa, hatalar, en);
      }
      if (hatalar.length) {
        console.error(`2.22-ekran: ${hatalar.length} bulgu\n${hatalar.join("\n")}`);
        bekle(false, `2.22-ekran: ${hatalar.length} bulgu (ilki: ${hatalar[0]})`);
      }
    } catch (x) {
      if (x instanceof Error && !x.message.startsWith("BEKLENEN OLMADI")) throw new Error(`${x.message.split("\n")[0]}`);
      throw x;
    }
    await baglam.close();
    return sorunlar.filter((x) => !x.startsWith("konsol: Failed to load resource"));
  },
});

// 04.12: the selection suggestion card shares the Asistan tab with the conversation; the box and Gönder stay on the screen
YOLCULUKLAR.push({
  ad: "Seçim önerisi açıkken asistan kutusu ve Gönder ekranda kalır (390×844, 390×667, 1280×720)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=model");
    try {
      await baglanVeKisi(sayfa);
      await asistanlaBelge(sayfa, "D-0001", "Kira sözleşmesi hazırla");
      await sayfa.setViewportSize({ width: 390, height: 844 });
      await sayfa.locator(".docwin .bw-kagit p").first().click({ clickCount: 3 });
      await sayfa.getByRole("toolbar", { name: "Seçili metin için Asistan" }).getByRole("button", { name: "Kısalt" }).click();
      await sayfa.getByText(/Asistan önerisi/).first().waitFor();
      for (const [en, boy] of [[390, 844], [390, 667], [1280, 720]]) {
        await sayfa.setViewportSize({ width: en, height: boy });
        await sayfa.waitForTimeout(400);
        const o = await sayfa.evaluate(() => {
          const sar = [...document.querySelectorAll(".dw-agent")].find((e) => e.getBoundingClientRect().height > 0);
          if (!sar) return null;
          const dik = (e) => { const r = e?.getBoundingClientRect(); return r ? { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) } : null; };
          const gonder = [...sar.querySelectorAll("button")].find((e) => (e.getAttribute("aria-label") ?? e.textContent.trim()) === "Gönder" && e.getBoundingClientRect().height > 0);
          const uygula = [...sar.querySelectorAll(".bw-sk button")].find((e) => e.textContent.trim() === "Uygula");
          return { vh: window.innerHeight, kutu: dik(sar.querySelector("textarea")), gonder: dik(gonder), uygula: dik(uygula), kart: dik(sar.querySelector(".bw-sk")) };
        });
        const ad = `öneri kartı ${en}×${boy}`;
        bekle(o, `${ad}: asistan sekmesi görünmüyor`);
        for (const [parca, r] of [["yazı kutusu", o.kutu], ["Gönder", o.gonder], ["Uygula", o.uygula]]) {
          bekle(r && r.t >= 0 && r.b <= o.vh + 1, `${ad}: ${parca} ekranda değil ${JSON.stringify(o)}`);
        }
      }
      return sorunlar;
    } finally { await baglam.close(); }
  },
});

YOLCULUKLAR.push({
  ad: "Büro: Ofis'ten eklenir ve takvimi denenir, seçici Dosyalar'ı daraltır, telefonda Daha ve üst etiket (1280×720, 390×844)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,yonetici,kimlikli");
    await sayfa.route("**/aktarici/ictihat/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: r.request().url().endsWith("/makine") ? '{"durum":"kapali"}' : '{"kaynaklar":[]}' }));
    const sigar = async (ne) => {
      const o = await sayfa.evaluate(() => {
        const p = document.querySelector(".cmd.pencere");
        const r = p?.getBoundingClientRect();
        return { tasma: document.documentElement.scrollWidth - window.innerWidth, pencere: p ? { dolu: p.querySelectorAll(".btn.primary, .btn.danger.dolu").length, sigdi: r.left >= -1 && r.top >= -1 && r.right <= window.innerWidth + 1 && r.bottom <= window.innerHeight + 1, ic: [...p.querySelectorAll("input, select, button, fieldset, .form-yardim")].filter((e) => { const k = e.getBoundingClientRect(); return k.width > 0 && (k.left < r.left - 1 || k.right > r.right + 1); }).length } : null };
      });
      bekle(o.tasma <= 1, `${ne}: sayfa yana kaydı (${o.tasma} px)`);
      if (o.pencere) bekle(o.pencere.sigdi && o.pencere.dolu <= 1 && o.pencere.ic === 0, `${ne}: pencere ${JSON.stringify(o.pencere)}`);
    };
    try {
      await baglanVeKisi(sayfa);
      await sayfa.setViewportSize({ width: 1280, height: 720 });
      await sayfa.evaluate(() => { location.hash = "#ayarlar?g=ofis"; });
      await sayfa.getByRole("button", { name: "Büro ekle", exact: true }).click();
      const f = sayfa.getByRole("dialog", { name: "Büro ekle" });
      await f.getByLabel("Kısa ad").fill("ydn");
      await f.getByLabel("Büro adı").fill("Yeni Deneme Bürosu");
      await f.getByLabel("Duruşma takvimi", { exact: true }).fill("okunur@group.calendar.google.com");
      await f.getByRole("button", { name: "Duruşma takvimi: dene" }).click();
      await f.getByText(/bulundu ama yalnız okunur/).waitFor();
      await sigar("Büro ekle 1280");
      await sayfa.setViewportSize({ width: 390, height: 844 });
      await sayfa.waitForTimeout(300);
      await sigar("Büro ekle 390");
      await sayfa.setViewportSize({ width: 1280, height: 720 });
      await f.getByRole("button", { name: "Kaydet", exact: true }).click();
      await f.waitFor({ state: "detached" });
      await sayfa.getByRole("region", { name: "Büro profili · YDN" }).getByText(/Duruşma takvimi yalnız okunur/).waitFor();
      await sigar("Ofis 1280");
      const secici = sayfa.getByRole("combobox", { name: "Büro", exact: true });
      // the switch stands on the side menu: it reads like the menu's own words, wide and narrow, and a narrow menu still says which büro
      const menu = () => sayfa.evaluate(() => {
        const s = document.querySelector('.rail select[aria-label="Büro"]');
        const r = s.getBoundingClientRect(), ray = s.closest(".rail").getBoundingClientRect();
        const kisa = [...s.parentElement.querySelectorAll("span")].find((e) => e.getBoundingClientRect().width > 0);
        return { yazi: getComputedStyle(kisa ?? s).color, menu: getComputedStyle(document.querySelector(".rail .profile")).color, gorunur: Boolean(kisa), kisa: kisa?.textContent ?? "", sigdi: r.left >= ray.left && r.right <= ray.right };
      });
      const genis = await menu();
      bekle(genis.yazi === genis.menu && genis.gorunur && genis.sigdi, `büro seçici geniş menü: ${JSON.stringify(genis)}`);
      await secici.selectOption("YDN");
      await sayfa.setViewportSize({ width: 760, height: 700 });
      await sayfa.waitForTimeout(300);
      const dar = await menu();
      bekle(dar.kisa === "YDN" && dar.yazi === dar.menu && dar.sigdi, `büro seçici dar menü: ${JSON.stringify(dar)}`);
      await sayfa.setViewportSize({ width: 1280, height: 720 });
      await sayfa.evaluate(() => { location.hash = "#dosyalar"; });
      await sayfa.getByText("YDN bürosunda dosya yok.").waitFor();
      await sigar("Dosyalar, boş büro 1280");
      await secici.selectOption("KCD");
      await sayfa.locator(".buro-isareti").first().waitFor();
      await sigar("Dosyalar, KCD 1280");
      await sayfa.setViewportSize({ width: 390, height: 844 });
      await sayfa.waitForTimeout(300);
      const etiket = sayfa.getByRole("button", { name: "Yalnız KCD gösteriliyor. Hepsini göster" });
      await etiket.waitFor();
      await sigar("Dosyalar 390");
      await sayfa.getByRole("button", { name: /^Daha/ }).click();
      await sayfa.locator(".daha-sayfa").getByRole("combobox", { name: "Büro" }).selectOption("YDN");
      await sayfa.keyboard.press("Escape");
      await sayfa.getByRole("button", { name: "Yalnız YDN gösteriliyor. Hepsini göster" }).click();
      bekle((await sayfa.getByText("YDN bürosunda dosya yok.").count()) === 0, "Hepsi'ye dönünce boş büro yazısı kalmamalı");
      for (const h of ["#bugun", "#takvim", "#mali", "#belgeler", "#muvekkiller"]) {
        await sayfa.evaluate((x) => { location.hash = x; }, h);
        await sayfa.waitForTimeout(400);
        await sigar(`${h} 390`);
      }
      // a card's own buttons stay inside the card on a phone (the backup card's second button was cut off)
      await sayfa.evaluate(() => { location.hash = "#ayarlar?g=veri"; });
      await sayfa.getByRole("button", { name: "Şimdi yedekle", exact: true }).waitFor();
      const tasan = await sayfa.evaluate(() => [...document.querySelectorAll(".ayar-karti .btn")].filter((e) => { const k = e.getBoundingClientRect(), kart = e.closest(".ayar-karti").getBoundingClientRect(); return k.width > 0 && (k.right > kart.right + 1 || k.left < kart.left - 1); }).map((e) => e.textContent.trim()));
      bekle(tasan.length === 0, `Veri ve bakım 390: kart dışına taşan düğme: ${tasan.join(", ")}`);
      return sorunlar;
    } finally {
      await baglam.close();
    }
  },
});

YOLCULUKLAR.push({
  ad: "Asistan: açık yazının yanında yazılan düzeltme isteği ve önerisi görünür yere gelir (1280×720)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,model,yonetici,kimlikli");
    try {
      await sayfa.route("**/aktarici/ictihat/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: r.request().url().endsWith("/makine") ? '{"durum":"kapali"}' : '{"kaynaklar":[]}' }));
      await baglanVeKisi(sayfa);
      await sayfa.setViewportSize({ width: 1280, height: 720 });
      await sayfa.evaluate(() => { location.hash = "#dosyalar?k=D-0001"; });
      await sayfa.getByRole("textbox").last().fill("cevap dilekçesi yaz");
      await sayfa.getByRole("button", { name: "Gönder" }).last().click();
      await sayfa.getByRole("button", { name: /Şablonsuz/ }).or(sayfa.getByRole("option", { name: /Şablonsuz/ })).or(sayfa.getByRole("menuitem", { name: /Şablonsuz/ })).first().click();
      await sayfa.getByRole("button", { name: "Belge olarak aç" }).last().click();
      const kutu = sayfa.locator("textarea:visible").last();
      await kutu.fill("1. paragrafı daha resmi yaz");
      await sayfa.getByRole("button", { name: "Gönder" }).last().click();
      await sayfa.getByText(/^(Önerilen metin|Değişiklikler)$/).filter({ visible: true }).first().waitFor();
      await sayfa.waitForTimeout(300);
      const o = await sayfa.evaluate(() => {
        const soru = [...document.querySelectorAll(".as2-ben")].filter((e) => e.getBoundingClientRect().width > 0).at(-1);
        const k = soru.closest(".as-msgs").getBoundingClientRect(), r = soru.getBoundingClientRect();
        const oneri = [...soru.closest(".as-msgs").querySelectorAll("*")].find((e) => e.childElementCount === 0 && /^(Önerilen metin|Değişiklikler)$/.test(e.textContent.trim())).getBoundingClientRect();
        return { soruUst: Math.round(r.top - k.top), oneriUst: Math.round(oneri.top - k.top), boy: Math.round(k.height) };
      });
      bekle(o.soruUst >= -2 && o.soruUst < o.boy / 2 && o.oneriUst < o.boy, `soru üstte, öneri görünür olmalı: ${JSON.stringify(o)}`);
      return sorunlar;
    } finally {
      await baglam.close();
    }
  },
});

YOLCULUKLAR.push({
  ad: "Asistan: telefonda açılan şablon yazısı bütün ekranı kaplar, alanları görünür (390×844)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,model,yonetici,kimlikli");
    try {
      await sayfa.route("**/aktarici/ictihat/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: r.request().url().endsWith("/makine") ? '{"durum":"kapali"}' : '{"kaynaklar":[]}' }));
      await baglanVeKisi(sayfa);
      await sayfa.setViewportSize({ width: 390, height: 844 });
      await sayfa.evaluate(() => { location.hash = "#belgeler"; });
      await sayfa.getByRole("tab", { name: /Şablonlar/ }).click();
      await sayfa.getByRole("button", { name: /Bununla yaz/ }).last().click();
      await sayfa.getByRole("button", { name: "Gönder" }).last().click();
      const alan = sayfa.getByRole("textbox", { name: /Mahkeme/ });
      await alan.waitFor();
      await sayfa.waitForTimeout(300);
      const o = await alan.evaluate((e) => {
        const r = e.getBoundingClientRect(), pane = e.closest(".as3-belge").getBoundingClientRect();
        return { pane: Math.round(pane.width), alan: Math.round(r.width), ustte: e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) };
      });
      bekle(o.pane >= 389 && o.alan >= 250 && o.ustte, `telefonda yazı bölmesi: ${JSON.stringify(o)}`);
      return sorunlar;
    } finally {
      await baglam.close();
    }
  },
});

YOLCULUKLAR.push({
  ad: "2.23.1-gorunus: yan menünün başı, Bugün, Asistan karşılaması, Belgeler başlıkları, telefonda Müvekkiller, Mali ve Yeni menüsü (1280×800, 390×844)",
  async calis(tarayici, adres) {
    const { baglam, sayfa, sorunlar } = await yeniCihaz(tarayici, adres, "?sahte=vitrin,model,yonetici,kimlikli");
    const bulgular = [];
    const bak = (iyi, ne) => { if (!iyi) bulgular.push(ne); };
    const git = async (h) => { await sayfa.evaluate((x) => { location.hash = x; }, h); await sayfa.waitForTimeout(600); };
    try {
      await sayfa.route("**/aktarici/ictihat/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: r.request().url().endsWith("/makine") ? '{"durum":"kapali"}' : '{"kaynaklar":[]}' }));
      await baglanVeKisi(sayfa);
      await sayfa.setViewportSize({ width: 1280, height: 800 });
      await git("#ayarlar?g=ofis");
      await sayfa.getByRole("button", { name: "Büro ekle", exact: true }).click();
      const f = sayfa.getByRole("dialog", { name: "Büro ekle" });
      await f.getByLabel("Kısa ad").fill("ydn");
      await f.getByLabel("Büro adı").fill("Deneme Uzunyaylalıoğlu Ortakları");
      await f.getByRole("button", { name: "Kaydet", exact: true }).click();
      await f.waitFor({ state: "detached" });
      await sayfa.getByRole("combobox", { name: "Büro", exact: true }).selectOption("YDN");
      // the side menu's top, in every look with a coloured menu, at its usual and narrowest width: the büro as a line under the
      // office's name that never leaves the menu, then "Ara" and the round "Yeni" on one line
      await git("#ayarlar?g=ben");
      const olcRay = () => sayfa.evaluate(() => {
        const ray = document.querySelector(".rail"), r = ray.getBoundingClientRect(), ad = ray.querySelector(".brand-name").getBoundingClientRect();
        const sec = ray.querySelector(".buro-sec").getBoundingClientRect(), yazi = ray.querySelector(".buro-ad");
        const a = ray.querySelector(".rail-search").getBoundingClientRect(), y = ray.querySelector(".rail-yeni .yeni-dugme").getBoundingClientRect();
        const disari = [...ray.querySelectorAll(".rail-top *, .rail-arac *")].filter((e) => !e.closest("select")).filter((e) => { const x = e.getBoundingClientRect(); return x.width > 1 && (x.right > r.right - 4 || x.left < r.left); }).length;
        const renk = (css) => { const c = document.createElement("canvas"); c.width = c.height = 1; const g = c.getContext("2d"); g.fillStyle = css; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; };
        const sonda = document.createElement("i"); sonda.style.color = "var(--rail-bg)"; ray.append(sonda);
        const zemin = renk(getComputedStyle(sonda).color); sonda.remove();
        const yeni = renk(getComputedStyle(ray.querySelector(".rail-yeni .yeni-dugme")).backgroundColor);
        const karis = yeni.slice(0, 3).map((x, i) => x * (yeni[3] / 255) + zemin[i] * (1 - yeni[3] / 255));
        const L = (c) => c.slice(0, 3).map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((t, x, i) => t + x * [0.2126, 0.7152, 0.0722][i], 0);
        const [u, al] = [L(karis), L(zemin)].sort((x, y) => y - x);
        return { altta: sec.top >= ad.bottom - 1 && Math.abs(sec.left - ad.left) <= 2, tam: yazi.textContent === "YDN bürosu" && yazi.scrollWidth <= yazi.clientWidth + 1, disari, ayniSira: Math.abs(a.top + a.height / 2 - (y.top + y.height / 2)) <= 1 && y.left >= a.right + 4, yuvarlak: Math.abs(y.width - y.height) <= 1, yeniKarsitlik: Number(((u + 0.05) / (al + 0.05)).toFixed(2)) };
      });
      const bakRay = (ne, o) => bak(o.altta && o.tam && o.disari === 0 && o.ayniSira && o.yuvarlak && o.yeniKarsitlik >= 3, `${ne}: yan menünün başı ${JSON.stringify(o)}`);
      for (const palet of ["zumrut", "lagun", "alacakaranlik", "klasik"]) {
        await sayfa.locator(`button[data-palet="${palet}"]`).first().click();
        await sayfa.mouse.move(700, 500);
        await sayfa.waitForTimeout(500);
        bakRay(palet, await olcRay());
      }
      await sayfa.getByRole("separator", { name: "Menü genişliği" }).focus();
      await sayfa.keyboard.press("Home");
      await sayfa.waitForTimeout(300);
      bakRay("en dar menü", await olcRay());
      // Bugün: the coming days sit right under the day, beside Dikkat bekleyenler, with no gap between them
      await sayfa.getByRole("combobox", { name: "Büro", exact: true }).selectOption("");
      await git("#bugun");
      const g = await sayfa.evaluate(() => {
        const k = (s) => document.querySelector(s)?.getBoundingClientRect();
        const ak = k(".bugun .bg-sol"), ge = k(".bugun .bg-gelecek"), dk = k(".bugun .dk");
        return ge ? { bosluk: Math.round(ge.top - ak.bottom), sol: Math.round(ge.left - ak.left), yanda: dk.left >= ge.right } : null;
      });
      bak(g && g.bosluk >= 0 && g.bosluk <= 24 && Math.abs(g.sol) <= 1 && g.yanda, `Bugün: önümüzdeki günler günün altında değil ${JSON.stringify(g)}`);
      // the compact greeting of a file's assistant stands inside its panel, in the middle
      await git("#dosyalar?k=D-0001");
      await sayfa.locator(".as-karsilama-dar").waitFor();
      const k = await sayfa.evaluate(() => {
        const h = document.querySelector(".as-karsilama-dar"), p = h.closest(".ag-sade").getBoundingClientRect();
        const r = [h.querySelector(".as-isaret"), h.querySelector("h1")].map((e) => e.getBoundingClientRect());
        const sol = Math.min(...r.map((x) => x.left)), sag = Math.max(...r.map((x) => x.right));
        return { bosluk: Math.round(sol - p.left), kayma: Math.round((sol + sag) / 2 - (p.left + p.width / 2)) };
      });
      bak(k.bosluk >= 12 && Math.abs(k.kayma) <= 4, `Asistan karşılaması panelin ortasında değil ${JSON.stringify(k)}`);
      await git("#belgeler");
      const b = await sayfa.evaluate(() => [...document.querySelectorAll(".view th")].filter((th) => /^(Durum|Sorumlu)$/.test(th.textContent.trim()) && th.getBoundingClientRect().width > 0).map((th) => {
        const gezgin = document.createTreeWalker(th, NodeFilter.SHOW_TEXT);
        const ustler = new Set();
        for (let n = gezgin.nextNode(); n; n = gezgin.nextNode()) { if (!n.textContent.trim()) continue; const a = document.createRange(); a.selectNodeContents(n); for (const x of a.getClientRects()) ustler.add(Math.round(x.top)); }
        return [th.textContent.trim(), ustler.size];
      }));
      bak(b.length > 0 && b.every(([, n]) => n === 1), `Belgeler başlıkları kelime ortasından bölünüyor ${JSON.stringify(b)}`);
      // phone
      await sayfa.setViewportSize({ width: 390, height: 844 });
      await git("#muvekkiller");
      const m = await sayfa.evaluate(() => {
        const satirlar = [...document.querySelectorAll(".view tbody tr")].filter((e) => e.getBoundingClientRect().height > 0);
        const tasan = satirlar.filter((tr) => { const r = tr.getBoundingClientRect(); return [...tr.querySelectorAll("*")].some((e) => { const x = e.getBoundingClientRect(); return x.width > 1 && x.height > 1 && getComputedStyle(e).position !== "absolute" && (x.bottom > r.bottom + 1 || x.top < r.top - 1); }); }).length;
        return { satir: satirlar.length, tasan, yan: document.documentElement.scrollWidth - window.innerWidth };
      });
      bak(m.satir > 0 && m.tasan === 0 && m.yan <= 1, `telefonda Müvekkiller satırları üst üste ${JSON.stringify(m)}`);
      await git("#mali");
      const t = await sayfa.evaluate(() => [...document.querySelectorAll(".mali-toplamlar .rk-deger")].map((e) => [`${getComputedStyle(e).fontSize} ${Math.round(e.getBoundingClientRect().left)}`, e.scrollWidth <= e.closest(".rk-kutu").clientWidth + 1]));
      bak(t.length > 0 && new Set(t.map(([b]) => b)).size === 1 && t.every(([, sigdi]) => sigdi), `telefonda Mali toplamları ${JSON.stringify(t)}`);
      await git("#bugun");
      await sayfa.locator('[data-yeni="fab"]').click();
      await sayfa.waitForTimeout(500);
      const y = await sayfa.evaluate(() => {
        const p = document.querySelector(".yeni-menu").closest(".pop");
        const c = document.createElement("canvas"); c.width = c.height = 1; const g = c.getContext("2d"); g.fillStyle = getComputedStyle(p).backgroundColor; g.fillRect(0, 0, 1, 1);
        return { ortuk: g.getImageData(0, 0, 1, 1).data[3] / 255, buzlu: Boolean(p.closest(".tabbar")) };
      });
      bak(y.ortuk >= 0.98, `telefonda Yeni menüsü saydam ${JSON.stringify(y)}`);
      bekle(bulgular.length === 0, bulgular.join(" | "));
      return sorunlar;
    } finally { await baglam.close(); }
  },
});

async function main() {
  if (!existsSync(join(KOK, "index.html"))) {
    console.error("dist-sahte/index.html yok: önce `vite build --mode sahte --outDir dist-sahte`");
    process.exit(2);
  }
  const { s, adres } = await sunucu();
  let hata = 0;
  let bakilanYolculuk = 0;
  // both browsers at once, a few journeys at a time in each (every journey has its own context, so they do not meet)
  const es = Math.max(1, Number(process.env.YOLCULUK_ES) || Math.min(3, Math.floor(availableParallelism() / 3)));
  await Promise.all(TARAYICILAR.map(async ([ad, motor]) => {
    const tarayici = await motor.launch();
    // the publish check splits the journeys over two jobs per browser (YOLCULUK_PARCA=1/2, 2/2: every second journey) so each job
    // stays inside its 480 s limit; locally all run
    const [parca, parcaSayisi] = (process.env.YOLCULUK_PARCA ?? "1/1").split("/").map(Number);
    const sira = YOLCULUKLAR.filter((y, i) => (!process.env.YOLCULUK_AD || y.ad.includes(process.env.YOLCULUK_AD)) && i % parcaSayisi === parca - 1);
    bakilanYolculuk += sira.length;
    await Promise.all(Array.from({ length: es }, async () => {
      for (let y = sira.shift(); y; y = sira.shift()) {
        const basla = Date.now();
        try {
          const sorunlar = await y.calis(tarayici, adres);
          if (sorunlar.length) throw new Error(sorunlar.join(" | "));
          console.log(`  ✓ ${ad} · ${y.ad} (${Date.now() - basla} ms)`);
        } catch (e) {
          hata++;
          console.error(`  ✗ ${ad} · ${y.ad}: ${e instanceof Error ? (process.env.YOLCULUK_AYRINTI ? e.message : e.message.split("\n")[0]) : e}`);
        }
      }
    }));
    await tarayici.close();
  }));
  s.close();
  console.log(hata ? `YOLCULUK: ${hata} başarısız` : `YOLCULUK: ${bakilanYolculuk} yolculuk geçti`);
  process.exit(hata ? 1 : 0);
}

await main();
