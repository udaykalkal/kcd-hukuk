import { BuCihazKarti } from "./BuCihazKarti";
import { KilitKarti } from "./KilitKarti";
import { GorunumKarti } from "./GorunumKarti";
import { ProfilKarti } from "./ProfilKarti";
import { SatirYuksekligiKarti } from "./SatirYuksekligiKarti";
import { TemaKarti } from "./TemaKarti";
import type { Tercih } from "./tercih";

/** The page "Ben": who is at the keyboard, the look of the page and this device. */
export function Ben({ tercih, onTercih }: { tercih: Tercih; onTercih: (t: Tercih) => void }) {
  return (
    <>
      <ProfilKarti tercih={tercih} onTercih={onTercih} />
      <KilitKarti />
      <TemaKarti tercih={tercih} onTercih={onTercih} />
      <GorunumKarti tercih={tercih} onTercih={onTercih} />
      <SatirYuksekligiKarti />
      <BuCihazKarti />
    </>
  );
}
