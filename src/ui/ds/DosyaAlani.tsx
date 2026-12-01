import { useRef, useState, type DragEvent } from "react";
import { Ikon } from "../app/Ikon";

/** A file name as a lawyer reads it: without the extension. */
export function dosyaAdi(ad: string): string {
  const i = ad.lastIndexOf(".");
  return i > 0 ? ad.slice(0, i) : ad;
}

/** "84 KB", "1,2 MB". */
export function boyutMetni(bayt: number): string {
  if (bayt < 1024 * 1024) return `${Math.max(1, Math.round(bayt / 1024)).toLocaleString("tr-TR")} KB`;
  return `${(bayt / (1024 * 1024)).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} MB`;
}

/**
 * The program's own drop area for a file, in Turkish: it replaces the browser's "Choose file / No file chosen". Press it (or
 * Enter) to pick from the computer, or drop a file on it. Once a file is chosen its name (without the extension) and size
 * are shown with "Kaldır", which only forgets the choice in the form; nothing is deleted anywhere. `kabul` is the list of
 * extensions the picker offers (".pdf,.docx"); a dropped file of another kind is refused in words.
 */
export function DosyaAlani({ id, etiket, dosya, onDegis, kabul, yerTutucu = "Dosyayı buraya bırakın ya da seçin", devreDisi = false }: {
  id: string;
  etiket: string;
  dosya: File | null;
  onDegis: (f: File | null) => void;
  kabul?: string;
  yerTutucu?: string;
  devreDisi?: boolean;
}) {
  const girdi = useRef<HTMLInputElement>(null);
  const [uzerinde, setUzerinde] = useState(false);
  const [uyari, setUyari] = useState("");
  const turler = kabul ? kabul.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean) : [];
  const uygunMu = (f: File) => turler.length === 0 || turler.some((t) => f.name.toLowerCase().endsWith(t));
  function al(f: File | undefined) {
    if (!f) return;
    if (!uygunMu(f)) {
      setUyari(`Bu dosya türü kabul edilmiyor. Şunlardan biri olmalı: ${turler.map((t) => t.replace(".", "").toUpperCase()).join(", ")}.`);
      return;
    }
    setUyari("");
    onDegis(f);
  }
  function birak(e: DragEvent<HTMLElement>) {
    e.preventDefault();
    setUzerinde(false);
    if (!devreDisi) al(e.dataTransfer.files[0]);
  }
  return (
    <div className="dosya-alani">
      <input ref={girdi} id={`${id}-girdi`} type="file" className="sr-only" tabIndex={-1} aria-hidden="true" {...(kabul ? { accept: kabul } : {})} disabled={devreDisi} onChange={(e) => { al(e.target.files?.[0]); e.target.value = ""; }} />
      {dosya ? (
        <div className="dosya-secili">
          <Ikon ad="paperclip" />
          <span className="dosya-ad">{dosyaAdi(dosya.name)} <span className="small muted">{boyutMetni(dosya.size)}</span></span>
          <button type="button" className="btn ghost sm" disabled={devreDisi} aria-label={`${etiket}: dosyayı kaldır`} onClick={() => { onDegis(null); setUyari(""); }}>Kaldır</button>
        </div>
      ) : (
        <button
          type="button"
          id={id}
          className={`btn dosya-birak${uzerinde ? " uzerinde" : ""}`}
          aria-label={`${etiket}: ${yerTutucu}`}
          disabled={devreDisi}
          onClick={() => girdi.current?.click()}
          onDragOver={(e) => { e.preventDefault(); if (!devreDisi) setUzerinde(true); }}
          onDragLeave={() => setUzerinde(false)}
          onDrop={birak}
        >
          <Ikon ad="yukle" />
          <span>{yerTutucu}</span>
        </button>
      )}
      {uyari ? <p role="alert" className="small bad dosya-uyari">{uyari}</p> : null}
    </div>
  );
}
