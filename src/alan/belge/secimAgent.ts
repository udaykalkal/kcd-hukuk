import { etiketliBloklariOku, onTemizle } from "../../cekirdek/yapiliYanit";
import { tutumDegisiklikleri } from "./hukukiTutum";
import { duzMetindenParagraflar, secimBosMu, secimDuzelt, secimParagraflari, yapistir } from "./bicim";
import type { Secim } from "./bicim";
import type { Paragraf } from "./kagit";

/** The quick actions of the bar that appears over selected words. */
export const SECIM_EYLEMLERI: readonly { ad: string; talimat: string }[] = [
  { ad: "Yeniden yaz", talimat: "Anlamı değiştirmeden daha iyi bir anlatımla yeniden yaz." },
  { ad: "Kısalt", talimat: "Anlamı ve hukuki içeriği koruyarak daha kısa yaz." },
  { ad: "Güçlendir", talimat: "Savın dayanağını, delil ile sonuç ilişkisini ve muhtemel karşı savı değerlendir. Seçili metni yalnız verilen olgularla güçlendir. Dayanak eksikse YETERSIZ_KAYNAK ve gereken delili yaz." },
  { ad: "Sadeleştir", talimat: "Daha sade ve anlaşılır bir Türkçeyle yaz; anlamı koru." },
  { ad: "Hukuki dili düzelt", talimat: "Hukuki terimleri ve dilekçe üslubunu düzelt; anlamı ve olguları değiştirme." },
];

/** Most alternatives shown at once. */
export const SECENEK_AZAMI = 3;
/** What "3 seçenek" asks when the lawyer wrote nothing. */
export const SECENEK_VARSAYILAN = "Anlamı koruyarak, birbirinden farklı üslup ve yapılarla yaz.";
const GECMIS_AZAMI = 6;

/** The selected words, exactly; paragraphs joined by a blank line; "" when nothing is selected. */
export function secimMetni(par: readonly Paragraf[], s: Secim): string {
  const d = secimDuzelt(par, s);
  if (secimBosMu(d)) return "";
  return secimParagraflari(par, d).map((p) => p.metin).join("\n\n");
}

/** True while the words at the selection are still the words the Agent was asked about. */
export const secimAyniMi = (par: readonly Paragraf[], s: Secim, eski: string): boolean => secimMetni(par, s) === eski;

/** The kept-text rule every rewrite request carries. */
const SECIM_KURALI = "Metin bir hukuk bürosunun dilekçe taslağından seçilmiş bir parçadır. Olguları, isimleri, tarihleri ve tutarları değiştirme; kaynak ya da karar uydurma.";

/**
 * The request in two parts: the instruction (`soru`, trusted) and the selected words (`secim`, document text), which the
 * request builder fences on its own. No document text is inside the question. Several versions are asked as `@@SECENEK n`.
 */
export function secimIstemiAyrik(talimat: string, metin: string, adet: number): { soru: string; secim: string } {
  const n = Math.min(Math.max(adet, 1), SECENEK_AZAMI);
  const ayrik = "Seçili metin ayrı blokta, düzenlenecek seçim olarak verilmiştir.";
  if (n <= 1) return { soru: `Seçili metni şu talimata göre yeniden yaz: "${talimat}". ${SECIM_KURALI} ${ayrik} Yalnız yeni metni yaz; açıklama, başlık ya da tırnak ekleme.`, secim: metin };
  const satirlar = Array.from({ length: n }, (_, i) => `"@@SECENEK ${i + 1}"`).join(", ");
  return {
    soru: `Seçili metni şu talimata göre ${n} farklı yolla yeniden yaz: "${talimat}". ${SECIM_KURALI} ${ayrik} Her sürüm birbirinden belirgin biçimde ayrı olsun. Yalnız sürümleri yaz; her sürümün önüne tek başına bir satırda ${satirlar} yaz. Açıklama ekleme.`,
    secim: metin,
  };
}

/**
 * The old shape: ONE string with the selected words inside the question. Kept so the screens built before the split still work;
 * new code calls `secimIstemiAyrik`, which keeps document text out of the question.
 */
export function secimIstemi(talimat: string, metin: string, adet: number): string {
  const { soru, secim } = secimIstemiAyrik(talimat, metin, adet);
  return `${soru}\n\n${["Seçili metin", secim].join(":\n")}`;
}

