/**
 * A made-up UYAP paper for the tests: a zip archive in the shape of a .udf (its text in the CDATA of content.xml). Entries
 * are stored, or compressed by the `sikistir` the test gives (deflate without header, method 8).
 */
export function zipYap(girdiler: Record<string, string>, sikistir?: (b: Uint8Array) => Uint8Array): Uint8Array {
  const kodla = new TextEncoder();
  const parcalar: Uint8Array[] = [];
  const merkez: Uint8Array[] = [];
  let konum = 0;
  const yaz16 = (d: DataView, i: number, v: number) => d.setUint16(i, v, true);
  const yaz32 = (d: DataView, i: number, v: number) => d.setUint32(i, v, true);
  for (const [ad, metin] of Object.entries(girdiler)) {
    const ham = kodla.encode(metin);
    const veri = sikistir ? sikistir(ham) : ham;
    const adB = kodla.encode(ad);
    const l = new Uint8Array(30);
    const ld = new DataView(l.buffer);
    yaz32(ld, 0, 0x04034b50);
    yaz16(ld, 8, sikistir ? 8 : 0);
    yaz32(ld, 18, veri.length);
    yaz32(ld, 22, ham.length);
    yaz16(ld, 26, adB.length);
    const c = new Uint8Array(46);
    const cd = new DataView(c.buffer);
    yaz32(cd, 0, 0x02014b50);
    yaz16(cd, 10, sikistir ? 8 : 0);
    yaz32(cd, 20, veri.length);
    yaz32(cd, 24, ham.length);
    yaz16(cd, 28, adB.length);
    yaz32(cd, 42, konum);
    parcalar.push(l, adB, veri);
    merkez.push(c, adB);
    konum += 30 + adB.length + veri.length;
  }
  const mUz = merkez.reduce((t, x) => t + x.length, 0);
  const son = new Uint8Array(22);
  const sd = new DataView(son.buffer);
  const adet = Object.keys(girdiler).length;
  yaz32(sd, 0, 0x06054b50);
  yaz16(sd, 8, adet);
  yaz16(sd, 10, adet);
  yaz32(sd, 12, mUz);
  yaz32(sd, 16, konum);
  const hepsi = [...parcalar, ...merkez, son];
  const cikti = new Uint8Array(hepsi.reduce((t, x) => t + x.length, 0));
  let i = 0;
  for (const x of hepsi) {
    cikti.set(x, i);
    i += x.length;
  }
  return cikti;
}

/** The .udf of a made-up paper with this text. */
export const udfYap = (metin: string): Uint8Array => zipYap({ "content.xml": `<?xml version="1.0" encoding="UTF-8"?><template format_id="1.8"><content><![CDATA[${metin}]]></content><properties/></template>` });
