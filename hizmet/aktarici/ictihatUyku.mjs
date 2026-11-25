// The case-law machine sleeps when nobody works (owner, 25.11.2026). The relay only WAKES it: it asks Compute Engine for
// the machine's status and starts it when it is off. It never stops or deletes anything; the machine switches itself off
// after a quiet spell (hizmet/ictihat/ictihat.py `uyku`). Config: KCD_ICTIHAT_VM = "projects/<p>/zones/<z>/instances/<name>".
const META = "http://metadata.google.internal/computeMetadata/v1";
const COMPUTE = "https://compute.googleapis.com/compute/v1";
const BASLATMA_ARASI_MS = 60_000;

export function ictihatUyku({ getir = (...a) => fetch(...a), saat = () => Date.now(), ortam = process.env } = {}) {
  let sonBaslatma = -Infinity;
  let jeton = null;
  const vm = () => (ortam.KCD_ICTIHAT_VM ?? "").trim();

  async function erisim() {
    if (jeton && jeton.bitis > saat()) return jeton.t;
    const y = await getir(`${META}/instance/service-accounts/default/token`, { headers: { "metadata-flavor": "Google" } });
    if (y.status !== 200) throw new Error("kimlik_yok");
    const g = await y.json();
    jeton = { t: g.access_token, bitis: saat() + Math.max(0, (Number(g.expires_in) || 300) - 60) * 1000 };
    return jeton.t;
  }

  async function makineDurumu() {
    const y = await getir(`${COMPUTE}/${vm()}`, { headers: { authorization: `Bearer ${await erisim()}` } });
    if (y.status !== 200) throw new Error("makine_okunamadi");
    return String((await y.json()).status ?? "");
  }

  async function baslat() {
    if (saat() - sonBaslatma < BASLATMA_ARASI_MS) return;
    sonBaslatma = saat();
    await getir(`${COMPUTE}/${vm()}/start`, { method: "POST", headers: { authorization: `Bearer ${await erisim()}` } });
  }

  /** Wakes the machine if it is off; answers where it stands: bilinmiyor | baslatiliyor | isiniyor | hazir. */
  async function uyan({ taban = "", anahtar = "" } = {}) {
    if (!vm()) return { durum: "bilinmiyor" };
    try {
      const d = await makineDurumu();
      if (d === "RUNNING") {
        if (!taban || !anahtar) return { durum: "isiniyor" };
        try {
          const y = await getir(`${taban}/canli`, { method: "POST", headers: { authorization: `Bearer ${anahtar}`, "content-type": "application/json" }, body: "{}", signal: AbortSignal.timeout(8_000) });
          if (y.status !== 200) return { durum: "isiniyor" };
          return { durum: (await y.json()).hazir === true ? "hazir" : "isiniyor" };
        } catch {
          return { durum: "isiniyor" }; // the machine is up, the service is not listening yet
        }
      }
      if (d === "TERMINATED" || d === "STOPPED") await baslat().catch(() => undefined);
      return { durum: "baslatiliyor" };
    } catch {
      return { durum: "bilinmiyor" };
    }
  }

  return { uyan, ayarli: () => vm() !== "" };
}
