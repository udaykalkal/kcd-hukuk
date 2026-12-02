// KCD aktarıcı: the assistant's model ROLES (19-S-01, contract C-rol). The office names a role ("Hızlı", "Ayrıntılı", ...) once, as an
// ordered list of candidates `{ saglayici, model, ucretli }` with a default effort. A request names the role, never a key: the relay
// finds a working office key of the candidate's provider itself, so replacing a key (same provider) changes nothing in the roles.
// Read only: nothing here writes a setting, a key or a record, and a model that is not in the role's own list is never offered.
import { SAGLAYICILAR } from "./modelAdaptor.mjs";

/** The AYARLAR row that holds the roles (compared lower-cased: the page writes `asistanModelleri`). Only an administrator writes it (koruma.mjs). */
export const ROL_AYAR_ANAHTARI = "asistanmodelleri";
export const ROL_EFORLARI = ["low", "medium", "high", "ise_gore"];
const ROL_KIMLIGI = /^[A-Za-z0-9_-]{1,40}$/;
const ROL_AZAMI = 12;
const ADAY_AZAMI = 8;
const kucuk = (s) => String(s ?? "").trim().toLowerCase();

/** The text of the roles row in the rows of AYARLAR (`[[anahtar, değer], …]`); null when the office set none. */
export function rolSatiriniBul(satirlar) {
  const s = (Array.isArray(satirlar) ? satirlar : []).find((r) => Array.isArray(r) && kucuk(r[0]) === ROL_AYAR_ANAHTARI);
  return s && typeof s[1] === "string" && s[1].trim() ? s[1] : null;
}

const adayTemiz = (a) => {
  if (!a || typeof a !== "object") return null;
  const saglayici = typeof a.saglayici === "string" && a.saglayici in SAGLAYICILAR ? a.saglayici : null;
  const model = typeof a.model === "string" ? a.model.trim().slice(0, 200) : "";
  // `ucretli` is the office's own word, kept as written; a missing one counts as paid (the cautious reading)
  // two keys of "another address" are the same provider by name: such a candidate also names its key ("ofis:<id>"), so the right address is used
  const anahtar = saglayici === "diger" && typeof a.anahtar === "string" && /^ofis:[A-Za-z0-9]{1,16}$/.test(a.anahtar) ? a.anahtar : null;
  return saglayici && model ? { saglayici, model, ucretli: a.ucretli !== false, ...(anahtar ? { anahtar } : {}) } : null;
};

/** The old setting: `{ hizli: { anahtar: "ofis:<id>", model }, ayrintili: { … } }`, or a word `"<anahtar>|<model>"` in place of an entry. */
const ESKI_ADLAR = { hizli: { ad: "Hızlı", efor: "ise_gore" }, ayrintili: { ad: "Ayrıntılı", efor: "high" } };

/**
 * The roles of the setting's text, normalised. Understands the new form `{ roller: [...] }` and converts the old one
 * (`saglayiciBul(anahtarBasvurusu)` tells the provider of the key an old entry names). A text that cannot be read gives no roles.
 */
export function rolleriCoz(metin, saglayiciBul = () => null) {
  let v;
  try {
    v = typeof metin === "string" ? JSON.parse(metin) : metin;
  } catch {
    return [];
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) return [];
  if (Array.isArray(v.roller)) {
    const goruldu = new Set();
    return v.roller.slice(0, ROL_AZAMI).flatMap((r) => {
      if (!r || typeof r !== "object" || typeof r.id !== "string" || !ROL_KIMLIGI.test(r.id) || goruldu.has(r.id)) return [];
      const adaylar = (Array.isArray(r.adaylar) ? r.adaylar : []).slice(0, ADAY_AZAMI).map(adayTemiz).filter(Boolean);
      if (!adaylar.length) return [];
      goruldu.add(r.id);
      return [{ id: r.id, ad: typeof r.ad === "string" && r.ad.trim() ? r.ad.trim().slice(0, 60) : r.id, varsayilanEfor: ROL_EFORLARI.includes(r.varsayilanEfor) ? r.varsayilanEfor : "ise_gore", adaylar }];
    });
  }
  // the old form, converted on every read (nothing is written back; the page writes the new form when the office next saves)
  return Object.entries(ESKI_ADLAR).flatMap(([id, { ad, efor }]) => {
    let x = v[id];
    if (typeof x === "string" && x.includes("|")) {
      const i = x.lastIndexOf("|");
      x = { anahtar: x.slice(0, i), model: x.slice(i + 1) };
    }
    if (!x || typeof x !== "object" || typeof x.anahtar !== "string" || typeof x.model !== "string" || !x.model.trim()) return [];
    const saglayici = saglayiciBul(x.anahtar);
    const aday = saglayici ? adayTemiz({ saglayici, model: x.model, ucretli: true, anahtar: x.anahtar }) : null;
    return aday ? [{ id, ad, varsayilanEfor: efor, adaylar: [aday] }] : [];
  });
}

/** Health words in the order a key is preferred; a rejected key is never used. */
const SIRA = { calisiyor: 0, bilinmiyor: 0, ulasilamadi: 1, limit_dolu: 2 };

/**
 * The attempts of a role, in the order they are tried: for each candidate the office keys of its provider that are not known to be
 * rejected (a working or untested key first). `anahtarlar` = the office's whole keys, `saglik(id)` = a key's health word.
 * A candidate with no usable key is skipped, not an error. `adayNo` is the candidate's place in the role's own list.
 */
export function denemeler(rol, anahtarlar, saglik = () => "bilinmiyor") {
  const cikti = [];
  rol.adaylar.forEach((aday, adayNo) => {
    const uygun = anahtarlar
      .filter((k) => k.saglayici === aday.saglayici && (!aday.anahtar || aday.anahtar === `ofis:${k.id}`) && (saglik(k.id) ?? "bilinmiyor") !== "reddedildi")
      .sort((x, y) => (SIRA[saglik(x.id)] ?? 0) - (SIRA[saglik(y.id)] ?? 0));
    for (const kayit of uygun) cikti.push({ adayNo, aday, kayit });
  });
  return cikti;
}
