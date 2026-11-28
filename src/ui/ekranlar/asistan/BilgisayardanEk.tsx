import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { ekOku } from "../../../servis/ekOku";
import { Ikon } from "../../app/Ikon";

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

/** "Bilgisayardan ekle": the same as dropping, for a phone or a keyboard. */
export function EkDugmesi({ ek }: { ek: BilgisayardanEk }) {
  const girdi = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="btn ghost sm" disabled={!ek.acik} onClick={() => girdi.current?.click()}><Ikon ad="plus" sm />Bilgisayardan ekle</button>
      <input ref={girdi} type="file" multiple hidden accept=".docx,.udf,.pdf,.txt" aria-label="Bilgisayardan belge ekle" onChange={(e) => { const l = Array.from(e.target.files ?? []); e.target.value = ""; if (l.length) void ek.al(l); }} />
    </>
  );
}

/** What is attached, each removable, and why a file could not be taken. */
export function EkListesi({ ek }: { ek: BilgisayardanEk }) {
  return (
    <>
      {ek.ekler.length > 0 ? (
        <div className="as2-cipler">
          {ek.ekler.map((e) => (
            <span key={e.ad} className="chip"><span>{e.ad}</span><button type="button" className="as2-x" aria-label={`Eki kaldır: ${e.ad}`} onClick={() => ek.kaldir(e.ad)}>×</button></span>
          ))}
          <span className="small muted">Yazısı yapay zekâya gider; telefon ve T.C. numaraları gizlenir.</span>
        </div>
      ) : null}
      {ek.hatalar.length > 0 ? <p className="err small" role="alert">{ek.hatalar.join(" ")}</p> : null}
    </>
  );
}
