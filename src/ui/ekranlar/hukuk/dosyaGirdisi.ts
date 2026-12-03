import { useMemo } from "react";
import { hesapBaglami, type HesapBaglami } from "../../../alan/dosya/sorguHesapBaglami";
import { ofisFotografi } from "../../../oturum/ortak";
import { useSorgu } from "../../kancalar";
import { kesinler } from "./baglamYardimci";

/** The dosya an address names (`#hukuk?s=hesap&modul=…&dosya=D-0001`); empty when it names none. */
export const adresteDosya = (hash: string): string => new URLSearchParams(hash.split("?")[1] ?? "").get("dosya")?.trim() ?? "";

/**
 * What the dosya named in the address offers this calculator (contract C-baglam): the exact facts to put in the form when it
 * opens, each with its source line, and the rest as an offer. Read when the calculator opens; what the lawyer types is never
 * overwritten. Without a dosya in the address, or with a dosya the office does not hold, everything is empty.
 */
export function useDosyaBaglami(hesapId: string, secilen?: string): HesapBaglami & { alanlar: Record<string, string>; kaynaklar: Record<string, string> } {
  const foto = useSorgu(ofisFotografi);
  const no = secilen ?? adresteDosya(location.hash);
  return useMemo(() => {
    const b = hesapBaglami(foto, no, hesapId);
    return { ...b, ...kesinler(b) };
    // read when the calculator opens (the picture of the office arrives once it is read)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [no, hesapId, foto === null]);
}
