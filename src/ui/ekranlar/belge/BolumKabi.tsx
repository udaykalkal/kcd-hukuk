import type { ReactNode } from "react";

/** A folded section (summary + body) on a page, or the same body drawn plainly when it has a window of its own (`duz`). */
export function BolumKabi({ baslik, duz = false, children }: { baslik: string; duz?: boolean; children: ReactNode }) {
  return duz ? <div className="bw-duz">{children}</div> : <details><summary>{baslik}</summary>{children}</details>;
}
