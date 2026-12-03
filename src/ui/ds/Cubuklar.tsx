import { Tablo } from "./Tablo";
import { useLayoutEffect, useRef, useState } from "react";

export interface CubukVeri {
  id: string;
  etiket: string;
  /** The full name of the bar for a screen reader and the small tip ("Mart 2026" under the label "Mar"); `etiket` when absent. */
  ad?: string;
  /** What the bar measures, in kuruş or any whole unit; a negative value draws no bar. */
  deger: number;
  /** The amount as the page writes it ("12.500,00 TL"). */
  metin: string;
  /** The same thing a year earlier, drawn beside the bar. */
  onceki?: { deger: number; metin: string };
  /** Drawn in the warning colour (something that needs attention, such as rows with no müvekkil). */
  uyari?: boolean;
}

/** The id of the last bar `enFazla` adds ("Diğer (N kalem)"). */
export const DIGER_ID = "__diger__";

const DIKEY_ESAS = { grup: 60, cubuk: 20, yukseklik: 190, ust: 10, alt: 34, sol: 6 };
const YATAY = { satir: 54, cubuk: 14, genislik: 520, ust: 4, sol: 6 };

const sar = (s: string, n: number): string[] => {
  if (s.length <= n) return [s];
  const kes = s.lastIndexOf(" ", n);
  const bir = kes > 8 ? s.slice(0, kes) : s.slice(0, n);
  const kalan = s.slice(bir.length).trim();
  return [bir, kalan.length > n ? `${kalan.slice(0, n - 1)}…` : kalan];
};

/**
 * A bar chart as plain SVG: vertical bars with an optional bar of the year before beside each, or horizontal bars with the
 * label above. `role="img"` with `ozet` as its text; each bar is focusable, carries its label and amount in a `<title>`, and
 * opens `onSec` on Enter or click; on hover or focus a month with a bar of the year before shows both values in a small tip. Colours come from CSS classes (the design tokens), sizes from SVG attributes. "Tablo
 * olarak göster" shows the same data as a table. A bar of something that exists is never thinner than 3 units.
 */
