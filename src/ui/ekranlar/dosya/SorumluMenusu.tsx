import { MenuBasligi, MenuSatiri } from "../../ds";
import { AcilirMenu } from "../ortak/AcilirMenu";

/**
 * "Sorumlu: Herkes" on a list's tool line: the agreed menu (the same parts as Sırala): Herkes and one line per lawyer, the chosen
 * one ticked. It sets the same filter as the Sorumlu group of the Filtre sheet (one lawyer here, several there).
 */
export function SorumluMenusu({ secili, secenekler, onSec }: { secili: readonly string[]; secenekler: readonly { deger: string; etiket?: string }[]; onSec: (kisiler: string[]) => void }) {
  const deger = secili.length === 1 ? (secili[0] as string) : secili.length > 1 ? "*" : "";
  const ad = deger === "" ? "Herkes" : deger === "*" ? "birden çok" : (secenekler.find((x) => x.deger === deger)?.etiket ?? deger);
  return (
    <AcilirMenu etiket={`Sorumlu: ${ad}`} baslik="Sorumlu" sinif="btn acilir lc-sorumlu">
      {(kapat) => (
        <>
          <MenuBasligi>Sorumlu</MenuBasligi>
          <MenuSatiri ad="Herkes" ikon="users" ton="grey" secili={deger === ""} onClick={() => { onSec([]); kapat(); }} />
          {secenekler.map((x) => (
            <MenuSatiri key={x.deger} ad={x.etiket ?? x.deger} ikon="user" ton="blue" secili={deger === x.deger} onClick={() => { onSec([x.deger]); kapat(); }} />
          ))}
        </>
      )}
    </AcilirMenu>
  );
}
