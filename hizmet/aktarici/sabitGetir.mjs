// R-45: the address of "another provider" is resolved ONCE, checked, and the connection goes to exactly that address.
// `tabanDogrula` (koruma.mjs) alone checks a name and then lets `fetch` resolve it again; between the two lookups a name that
// answers with another address (DNS rebinding) could send the call into the private network. This is a small `fetch` for those
// calls only: it resolves, refuses when any answer is not a public address, and connects to the first one (the name stays for the
// certificate check and the Host header). A redirect is an error, as it is for every provider call.
import { isIP } from "node:net";
import { request as httpsIstek } from "node:https";
import { Readable } from "node:stream";
import { ozelAdresMi } from "./koruma.mjs";

const GOVDESIZ = new Set([101, 204, 205, 304]);

/** `cozucu(ad)` is `dns.promises.lookup(ad, { all: true })`; `istek` is `https.request` (a test replaces it). */
export function sabitAdresliGetir({ cozucu, istek = httpsIstek }) {
  return async function sabitGetir(adres, init = {}) {
    const u = new URL(String(adres));
    if (u.protocol !== "https:" || u.username || u.password) throw Object.assign(new TypeError("https_gerekli"), { kod: "ulasilamadi" });
    const adresler = await cozucu(u.hostname);
    if (!Array.isArray(adresler) || adresler.length === 0 || adresler.some((x) => ozelAdresMi(x?.address))) throw Object.assign(new TypeError("adres_ozel"), { kod: "ulasilamadi" });
    const secilen = adresler[0].address;
    const aile = adresler[0].family ?? isIP(secilen);
    return new Promise((coz, red) => {
      const req = istek(
        {
          protocol: "https:",
          hostname: u.hostname,
          servername: u.hostname,
          port: u.port || 443,
          path: `${u.pathname}${u.search}`,
          method: init.method ?? "GET",
          headers: init.headers instanceof Headers ? Object.fromEntries(init.headers) : init.headers,
          signal: init.signal,
          // the connection goes to the address that was checked, whatever the name says now
          lookup: (_ad, secenek, cb) => (secenek?.all ? cb(null, [{ address: secilen, family: aile }]) : cb(null, secilen, aile)),
        },
        (yanit) => {
          if (yanit.statusCode >= 300 && yanit.statusCode < 400) {
            yanit.destroy();
            return red(new TypeError("redirect"));
          }
          const basliklar = new Headers();
          for (const [k, v] of Object.entries(yanit.headers)) for (const x of Array.isArray(v) ? v : [v]) if (x !== undefined) basliklar.append(k, x);
          coz(new Response(GOVDESIZ.has(yanit.statusCode) ? null : Readable.toWeb(yanit), { status: yanit.statusCode, headers: basliklar }));
        },
      );
      req.on("error", red);
      if (init.body !== undefined && init.body !== null) req.write(init.body);
      req.end();
    });
  };
}
