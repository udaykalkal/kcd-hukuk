import { derdestMi, dosyaAltSatiri, dosyaBasligi, durumTonu, muvekkilAdi, muvekkilAltMetni, siradakiOge, type Satir, type Ton } from "../../../alan/dosya/sorguListe";
import { adlandirilanAsama } from "../../../alan/dosya/sorguAsama";
import type { DosyaTur } from "../../../alan/dosya/sorgular";
import { KisiAvatar } from "../../app/KisiAvatar";
import { Kapsul, ListeSatiri } from "../../ds";
import type { Sekme } from "./listeAdres";

/** The rows of the Dosyalar list: one look for a dosya or a müvekkil wherever it is listed (the list, a client's page). */

/** The tone of each kind of dosya: the bar of its row (Gül is arabuluculuk everywhere). */
const SEKME_TON: Record<Sekme, Ton> = { Davalar: "deniz", İcra: "kum", Soruşturma: "yaprak", Arabuluculuk: "gul" };

/** What the "sonraki" capsule is on each kind of dosya. */
const SEKME_TUR: Record<Sekme, DosyaTur> = { Davalar: "dava", İcra: "icra", Soruşturma: "sorusturma", Arabuluculuk: "arabuluculuk" };
const OGE_ETIKET: Record<Sekme, string> = { Davalar: "Duruşma", İcra: "Teslim", Soruşturma: "", Arabuluculuk: "Toplantı" };

/** Parts joined by " · ", the empty ones left out. */
export const ayrik = (parcalar: readonly (string | undefined)[]): string => parcalar.filter((p): p is string => Boolean(p && p.trim())).join(" · ");

/**
 * The capsule at the right: the next thing in its kind's tone ("30 Kas 11:00", "Süre 9 Ara", "Sonuç bekleniyor"); with nothing
 * ahead, the durum when the dosya is not simply running.
 */
function Sag({ r, sekme, zaman }: { r: Satir; sekme: Sekme; zaman: string }) {
  const kapsullar = SagKapsul({ r, sekme, zaman });
  return <>{r.sorumlu ? <KisiAvatar kisi={r.sorumlu} boyut="sm" /> : null}{kapsullar}</>;
}

function SagKapsul({ r, sekme, zaman }: { r: Satir; sekme: Sekme; zaman: string }) {
  const o = siradakiOge(r, OGE_ETIKET[sekme], zaman);
  const asama = adlandirilanAsama(SEKME_TUR[sekme], { durum: r.durum ?? "", asama: r.asama ?? "" });
  // a short capsule, as in the samples ("Yarın 10:55"): the dosya's own kind word goes, the day of a waiting hearing moves to the second line
  const etiket = OGE_ETIKET[sekme];
  const asamaKapsul = asama ? <Kapsul ton="tas">{asama}</Kapsul> : null;
  if (o.ana) return <>{asamaKapsul}<Kapsul ton={o.ton}>{etiket && o.ana.startsWith(`${etiket} `) ? o.ana.slice(etiket.length + 1) : o.ana}</Kapsul></>;
  if (r.durum && !derdestMi(r.durum)) return <>{asamaKapsul}<Kapsul ton={durumTonu(r.durum)}>{r.durum}</Kapsul></>;
  return asamaKapsul;
}

/** The second line: the day of a hearing that waits for its result, court · esas · subject, then the durum when it says more than "running" (the stage is a chip at the right). */
function alt(r: Satir, sekme: Sekme, zaman: string): string {
  const o = siradakiOge(r, OGE_ETIKET[sekme], zaman);
  const durumAyri = r.durum && !derdestMi(r.durum) && o.ana ? r.durum : "";
  const bekleyenGun = o.alt ? [OGE_ETIKET[sekme], o.alt].filter(Boolean).join(" ") : "";
  return ayrik([bekleyenGun, ...dosyaAltSatiri(r), durumAyri]);
}

const adres = (r: Satir, muvekkil: boolean): string | undefined => (r.kayit ? `#dosyalar?${muvekkil ? "m" : "k"}=${encodeURIComponent(r.kayit)}` : undefined);

/** `bugunIso` carries the hour when the page has it ("2026-11-25T15:00"), so a hearing that has passed waits for its result. */
export function SatirGorunum({ r, sekme, bugunIso }: { r: Satir; sekme: Sekme; bugunIso: string }) {
  return <ListeSatiri ton={SEKME_TON[sekme]} baslik={dosyaBasligi(r)} alt={alt(r, sekme, bugunIso)} sag={<Sag r={r} sekme={sekme} zaman={bugunIso} />} href={adres(r, false)} />;
}

/** The same dosya as a card of the card view: bar, title, second line, capsule. */
export function KartGorunum({ r, sekme, bugunIso }: { r: Satir; sekme: Sekme; bugunIso: string }) {
  const ic = (
    <>
      <span className="ls-t">{dosyaBasligi(r)}</span>
      <span className="ls-a">{alt(r, sekme, bugunIso)}</span>
      <span className="dd-kart-sag"><Sag r={r} sekme={sekme} zaman={bugunIso} /></span>
    </>
  );
  const href = adres(r, false);
  return href ? <a className={`dd-kart t-${SEKME_TON[sekme]}`} href={href}>{ic}</a> : <div className={`dd-kart t-${SEKME_TON[sekme]}`}>{ic}</div>;
}

/** A client: the name over "5 süren dosya · sıradaki 3 Ara · borcu 1.240 TL"; a status other than Aktif as the capsule. */
export function MuvekkilSatiri({ r, zaman }: { r: Satir; zaman: string }) {
  const durum = (r.durum ?? "").trim();
  const durumGoster = durum !== "" && durum.toLocaleLowerCase("tr") !== "aktif";
  return (
    <ListeSatiri
      ton="gok"
      baslik={muvekkilAdi(r)}
      alt={muvekkilAltMetni(r, zaman)}
      sag={r.sorumlu || durumGoster ? <>{r.sorumlu ? <KisiAvatar kisi={r.sorumlu} boyut="sm" /> : null}{durumGoster ? <Kapsul ton={durumTonu(durum)}>{durum}</Kapsul> : null}</> : null}
      href={adres(r, true)}
    />
  );
}
