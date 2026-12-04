import { dosyaBul, dosyaGecmisi, type OfisFotografi } from "../../../alan/dosya/sorgular";
import type { EkSablonBaglami, KagitDosya } from "../../../alan/belge/sorgular";
import { ilkBuro } from "../../../alan/buro/sorgular";
import { buroEkipGorunumu } from "../../../oturum/ayarVeri";
import type { Magaza } from "../../../oturum/baglan";
import { ofisFotografi } from "../../../oturum/ortak";
import { sureGorunum } from "../../../servis/sureGorunum";
import { izgaraGorunumu } from "../../kancalar/izgaraGorunumu";

/** What the new-document window knows about the dosya beyond its record: the client's side, the open deadline, the last service and the office. */
export interface BelgeBaglami {
  /** For `turlerDosyaIcin` and `sablonlariSirala`; undefined while no dosya is chosen (the list then stays as it was). */
  tur: { taraf?: string; acikSure?: string } | undefined;
  /** For the known-field map of a template (`bilinenAlanlar`); a fact the program does not have is simply absent. */
  ek: EkSablonBaglami;
}

/**
 * The context of a new document, read from the cached office picture. Nothing is invented: no open deadline, no service
 * record or no office profile means the field is left out and a template's open part stays marked for the lawyer.
 */
export function belgeBaglami(magaza: Magaza | null, dosya: KagitDosya | null, bugunIso: string, buroKodu = ""): BelgeBaglami {
  const f: OfisFotografi | null = magaza ? ofisFotografi(magaza) : null;
  const bulunan = f && dosya?.kayitNo ? dosyaBul(izgaraGorunumu(f), dosya.kayitNo) : null;
  const burolar = magaza ? buroEkipGorunumu(magaza).burolar : [];
  // the file's büro; without a file the one asked for; else the main one. Another büro without a printed name goes by its own.
  const istenen = bulunan ? ilkBuro(bulunan.satir.buro) : buroKodu;
  const buro = burolar.find((b) => b.kod === istenen) ?? burolar.find((b) => b.ana);
  const buroAdi = (buro?.tamAd || (buro && !buro.ana ? buro.ad : "") || "").trim();
  const ek: EkSablonBaglami = { ...(buroAdi ? { buroAdi } : {}) };
  const taraf = dosya?.sifat.trim() ?? "";
  if (!dosya) return { tur: undefined, ek };
  if (!f || !dosya.kayitNo || !bulunan) return { tur: taraf ? { taraf } : {}, ek };

  // the open deadline that falls first (the other side's own deadline is theirs, not ours)
  const acik = sureGorunum(f.sureler, dosya.kayitNo, bugunIso, bulunan.satir.sureli ?? "", null, bulunan.tur, f.geriAlinanSureler).acik.find((s) => !s.karsi);
  const sonTeblig = dosyaGecmisi(f, dosya.kayitNo).find((g) => g.tur === "teblig" && g.tarih !== "")?.tarih;
  if (acik) ek.acikSureSonGun = acik.sonGun;
  if (sonTeblig) ek.sonTeblig = sonTeblig;
  return { tur: { ...(taraf ? { taraf } : {}), ...(acik?.baslik ? { acikSure: acik.baslik } : {}) }, ek };
}