const tirnakSoy = (m: string): string => m.trim().replace(/^[“"„”']([\s\S]*)[”"“']$/, "$1").trim();

/** The alternatives in the model's answer: `@@SECENEK n` blocks, else the old numbered lines (`### n`), else the whole answer; empty / repeated / unchanged ones dropped. */
export function secenekleriOku(yanit: string, adet: number, eski: string): string[] {
  const bloklar = etiketliBloklariOku(yanit, "secenek");
  const parcalar = bloklar.length > 0 ? bloklar : [onTemizle(yanit)];
  const gorulen = new Set<string>([eski.trim()]);
  const sonuc: string[] = [];
  for (const p of parcalar) {
    const m = tirnakSoy(p);
    if (!m || gorulen.has(m)) continue;
    gorulen.add(m);
    sonuc.push(m);
  }
  return sonuc.slice(0, Math.max(1, Math.min(adet, SECENEK_AZAMI)));
}

/** A line of document text that would pass for one of the markers of `secimBaglami` loses its opening bracket. */
const isaretSavun = (metin: string): string => metin.replace(/^\s*\[(?=\s*(?:Önceki paragraf|Sonraki paragraf|SEÇİLİ METİN))/gimu, "(");

/**
 * The text of a rewrite request: the selected paragraphs, marked, with the paragraph before and the paragraph after, so the model
 * sees how the words sit in the paper without the whole paper. With `tumBelge` the whole paper is sent, the selected paragraphs
 * marked. Paragraphs between the first and the last selected one belong to the selection. "" when no id matches.
 */
export function secimBaglami(paragraflar: readonly Paragraf[], seciliIdler: readonly string[], secenek: { tumBelge?: boolean } = {}): string {
  const dizinler = paragraflar.map((p, i) => (seciliIdler.includes(p.id) ? i : -1)).filter((i) => i >= 0);
  if (dizinler.length === 0) return "";
  const bas = Math.min(...dizinler);
  const son = Math.max(...dizinler);
  const sec = paragraflar.slice(bas, son + 1).map((p) => isaretSavun(p.metin)).join("\n\n");
  const oncesi = paragraflar[bas - 1];
  const sonrasi = paragraflar[son + 1];
  if (secenek.tumBelge) {
    const once = paragraflar.slice(0, bas).map((p) => isaretSavun(p.metin));
    const sonra = paragraflar.slice(son + 1).map((p) => isaretSavun(p.metin));
    return [...once, `[SEÇİLİ METİN]\n${sec}\n[SEÇİLİ METİN SONU]`, ...sonra].join("\n\n");
  }
  return [oncesi ? `[Önceki paragraf]\n${isaretSavun(oncesi.metin)}` : "", `[SEÇİLİ METİN]\n${sec}`, sonrasi ? `[Sonraki paragraf]\n${isaretSavun(sonrasi.metin)}` : ""].filter(Boolean).join("\n\n");
}

/** The paragraphs with the selected words replaced by `yeni` (one paragraph per line); the rest of the paper stays. */
export function secimDegistirilmis(par: readonly Paragraf[], s: Secim, yeni: string, yeniId: () => string) {
  return yapistir(par, secimDuzelt(par, s), duzMetindenParagraflar(yeni), yeniId);
}

/** The lawyer's recent instructions, newest first, without repeats (case aside), six at most. */
export function talimatGecmisi(liste: readonly string[], yeni: string): string[] {
  const t = yeni.trim();
  if (!t) return [...liste];
  return [t, ...liste.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, GECMIS_AZAMI);
}

/** The facts a rewrite must keep: numbers of any kind (dates, amounts, esas / karar / madde numbers). */
export function korunanlar(metin: string): string[] {
  return [...new Set(metin.match(/\d+(?:[./,]\d+)*/g) ?? [])];
}

/** The facts of `eski` that `yeni` no longer carries: the Agent must not drop or change them without saying so. */
export function kaybolanBilgi(eski: string, yeni: string): string[] {
  const mevcut = new Set(korunanlar(yeni));
  return [...korunanlar(eski).filter(k => !mevcut.has(k)), ...tutumDegisiklikleri(eski,yeni)];
}

const SERBEST_ROLLER = new Set(["govde", "madde"]);
const ROL_AD: Record<string, string> = { baslik: "başlık", bolum: "bölüm başlığı", imza: "imza bloğu", ek: "ek", taraf: "taraf bloğu" };

/** The fixed parts of a şablon (heading, party block, signature …) that the selection touches, by name. */
export function sabitBolumler(par: readonly Paragraf[], s: Secim): string[] {
  const d = secimDuzelt(par, s);
  const adlar: string[] = [];
  for (let i = d.bas.p; i <= d.son.p; i++) {
    const rol = par[i]?.rol as string | undefined;
    if (rol && !SERBEST_ROLLER.has(rol)) adlar.push(ROL_AD[rol] ?? rol);
  }
  return [...new Set(adlar)];
}
