import type { ModelAkisi, Oturum } from "../oturum/oturum";
import { asistanIste, type AsistanSonucu } from "./asistanIste";

/** How many of the newest files of the dosya's folder the summary reads. */
export const OZET_BELGE_SAYISI = 12;

/** Longest summary the office keeps (the `ozetKaydet` command refuses more). */
export const OZET_SINIRI = 2000;

const SORU =
  "Bu dosyanın özetini yaz. En çok 1.800 karakter, düz metin, başlıksız kısa paragraflar hâlinde ve şu sırayla: (1) uyuşmazlık nedir ve ne isteniyor; (2) taraflar; (3) bugüne kadar olanlar, tarih sırasıyla; (4) şu anki aşama; (5) sıradaki adım ve tarihi; (6) riskler ve eksik belgeler. Yalnız belgelerde ve dosya bilgilerinde yazanı kullan; bilmediğini yazma, 'belgede yok' de. T.C. kimlik numarası yazma.";

const GUNCELLE = "Önceki özet aşağıda. Yalnız değişen ve eklenen bilgiyi güncelle, doğru olan cümleleri koru.";

/** The question the Agent is asked; `onceki` is the summary being updated. */
export function ozetSorusu(onceki?: string): string {
  return onceki && onceki.trim() ? `${SORU}\n\n${GUNCELLE}\n\n${onceki}` : SORU;
}

/**
 * The Agent's draft of a dosya summary: the 12 most recently changed files at the top of the dosya's Drive folder go
 * through the same request as any Asistan question. Nothing is written: the screen shows the draft for the lawyer.
 */
export async function dosyaOzetiIste(
  oturum: Pick<Oturum, "al" | "modelSor" | "belgeMetni" | "belgeListesi">,
  g: { dosyaNo: string; klasor: string; onceki?: string },
  bugun: string,
  akis?: ModelAkisi,
): Promise<AsistanSonucu> {
  // no folder, or a host that cannot read Drive: the question still goes, from the dosya's own fields alone
  const liste = g.klasor.trim() && oturum.al().belgeli ? await oturum.belgeListesi(g.klasor) : null;
  if (liste && !liste.ok) return liste.p ? { durum: "red", kod: liste.kod, p: liste.p } : { durum: "red", kod: liste.kod };
  const belgeler = (liste?.deger.ogeler ?? [])
    .filter((o) => o.tur === "dosya")
    .sort((a, b) => (a.degisti < b.degisti ? 1 : a.degisti > b.degisti ? -1 : 0))
    .slice(0, OZET_BELGE_SAYISI)
    .map((o) => ({ id: o.id, ad: o.ad }));
  return asistanIste(oturum, { is: "cevap", soru: ozetSorusu(g.onceki), dosya: g.dosyaNo, belgeler }, bugun, akis);
}

/** The draft cut at the last sentence end before the limit. `kisaltildi` tells the screen to say so. */
export function ozetSinirla(metin: string): { metin: string; kisaltildi: boolean } {
  const temiz = metin.trim();
  const harfler = [...temiz];
  if (harfler.length <= OZET_SINIRI) return { metin: temiz, kisaltildi: false };
  const kesik = harfler.slice(0, OZET_SINIRI).join("");
  let son = -1;
  for (const m of kesik.matchAll(/[.!?](?=\s|$)/g)) son = m.index ?? son;
  return { metin: (son > 0 ? kesik.slice(0, son + 1) : kesik).trim(), kisaltildi: true };
}
