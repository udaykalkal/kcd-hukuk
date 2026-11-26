// ONE-TIME import: reads the office's old Google Sheets and loads the new database (docs/VERITABANI.md §8.6).
// Run on the owner's computer on switch night; never part of the page or of the service. Reads Google with GET only;
// removes nothing anywhere. Without --yaz it writes nothing. Prints names and counts, never a cell or a token.
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { sheetsKitabiOku } from "./sheetsKopyasi.mjs";
import { kes, tabloDeposu } from "../hizmet/aktarici/tabloDeposu.mjs";
import { ORTAMLAR, veritabaniKapisi } from "../hizmet/aktarici/veritabani.mjs";
import { gizliSekmeMi } from "../hizmet/aktarici/yedek.mjs";

const KULLANIM = `Kullanım: node araclar/ice-aktar.mjs [--dosyalar id1,id2,...] [--yaz] [--uzerine-yaz] [--ortam deneme|canli] [--canli-yaz]

  Ortam değişkenleri:
    KCD_GOOGLE_JETON  tabloları okuyabilen Google erişim jetonu (örnek: "gcloud auth login --enable-gdrive-access",
                      ardından "gcloud auth print-access-token")
    KCD_DB_JETON      veritabanına yazabilen erişim jetonu (yalnız --yaz ile gerekir)
    KCD_PROJE         Google Cloud proje kimliği (yalnız --yaz ile gerekir)
    KCD_TABLOLAR      --dosyalar verilmezse: bağlantı dosyası ve bütün tablo dosyalarının kimlikleri, virgülle

  --yaz           veritabanına yazar (verilmezse yalnız okur ve sayar)
  --uzerine-yaz   veritabanında zaten bulunan dosyanın üzerine yazar (oradaki sonraki değişiklikler kalmaz)
  --canli-yaz     --ortam canli ile birlikte zorunlu

  Kimse çalışmazken çalıştırın. Yazdıktan sonra her sekme geri okunur ve karşılaştırılır.`;

function secenekOku(argv, env) {
  const s = { yaz: false, uzerine: false, ortam: "deneme", canliYaz: false, dosyalar: env.KCD_TABLOLAR ?? "" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--yaz") s.yaz = true;
    else if (a === "--uzerine-yaz") s.uzerine = true;
    else if (a === "--canli-yaz") s.canliYaz = true;
    else if (a === "--ortam") s.ortam = argv[++i] ?? "";
    else if (a === "--dosyalar") s.dosyalar = argv[++i] ?? "";
    else return { hata: `Bilinmeyen seçenek: ${a}` };
  }
  s.dosyalar = [...new Set(String(s.dosyalar).split(",").map((x) => x.trim()).filter(Boolean))];
  if (!ORTAMLAR.includes(s.ortam)) return { hata: `Bilinmeyen ortam: ${s.ortam}` };
  if (s.yaz && s.ortam === "canli" && !s.canliYaz) return { hata: "Gerçek ortama yazmak için --canli-yaz da gerekir." };
  if (s.dosyalar.length === 0) return { hata: "Dosya listesi yok (--dosyalar ya da KCD_TABLOLAR)." };
  if (!env.KCD_GOOGLE_JETON) return { hata: "KCD_GOOGLE_JETON yok." };
  if (s.yaz && (!env.KCD_DB_JETON || !env.KCD_PROJE)) return { hata: "Yazmak için KCD_DB_JETON ve KCD_PROJE gerekir." };
  return { s };
}

/** The database door asks Google's server-side identity service; on a computer the answer comes from the two variables. */
const kimlikli = (getir, env) => async (adres, init) => {
  if (!adres.startsWith("http://metadata.google.internal/")) return getir(adres, init);
  const govde = adres.endsWith("/token") ? JSON.stringify({ access_token: env.KCD_DB_JETON, expires_in: 3000 }) : env.KCD_PROJE;
  return { status: 200, text: async () => govde, json: async () => JSON.parse(govde) };
};

const doluSatir = (s) => kes(s.hucre).length;

