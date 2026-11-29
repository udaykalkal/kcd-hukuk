/** Optional office policy keyed by exact provider and model version. Absent settings retain existing adapters. */
export function modelProfili(saglayici, model, istem, ayar = process.env.KCD_MODEL_PROFILLERI) {
  if (!ayar) return {};
  let profil;
  try {
    profil = JSON.parse(ayar)[saglayici + ":" + model];
  } catch {
    throw { kod: "model_politikasi" };
  }
  if (!profil || typeof profil !== "object" || Array.isArray(profil)) throw { kod: "model_politikasi" };
  if (
    !Number.isSafeInteger(profil.girdiBayt) ||
    profil.girdiBayt < 1 ||
    !Number.isSafeInteger(profil.ciktiToken) ||
    profil.ciktiToken < 1 ||
    profil.ciktiToken > 32000
  )
    throw { kod: "model_politikasi" };
  if (profil.gorevler !== undefined) {
    const baslik = /^GÖREV\n([^\r\n]+)/u.exec(istem)?.[1]?.split(" · ")[0];
    if (!Array.isArray(profil.gorevler) || !baslik || !profil.gorevler.includes(baslik))
      throw { kod: "model_politikasi" };
  }
  if (Buffer.byteLength(istem) > profil.girdiBayt) throw { kod: "istem_buyuk" };
  if (profil.tokenAlani && !["max_tokens", "max_completion_tokens"].includes(profil.tokenAlani))
    throw { kod: "model_politikasi" };
  return {
    ciktiToken: profil.ciktiToken,
    tokenAlani: profil.tokenAlani || "max_tokens",
    eforDestegi: profil.eforDestegi === true,
  };
}
