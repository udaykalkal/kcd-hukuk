import { AsistanSayfa } from "./AsistanSayfa";
import { Ben } from "./Ben";
import { OfisSayfa } from "./OfisSayfa";
import type { AyarSayfa, Tercih } from "./tercih";
import { VeriSayfa } from "./VeriSayfa";

interface Ortak {
  tercih: Tercih;
  anahtarVar: boolean;
  claude: boolean;
  onTercih: (t: Tercih) => void;
  onAnahtar: (varMi: boolean) => void;
}

/** The body of the chosen page of Ayarlar. */
export function GrupGovdesi({ grup, ...o }: Ortak & { grup: AyarSayfa }) {
  switch (grup) {
    case "ben":
      return <Ben tercih={o.tercih} onTercih={o.onTercih} />;
    case "ofis":
      return <OfisSayfa />;
    case "asistan":
      return <AsistanSayfa {...o} />;
    case "veri":
      return <VeriSayfa />;
  }
}
