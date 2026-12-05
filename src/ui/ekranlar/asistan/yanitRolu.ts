import { asistanModelAdi, rolGorunenAdi } from "../../../oturum/asistanModeller";
import type { Magaza } from "../../../oturum/baglan";
import type { Oturum } from "../../../oturum/oturum";

/** What the line under an answer says about who wrote it: the office's role name, and "yedek model" when a later candidate answered. */
export interface YanitRolu {
  rol?: string;
  yedek?: true;
}

/**
 * Asked of the session by the answer's trace (`iz`): the office role that answered and whether it was a backup (19-UA-14). Where
 * the relay said nothing (the person's own key, or an old two-role setting) the line keeps what it said before: the office's
 * word for the model when it is one of the two, otherwise nothing. Never a provider or a model id.
 */
export function yanitRolu(oturum: Pick<Oturum, "yanitRolu">, magaza: Magaza | null, s: { iz: string; model: string }): YanitRolu {
  const r = oturum.yanitRolu(s.iz);
  if (r) return { ...(r.rolAdi ? { rol: rolGorunenAdi(r.rolAdi) } : {}), ...(r.yedek ? { yedek: true as const } : {}) };
  const ad = asistanModelAdi(magaza, s.model);
  return ad ? { rol: rolGorunenAdi(ad) } : {};
}
