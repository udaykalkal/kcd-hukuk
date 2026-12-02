import { useEffect, useState } from "react";

const SON_EK = " · KCD Hukuk";

/** The document's name out of the page title a document page sets ("Cevap dilekçesi · KCD Hukuk"); empty when the title is only the program's. */
export function belgeAdiOku(baslik: string): string {
  return baslik.endsWith(SON_EK) ? baslik.slice(0, -SON_EK.length).trim() : "";
}

/**
 * The name a document page gives itself, so the shell's top bar can show it instead of the place's name ("Dosyalar").
 * Only while `aktif` (a document page is open); follows a rename. Empty otherwise.
 */
export function useBelgeAdi(aktif: boolean): string {
  const [ad, setAd] = useState(() => (aktif ? belgeAdiOku(document.title) : ""));
  useEffect(() => {
    if (!aktif) {
      setAd("");
      return;
    }
    const oku = () => setAd(belgeAdiOku(document.title));
    oku();
    const baslik = document.querySelector("title");
    if (!baslik) return;
    const gozcu = new MutationObserver(oku);
    gozcu.observe(baslik, { childList: true, characterData: true, subtree: true });
    return () => gozcu.disconnect();
  }, [aktif]);
  return aktif ? ad : "";
}
