// For the relay's tests only (not copied into the service image): a write the way the page makes it. The page reads the cells it is about
// to write and sends their fingerprint with the write (R-21: a write over a filled cell without one is refused by the relay).
import { beklenenOzeti } from "./tabloDeposu.mjs";

/** `yazimlar` = [{ aralik, degerler }]. The cells are read first; the fingerprint goes with the write. */
export async function yazCokG(d, ortam, dosya, kim, yazimlar) {
  const araliklar = yazimlar.map((y) => y.aralik);
  const o = await d.okuCok(ortam, dosya, araliklar);
  if (!o.ok) return o;
  return d.yazCok(ortam, dosya, kim, yazimlar, { r: araliklar, h: beklenenOzeti(o.degerler) });
}

/** One range: the same through `yaz`. */
export async function yazG(d, ortam, dosya, kim, aralik, degerler) {
  const o = await d.okuCok(ortam, dosya, [aralik]);
  if (!o.ok) return o;
  return d.yaz(ortam, dosya, kim, aralik, degerler, { r: [aralik], h: beklenenOzeti(o.degerler) });
}
