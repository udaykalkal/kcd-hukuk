// KCD aktarıcı: runs one question through a ROLE's own list of models (19-S-02). The first attempt goes to the first candidate; when it
// is refused, rate-limited, fails, or shows no sign of life (no thinking, no text) in time, the next candidate of the SAME role is tried.
// Every question is thought through deeply (05.12.2026), so a model that keeps showing that it is thinking is waited for: it is left only
// when it falls silent or the thinking has taken all it may. Never a model outside the role's list, never after the first piece of text.

/** How long an attempt may show no sign of life (no thinking, no text) while another attempt is still to come. */
export const ILK_YASAM_MS = 45_000;
/** The same for the last attempt: nobody to hand over to, so it is waited for longer. */
export const SON_ILK_YASAM_MS = 300_000;
/** The longest silence of a model that has started thinking, before its first word. */
export const DUSUNME_SESSIZ_MS = 180_000;
/** The longest the thinking may last in all before the first word. */
export const DUSUNME_AZAMI_MS = 600_000;

/** Failures that mean "this model cannot answer now": the next candidate may. Anything else (a refusal of the content, a too long question, a stop by the person) ends the question. */
export const YEDEGE_GECEN = new Set(["anahtar_red", "limit", "model_yok", "bakiye_yok", "kredi_yok", "saglayici_hata", "ulasilamadi", "zaman_asimi", "bos_yanit"]);

/**
 * `denemeler` = [{ adayNo, aday, kayit }] (roller.mjs). `cagir(deneme, { yaz, dusun, sinyal })` makes one attempt and returns its result or throws
 * `{ kod }`. `yaz(parca)` and `dusun()` are the callers' own and are passed on. Returns `{ sonuc, deneme, yedek }`; throws the last `{ kod }`.
 * `akis` false (a plain answer) has no signs of life to watch, so only a failure moves on.
 */
export async function rolCalistir({ denemeler, cagir, yaz, dusun, sinyal, akis = true, sureler = {} }) {
  const ilkYasam = sureler.ilkYasam ?? ILK_YASAM_MS;
  const sonIlkYasam = sureler.sonIlkYasam ?? SON_ILK_YASAM_MS;
  const metinBekle = sureler.metinBekle ?? DUSUNME_SESSIZ_MS;
  const dusunmeAzami = sureler.dusunmeAzami ?? DUSUNME_AZAMI_MS;
  let sonHata = { kod: "anahtar_yok" };
  for (let i = 0; i < denemeler.length; i++) {
    if (sinyal?.aborted) throw { kod: "durduruldu" };
    const deneme = denemeler[i];
    // a later candidate to hand over to? (another key of the same provider is also somebody to hand over to)
    const sonMu = i === denemeler.length - 1;
    const kes = new AbortController();
    const disaridan = () => kes.abort();
    sinyal?.addEventListener("abort", disaridan, { once: true });
    let zamanAsimi = false;
    let yazildi = false;
    let dusunmeSonu = 0;
    let sayac = null;
    const kur = (ms) => {
      clearTimeout(sayac);
      sayac = setTimeout(() => { zamanAsimi = true; kes.abort(); }, ms);
    };
    if (akis) kur(sonMu ? sonIlkYasam : ilkYasam);
    try {
      const sonuc = await cagir(deneme, {
        sinyal: kes.signal,
        yaz: (parca) => {
          yazildi = true;
          clearTimeout(sayac); // the provider's own silence limits take over from the first word
          yaz?.(parca);
        },
        dusun: () => {
          if (!yazildi && akis) {
            // every sign starts the silence limit again, never past the end the first one set
            dusunmeSonu ||= Date.now() + dusunmeAzami;
            kur(Math.max(1, Math.min(metinBekle, dusunmeSonu - Date.now())));
          }
          dusun?.();
        },
      });
      return { sonuc, deneme, yedek: deneme.adayNo > 0 };
    } catch (e) {
      const kod = zamanAsimi && !yazildi ? "zaman_asimi" : e && typeof e.kod === "string" ? e.kod : "ulasilamadi";
      sonHata = { kod };
      // the person's own stop, or any failure once the answer has begun, ends it here: half an answer is never mixed with another model's
      if (sinyal?.aborted || yazildi || !YEDEGE_GECEN.has(kod)) throw sonHata;
    } finally {
      clearTimeout(sayac);
      sinyal?.removeEventListener("abort", disaridan);
    }
  }
  throw sonHata;
}