export function Cubuklar({ ad, ozet, veri: tumVeri, yon, buAdi, oncekiAdi, onSec, enFazla, toplamMetni, secili, hepsi }: { ad: string; ozet: string; veri: readonly CubukVeri[]; yon: "dikey" | "yatay"; buAdi?: string; oncekiAdi?: string; onSec?: (id: string) => void; enFazla?: number; toplamMetni?: (deger: number) => string; /** The id of the bar that is picked: its button is pressed and the others fade. */ secili?: string | null; /** Every bar is drawn, never paged: in a narrow box the bars sit closer (a year's months on a phone). */ hepsi?: boolean }) {
  const [tablo, setTablo] = useState(false);
  const [ipucu, setIpucu] = useState<number | null>(null);
  // 19-F2-01: a vertical chart shows only the most recent bars that FIT its box (never a hidden sideways scroll); older ones
  // are reached with "Önceki aylar". `geri` counts bars paged back from the newest.
  const kap = useRef<HTMLDivElement>(null);
  const [genislik, setGenislik] = useState(0);
  const [geri, setGeri] = useState(0);
  useLayoutEffect(() => {
    const el = kap.current;
    if (!el) return;
    const olc = () => setGenislik(el.clientWidth);
    olc();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(olc);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // with `enFazla` the chart keeps that many bars (in the given order) and one last bar sums the rest; the table lists everything
  const kes = enFazla !== undefined && toplamMetni !== undefined && tumVeri.length > enFazla + 1;
  const kalan = kes ? tumVeri.slice(enFazla) : [];
  const kisa: readonly CubukVeri[] = kes ? [...tumVeri.slice(0, enFazla), { id: DIGER_ID, etiket: `Diğer (${kalan.length} kalem)`, deger: kalan.reduce((t, v) => t + Math.max(0, v.deger), 0), metin: toplamMetni(kalan.reduce((t, v) => t + v.deger, 0)) }] : tumVeri;
  // `hepsi`: the bars share the box (never narrower than 30 units, so a label of three letters still fits)
  const DIKEY = hepsi && genislik > 0 ? { ...DIKEY_ESAS, grup: Math.max(30, Math.floor((genislik - DIKEY_ESAS.sol * 2) / Math.max(1, tumVeri.length))) } : DIKEY_ESAS;
  const dar = DIKEY.grup < 48;
  const sigar = hepsi ? Infinity : yon === "dikey" && !tablo && genislik > 0 ? Math.max(3, Math.floor((genislik - DIKEY.sol * 2) / (DIKEY.grup * 0.75))) : Infinity;
  const gizli = Math.max(0, kisa.length - sigar);
  const geriSinir = Math.min(geri, gizli);
  const veri = tablo ? tumVeri : gizli > 0 ? kisa.slice(gizli - geriSinir, kisa.length - geriSinir) : kisa;
  const enCok = Math.max(1, ...veri.flatMap((v) => [v.deger, v.onceki?.deger ?? 0]));
  const boy = (d: number, tam: number): number => (d <= 0 ? 0 : Math.max(3, Math.round((d / enCok) * tam)));
  // the controls are real buttons laid over the graphic, outside the role="img" drawing (2.17): the picture is one image for a
  // screen reader, and every bar is still reached with the keyboard and opens its rows
  const dugme = (v: CubukVeri, i: number, yer: { left: string; top: string; width: string; height: string }) => (
    <button
      key={v.id}
      type="button"
      className="cb-dugme"
      style={yer}
      aria-label={`${v.ad ?? v.etiket}: ${v.metin}${onSec ? " — kayıtları aç" : ""}`}
      aria-pressed={secili === undefined ? undefined : secili === v.id}
      onClick={() => onSec?.(v.id)}
      onMouseEnter={() => setIpucu(i)}
      onMouseLeave={() => setIpucu(null)}
      onFocus={() => setIpucu(i)}
      onBlur={() => setIpucu(null)}
    />
  );
  const onceki = veri.some((v) => v.onceki !== undefined);

  if (veri.length === 0) return <p className="small muted">Gösterilecek veri yok.</p>;
  const vw = veri.length * DIKEY.grup + DIKEY.sol * 2;
  const vh = DIKEY.yukseklik + DIKEY.alt + DIKEY.ust;

  return (
    <div className={`cb${secili ? " cb-secimli" : ""}`} ref={kap}>
      <div className="cb-ust">
        {onceki && !tablo && veri.some((v) => (v.onceki?.deger ?? 0) > 0) ? (
          <span className="small muted cb-aciklama">
            <span className="cb-anahtar cb-bu" aria-hidden="true" /> {buAdi ?? "Bu dönem"} <span className="cb-anahtar cb-onceki" aria-hidden="true" /> {oncekiAdi ?? "Bir yıl önce"}
          </span>
        ) : null}
        <span className="grow" />
        {!tablo && gizli > 0 ? (
          <>
            {geriSinir < gizli ? <button type="button" className="btn ghost sm" onClick={() => { setIpucu(null); setGeri(Math.min(gizli, geriSinir + sigar)); }}>‹ Önceki aylar</button> : null}
            {geriSinir > 0 ? <button type="button" className="btn ghost sm" onClick={() => { setIpucu(null); setGeri(Math.max(0, geriSinir - sigar)); }}>Sonraki aylar ›</button> : null}
          </>
        ) : null}
        <button type="button" className="btn link sm" onClick={() => setTablo(!tablo)}>{tablo ? "Grafik olarak göster" : "Tablo olarak göster"}</button>
      </div>
      {tablo ? (
        <div className="cb-tablo">
          <Tablo
            ad={`cubuk-${ad}`}
            etiket={`${ad} (tablo)`}
            satirlar={veri}
            anahtar={(v) => v.id}
            sutunlar={[
              { id: "etiket", baslik: ad, hucre: (v) => v.etiket },
              { id: "tutar", baslik: "Tutar", sag: true, hucre: (v) => v.metin },
              ...(onceki ? [{ id: "onceki", baslik: oncekiAdi ?? "Bir yıl önce", sag: true, hucre: (v: (typeof veri)[number]) => v.onceki?.metin ?? "—" }] : []),
            ]}
          />
        </div>
      ) : yon === "dikey" ? (
        <div className="cb-kaydir">
          <div className="cb-zemin" style={{ minWidth: Math.round(vw * 0.75), maxWidth: Math.round(vw * 1.4) }}>
            <svg className="cb-svg" role="img" aria-label={`${ad}. ${ozet}`} viewBox={`0 0 ${vw} ${vh}`} width="100%">
              {[0.5, 1].map((p) => <line key={p} className="cb-izgi" x1={DIKEY.sol} x2={veri.length * DIKEY.grup + DIKEY.sol} y1={DIKEY.ust + Math.round(DIKEY.yukseklik * (1 - p))} y2={DIKEY.ust + Math.round(DIKEY.yukseklik * (1 - p))} />)}
              <line className="cb-eksen" x1={DIKEY.sol} x2={veri.length * DIKEY.grup + DIKEY.sol} y1={DIKEY.ust + DIKEY.yukseklik} y2={DIKEY.ust + DIKEY.yukseklik} />
              {veri.map((v, i) => {
                const cubuk = dar ? Math.floor((DIKEY.grup - 6) / (onceki ? 2.1 : 1)) : hepsi ? Math.min(28, Math.max(DIKEY.cubuk, Math.round(DIKEY.grup * 0.3))) : DIKEY.cubuk;
                const x = DIKEY.sol + i * DIKEY.grup + (onceki ? Math.round((DIKEY.grup - cubuk * 2 - 2) / 2) : (DIKEY.grup - cubuk) / 2);
                const h = boy(v.deger, DIKEY.yukseklik);
                const ho = boy(v.onceki?.deger ?? 0, DIKEY.yukseklik);
                return (
                  <g key={v.id} className={`${ipucu === i ? "cb-secili" : ""}${secili === v.id ? " cb-sec" : ""}`.trim() || undefined}>
                    <rect className="cb-alan" x={DIKEY.sol + i * DIKEY.grup} y={DIKEY.ust} width={DIKEY.grup} height={DIKEY.yukseklik + DIKEY.alt} />
                    {onceki ? <rect className="cb-cubuk cb-onceki" x={x} y={DIKEY.ust + DIKEY.yukseklik - ho} width={cubuk} height={ho} rx={Math.min(5, ho / 2)} /> : null}
                    <rect className={`cb-cubuk cb-bu${v.uyari ? " cb-uyari" : ""}`} x={x + (onceki ? cubuk + 2 : 0)} y={DIKEY.ust + DIKEY.yukseklik - h} width={cubuk} height={h} rx={Math.min(5, h / 2)} />
                    <text className={`cb-yazi${dar ? " cb-dar" : ""}`} x={DIKEY.sol + i * DIKEY.grup + DIKEY.grup / 2} y={DIKEY.ust + DIKEY.yukseklik + 16} textAnchor="middle">
                      {sar(v.etiket, 9).map((s, j) => <tspan key={j} x={DIKEY.sol + i * DIKEY.grup + DIKEY.grup / 2} dy={j === 0 ? 0 : 12}>{s}</tspan>)}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="cb-kontroller">
              {veri.map((v, i) => dugme(v, i, { left: `${((DIKEY.sol + i * DIKEY.grup) / vw) * 100}%`, top: `${(DIKEY.ust / vh) * 100}%`, width: `${(DIKEY.grup / vw) * 100}%`, height: `${((DIKEY.yukseklik + DIKEY.alt) / vh) * 100}%` }))}
            </div>
            {ipucu !== null && veri[ipucu] ? (
              <div className="cb-ipucu" role="tooltip" style={{ left: `${((DIKEY.sol + ipucu * DIKEY.grup + DIKEY.grup / 2) / vw) * 100}%` }}>
                <b>{veri[ipucu]?.ad ?? veri[ipucu]?.etiket}</b>
                <span><span className="cb-anahtar cb-bu" aria-hidden="true" /> {buAdi ?? "Bu dönem"}: {veri[ipucu]?.metin}</span>
                {onceki ? <span><span className="cb-anahtar cb-onceki" aria-hidden="true" /> {oncekiAdi ?? "Bir yıl önce"}: {veri[ipucu]?.onceki?.metin ?? "—"}</span> : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="cb-kaydir">
          <div className="cb-zemin cb-yatay" style={{ width: YATAY.genislik, height: veri.length * YATAY.satir + YATAY.ust }}>
          <svg className="cb-svg" role="img" aria-label={`${ad}. ${ozet}`} viewBox={`0 0 ${YATAY.genislik} ${veri.length * YATAY.satir + YATAY.ust}`} width={YATAY.genislik} height={veri.length * YATAY.satir + YATAY.ust}>
            {veri.map((v, i) => {
              const y = YATAY.ust + i * YATAY.satir;
              const w = boy(v.deger, YATAY.genislik - 150);
              return (
                <g key={v.id}>
                  <text className="cb-yazi" x={YATAY.sol} y={y + 13}>
                    {sar(v.etiket, 46).map((s, j) => <tspan key={j} x={YATAY.sol} dy={j === 0 ? 0 : 12}>{s}</tspan>)}
                  </text>
                  <rect className={`cb-cubuk cb-bu${v.uyari ? " cb-uyari" : ""}`} x={YATAY.sol} y={y + 28} width={w} height={YATAY.cubuk} rx={YATAY.cubuk / 2}>
                    <title>{`${v.etiket}: ${v.metin}`}</title>
                  </rect>
                  <text className="cb-yazi cb-deger" x={YATAY.sol + w + 6} y={y + 39}>{v.metin}</text>
                </g>
              );
            })}
          </svg>
          <div className="cb-kontroller">
            {veri.map((v, i) => dugme(v, i, { left: "0px", top: `${YATAY.ust + i * YATAY.satir}px`, width: `${YATAY.genislik}px`, height: `${YATAY.satir - 6}px` }))}
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
