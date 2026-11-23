import { readFileSync, readdirSync } from "node:fs";

const YAZAR = /^(ofis|program|ikisi)$/;
const GIZLI = new Set(["-", "gelirPara", "kimlik", "ad", "iletisim", "serbest"]);
const SEKME_AD = ["DAVALAR", "İCRA", "SORUŞTURMA", "ARABULUCULUK"];

function tikler(s) {
  return [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
}

function turOku(s) {
  const t = tikler(s)[0];
  return t || undefined;
}

function yazarOku(s) {
  const m = s.trim().match(YAZAR);
  return m ? m[1] : undefined;
}

function gizlilikOku(s) {
  const t = s.replace(/`/g, "").trim();
  if (t === "—" || t === "–") return "-";
  return GIZLI.has(t) ? t : undefined;
}

function takmaOku(s) {
  const t = s.trim();
  if (t === "—" || t === "–" || t === "-" || t === "") return [];
  if (/DAVALAR|İCRA|SORUŞTURMA|ARABULUCULUK|\bothers\b/.test(s)) return undefined;
  const liste = tikler(s);
  return liste.length ? liste : undefined;
}

/** Tab-labelled alias cells. `undefined` means the cell is not a plain list. */
function takmaSekme(s) {
  if (!/DAVALAR|İCRA|SORUŞTURMA|ARABULUCULUK|\bothers\b/.test(s)) return null;
  const parca = s.split(" · ");
  const sonuc = {};
  for (const p of parca) {
    const m = p.match(/^([^:]+):\s*(.*)$/);
    if (!m) return undefined;
    const etiket = m[1].trim();
    const govde = m[2].trim();
    const liste = govde === "none" || govde === "—" ? [] : tikler(govde);
    if (govde !== "none" && govde !== "—" && !liste.length) return undefined;
    const adlar = etiket === "others" ? SEKME_AD.filter((a) => a !== "DAVALAR") : etiket.split(",").map((x) => x.trim());
    for (const ad of adlar) {
      if (!SEKME_AD.includes(ad)) return undefined;
      sonuc[ad] = [...(sonuc[ad] ?? []), ...liste];
    }
  }
  return sonuc;
}

function sekmeParantez(p) {
  const dis = p.replace(/`[^`]*`/g, "");
  const hepsi = [...dis.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]);
  for (let i = hepsi.length - 1; i >= 0; i--) {
    const adlar = hepsi[i].split(",").map((x) => x.trim());
    if (adlar.length && adlar.every((a) => SEKME_AD.includes(a) || a === "others")) return hepsi[i];
  }
  return null;
}

function baslikParca(h) {
  const temiz = h.replace(/\*\([^)]*\)\*/g, "");
  if (!temiz.includes("`")) return [{ ad: temiz.trim(), sekmeler: null }].filter((x) => x.ad && x.ad !== "(copied cells)");
  return temiz
    .split(" · ")
    .map((p) => ({ ad: tikler(p)[0] ?? "", sekmeler: sekmeParantez(p) }))
    .filter((x) => x.ad && !x.ad.startsWith("("));
}

function satirEkle(out, kaynak, sekme, baslik, takma, tur, yazar, gizlilik) {
  if (!baslik) return;
  out.push({ kaynak, sekme, baslik, takma, tur, yazar, gizlilik });
}

function varsayilanSekme(dosya, h2) {
  const ad = dosya.split("/").pop();
  if (ad === "baglanti-dosyasi.md") return [h2];
  if (ad === "dosya-listesi.md") {
    if (h2.startsWith("1.")) return SEKME_AD;
    if (h2.startsWith("2.")) return ["DAVALAR"];
    if (h2.startsWith("3.")) return ["İCRA"];
    if (h2.startsWith("4.")) return ["SORUŞTURMA"];
    if (h2.startsWith("5.")) return ["ARABULUCULUK"];
    if (h2.startsWith("6.")) return ["SİLİNENLER"];
  }
  if (ad === "durusma-listesi.md" && h2.startsWith("1.")) return ["DURUŞMA"];
  if (ad === "muvekkil-listesi.md") return ["MÜVEKKİL"];
  if (ad === "gelir.md") {
    if (h2.startsWith("TAHSILAT")) return ["TAHSILAT"];
    if (h2.startsWith("ANLASMA")) return ["ANLAŞMA"];
    if (h2.startsWith("TAKSİTLER")) return ["TAKSİTLER"];
  }
  if (ad === "masraf.md") {
    if (h2.startsWith("MASRAF DEFTERİ")) return ["MASRAF DEFTERİ"];
    if (h2.startsWith("MÜVEKKİL BAKİYELERİ")) return ["MÜVEKKİL BAKİYELERİ"];
  }
  if (ad === "uygulama-kayitlari.md" && h2 !== "File" && h2 !== "Açık sorular" && !h2.startsWith("KARARLAR") && h2 !== "SİLİNENLER") return [h2];
  return [];
}

