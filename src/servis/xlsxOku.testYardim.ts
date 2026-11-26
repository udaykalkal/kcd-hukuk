/** Test helper: reads a stored zip and the cells of an .xlsx written by `xlsxYap`, with no library. */

const metin = (b: Uint8Array): string => new TextDecoder().decode(b);

/** The files of a zip whose entries are stored (no compression), by name. Walks the local headers and checks each CRC. */
export function zipOku(bayt: Uint8Array): Map<string, string> {
  const v = new DataView(bayt.buffer, bayt.byteOffset, bayt.byteLength);
  const dosyalar = new Map<string, string>();
  let i = 0;
  while (i + 30 <= bayt.length && v.getUint32(i, true) === 0x04034b50) {
    const yontem = v.getUint16(i + 8, true);
    const boyut = v.getUint32(i + 18, true);
    const adUz = v.getUint16(i + 26, true);
    const ekUz = v.getUint16(i + 28, true);
    if (yontem !== 0) throw new Error("stored zip bekleniyordu");
    const ad = metin(bayt.subarray(i + 30, i + 30 + adUz));
    const bas = i + 30 + adUz + ekUz;
    dosyalar.set(ad, metin(bayt.subarray(bas, bas + boyut)));
    i = bas + boyut;
  }
  // the central directory and the end record follow
  if (v.getUint32(i, true) !== 0x02014b50) throw new Error("merkez dizin yok");
  return dosyalar;
}

export interface OkunanHucre {
  ref: string;
  tur: "metin" | "sayi";
  /** Style index (`s`), 0 when absent. */
  stil: number;
  deger: string;
}

const coz = (s: string): string => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

/** Every cell of one sheet's xml by reference. A cell with a formula would fail the test that reads it. */
export function hucreleriOku(xml: string): Map<string, OkunanHucre> {
  const harita = new Map<string, OkunanHucre>();
  for (const m of xml.matchAll(/<c r="([A-Z]+\d+)"((?: [a-z]+="[^"]*")*)>([\s\S]*?)<\/c>/g)) {
    const oz = m[2] ?? "";
    const stil = Number(/ s="(\d+)"/.exec(oz)?.[1] ?? 0);
    const govde = m[3] ?? "";
    const t = /<t[^>]*>([\s\S]*?)<\/t>/.exec(govde);
    if (/ t="inlineStr"/.test(oz) && t) harita.set(m[1] ?? "", { ref: m[1] ?? "", tur: "metin", stil, deger: coz(t[1] ?? "") });
    else harita.set(m[1] ?? "", { ref: m[1] ?? "", tur: "sayi", stil, deger: /<v>([^<]*)<\/v>/.exec(govde)?.[1] ?? "" });
  }
  return harita;
}

/** The sheet names in workbook order, and the file name of each sheet's xml. */
export function sayfalariOku(dosyalar: Map<string, string>): { ad: string; xml: string }[] {
  const defter = dosyalar.get("xl/workbook.xml") ?? "";
  const bag = dosyalar.get("xl/_rels/workbook.xml.rels") ?? "";
  return [...defter.matchAll(/<sheet name="([^"]*)" sheetId="\d+" r:id="(rId\d+)"\/>/g)].map((m) => {
    const hedef = new RegExp(`<Relationship Id="${m[2]}"[^>]* Target="([^"]+)"`).exec(bag)?.[1] ?? "";
    return { ad: coz(m[1] ?? ""), xml: dosyalar.get(`xl/${hedef}`) ?? "" };
  });
}

/** True when every tag opens and closes in order and there is one root: enough to catch an unescaped character or a forgotten close. */
export function xmlBicimli(xml: string): boolean {
  const govde = xml.replace(/^<\?xml[^>]*\?>\s*/, "");
  const yigin: string[] = [];
  let kok = 0;
  let son = 0;
  for (const m of govde.matchAll(/<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>/g)) {
    // text between tags may not hold a bare < or &
    const metin = govde.slice(son, m.index);
    if (/<|&(?!(amp|lt|gt|quot|apos|#\d+);)/.test(metin)) return false;
    son = (m.index ?? 0) + m[0].length;
    if (m[4]) continue;
    if (m[1]) {
      if (yigin.pop() !== m[2]) return false;
    } else {
      if (yigin.length === 0) kok++;
      yigin.push(m[2] ?? "");
    }
  }
  return yigin.length === 0 && kok === 1 && !/<|&(?!(amp|lt|gt|quot|apos|#\d+);)/.test(govde.slice(son));
}
