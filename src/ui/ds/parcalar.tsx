import type { ReactNode } from "react";
import { altCubuk } from "./olcu";

/** A control that cannot submit a form. Uses the existing button class. */
export function Dugme({ children, disabled, onClick }: { children: ReactNode; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="btn" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

/** Empty and filtered-empty are different sentences. */
export function BosDurum({ tur, eylem }: { tur: "bos" | "suzulmus"; eylem?: string }) {
  if (tur === "suzulmus") return <p role="status">Bu filtreyle kayıt yok</p>;
  return <p role="status">Kayıt yok. {eylem}</p>;
}

/** One inline reason and one retry. This is not a browser dialog. */
export function HataKutu({ neden, onRetry }: { neden: string; onRetry: () => void }) {
  return (
    <div className="banner" role="alert">
      <span>{neden}</span>
      <Dugme onClick={onRetry}>Yeniden dene</Dugme>
    </div>
  );
}

/** A counter is an em dash until the table is connected. */
export function Sayac({ bagli, n }: { bagli: boolean; n: number }) {
  return <p role="status">{bagli ? String(n) : "—"}</p>;
}

/** The gallery shows the parts. It holds no office rows. */
export function Galeri() {
  return (
    <div>
      <p role="status">{altCubuk(719) ? "Alt çubuk" : "Ray"}</p>
      <Dugme onClick={() => undefined}>Kaydet</Dugme>
      <BosDurum tur="suzulmus" />
      <HataKutu neden="Tablolara ulaşılamadı" onRetry={() => undefined} />
      <Sayac bagli={false} n={0} />
    </div>
  );
}
