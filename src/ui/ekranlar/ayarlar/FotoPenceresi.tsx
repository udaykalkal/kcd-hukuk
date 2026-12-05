import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { KaydetDugmesi, Pencere } from "../../ds";
import { useKomut, useYonetici } from "../../kancalar";
import { resimAc, kareyiCiz, kareyiKodla, type AcilanResim } from "./fotoCanvas";
import { alindi } from "../../../oturum/kayitSonucu";

const ONIZLEME = 224;

/**
 * "Fotoğrafı değiştir": the person picks a picture file, drags it into place under a round frame, sets the zoom, and saves a
 * small square copy (256 x 256) into their own EKİP row, where the whole office reads it. The file never leaves this device.
 */
export function FotoPenceresi({ kisa, onKapat }: { kisa: string; onKapat: () => void }) {
  const komut = useKomut();
  const yonetici = useYonetici();
  const girdi = useRef<HTMLInputElement>(null);
  const tuval = useRef<HTMLCanvasElement>(null);
  const [resim, setResim] = useState<AcilanResim | null>(null);
  const [yakin, setYakin] = useState(1);
  const [konum, setKonum] = useState<[number, number]>([0, 0]);
  const [mesaj, setMesaj] = useState("");
  const surukle = useRef<{ x: number; y: number; kx: number; ky: number } | null>(null);

  useEffect(() => () => resim?.kapat(), [resim]);
  useEffect(() => {
    if (resim && tuval.current) kareyiCiz(tuval.current, resim, yakin, konum[0], konum[1], ONIZLEME);
  }, [resim, yakin, konum]);

  async function sec(dosya: File | undefined) {
    if (!dosya) return;
    setMesaj("");
    const s = await resimAc(dosya);
    if (!s.ok) {
      setMesaj(s.mesaj);
      return;
    }
    setResim(s.resim);
    setYakin(1);
    setKonum([0, 0]);
  }

  /** The picture moves with the finger: the square's position follows the drag, within the picture. */
  function sur(e: PointerEvent<HTMLDivElement>) {
    const s = surukle.current;
    if (!s || !resim) return;
    const kenar = Math.min(resim.en, resim.boy) / yakin;
    const olcek = kenar / ONIZLEME;
    const serbestX = (resim.en - kenar) / 2;
    const serbestY = (resim.boy - kenar) / 2;
    const kx = serbestX > 0 ? s.kx - ((e.clientX - s.x) * olcek) / serbestX : 0;
    const ky = serbestY > 0 ? s.ky - ((e.clientY - s.y) * olcek) / serbestY : 0;
    setKonum([Math.max(-1, Math.min(1, kx)), Math.max(-1, Math.min(1, ky))]);
  }
  function tus(e: KeyboardEvent<HTMLDivElement>) {
    const adim = 0.08;
    const d: Record<string, [number, number]> = { ArrowLeft: [adim, 0], ArrowRight: [-adim, 0], ArrowUp: [0, adim], ArrowDown: [0, -adim] };
    const k = d[e.key];
    if (!k) return;
    e.preventDefault();
    setKonum(([x, y]) => [Math.max(-1, Math.min(1, x + k[0])), Math.max(-1, Math.min(1, y + k[1]))]);
  }

  async function kaydet() {
    if (!resim) return;
    const foto = kareyiKodla(resim, yakin, konum[0], konum[1]);
    if (!foto) {
      setMesaj("Resim yeterince küçültülemedi. Daha sade bir resim deneyin.");
      return;
    }
    const y = await komut.calistir("ekipFoto", { kisaAd: kisa, foto, ...(yonetici ? { yonetici: true } : {}) });
    if (alindi(y)) onKapat();
  }

  return (
    <Pencere
      baslik="Fotoğrafı değiştir"
      boyut="S"
      disKapatir={false}
      onKapat={onKapat}
      alt={
        <>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
          <KaydetDugmesi type="button" calisiyor={komut.calisiyor} disabled={!resim} onClick={() => void kaydet()}>Kaydet</KaydetDugmesi>
        </>
      }
    >
      <div className="foto-pencere">
        <p className="small muted">JPEG, PNG veya WebP seçin (en çok 5 MB). Resim bu cihazda küçültülür; yalnız küçük kare kopya büro dosyasına yazılır.</p>
        <input ref={girdi} type="file" className="kk-gizli" aria-label="Resim dosyası" accept="image/jpeg,image/png,image/webp" onChange={(e) => { void sec(e.target.files?.[0]); e.target.value = ""; }} />
        {resim ? (
          <>
            <div
              className="foto-cerceve"
              role="group"
              tabIndex={0}
              aria-label="Fotoğrafı yerleştir. Sürükleyin ya da ok tuşlarını kullanın."
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); surukle.current = { x: e.clientX, y: e.clientY, kx: konum[0], ky: konum[1] }; }}
              onPointerMove={sur}
              onPointerUp={() => { surukle.current = null; }}
              onPointerCancel={() => { surukle.current = null; }}
              onKeyDown={tus}
            >
              <canvas ref={tuval} width={ONIZLEME} height={ONIZLEME} aria-hidden="true" />
            </div>
            <label className="foto-yakin">
              <span className="small">Yakınlaştır</span>
              <input type="range" min={1} max={4} step={0.05} value={yakin} aria-label="Yakınlaştırma" onChange={(e) => setYakin(Number(e.target.value))} />
            </label>
          </>
        ) : null}
        {mesaj ? <p role="alert" className="small foto-hata">{mesaj}</p> : null}
        <div className="btn-row">
          <button type="button" className="btn" onClick={() => girdi.current?.click()}>{resim ? "Başka resim seç" : "Resim seç"}</button>
        </div>
      </div>
    </Pencere>
  );
}
