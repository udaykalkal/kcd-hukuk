import { existsSync, readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { temizMetin, temizMi } from "./src/cekirdek/temiz";
import { denemeKabul } from "./src/gizlilik/deneme";
import { gazeteAyikla, gazeteMetni } from "./src/servis/gazete";

/** Serves the local read of the KCD sheets. The file is not part of the program. */
function okuma(): Plugin {
  return {
    name: "kcd-okuma",
    configureServer(server) {
      server.middlewares.use("/okuma.json", (_req, res) => {
        const yol = ".kcd/okuma.json";
        if (!existsSync(yol)) {
          res.statusCode = 404;
          res.end("{}");
          return;
        }
        res.setHeader("content-type", "application/json");
        res.end(readFileSync(yol));
      });
    },
  };
}

function govde(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const parca: Buffer[] = [];
    let boyut = 0;
    req.on("data", (c: Buffer) => {
      boyut += c.length;
      if (boyut > 4000) {
        reject(new Error("buyuk"));
        return;
      }
      parca.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(parca).toString("utf8")));
    req.on("error", reject);
  });
}

/** Trial questions only. The key stays in the request and is not written down. */
function deneme(): Plugin {
  return {
    name: "kcd-deneme",
    configureServer(server) {
      server.middlewares.use("/deneme", (req, res) => {
        void denemeIsle(req, res);
      });
    },
  };
}

async function denemeIsle(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") {
    res.statusCode = 404;
    res.end();
    return;
  }
  let ham = "";
  try {
    ham = await govde(req);
  } catch {
    res.statusCode = 413;
    res.end("{}");
    return;
  }
  let istem = "";
  try {
    const o = JSON.parse(ham) as { istem?: unknown };
    if (typeof o.istem !== "string" || Object.keys(o).some((k) => k !== "istem")) throw new Error("bicim");
    if (!temizMi(o.istem)) throw new Error("temiz");
    istem = temizMetin(o.istem);
  } catch {
    res.statusCode = 400;
    res.end(JSON.stringify({ kod: "temiz_degil" }));
    return;
  }
  const kabul = denemeKabul(istem);
  if (!kabul.ok) {
    res.statusCode = 400;
    res.end(JSON.stringify({ kod: kabul.kod }));
    return;
  }
  const yetki = req.headers.authorization ?? "";
  if (!yetki.startsWith("Bearer ") || yetki.length < 20) {
    res.statusCode = 401;
    res.end(JSON.stringify({ kod: "anahtar_red" }));
    return;
  }
  try {
    const yanit = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: yetki },
      body: JSON.stringify({
        model: "meta/llama-3.1-8b-instruct",
        messages: [{ role: "user", content: istem }],
        max_tokens: 400,
        temperature: 0.2,
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (yanit.status === 401 || yanit.status === 403) {
      res.statusCode = 401;
      res.end(JSON.stringify({ kod: "anahtar_red" }));
      return;
    }
    if (yanit.status === 410) {
      res.statusCode = 410;
      res.end(JSON.stringify({ kod: "deneme_kapandi" }));
      return;
    }
    if (!yanit.ok) {
      res.statusCode = 502;
      res.end(JSON.stringify({ kod: "baglanti_yok" }));
      return;
    }
    const govdeJson = (await yanit.json()) as { choices?: { message?: { content?: string } }[] };
    const metin = govdeJson.choices?.[0]?.message?.content?.trim().slice(0, 4000) ?? "";
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ metin }));
  } catch {
    res.statusCode = 502;
    res.end(JSON.stringify({ kod: "baglanti_yok" }));
  }
}

function oncekiGun(iso: string): string {
  const gun = new Date(`${iso}T12:00:00Z`);
  gun.setUTCDate(gun.getUTCDate() - 1);
  return gun.toISOString().slice(0, 10);
}

/** Dev-only read of the public Resmî Gazete issue. The query is a date. No office text is sent. */
function gazete(): Plugin {
  return {
    name: "kcd-gazete",
    configureServer(server) {
      server.middlewares.use("/gazete", async (req, res) => {
        const sorgu = new URL(req.url ?? "", "http://127.0.0.1").searchParams.get("gun") ?? "";
        if (!/^\d{4}-\d{2}-\d{2}$/.test(sorgu)) {
          res.statusCode = 400;
          res.end(JSON.stringify({ kod: "gazete_okunamadi" }));
          return;
        }
        let gun = sorgu;
        for (let i = 0; i < 6; i++) {
          const [yil, ay, no] = gun.split("-");
          const adres = `https://www.resmigazete.gov.tr/eskiler/${yil}/${ay}/${yil}${ay}${no}.htm`;
          try {
            const yanit = await fetch(adres, { signal: AbortSignal.timeout(20_000) });
            if (yanit.ok) {
              const html = gazeteMetni(new Uint8Array(await yanit.arrayBuffer())).slice(0, 2_000_000);
              res.setHeader("content-type", "application/json");
              res.end(JSON.stringify({ tarih: gun, maddeler: gazeteAyikla(html, gun) }));
              return;
            }
          } catch {
            res.statusCode = 502;
            res.end(JSON.stringify({ kod: "gazete_okunamadi" }));
            return;
          }
          gun = oncekiGun(gun);
        }
        res.statusCode = 404;
        res.end(JSON.stringify({ kod: "gazete_yok" }));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), okuma(), deneme(), gazete(), viteSingleFile()],
  build: {
    target: "es2020",
    outDir: "dist",
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    modulePreload: false,
  },
});
