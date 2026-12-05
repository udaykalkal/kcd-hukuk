import { useEffect, useLayoutEffect, useState } from "react";
import { hesapTanimi } from "../../../alan/hesap/sorguKatalog";
import type { TabloGorunumu } from "../../../servis/resmiGirdi";
import { modulYaz } from "../../app/sekmeAdresi";
import { HesapEkrani } from "./HesapEkrani";
import { HesapKatalogu, PAKETLER_ACIK } from "./HesapKatalogu";

/** The address may name the calculator to open (`#hukuk?s=hesap&modul=icra-dosya&dosya=İ-0007`, from a dosya's İşlemler menu). */
const adresteki = (): string => new URLSearchParams(location.hash.split("?")[1] ?? "").get("modul") ?? "";
const acilabilir = (id: string): boolean => {
  const h = id ? hesapTanimi(id) : undefined;
  return h !== undefined && (!h.paket || PAKETLER_ACIK);
};

/** Hesapla: the catalogue; a row opens that calculator's page (the one page of all 74 and the packages). */
export function HesaplaKart({ gorunum, onTablolar, simdi, onAcik }: { gorunum: readonly TabloGorunumu[] | null; onTablolar: () => void; simdi: Date; /** Said whenever a calculator opens or closes (the page head gives way to the calculator's own). */ onAcik?: (acik: boolean) => void }) {
  const [aranan, setAranan] = useState("");
  const [acik, setAcik] = useState<string | null>(() => (acilabilir(adresteki()) ? adresteki() : null));
  useEffect(() => {
    const dinle = () => {
      if (!location.hash.startsWith("#hukuk")) return;
      const id = adresteki();
      if (acilabilir(id)) setAcik(id);
      else if (new URLSearchParams(location.hash.split("?")[1] ?? "").get("s") === "hesap") setAcik(null);
    };
    window.addEventListener("hashchange", dinle);
    return () => window.removeEventListener("hashchange", dinle);
  }, []);
  useEffect(() => { onAcik?.(acik !== null); }, [acik, onAcik]);
  // a calculator starts at its top, not where the list was scrolled to ("Back" puts a page that is returned to where it was)
  useLayoutEffect(() => {
    const govde = acik ? document.querySelector<HTMLElement>("main.view") : null;
    if (govde) govde.scrollTop = 0;
  }, [acik]);
  // opening or leaving a calculator shows at once and is written into the address (`&modul=`)
  const git = (id: string | null) => {
    setAcik(id);
    modulYaz(id);
  };
  if (acik) return <HesapEkrani id={acik} onTablolar={onTablolar} simdi={simdi} onGeri={() => git(null)} />;
  return <HesapKatalogu aranan={aranan} onAra={setAranan} gorunum={gorunum} onAc={git} />;
}
