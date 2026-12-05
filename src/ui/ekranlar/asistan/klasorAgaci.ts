import { useEffect, useMemo, useState } from "react";
import { klasorOnerisiOzeti, type KlasorOgesi, type OnerilenBelge, type TurIs } from "../../../alan/asistan/sorgular";
import { klasorTara, type KlasorDali } from "../../../servis/klasorTara";
import { useOturum } from "../../kancalar";
import { klasorKimligi } from "../belge/BelgeSecici";

const oge = (o: KlasorDali): KlasorOgesi => ({ id: o.id, ad: o.ad, tur: o.tur === "klasor" ? "klasor" : "dosya", tarih: o.degisti, mime: o.mime, ...(o.cocuklar ? { cocuklar: o.cocuklar.map(oge) } : {}) });

/**
 * The names and dates of a file's Drive folder and its sub-folders (`klasorTara`). Only the listing is read, never a document's
 * content: what will be read is decided by the lawyer before anything is fetched. Null while it loads, when no folder is linked,
 * or when it cannot be listed.
 */
export function useKlasorAgaci(klasor: string, acik: boolean): { agac: readonly KlasorOgesi[]; listelenmeyen: number } | null {
  const { islem } = useOturum();
  const [sonuc, setSonuc] = useState<{ agac: readonly KlasorOgesi[]; listelenmeyen: number } | null>(null);
  useEffect(() => {
    if (!acik || !klasor.trim()) { setSonuc(null); return; }
    let iptal = false;
    void (async () => {
      const t = await klasorTara(islem, klasorKimligi(klasor));
      if (!iptal) setSonuc(t.ok ? { agac: t.ogeler.map(oge), listelenmeyen: t.listelenmeyen } : null);
    })();
    return () => { iptal = true; };
  }, [klasor, acik, islem]);
  return sonuc;
}

/**
 * The folder documents a job proposes (18-A-04): the ranked list for the job, which of them stay ticked (all, until the lawyer
 * unticks), and how `turKur` is to be told about the folder. The ones left ticked are what is read on Send.
 */
export function useKlasorOnerisi(klasor: string, acik: boolean, is: TurIs): {
  oneriListesi: readonly OnerilenBelge[];
  /** Readable non-template documents left out because of the proposal limit (2.35 Y1). */
  kalan: number;
  secili: ReadonlySet<string>;
  secimiYaz: (secili: ReadonlySet<string>) => void;
  klasorDurumu: "dolu" | "bos" | "bagli_degil";
  /** Sub-folders that were not looked into. */
  listelenmeyen: number;
} {
  const tarama = useKlasorAgaci(klasor, acik);
  const agac = tarama?.agac;
  const [birakilan, setBirakilan] = useState<ReadonlySet<string>>(new Set());
  const { belgeler: oneriListesi, kalan } = useMemo(() => (agac ? klasorOnerisiOzeti(agac, is) : { belgeler: [], kalan: 0 }), [agac, is]);
  const secili = useMemo(() => new Set(oneriListesi.filter((b) => !birakilan.has(b.id)).map((b) => b.id)), [oneriListesi, birakilan]);
  return {
    oneriListesi,
    kalan,
    secili,
    secimiYaz: (y) => setBirakilan(new Set(oneriListesi.filter((b) => !y.has(b.id)).map((b) => b.id))),
    klasorDurumu: !agac ? "bagli_degil" : oneriListesi.length > 0 ? "dolu" : "bos",
    listelenmeyen: tarama?.listelenmeyen ?? 0,
  };
}
