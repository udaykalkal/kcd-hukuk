import type { SeciliBelge } from "../belge/BelgeSecici";
import type { BestecideCip } from "./Besteci";
import { sablonAdi } from "./YazSecimi";

/** What will be read or applied besides the typed words, each with its own remove button: documents, the template, decisions, the mask. */
export function cipListesi(p: {
  belgeli: boolean;
  belgeler: readonly SeciliBelge[];
  onBelgeler: (y: SeciliBelge[]) => void;
  sablon: SeciliBelge | null;
  onSablon: (s: null) => void;
  kararlar: readonly { ad: string; metin: string }[];
  onKararlar: (k: { ad: string; metin: string }[]) => void;
  adlariGizle: boolean;
  onAdlariGizle: (a: boolean) => void;
}): BestecideCip[] {
  return [
    ...(p.belgeli ? p.belgeler.map((b) => ({ anahtar: "b" + b.id, ad: b.ad, kaldirEtiketi: `Kaldır: ${b.ad}`, kaldir: () => p.onBelgeler(p.belgeler.filter((x) => x.id !== b.id)) })) : []),
    ...(p.sablon ? [{ anahtar: "sablon", ad: `Şablon: ${sablonAdi(p.sablon.ad)}`, kaldirEtiketi: `Şablonu kaldır: ${sablonAdi(p.sablon.ad)}`, kaldir: () => p.onSablon(null) }] : []),
    ...p.kararlar.map((k) => ({ anahtar: "k" + k.ad, ad: `⚖ ${k.ad}`, kaldirEtiketi: `Kararı kaldır: ${k.ad}`, kaldir: () => p.onKararlar(p.kararlar.filter((x) => x.ad !== k.ad)) })),
    ...(p.adlariGizle ? [{ anahtar: "maske", ad: "Taraf adları maskeli", kaldirEtiketi: "Maskelemeyi kapat", kaldir: () => p.onAdlariGizle(false) }] : []),
  ];
}
