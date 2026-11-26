// The case-law machine is switched ON and OFF by hand from the app (owner, 26.11.2026). The relay reads its status from
// Compute Engine and starts or stops it only when a person presses the button. It never deletes or resets anything and
// the machine no longer switches itself off. Config: KCD_ICTIHAT_VM = "projects/<p>/zones/<z>/instances/<name>".
const META = "http://metadata.google.internal/computeMetadata/v1";
const COMPUTE = "https://compute.googleapis.com/compute/v1";
const DEGISIM_TOLERANSI_MS = 45_000;
const GUARD_MS = 60_000;

export function ictihatUyku({ getir = (...a) => fetch(...a), saat = () => Date.now(), ortam = process.env } = {}) {
  let sonBaslatma = -Infinity;
  let sonDurdurma = -Infinity;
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

  async function komut(ad, aralik, son) {
    if (saat() - son < aralik) return false;
    await getir(`${COMPUTE}/${vm()}/${ad}`, { method: "POST", headers: { authorization: `Bearer ${await erisim()}` } });
    return true;
  }

  /** The real state: bilinmiyor | kapali | kapaniyor | baslatiliyor | isiniyor | hazir. Changes nothing. */
  async function durum({ taban = "", anahtar = "" } = {}) {
    if (!vm()) return { durum: "bilinmiyor" };
    try {
      const d = await makineDurumu();
      // Compute Engine needs a moment to show a start or stop a person just asked for: for 45 s the asked-for change is trusted,
      // so a page that reads in that gap never sees the old state flash back.
      const kapaliD = d === "TERMINATED" || d === "STOPPED" || d === "SUSPENDED";
      if (kapaliD && saat() - sonBaslatma < DEGISIM_TOLERANSI_MS && sonBaslatma > sonDurdurma) return { durum: "baslatiliyor" };
      if (d === "RUNNING" && saat() - sonDurdurma < DEGISIM_TOLERANSI_MS && sonDurdurma > sonBaslatma) return { durum: "kapaniyor" };
      if (kapaliD) return { durum: "kapali" };
      if (d === "STOPPING" || d === "SUSPENDING") return { durum: "kapaniyor" };
      if (d === "PROVISIONING" || d === "STAGING") return { durum: "baslatiliyor" };
      if (d !== "RUNNING") return { durum: "bilinmiyor" };
      if (!taban || !anahtar) return { durum: "isiniyor" };
      try {
        const y = await getir(`${taban}/canli`, { method: "POST", headers: { authorization: `Bearer ${anahtar}`, "content-type": "application/json" }, body: "{}", signal: AbortSignal.timeout(8_000) });
        if (y.status !== 200) return { durum: "isiniyor" };
        return { durum: (await y.json()).hazir === true ? "hazir" : "isiniyor" };
      } catch {
        return { durum: "isiniyor" }; // the machine is up, the service is not listening yet
      }
    } catch {
      return { durum: "bilinmiyor" };
    }
  }

  /** Switches the machine ON, by a person's press only (at most once a minute). Answers the state after. */
  async function ac(arg = {}) {
    if (!vm()) return { durum: "bilinmiyor" };
    try {
      if ((await makineDurumu()).match(/^(TERMINATED|STOPPED|SUSPENDED)$/)) {
        if (await komut("start", GUARD_MS, sonBaslatma)) sonBaslatma = saat();
        return { durum: "baslatiliyor" };
      }
    } catch {
      return { durum: "bilinmiyor" };
    }
    return durum(arg);
  }

  /** Switches the machine OFF (stop only: nothing is deleted or reset), by a person's press only. Answers the state after. */
  async function durdur(arg = {}) {
    if (!vm()) return { durum: "bilinmiyor" };
    try {
      const d = await makineDurumu();
      if (d === "RUNNING" || d === "PROVISIONING" || d === "STAGING") {
        if (await komut("stop", GUARD_MS, sonDurdurma)) sonDurdurma = saat();
        return { durum: "kapaniyor" };
      }
    } catch {
      return { durum: "bilinmiyor" };
    }
    return durum(arg);
  }

  /** The heartbeat: reports only. It never starts the machine. */
  const uyan = durum;

  return { uyan, durum, ac, durdur, ayarli: () => vm() !== "" };
}
