/**
 * The made-up office's pending rate proposals of the FAKE build only (19-F2-05): with `?sahte=oran` (or `vitrin`) Resmî tablolar
 * shows the approval line for the administrator. Nothing is written before a person presses Onayla, exactly as with the relay.
 */
export function sahteOranAcik(arama: string): boolean {
  const s = (new URLSearchParams(arama).get("sahte") ?? "").split(",");
  return s.includes("oran") || s.includes("vitrin");
}

interface Yanit { status: number; json: () => Promise<unknown> }

export const sahteOranGetir = async (url: string, _init: { method?: string; body?: string }): Promise<Yanit> => {
  const oneriler = [
    { tablo: "ticari-avans", a: "2027-01-01", b: 48.25, kaynak: "TCMB EVDS (örnek)" },
    { tablo: "tufe", a: "2026-08-01", b: 3120.4, kaynak: "TCMB EVDS (örnek)" },
    { tablo: "tufe", a: "2026-09-01", b: 3135.7, kaynak: "TCMB EVDS (örnek)" },
    { tablo: "tufe", a: "2026-10-01", b: 3150.1, kaynak: "TCMB EVDS (örnek)" },
  ];
  return { status: 200, json: async () => ({ acik: true, son4: url.endsWith("anahtar") ? "1234" : "1234", sonKontrol: new Date().toISOString(), oneriler }) };
};