function sekmeFiltre(paren, varsayilan) {
  if (!paren) return varsayilan;
  const adlar = paren.split(",").map((x) => x.trim());
  if (adlar.length === 1 && adlar[0] === "others") return varsayilan.filter((a) => a !== "DAVALAR");
  if (!adlar.length || !adlar.every((a) => SEKME_AD.includes(a))) return varsayilan;
  return adlar;
}

function yediSutun(dosya, out) {
  const lines = readFileSync(dosya, "utf8").split("\n");
  let h2 = "";
  let aktif = false;
  for (const line of lines) {
    if (line.startsWith("## ")) h2 = line.replace(/^##\s*/, "");
    if (/^\| Heading \| Aliases \| Type \| Required \| Writer \| Privacy \| Notes \|/.test(line)) {
      aktif = true;
      continue;
    }
    if (aktif && /^\|---/.test(line)) continue;
    if (aktif && !line.startsWith("|")) {
      aktif = false;
      continue;
    }
    if (!aktif) continue;
    const c = line.split("|").slice(1, -1).map((s) => s.trim());
    if (c.length < 6) continue;
    const parcalar = baslikParca(c[0]);
    const tur = turOku(c[2]);
    const yazar = yazarOku(c[4]);
    const gizlilik = gizlilikOku(c[5]);
    const etiketli = takmaSekme(c[1]);
    const duz = etiketli === null ? takmaOku(c[1]) : undefined;
    for (const p of parcalar) {
      const sekmeler = sekmeFiltre(p.sekmeler, varsayilanSekme(dosya, h2));
      for (const sekme of sekmeler) {
        const takma = etiketli && etiketli !== undefined ? (etiketli[sekme] ?? []) : duz;
        satirEkle(out, `${dosya} ${h2}`, sekme, p.ad, takma, tur, yazar, gizlilik);
      }
    }
  }
}

function genelSilinen(out) {
  const lines = readFileSync("docs/sozlesme/genel.md", "utf8").split("\n");
  let aktif = false;
  for (const line of lines) {
    if (/^\| # \| Heading \| Type \| Privacy \| Notes \|/.test(line)) {
      aktif = true;
      continue;
    }
    if (aktif && /^\|---/.test(line)) continue;
    if (aktif && !line.startsWith("|")) break;
    if (!aktif) continue;
    const c = line.split("|").slice(1, -1).map((s) => s.trim());
    const baslik = tikler(c[1] ?? "")[0] ?? (c[1] ?? "");
    if (!baslik || baslik === "Heading" || baslik.startsWith("(")) continue;
    satirEkle(out, "genel.md §5", "SİLİNENLER", baslik, [], turOku(c[2] ?? ""), undefined, gizlilikOku(c[3] ?? ""));
  }
}

function ekstreVeMutabakat(out) {
  const lines = readFileSync("docs/sozlesme/masraf.md", "utf8").split("\n");
  let ekstre = false;
  let mutabakat = false;
  for (const line of lines) {
    if (/^\| Cell \/ heading \| Type \| Writer \| Privacy \| Content \|/.test(line)) {
      ekstre = true;
      continue;
    }
    if (/^\| Heading \| Type \| Content /.test(line)) {
      mutabakat = true;
      continue;
    }
    if ((ekstre || mutabakat) && /^\|---/.test(line)) continue;
    if (ekstre && !line.startsWith("|")) {
      ekstre = false;
      continue;
    }
    if (mutabakat && !line.startsWith("|")) break;
    if (ekstre) {
      const c = line.split("|").slice(1, -1).map((s) => s.trim());
      const hucre = c[0] ?? "";
      if (!hucre.includes("SATIR") && !hucre.includes("TARİH") && hucre !== "BAKİYE") continue;
      const tur = turOku(c[1] ?? "");
      const yazar = yazarOku(c[2] ?? "");
      const basliklar = hucre.includes("·") ? hucre.split("·").map((s) => (tikler(s)[0] ?? s).trim()) : [hucre.replace(/\s*\(.*\)$/, "").trim()];
      for (const baslik of basliklar) {
        if (!baslik || baslik.startsWith("(")) continue;
        const gizlilik = baslik === "AÇIKLAMA" && c[3]?.includes("serbest") ? "serbest" : gizlilikOku(c[3] ?? "");
        satirEkle(out, "masraf.md ekstre", "EKSTRE", baslik === "{büro} NO" ? "{büro} NO" : baslik, [], tur, yazar, gizlilik);
      }
    }
    if (mutabakat) {
      const c = line.split("|").slice(1, -1).map((s) => s.trim());
      const baslik = c[0] ?? "";
      if (!baslik || baslik === "Heading") continue;
      const gizlilik = (c[2] ?? "").includes("Privacy") ? gizlilikOku((c[2] ?? "").replace(/.*Privacy\s*/, "")) : undefined;
      satirEkle(out, "masraf.md mutabakat", "MUTABAKAT", baslik, [], turOku(c[1] ?? ""), undefined, gizlilik);
    }
  }
}

function yilIzgarasi(out) {
  const lines = readFileSync("docs/sozlesme/gelir.md", "utf8").split("\n");
  let aktif = false;
  for (const line of lines) {
    if (/^\| Cell role \| How it is found \| Type \| Writer \| Privacy \| Notes \|/.test(line)) {
      aktif = true;
      continue;
    }
    if (aktif && /^\|---/.test(line)) continue;
    if (aktif && !line.startsWith("|")) break;
    if (!aktif) continue;
    const c = line.split("|").slice(1, -1).map((s) => s.trim());
    const rol = c[0] ?? "";
    const ad = rol.startsWith("MÜVEKKİL") ? "MÜVEKKİL" : rol.startsWith("NET") ? "NET" : rol.startsWith("Month name") ? "OCAK" : "";
    if (!ad) continue;
    satirEkle(out, "gelir.md yıl ızgarası", "YIL", ad, [], turOku(c[2] ?? ""), yazarOku(c[3] ?? ""), gizlilikOku(c[4] ?? ""));
  }
}

/** One stated mark per column. A mark stays empty when the rows that state it disagree. */
export function sozlesmeSatirlari() {
  const ham = [];
  for (const f of readdirSync("docs/sozlesme").filter((x) => x.endsWith(".md"))) yediSutun(`docs/sozlesme/${f}`, ham);
  genelSilinen(ham);
  yilIzgarasi(ham);
  ekstreVeMutabakat(ham);
  satirEkle(ham, "gelir.md SİLİNENLER", "SİLİNENLER GELİR", "ÖZET", undefined, undefined, undefined, "gelirPara");
  return ham;
}

export function anlasilan(satirlar) {
  const grup = new Map();
  for (const s of satirlar) {
    const anahtar = `${s.sekme}\n${s.baslik}`;
    const g = grup.get(anahtar) ?? { sekme: s.sekme, baslik: s.baslik, kaynak: [] };
    g.kaynak.push(s);
    grup.set(anahtar, g);
  }
  const sonuc = [];
  const catisma = [];
  for (const g of grup.values()) {
    const bir = (ad) => {
      const degerler = [...new Set(g.kaynak.map((s) => s[ad]).filter((v) => v !== undefined))];
      if (degerler.length > 1) {
        catisma.push(`${g.sekme} ${g.baslik} ${ad}: ${degerler.join(" / ")}`);
        return undefined;
      }
      return degerler[0];
    };
    const takmaListe = g.kaynak.map((s) => s.takma).filter((v) => v !== undefined);
    let takma;
    if (takmaListe.length) {
      const ilk = JSON.stringify(takmaListe[0]);
      takma = takmaListe.every((v) => JSON.stringify(v) === ilk) ? takmaListe[0] : undefined;
      if (takma === undefined) catisma.push(`${g.sekme} ${g.baslik} takma`);
    }
    sonuc.push({ sekme: g.sekme, baslik: g.baslik, tur: bir("tur"), yazar: bir("yazar"), gizlilik: bir("gizlilik"), takma });
  }
  return { sonuc, catisma };
}
