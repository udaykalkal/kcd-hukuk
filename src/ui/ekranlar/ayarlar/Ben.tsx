import { Kart } from "../../ds";
import { BuCihazKarti } from "./BuCihazKarti";
import { KilitKarti } from "./KilitKarti";
import { GorunumKarti } from "./GorunumKarti";
import { ProfilKarti } from "./ProfilKarti";
import { SatirYuksekligiKarti } from "./SatirYuksekligiKarti";
import { TemaKarti } from "./TemaKarti";
import type { Tercih } from "./tercih";

/** The page "Ben": who is at the keyboard, then the look and this computer, one setting per line. */
export function Ben({ tercih, onTercih }: { tercih: Tercih; onTercih: (t: Tercih) => void }) {
  return (
    <>
      <ProfilKarti tercih={tercih} onTercih={onTercih} />
      <Kart baslik="Görünüm" aciklama="">
        <TemaKarti altta tercih={tercih} onTercih={onTercih} />
        <GorunumKarti altta tercih={tercih} onTercih={onTercih} />
        <SatirYuksekligiKarti altta />
      </Kart>
      <Kart baslik="Bu bilgisayar" aciklama="">
        <KilitKarti altta />
        <BuCihazKarti altta />
      </Kart>
    </>
  );
}