/** Returns the exit code: 0 done, 1 stopped (said why), 2 wrong use. */
export async function iceAktar({ argv, env, getir = fetch, yaz = console.log, saat = () => new Date() }) {
  const o = secenekOku(argv, env);
  if (o.hata) {
    yaz(`${o.hata}\n\n${KULLANIM}`);
    return 2;
  }
  const { s } = o;

  // everything is read before anything is written: one unreadable file stops the whole run
  const kitaplar = [];
  for (const dosya of s.dosyalar) {
    const y = await sheetsKitabiOku({ getir, jeton: env.KCD_GOOGLE_JETON, dosya });
    if (!y.ok) {
      yaz(`Okunamadı: ${dosya} (${y.kod}). Hiçbir şey yazılmadı.`);
      return 1;
    }
    yaz(`${dosya} · ${y.kitap.ad}`);
    // the old accounts workbook held passwords and keys: such tabs never go into the database
    const sekmeler = y.kitap.sekmeler.filter((t) => !gizliSekmeMi(t.ad));
    for (const t of y.kitap.sekmeler) yaz(gizliSekmeMi(t.ad) ? `  ${t.ad} · aktarılmaz (şifre ve anahtar sekmesi)` : `  ${t.ad} · ${doluSatir(t)} dolu satır`);
    if (sekmeler.length) kitaplar.push({ dosya, kitap: { ...y.kitap, sekmeler } });
  }
  if (!s.yaz) {
    yaz(`\nDENEME ÇALIŞMASI: ${kitaplar.length} dosya okundu, veritabanına hiçbir şey yazılmadı. Yazmak için --yaz.`);
    return 0;
  }

  const canliAcik = () => s.ortam === "canli" && s.canliYaz;
  const kapi = veritabaniKapisi({ getir: kimlikli(getir, env), saat, canliAcik });
  const yeniDepo = () => tabloDeposu({ kapi, canliAcik, saat });
  const depo = yeniDepo();

  // nothing already in the database is replaced unless asked for: after the switch the database is the newer side
  const varOlan = [];
  for (const { dosya } of kitaplar) {
    const b = await depo.bilgi(s.ortam, dosya);
    if (b.ok) varOlan.push(dosya);
    else if (b.kod !== "dosya_yok") {
      yaz(`Veritabanı okunamadı (${b.kod}). Hiçbir şey yazılmadı.`);
      return 1;
    }
  }
  if (varOlan.length && !s.uzerine) {
    yaz(`Veritabanında zaten var: ${varOlan.join(", ")}. Hiçbir şey yazılmadı. Üzerine yazmak istiyorsanız --uzerine-yaz.`);
    return 1;
  }

  for (const { dosya, kitap } of kitaplar) {
    const y = await depo.dosyaYaz(s.ortam, dosya, "ice-aktar", kitap);
    if (!y.ok) {
      yaz(`Yazılamadı: ${dosya} (${y.kod}). Bu dosyadan öncekiler yazıldı; sorunu giderip --uzerine-yaz ile yeniden çalıştırın.`);
      return 1;
    }
    yaz(`Yazıldı: ${dosya}`);
  }

  // read back by a fresh store, so the answer comes from the database and not from memory
  const taze = yeniDepo();
  let farkli = 0;
  for (const { dosya, kitap } of kitaplar) {
    for (const t of kitap.sekmeler) {
      const y = await taze.oku(s.ortam, dosya, `'${t.ad.replace(/'/g, "''")}'`);
      if (!y.ok || !isDeepStrictEqual(kes(y.degerler[0]), kes(t.hucre))) {
        farkli++;
        yaz(`FARK: ${dosya} · ${t.ad}`);
      }
    }
  }
  if (farkli) {
    yaz(`\n${farkli} sekme aynı değil. Programı bu veriyle açmayın.`);
    return 1;
  }
  yaz(`\n${kitaplar.length} dosya yazıldı (ortam: ${s.ortam}); her sekme geri okunup karşılaştırıldı: aynı.`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await iceAktar({ argv: process.argv.slice(2), env: process.env });
}
