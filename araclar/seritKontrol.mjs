// The lane guard (parallel work lanes; lanes in araclar/seritler.json): lists what the current branch changed against `base` and fails
// on any file outside the lane's globs, inside its `haric`, or in the frozen engine list.
// Run: node araclar/seritKontrol.mjs <release> <lane> [base]      e.g. 2.16 K1, prep P1, 2.18 frozen
// Exit: 0 clean, 1 violations, 2 unknown release or lane.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

/** `**` = any depth, `*` = inside one path segment. No dependency: a small matcher. */
export function globRegex(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") {
      if (glob[i + 2] === "/") { re += "(?:.*/)?"; i += 2; } else { re += ".*"; i += 1; }
    } else if (c === "*") re += "[^/]*";
    else re += c.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}
const eslesir = (globlar, yol) => globlar.some((g) => globRegex(g).test(yol));

/** The files a test file may be testing: same path without `.test` (and the .ts/.tsx sibling). */
function konular(yol) {
  const m = /^(.*)\.test\.(tsx?|mjs)$/.exec(yol);
  if (!m) return [];
  const [, govde, uzanti] = m;
  const uzantilar = uzanti === "mjs" ? ["mjs"] : ["ts", "tsx"];
  return uzantilar.map((u) => `${govde}.${u}`);
}

/** Is `yol` allowed in a lane `{izinli, haric}`? A test file follows its subject, or its own path if the subject is not excluded. */
export function dosyaIzinliMi(serit, yol) {
  const haric = (y) => eslesir(serit.haric ?? [], y);
  const kendi = eslesir(serit.izinli, yol) && !haric(yol);
  const kon = konular(yol);
  if (kon.length === 0) return kendi;
  if (kon.some(haric)) return false;
  return kon.some((k) => eslesir(serit.izinli, k)) || kendi;
}

export function donmusMu(json, yol) {
  return eslesir(json.donmus.dosyalar, yol) || konular(yol).some((k) => eslesir(json.donmus.dosyalar, k));
}

export function seritBul(json, surum, lane) {
  return json.surumler[surum]?.[lane];
}

/** Returns the list of violation lines (empty = clean). `serit` is a lane object or the string "frozen". */
export function seritDenetle(serit, dosyalar, json, surum, lane) {
  const donukUygulanir =
    serit === "frozen" || (json.donmus.surumler.includes(surum) && !json.donmus.istisna.includes(`${surum} ${lane}`));
  const hatalar = [];
  for (const yol of dosyalar) {
    if (yol.startsWith("docs/denetim/")) continue;
    if (donukUygulanir && donmusMu(json, yol)) hatalar.push(`${yol}  (frozen engine file)`);
    else if (serit !== "frozen" && !dosyaIzinliMi(serit, yol)) hatalar.push(`${yol}  (outside lane ${surum} ${lane})`);
  }
  return hatalar;
}

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).split("\n").filter(Boolean);
}

/** Committed (since the merge-base with base), uncommitted and untracked files of the current branch. */
export function degisenDosyalar(base) {
  const mb = git("merge-base", base, "HEAD")[0];
  return [...new Set([...git("diff", "--name-only", `${mb}...HEAD`), ...git("diff", "--name-only", "HEAD"), ...git("ls-files", "--others", "--exclude-standard")])].sort();
}

function main() {
  const [surum, lane, base = "main"] = process.argv.slice(2);
  const json = JSON.parse(readFileSync(new URL("./seritler.json", import.meta.url), "utf8"));
  const bilinen = Object.entries(json.surumler).map(([s, l]) => `${s}: ${Object.keys(l).join(", ")}`).join("\n  ");
  const serit = lane === "frozen" && json.donmus.surumler.includes(surum) ? "frozen" : seritBul(json, surum, lane);
  if (!serit) {
    console.error(`Unknown release or lane "${surum ?? ""} ${lane ?? ""}". Known:\n  ${bilinen}\n  (pseudo-lane: frozen, for ${json.donmus.surumler.join(", ")})`);
    process.exit(2);
  }
  const hatalar = seritDenetle(serit, degisenDosyalar(base), json, surum, lane);
  if (hatalar.length) {
    console.log(hatalar.join("\n"));
    process.exit(1);
  }
  console.log("şerit temiz");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
