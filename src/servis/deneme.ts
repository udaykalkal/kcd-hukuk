import { red, tamam, type Sonuc } from "../cekirdek/yanit";
import { ISTEK_YONTEM } from "../sema/yazi";
import { denemeKabul } from "../gizlilik/deneme";
import { hazirla } from "../gizlilik/hazirla";

/** A free trial question. The body is the prepared gate output; a case never reaches this host. */
export async function denemeSor(soru: string, anahtar: string, simdi = ""): Promise<Sonuc<string>> {
  const k = denemeKabul(soru);
  if (!k.ok) return k;
  if (anahtar.trim().length < 12) return red("anahtar_yok");
  const hazir = hazirla({
    is: "cevap",
    soru: k.deger,
    belgeler: [],
    gizlenecekTutarlar: [],
    simdi,
    kim: "deneme",
  });
  if (!hazir.ok) return hazir;
  let yanit: Response;
  try {
    yanit = await fetch("/deneme", {
      method: ISTEK_YONTEM,
      headers: { "content-type": "application/json", authorization: `Bearer ${anahtar.trim()}` },
      body: JSON.stringify({ istem: hazir.deger.govde.istem }),
    });
  } catch {
    return red("baglanti_yok");
  }
  if (yanit.status === 401 || yanit.status === 403) return red("anahtar_red");
  if (yanit.status === 410) return red("deneme_kapandi");
  if (!yanit.ok) {
    const kod = await yanit
      .json()
      .then((govde: { kod?: unknown }) => govde.kod)
      .catch(() => undefined);
    if (kod === "deneme_kapandi") return red("deneme_kapandi");
    return red("baglanti_yok");
  }
  const govde = (await yanit.json()) as { metin?: unknown };
  return typeof govde.metin === "string" && govde.metin.trim() ? tamam(govde.metin.trim()) : red("baglanti_yok");
}
