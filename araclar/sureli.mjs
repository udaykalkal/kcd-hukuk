// Runs a shell command under a time limit (docs/MIMARI.md §11). Usage: node araclar/sureli.mjs <seconds> "<command>"
import { spawn } from "node:child_process";

const [saniyeMetni, komut] = process.argv.slice(2);
const saniye = Number(saniyeMetni);
if (!Number.isFinite(saniye) || saniye <= 0 || !komut) {
  console.error('Kullanım: node araclar/sureli.mjs <saniye> "<komut>"');
  process.exit(2);
}

const basla = Date.now();
const is = spawn(komut, { shell: true, stdio: "inherit", detached: true });
let asildi = false;
const zamanlayici = setTimeout(() => {
  asildi = true;
  try {
    process.kill(-is.pid, "SIGTERM");
  } catch {
    is.kill("SIGTERM");
  }
}, saniye * 1000);

is.on("exit", (kod) => {
  clearTimeout(zamanlayici);
  const gecen = ((Date.now() - basla) / 1000).toFixed(1);
  if (asildi) {
    console.error(`\nSÜRE AŞILDI: ${saniye} sn sınırı geçildi. Yavaş kontrol bir hatadır (docs/MIMARI.md §11).`);
    process.exit(1);
  }
  console.log(`\n${kod === 0 ? "TAMAM" : "HATA"} — ${gecen} sn / sınır ${saniye} sn`);
  process.exit(kod ?? 1);
});
