import { useState } from "react";

/**
 * The small round picture of a person (owner 26.11.2026: the photo shows everywhere someone is owner or responsible).
 * The picture comes from the caller (their own photo, else the built-in one); with none, or when it does not load, the
 * initials sit in a circle whose colour comes from the name and the look's tokens. The box is fixed, so nothing moves
 * when the picture arrives. Sizes: xs 20, sm 24, md 32, lg 48 px.
 */
export type AvatarBoyut = "xs" | "sm" | "md" | "lg";

const TONLAR = ["deniz", "kiremit", "kum", "gok", "gul"] as const;
const UNVAN = /^(av|avukat|stj|stajyer|dr|prof)\.?$/i;

/** One colour for one name: the same name always gets the same tone, whatever its case or spacing. */
export function avatarTonu(ad: string): (typeof TONLAR)[number] {
  const s = ad.normalize("NFC").toLocaleLowerCase("tr").replace(/\s+/g, " ").trim();
  let h = 0;
  for (const c of s) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return TONLAR[h % TONLAR.length] as (typeof TONLAR)[number];
}

/** "AY" from "Av. Ayşe Yılmaz": the first letter of the first and of the last word; a single word gives its first one or two letters. */
export function avatarHarfleri(ad: string): string {
  const w = ad.normalize("NFC").split(/[\s.]+/).filter((x) => x !== "" && !UNVAN.test(x));
  if (w.length === 0) return "·";
  const harf = (x: string): string => Array.from(x)[0]?.toLocaleUpperCase("tr") ?? "";
  if (w.length === 1) return Array.from(w[0] as string).slice(0, w[0] === (w[0] as string).toLocaleUpperCase("tr") ? 2 : 1).join("").toLocaleUpperCase("tr");
  return harf(w[0] as string) + harf(w[w.length - 1] as string);
}

export function Avatar({ ad, foto, boyut = "sm", sinif }: { ad: string; foto?: string | null | undefined; boyut?: AvatarBoyut; sinif?: string | undefined }) {
  const [bozuk, bozukKoy] = useState<string | null>(null);
  // the picture that has arrived: until then (a reference answered by the route may take a moment) the initials stay in the same box
  const [yuklu, yukluKoy] = useState<string | null>(null);
  const goster = foto && bozuk !== foto ? foto : null;
  const geldi = goster !== null && yuklu === goster;
  const ton = avatarTonu(ad);
  return (
    <span className={`avt avt-${boyut}${sinif ? ` ${sinif}` : ""}`} data-ton={ton} title={ad} {...(goster ? {} : { role: "img" })}>
      {goster ? <img key={goster} src={goster} alt={ad} className={geldi ? "avt-yuklu" : undefined} loading="lazy" decoding="async" draggable={false} ref={(el) => { if (el?.complete && el.naturalWidth > 0 && yuklu !== goster) yukluKoy(goster); }} onLoad={() => yukluKoy(goster)} onError={() => bozukKoy(goster)} /> : null}
      {geldi ? null : <span aria-hidden="true">{avatarHarfleri(ad)}</span>}
    </span>
  );
}
