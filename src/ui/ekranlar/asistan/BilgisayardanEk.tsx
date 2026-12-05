import { useEffect, useState, type DragEvent, type ReactNode } from "react";
import { ekOku } from "../../../servis/ekOku";

export interface Ek {
  ad: string;
  metin: string;
}

export interface BilgisayardanEk {
  ekler: readonly Ek[];
  hatalar: readonly string[];
  acik: boolean;
  al(files: Iterable<File>): Promise<void>;
  kaldir(ad: string): void;
  temizle(): void;
  /** Spread on the chat window: files dragged over it can be let go anywhere in it. */
  birakma: { onDragOver?: (e: DragEvent) => void; onDragLeave?: (e: DragEvent) => void; onDrop?: (e: DragEvent) => void };
  /** The "let go here" sheet drawn while files are over the window. */
  ortu: ReactNode;
}

const dosyaMi = (e: DragEvent): boolean => Array.from(e.dataTransfer?.types ?? []).includes("Files");

/**
 * Files from the lawyer's computer in a chat (publish 1.6): dropped on the window or picked with the button. Their words
 * are read in the page and go with the questions until taken off; the file itself is never uploaded or saved.
 */
export function useBilgisayardanEk(acik: boolean): BilgisayardanEk {
  const [ekler, setEkler] = useState<readonly Ek[]>([]);
  const [hatalar, setHatalar] = useState<readonly string[]>([]);
  const [uzerinde, setUzerinde] = useState(false);

  // a file let go beside the chat would make the browser open it and leave the program: it does nothing instead
  useEffect(() => {
    const tut = (e: globalThis.DragEvent) => { if (Array.from(e.dataTransfer?.types ?? []).includes("Files")) e.preventDefault(); };
    window.addEventListener("dragover", tut);
    window.addEventListener("drop", tut);
    return () => { window.removeEventListener("dragover", tut); window.removeEventListener("drop", tut); };
  }, []);

  async function al(files: Iterable<File>) {
    const yeni: Ek[] = [];
    const olmayan: string[] = [];
    for (const f of Array.from(files)) {
      const s = await ekOku(f.name, new Uint8Array(await f.arrayBuffer()));
      if (s.ok) yeni.push({ ad: f.name, metin: s.metin });
      else olmayan.push(s.neden);
    }
    setHatalar(olmayan);
    // a file dropped again replaces the one of the same name
    setEkler((l) => [...l.filter((x) => !yeni.some((y) => y.ad === x.ad)), ...yeni]);
  }

  const birakma: BilgisayardanEk["birakma"] = acik
    ? {
        onDragOver: (e) => {
          if (!dosyaMi(e)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
          setUzerinde(true);
        },
        onDragLeave: (e) => {
          if (!(e.currentTarget as Node).contains(e.relatedTarget as Node | null)) setUzerinde(false);
        },
        onDrop: (e) => {
          if (!dosyaMi(e)) return;
          e.preventDefault();
          setUzerinde(false);
          void al(e.dataTransfer.files);
        },
      }
    : {};

  return {
    ekler,
    hatalar,
    acik,
    al,
    kaldir: (ad) => setEkler((l) => l.filter((x) => x.ad !== ad)),
    temizle: () => { setEkler([]); setHatalar([]); },
    birakma,
    ortu: uzerinde ? <div className="ek-ortu" aria-hidden="true">Belgeyi buraya bırakın</div> : null,
  };
}
