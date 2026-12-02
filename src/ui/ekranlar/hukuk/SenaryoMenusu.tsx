import { AcilirMenu } from "../ortak/AcilirMenu";

/** The calculators' one secondary action, in the page's ⋯ menu instead of a button beside the title (19-F2-02). */
export function SenaryoMenusu({ onBaslat }: { onBaslat: () => void }) {
  return (
    <AcilirMenu etiket="⋯" ad="Diğer işlemler" sinif="btn icon">
      {(kapat) => <button type="button" role="menuitem" className="mi" onClick={() => { kapat(); onBaslat(); }}>İki senaryoyu karşılaştır</button>}
    </AcilirMenu>
  );
}
