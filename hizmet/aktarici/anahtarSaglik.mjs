// KCD aktarıcı: what is known of each office key's health (19-S-03). A key is tried when it is added and once a day (the first
// time an administrator opens the key list that day) ONLY with a call that costs nothing (the provider's list of models); the server never
// sends a question to a model on its own. A refused real request also marks the key. The verdict is one of çalışıyor / reddedildi / limit dolu, with the time, and
// goes out with the key list. Kept in memory only: it is an observation, never a setting, and a restart simply asks again.
// A key is never shown, only its verdict.

/** What a failed try means for the key. `null` = no verdict (the provider or the line failed, which says nothing about the key). */
export const SAGLIK_KODLARI = {
  anahtar_red: "reddedildi",
  limit: "limit_dolu",
};

/** The word for a failed try; anything that is not a verdict on the key is "ulasilamadi". */
export const saglikSozu = (kod) => SAGLIK_KODLARI[kod] ?? "ulasilamadi";

const gunAdi = (ms) => new Date(ms).toISOString().slice(0, 10);

/**
 * `dene(kayit)` makes the one cheap try and throws `{ kod }` when it fails; `simdi()` is the clock.
 * Returns { oku, dene, hepsiniDene, gunlukGerekli, unut }.
 */
export function saglikKur({ dene, simdi = () => Date.now() }) {
  const durum = new Map(); // "<kim>|<id>" → { durum, zaman }
  const anahtar = (kim, id) => `${kim}|${id}`;
  let sonGun = ""; // the day the office keys were last all tried
  const devam = new Map(); // "<kim>|<id>" → the try in flight, so a key is never tried twice at once

  async function bir(kim, kayit) {
    const k = anahtar(kim, kayit.id);
    if (devam.has(k)) return devam.get(k);
    const is = (async () => {
      let sonuc;
      try {
        await dene(kayit);
        sonuc = "calisiyor";
      } catch (e) {
        // a provider with no free call: no verdict (the card says "henüz denenmedi"); real use sets it
        // missing credit (Command Code) says nothing about whether the key is right: no verdict either
        if (e?.kod === "deneme_yok" || e?.kod === "kredi_yok") return durum.get(k) ?? null;
        sonuc = saglikSozu(e && typeof e.kod === "string" ? e.kod : "ulasilamadi");
      }
      const girdi = { durum: sonuc, zaman: new Date(simdi()).toISOString() };
      durum.set(k, girdi);
      return girdi;
    })().finally(() => devam.delete(k));
    devam.set(k, is);
    return is;
  }

  return {
    /** The verdict of one key, or null when it was never tried. */
    oku: (kim, id) => durum.get(anahtar(kim, id)) ?? null,
    /** Tries one key now (when it is added or replaced). */
    dene: bir,
    /** Tries every key of the list; each answer is recorded as it comes. */
    hepsiniDene: (kim, kayitlar) => Promise.all(kayitlar.map((k) => bir(kim, k))),
    /** True once per day (the first call of the day answers true); the caller then runs `hepsiniDene`. */
    gunlukGerekli() {
      const g = gunAdi(simdi());
      if (g === sonGun) return false;
      sonGun = g;
      return true;
    },
    /** A real request that a provider refused marks the key (the only way a verdict is made for a provider with no free call). */
    isaretle(kim, id, sonuc) {
      durum.set(anahtar(kim, id), { durum: sonuc, zaman: new Date(simdi()).toISOString() });
    },
    /** A removed key keeps no verdict. */
    unut: (kim, id) => void durum.delete(anahtar(kim, id)),
  };
}
