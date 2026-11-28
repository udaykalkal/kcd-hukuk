import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { gazeteAyikla, gazeteMetni } from "./src/servis/gazete";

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
  plugins: [react(), tailwindcss(), gazete(), viteSingleFile()],
  build: {
    target: "es2020",
    outDir: "dist",
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    modulePreload: false,
  },
});
