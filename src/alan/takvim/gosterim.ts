import { gorunenMahkeme, gorunenTaraf, mahkemeKisa, tarafKisa } from "../yazim";
import { haftaIzgarasi } from "./izgara";
import { TUR_ADI, type TakvimOgesi } from "./ogeler";

/** "Taş Kasap – Akkuş": the client and the other side as they are read in a list title; one of them alone; nothing when neither is known. */
export function taraflarMetni(o: Pick<TakvimOgesi, "muvekkil" | "karsi">): string {
  return [o.muvekkil, o.karsi].map((x) => tarafKisa(x)).filter((x) => x !== "").join(" – ");
}

/** The two lines of an entry in the grid: "11:00 İst. 39. İş" (hour and the short court, or the title of a record that has no court) and the parties. */
export function ogeSatirlari(o: TakvimOgesi): { ust: string; alt: string } {
  const ad = o.kayitTur === "durusma" && o.yer !== "" ? mahkemeKisa(o.yer) : o.baslik;
  return { ust: [o.saat ?? "", ad].filter((x) => x !== "").join(" "), alt: taraflarMetni(o) || o.dosyaNo };
}

/** What the entry says about itself where its result or progress is concerned. A hearing whose hour has passed waits for its result. */
export function ogeDurumMetni(o: Pick<TakvimOgesi, "kayitTur" | "durum">): string {
  if (o.kayitTur === "durusma") return { acik: "Yaklaşıyor", yapildi: "Sonuç girildi", gecmis_sonucsuz: "Sonuç bekleniyor", gecikmis: "Gecikmiş" }[o.durum];
  return { acik: "Açık", yapildi: "Yapıldı", gecmis_sonucsuz: "Sonuç bekleniyor", gecikmis: "Gecikmiş" }[o.durum];
}

/** The lines shown when the pointer rests on an entry: the kind and the full court or title, the parties, esas, sorumlu, the state, then the warnings. */
export function ogeIpucu(o: TakvimOgesi, uyarilar: readonly string[] = []): string {
  const ad = o.kayitTur === "durusma" && o.yer !== "" ? gorunenMahkeme(o.yer) : o.baslik;
  const taraf = [o.muvekkil, o.karsi].map((x) => gorunenTaraf(x)).filter((x) => x !== "").join(" – ");
  return [`${TUR_ADI[o.tur]} · ${ad}`, taraf, o.esas ? `Esas: ${o.esas}` : "", o.kisiler.length > 0 ? `Sorumlu: ${o.kisiler.join(", ")}` : "", ogeDurumMetni(o), ...uyarilar].filter((x) => x !== "").join("\n");
}

const AY_KISA = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"] as const;

/** "19 Kas" (or "19 Kas 2025" for another year than the one given). */
export function gunKisaMetni(iso: string, buYil: string): string {
  const yil = iso.slice(0, 4);
  return `${Number(iso.slice(8, 10))} ${AY_KISA[Number(iso.slice(5, 7)) - 1] ?? ""}${yil === buYil ? "" : ` ${yil}`}`;
}

/** The week in the short form of a phone: "23–29 Kas", "30 Kas – 6 Ara"; the year only when the week crosses into another one than `buYil`. */
export function haftaKisaMetni(gun: string, buYil: string): string {
  const g = haftaIzgarasi(gun);
  const a = g[0] ?? gun;
  const b = g[6] ?? gun;
  if (a.slice(0, 7) === b.slice(0, 7)) return `${Number(a.slice(8, 10))}–${gunKisaMetni(b, buYil)}`;
  return `${gunKisaMetni(a, buYil)} – ${gunKisaMetni(b, buYil)}`;
}

/** The title of a hearing in a list: "19 Kas 11:15 · Küçükçekmece 4. İcra Ceza · D-0412". Never the record number. */
export function durusmaBasligi(d: { gun: string; saat?: string | undefined; mahkeme: string; dosyaNo: string }, buYil: string): string {
  const zaman = [gunKisaMetni(d.gun, buYil), d.saat ?? ""].filter((x) => x !== "").join(" ");
  return [zaman, d.mahkeme !== "" ? mahkemeKisa(d.mahkeme) : "", d.dosyaNo].filter((x) => x !== "").join(" · ");
}
