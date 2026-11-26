import { createContext, useContext, useMemo, type ReactNode } from "react";
import { rehberKur, type EkipKaydi, type Rehber } from "../../alan/kisi/sorgu";
import { useOturum } from "./OturumBaglami";

const BOS = rehberKur([]);
const Baglam = createContext<Rehber>(BOS);

const kayitlar = (ekip: readonly { kisa: string; ad: string; eposta: string; gelir: string; aktif: boolean; foto: string }[]): EkipKaydi[] =>
  ekip.map((e) => ({ kisa: e.kisa, ad: e.ad, eposta: e.eposta, gelir: e.gelir, aktif: e.aktif, foto: e.foto }));

/** One person directory for the whole page, built from the bound team (EKİP) once and handed down: every avatar looks a person up here. */
export function RehberSaglayici({ children }: { children: ReactNode }) {
  const ekip = useOturum().magaza?.baglanti?.ekip;
  const rehber = useMemo(() => (ekip ? rehberKur(kayitlar(ekip)) : BOS), [ekip]);
  return <Baglam.Provider value={rehber}>{children}</Baglam.Provider>;
}

/** The person directory; an empty one outside a session (then every avatar shows initials). */
export const useRehber = (): Rehber => useContext(Baglam);

/** For a window or a test that has a directory but no session: hands the given directory down. */
export function RehberVer({ rehber, children }: { rehber: Rehber; children: ReactNode }) {
  return <Baglam.Provider value={rehber}>{children}</Baglam.Provider>;
}
