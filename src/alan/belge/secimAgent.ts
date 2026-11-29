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

/** The request: the instruction and the selected words, and what shape the answer must have. */
export function secimIstemi(talimat: string, metin: string, adet: number): string {
  const kural = "Metin bir hukuk bürosunun dilekçe taslağından seçilmiş bir parçadır. Olguları, isimleri, tarihleri ve tutarları değiştirme; kaynak ya da karar uydurma.";
  if (adet <= 1) return `Aşağıdaki seçili metni şu talimata göre yeniden yaz: "${talimat}". ${kural} Yalnız yeni metni yaz; açıklama, başlık ya da tırnak ekleme.\n\nSeçili metin:\n${metin}`;
  const n = Math.min(adet, SECENEK_AZAMI);
  return `Aşağıdaki seçili metni şu talimata göre ${n} farklı yolla yeniden yaz: "${talimat}". ${kural} Her sürüm birbirinden belirgin biçimde ayrı olsun. Yalnız sürümleri yaz; her sürümün önüne tek başına bir satırda "### 1", "### 2"${n > 2 ? ", \"### 3\"" : ""} yaz. Açıklama ekleme.\n\nSeçili metin:\n${metin}`;
}

const tirnakSoy = (m: string): string => m.trim().replace(/^[“"„”']([\s\S]*)[”"“']$/, "$1").trim();

/** The alternatives in the model's answer: split on the numbered lines, empty / repeated / unchanged ones dropped. */
export function secenekleriOku(yanit: string, adet: number, eski: string): string[] {
  const parcalar = /^#{3}\s*\d+\s*$/m.test(yanit) ? yanit.split(/^#{3}\s*\d+\s*$/m) : [yanit];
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
