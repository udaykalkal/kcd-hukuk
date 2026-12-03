import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { denetle } from "./katman.mjs";
import { sayfaDenetle } from "./boyut.mjs";
import { renkDenetle } from "./renk.mjs";
import { yilDenetle } from "./yilKontrol.mjs";

const tek = (yol, metin) => denetle([{ yol, metin }]);

describe("katman", () => {
  it("allows downward imports", () => {
    expect(tek("src/veri/oku.ts", 'import { x } from "../google/sheets";\nimport { k } from "../cekirdek/para";').hatalar).toEqual([]);
  });

  it("refuses upward imports", () => {
    expect(tek("src/cekirdek/para.ts", 'import { x } from "../google/sheets";').hatalar[0]).toMatch(/cekirdek\/ → google\//);
    expect(tek("src/gizlilik/hazirla.ts", 'import { o } from "../oturum/depo";').hatalar).toHaveLength(1);
  });

  it("lets alan import veri types only", () => {
    expect(tek("src/alan/dosya/kapat.ts", 'import type { Plan } from "../../veri/plan";').hatalar).toEqual([]);
    expect(tek("src/alan/dosya/kapat.ts", 'import { yurut } from "../../veri/yurutucu";').hatalar).toHaveLength(1);
  });

  it("lets ui import alan queries but not planners", () => {
    expect(tek("src/ui/ekranlar/Dosyalar.tsx", 'import { dosyaListesi } from "../../alan/dosya/sorgular";').hatalar).toEqual([]);
    expect(tek("src/ui/ekranlar/Dosyalar.tsx", 'import { dosyaKapat } from "../../alan/dosya/kapat";').hatalar).toHaveLength(1);
    expect(tek("src/ui/ekranlar/Dosyalar.tsx", 'import { oku } from "../../google/sheets";').hatalar).toHaveLength(1);
  });

  it("keeps React inside ui", () => {
    expect(tek("src/oturum/kanca.ts", 'import { useState } from "react";').hatalar[0]).toMatch(/React/);
    expect(tek("src/ui/kancalar/useOturum.ts", 'import { useState } from "react";').hatalar).toEqual([]);
  });

  it("refuses writes to window", () => {
    expect(tek("src/oturum/x.ts", "window.MOTOR = {};").hatalar).toHaveLength(1);
    expect(tek("src/oturum/x.ts", "if (window.claude === undefined) {}").hatalar).toEqual([]);
  });

  it("keeps connector tool names in google", () => {
    expect(tek("src/veri/x.ts", 'await mcp.callTool("Google Sheets", "get_values", {});').hatalar.length).toBeGreaterThan(0);
    expect(tek("src/google/sheets.ts", 'await mcp.callTool("Google Sheets", "get_values", {});').hatalar).toEqual([]);
  });

  it("keeps column headings in sema", () => {
    expect(tek("src/alan/dosya/kapat.ts", 'const h = "KAPANIŞ TARİHİ";').hatalar[0]).toMatch(/sema/);
    expect(tek("src/sema/davalar.ts", 'const h = "KAPANIŞ TARİHİ";').hatalar).toEqual([]);
    expect(tek("src/ui/x.tsx", 'const t = "DEFTERE TAŞI"; // katman: baslik-degil').hatalar).toEqual([]);
    expect(tek("src/ui/x.tsx", 'const t = "PDF";').hatalar).toEqual([]);
  });

  it("ignores comments", () => {
    expect(tek("src/veri/x.ts", "// callTool is only in google/\nconst a = 1;").hatalar).toEqual([]);
  });

  it("keeps the raw answer status inside the result helper: a screen never reads yanit.durum", () => {
    expect(tek("src/ui/ekranlar/dosya/OzetKart.tsx", 'if (y.yanit.durum === "reddedildi") return;').hatalar[0]).toMatch(/yanit\.durum/);
    expect(tek("src/ui/ekranlar/x.tsx", 'if (y?.yanit.durum === "yazildi") onKapat();').hatalar).toHaveLength(1);
    expect(tek("src/ui/ekranlar/x.test.tsx", 'expect(y.yanit.durum).toBe("yazildi");').hatalar).toEqual([]);
    expect(tek("src/ui/ekranlar/x.tsx", "// y.yanit.durum is only read in the helper\nconst a = 1;").hatalar).toEqual([]);
    expect(tek("src/oturum/kayitSonucu.ts", 'return y?.yanit.durum === "yazildi";').hatalar).toEqual([]);
    expect(tek("src/servis/x.ts", 'return y.yanit.durum === "yazildi";').hatalar).toEqual([]);
  });

  it("warns above 400 lines", () => {
    expect(tek("src/veri/uzun.ts", "const a = 1;\n".repeat(401)).uyarilar).toHaveLength(1);
  });
});

describe("boyut", () => {
  it("passes a small self-contained page", () => {
    expect(sayfaDenetle('<html><svg xmlns="http://www.w3.org/2000/svg"></svg></html>').hatalar).toEqual([]);
  });

  it("refuses external requests, mock names and the Gmail send tool", () => {
    expect(sayfaDenetle('<script src="https://cdn.example.com/x.js"></script>').hatalar.join(" ")).toMatch(/dış adres/);
    expect(sayfaDenetle("window.__mockKontrol").hatalar).toHaveLength(1);
    expect(sayfaDenetle('"send_email"').hatalar).toHaveLength(1);
  });

  it("refuses a page over the limit", () => {
    expect(sayfaDenetle("a".repeat(3_670_017)).hatalar[0]).toMatch(/sınır/);
  });

  it("refuses the made-up office in the published page", () => {
    expect(sayfaDenetle('["ayse@example.test"]').hatalar.join(" ")).toMatch(/sahte ofis/);
    expect(sayfaDenetle("Kurgu Ltd").hatalar.join(" ")).toMatch(/sahte ofis/);
    expect(sayfaDenetle("const a = sahteKaynak(x)").hatalar.join(" ")).toMatch(/sahte/);
  });

  it("refuses anything of the old sheets service in the page: the program reads only its database", () => {
    for (const kotu of ["https://sheets.googleapis.com/v4/spreadsheets", "/values:batchGet?x", "auth/spreadsheets", "Google Sheets bağlı", "Sheets"]) expect(sayfaDenetle(`const a = "${kotu}"`).hatalar.join(" "), kotu).toMatch(/eski tablo servisi/);
    expect(sayfaDenetle('const m = "application/vnd.google-apps.spreadsheet"; document.styleSheets').hatalar).toEqual([]);
  });

  it("refuses the dev sheet cache and a direct gazette fetch (links to official sites are allowed)", () => {
    expect(sayfaDenetle('fetch("/okuma.json")').hatalar.join(" ")).toMatch(/okuma/);
    // official-site addresses are allowed as link text (Hukuki gündem links) but never fetched by the page itself
    expect(sayfaDenetle('const u = "https://www.resmigazete.gov.tr/eskiler/2026/11/20261126.htm"').hatalar).toEqual([]);
    expect(sayfaDenetle('fetch("https://www.resmigazete.gov.tr/eskiler/2026/11/20261126.htm")').hatalar.join(" ")).toMatch(/resmî site/);
    // a real external RESOURCE (script/img/css from any host) is still refused
    expect(sayfaDenetle('<img src="https://www.resmigazete.gov.tr/a.png">').hatalar.join(" ")).toMatch(/dış/);
  });
  describe("hosts and forbidden calls in the built script (audit M-07, L-08)", () => {
    const hata = (s) => sayfaDenetle(s).hatalar.join(" | ");
    it("refuses an absolute address of any other host, wherever it appears in the script", () => {
      expect(hata('const u=`https://evil.example/collect`;')).toMatch(/evil\.example/);
      expect(hata('(new Image).src="http://tracker.example.net/p.gif"')).toMatch(/tracker\.example\.net/);
      expect(hata('new WebSocket(`wss://x.example.org/s`)')).toMatch(/example\.org/);
      expect(hata('const u="//cdn.example.com/lib.js"')).toMatch(/cdn\.example\.com/);
    });
    it("allows the hosts the page really uses", () => {
      const iyi = ['"https://drive.google.com/drive/folders/"', '"https://www.googleapis.com/drive/v3/"', '"https://www.resmigazete.gov.tr/"', '"http://www.w3.org/2000/svg"', '"http://schemas.openxmlformats.org/x"', '"https://accounts.google.com/"', '"https://react.dev/errors/1"'];
      for (const k of iyi) expect(hata(`const a=${k};`)).toBe("");
    });
    it("does not mistake regular expressions and own-origin paths for addresses", () => {
      expect(hata('/\\/\\/i.test(a); fetch(`/aktarici/durum`); const t=a//b')).toBe("");
    });
    it("refuses other network calls: beacon, socket, event source, XHR, importScripts", () => {
      for (const k of ["navigator.sendBeacon(u,d)", "new WebSocket(u)", "new EventSource(u)", "new XMLHttpRequest()", "importScripts(u)"]) expect(hata(k)).toMatch(/ağ çağrısı/);
    });
    it("refuses Gmail send power", () => {
      for (const k of ["gmail.compose", "gmail.send", "/messages/send", "drafts/send", "gmail.googleapis.com"]) expect(hata(`x="${k}"`)).toMatch(/Gmail/);
    });
    it("refuses Drive delete and trash calls", () => {
      expect(hata('fetch(`https://www.googleapis.com/drive/v3/files/${i}`,{method:`DELETE`})')).toMatch(/silme/);
      expect(hata('{method:"delete"}, "files/abc"')).toMatch(/silme/);
      expect(hata("x.emptyTrash()")).toMatch(/silme/);
      expect(hata("{trashed:!0}")).toMatch(/silme/);
      expect(hata("`files/${i}?supportsAllDrives=true&delete=1`")).toMatch(/silme/);
      // a query filter that excludes the trash and the key vault's own delete are fine
      expect(hata("`parentId = 'x' and trashed = false`")).toBe("");
      expect(hata("e(`${r}/aktarici/anahtar?kapsam=${t}`,{method:`delete`,headers:{}})")).toBe("");
    });
    it("refuses the account-sheet words, the picker and the address switch", () => {
      for (const k of ["ŞİFRE", "profilGiris", "ANAHTARLAR", "KCD HESAPLAR", "?kaynak=veritabani", "get(`kaynak`)"]) expect(hata(`"${k}"`)).toMatch(/yayın sayfasında yasak/);
    });
  });
});

describe("yilKontrol: no year in the program's logic (R 8-E)", () => {
  const hata = (yol, metin) => yilDenetle([{ yol, metin }]);
  it("refuses a year in a role, a key, a fixed period or a comparison", () => {
    expect(hata("src/oturum/ortak.ts", 'const masraf = bul(m, "masraf:2026", TUR.masraf);')).toHaveLength(1);
    expect(hata("src/alan/hesap/is/kidem.ts", 'const TAVAN_DONEMI = ["2026-07-01", "2026-12-31"];')).toHaveLength(1);
    expect(hata("hizmet/aktarici/aktarici.mjs", 'gibTarifeOnerileri(dayanaklar["gib-tarife-2026"])')[0]).toMatch(/anahtarda\/adda yıl/);
    expect(hata("hizmet/aktarici/hesapDayanaklari.mjs", 'document.tablo !== "gib-tarife-2026"')).toHaveLength(1);
    expect(hata("src/alan/x.ts", "if (yil === 2027) return;")).toHaveLength(1);
    expect(hata("src/alan/x.ts", 'const ARIFE_2027 = ["03-08"];')).toHaveLength(1);
  });
  it("lets through comments, tests, the sample office, a marked line, sentences, case-number examples and numbers that are not years", () => {
    expect(hata("src/oturum/ortak.ts", "// the role was masraf:2026 before\nconst a = 1;")).toEqual([]);
    expect(hata("src/oturum/ortak.test.ts", 'const a = "masraf:2026";')).toEqual([]);
    expect(hata("src/oturum/sahteOfis.ts", 'const a = "masraf:2026";')).toEqual([]);
    expect(hata("src/alan/x.ts", 'const A = "2026-07-01"; // yil-izinli: a legal date the rule starts on')).toEqual([]);
    expect(hata("src/alan/x.ts", 'const A = "2026-07-01"; // yil-izinli:')).toHaveLength(1);
    expect(hata("src/alan/hesap/ofisOnay.ts", 'kidem: "Kıdem tavanını 2026 dönemi için Resmî tablolar a girin.",')).toEqual([]);
    expect(hata("src/ui/x.tsx", '<input placeholder="2025/123" />')).toEqual([]);
    expect(hata("src/alan/x.ts", "const TUFE = 2003; const kanun = 2004; await bekle(2000);")).toEqual([]);
    expect(hata("src/cekirdek/sure/tatiller.ts", "const Y2026 = [];")).toEqual([]);
    expect(hata("src/alan/hesap/ceza/infaz.ts", 'const ONDA_BIR_BASLANGIC = "2025-06-04";')).toEqual([]);
    expect(hata("src/alan/hesap/ceza/infaz.ts", 'const A = "x:2025";')).toHaveLength(1);
  });
  it("looks only at src and the relay's own files", () => {
    expect(hata("araclar/x.mjs", 'const a = "masraf:2026";')).toEqual([]);
    expect(hata("docs/x.ts", 'const a = "masraf:2026";')).toEqual([]);
  });
});

describe("renk", () => {
  it("allows hex colours only in tokens.css", () => {
    expect(renkDenetle([{ yol: "src/ui/gorunum/tokens.css", metin: ":root { --ink: #1F2421; }" }])).toEqual([]);
    expect(renkDenetle([{ yol: "src/ui/gorunum/screens.css", metin: ".a { color: var(--ink); }" }])).toEqual([]);
    expect(renkDenetle([{ yol: "src/ui/gorunum/screens.css", metin: ".a { color: #fff; }" }])).toHaveLength(1);
    expect(renkDenetle([{ yol: "src/ui/app/Logo.tsx", metin: '<rect fill="#141b2d" />' }])).toHaveLength(1);
  });
  it("ignores comments, links and test files", () => {
    expect(renkDenetle([{ yol: "src/ui/gorunum/a.css", metin: "/* was #E4E9F8 */" }])).toEqual([]);
    expect(renkDenetle([{ yol: "src/ui/app/Kabuk.tsx", metin: 'href="#dosyalar" x="&#39;"' }])).toEqual([]);
    expect(renkDenetle([{ yol: "src/ui/app/Kabuk.test.tsx", metin: "const c = '#fff';" }])).toEqual([]);
  });
});

describe("one command proves everything (M8)", () => {
  const paket = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  it("npm run tam also runs the relay tests, and keeps its ten-minute limit", () => {
    expect(paket.scripts.sunucu_test ?? paket.scripts["sunucu-test"]).toBe("node --test hizmet/aktarici/*.test.mjs");
    expect(paket.scripts.tam).toContain("node --test hizmet/aktarici/*.test.mjs");
    expect(paket.scripts.tam).toMatch(/^node araclar\/sureli\.mjs 600 /);
  });
  it("R-30: there is no local publish script (it deployed with traffic at once, with no try-out at the candidate's address)", () => {
    expect(paket.scripts.yayinla).toBeUndefined();
    expect(Object.values(paket.scripts).join("\n")).not.toMatch(/gcloud run deploy/);
  });
});

describe("CI and image (audit M-02)", () => {
  const yml = readFileSync(new URL("../.github/workflows/yayin.yml", import.meta.url), "utf8");
  const dockerfile = readFileSync(new URL("../Dockerfile", import.meta.url), "utf8");
  /** The text of one top-level block (`permissions:`, `jobs:`) or one job under `jobs:`. */
  const blok = (metin, ad, girinti) => {
    const satirlar = metin.split("\n");
    const bas = satirlar.findIndex((l) => l === `${" ".repeat(girinti)}${ad}:`);
    if (bas < 0) return "";
    let son = satirlar.length;
    for (let i = bas + 1; i < satirlar.length; i++) if (satirlar[i].trim() !== "" && !satirlar[i].trim().startsWith("#") && satirlar[i].search(/\S/) <= girinti) { son = i; break; }
    return satirlar.slice(bas, son).join("\n");
  };

  it("publishing starts only by hand: no push, pull request or timer can start the workflow", () => {
    const tetik = blok(yml, "on", 0);
    const anahtarlar = tetik.split("\n").slice(1).filter((l) => /^ {2}\S/.test(l) && !l.trim().startsWith("#")).map((l) => l.trim().replace(/:.*$/, ""));
    expect(anahtarlar).toEqual(["workflow_dispatch"]);
  });

  it("the type check runs as its own job, every test part keeps the two-minute limit, and the build waits for both", () => {
    const isler = blok(yml, "jobs", 0);
    expect(blok(isler, "tip", 2)).toMatch(/sureli\.mjs 120 "tsc --noEmit && node araclar\/katman\.mjs && node araclar\/renk\.mjs && node araclar\/yilKontrol\.mjs"/);
    const birim = blok(isler, "birim", 2);
    const parcalar = birim.match(/parca: \[([\d, ]+)\]/)?.[1]?.split(",").map((x) => Number(x.trim())) ?? [];
    expect(parcalar).toEqual(Array.from({ length: parcalar.length }, (_, i) => i + 1));
    expect(birim).toContain(`--shard=\${{ matrix.parca }}/${parcalar.length}`);
    expect(birim).toMatch(/sureli\.mjs 120 "vitest run/);
    expect(blok(isler, "derleme", 2)).toMatch(/needs: \[tip, birim, arama\]/);
    expect(blok(isler, "arama", 2)).toMatch(/pip"? install [^\n]*--only-binary=:all: -r hizmet\/ictihat\/requirements\.txt/);
    expect(blok(isler, "arama", 2)).toMatch(/-m unittest [^\n]*test_ictihat test_guvenlik/);
    expect(blok(isler, "arama", 2)).not.toMatch(/id-token|write/);
    expect(blok(isler, "tip", 2)).not.toMatch(/id-token/);
  });

  it("has no pull_request_target and no permission above read at the top", () => {
    expect(yml).not.toMatch(/pull_request_target/);
    const ust = blok(yml, "permissions", 0);
    expect(ust).toMatch(/contents: read/);
    expect(ust).not.toMatch(/id-token|write/);
  });

  it("mints the identity token in the deploy job only, and that job runs no package installer", () => {
    expect(yml.match(/id-token: write/g)).toHaveLength(1);
    const isler = blok(yml, "jobs", 0);
    const yayin = blok(isler, "yayin", 2);
    expect(yayin).toMatch(/id-token: write/);
    expect(yayin).not.toMatch(/\bnpm\b|\bnpx\b|\bnode\b/);
    expect(yayin).toMatch(/if: github\.ref == 'refs\/heads\/main'/);
    for (const ad of ["birim", "derleme"]) expect(blok(isler, ad, 2), ad).not.toMatch(/id-token/);
  });

  it("after publishing, only the newest five versions are kept, and a failed tidy-up never fails the publish", () => {
    const yayin = blok(blok(yml, "jobs", 0), "yayin", 2);
    const bas = yayin.indexOf("Eski sürümleri temizle");
    expect(bas).toBeGreaterThan(yayin.indexOf("Yayını yokla"));
    const adim = yayin.slice(bas);
    expect(adim).toMatch(/continue-on-error: true/);
    expect(adim).toMatch(/--sort-by='~metadata\.creationTimestamp'/);
    expect(adim).toMatch(/tail -n \+6 /);
    expect(adim).toMatch(/gcloud run revisions delete "\$surum"/);
    // versions only: never the service, the images, the database, the secrets or any stored file
    expect(adim).not.toMatch(/services delete|artifacts|secrets|firestore|storage/);
  });

  // the live server once read its settings and took its backups from a database the page never writes
  it("every way of publishing puts the server in the same database the page works in", () => {
    const oku = (yol) => readFileSync(new URL(yol, import.meta.url), "utf8");
    // the page names its database in one place; the tables and the backups both take it from there
    const sayfa = oku("../src/google/ortamAdi.ts").match(/export const OFIS_ORTAMI = "(\w+)"/)?.[1];
    expect(sayfa).toBe("canli");
    // and the server's own word, used only where no variable is set, is the same folder
    expect(oku("../hizmet/aktarici/veritabani.mjs")).toContain(`export const OFIS_ORTAMI = "${sayfa}";`);
    for (const dosya of ["aktarici.mjs", "tabloDeposu.mjs"]) expect(oku(`../hizmet/aktarici/${dosya}`), dosya).not.toMatch(/(\?\?|=)\s*"deneme"/);
    expect(oku("../src/google/sheetsDb.ts")).toMatch(/ortam: TabloOrtami = OFIS_ORTAMI/);
    expect(oku("../src/google/yedek.ts")).toMatch(/const ORTAM = OFIS_ORTAMI;/);
    const komutlar = { yayin: blok(blok(yml, "jobs", 0), "yayin", 2) };
    for (const [ad, komut] of Object.entries(komutlar)) {
      const degiskenler = komut.match(/--update-env-vars[ =](\S+)/)?.[1] ?? "";
      expect(degiskenler.split(","), ad).toContain(`KCD_DB_ORTAM=${sayfa}`);
      expect(degiskenler.split(","), ad).toContain("KCD_DB_CANLI=1"); // without it the server keeps that folder shut
    }
  });

  it("installs from the lock file with scripts off, never `npm install`", () => {
    expect(yml).not.toMatch(/npm install/);
    expect(yml.match(/npm ci --ignore-scripts/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it("pins every action by its full commit, with the tag in a comment", () => {
    const kullanim = yml.match(/^\s*- uses: .*$/gm) ?? [];
    expect(kullanim.length).toBeGreaterThanOrEqual(6);
    for (const k of kullanim) expect(k).toMatch(/@[0-9a-f]{40} # v\d+(\.\d+)*$/);
  });

  it("the image: base pinned by digest, locked installs, no scripts, no dev packages at run time, not root", () => {
    const froms = dockerfile.match(/^FROM .*$/gm) ?? [];
    expect(froms).toHaveLength(2);
    for (const f of froms) expect(f).toMatch(/^FROM node:24\.?[\w.-]*@sha256:[0-9a-f]{64}( AS \w+)?$/);
    expect(dockerfile).not.toMatch(/npm install/);
    expect(dockerfile).toMatch(/npm ci --ignore-scripts/);
    expect(dockerfile).toMatch(/npm ci --omit=dev --ignore-scripts/);
    expect(dockerfile).toMatch(/^USER node$/m);
    expect(dockerfile).not.toMatch(/COPY \. /);
  });
});

describe("yayın güvenliği (8.3, 8.2)", () => {
  const yml = readFileSync(new URL("../.github/workflows/yayin.yml", import.meta.url), "utf8");
  const paket = readFileSync(new URL("../package.json", import.meta.url), "utf8");

  it("R-25: publishes exactly one server instance, and the number is named in one place (the workflow's MAKS_ORNEK)", () => {
    expect(yml).toMatch(/^ {2}MAKS_ORNEK: "1"$/m);
    expect(yml).toMatch(/gcloud run deploy kcd-hukuk [^\n]*--max-instances "\$MAKS_ORNEK"/);
    expect(paket).not.toMatch(/max-instances/);
  });

  it("tries the new version at its own address before the office gets it", () => {
    const sira = ["--no-traffic --tag aday", "Açmadan yokla", "update-traffic kcd-hukuk --to-latest", "Yayını yokla", "--remove-tags aday"].map((x) => yml.indexOf(x));
    expect(sira.every((n) => n > 0)).toBe(true);
    expect([...sira].sort((a, b) => a - b)).toEqual(sira);
    const aday = yml.slice(yml.indexOf("Açmadan yokla"), yml.indexOf("Yayına al"));
    expect(aday).toContain('"$ADAY/aktarici/durum"');
    expect(aday).toContain('"$ADAY/aktarici/saglik"'); // R-30: the database is read before traffic moves
    expect(aday).not.toMatch(/continue-on-error/);
  });

  it("labels a published version by itself, in a job that can write tags and nothing else", () => {
    const etiket = yml.slice(yml.indexOf("\n  etiket:"));
    expect(etiket).toMatch(/needs: yayin\b/);
    expect(etiket).toMatch(/permissions:\n {6}contents: write\n/);
    expect(etiket).not.toMatch(/id-token|uses:|npm|gcloud/);
    expect(etiket).toMatch(/refs\/tags\/\$ad/);
    expect(yml.match(/: write/g)).toHaveLength(2);
  });

  it("goes back to the version that was serving when the check after publishing fails", () => {
    expect(yml.indexOf("onceki=$(")).toBeGreaterThan(0);
    expect(yml.indexOf("onceki=$(")).toBeLessThan(yml.indexOf("gcloud run deploy kcd-hukuk"));
    const donus = yml.slice(yml.indexOf("önceki sürüme dön"));
    expect(donus).toMatch(/if: failure\(\) && steps\.yayinla\.outputs\.onceki != ''/);
    expect(donus).toMatch(/update-traffic kcd-hukuk --to-revisions "\$ONCEKI=100"/);
  });
});
