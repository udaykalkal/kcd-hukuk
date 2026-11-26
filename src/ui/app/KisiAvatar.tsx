import { Avatar, type AvatarBoyut } from "../ds";
import { useRehber } from "../kancalar";

/**
 * The picture of the person a sheet value names (short name, full name or e-mail): their own photo, else the built-in
 * one, else initials. A value that names nobody in the team shows the initials of the text; an empty value shows nothing.
 */
export function KisiAvatar({ kisi, boyut = "sm", sinif }: { kisi: string; boyut?: AvatarBoyut; sinif?: string }) {
  const rehber = useRehber();
  const deger = kisi.trim();
  if (deger === "") return null;
  const r = rehber.resim(deger);
  return <Avatar ad={r?.ad ?? deger} foto={r?.foto ?? null} boyut={boyut} sinif={sinif} />;
}

/** The picture and the name on one line, for a row that shows who is responsible. `ad` replaces the written value as the text. */
export function KisiEtiketi({ kisi, boyut = "xs", ad }: { kisi: string; boyut?: AvatarBoyut; ad?: string }) {
  const deger = kisi.trim();
  if (deger === "") return null;
  return (
    <span className="avt-kisi">
      <KisiAvatar kisi={deger} boyut={boyut} />
      <span className="avt-ad">{ad ?? deger}</span>
    </span>
  );
}
