// A small ZIP writer and reader for the office's backup files (no packages). Names are UTF-8, contents deflated. The reader
// checks every size and checksum: a damaged file is refused whole.
import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";

const UTF8 = 0x0800;
const bozuk = () => Object.assign(new Error("zip_bozuk"), { kod: "zip_bozuk" });

/** `dosyalar` = [[name, Buffer]] → the ZIP as one Buffer. `zaman` dates the entries. */
export function zipYaz(dosyalar, zaman = new Date()) {
  const saat = (zaman.getUTCHours() << 11) | (zaman.getUTCMinutes() << 5) | (zaman.getUTCSeconds() >> 1);
  const tarih = ((Math.max(1980, zaman.getUTCFullYear()) - 1980) << 9) | ((zaman.getUTCMonth() + 1) << 5) | zaman.getUTCDate();
  const parcalar = [];
  const dizin = [];
  let konum = 0;
  for (const [ad, veri] of dosyalar) {
    const isim = Buffer.from(ad, "utf8");
    const sikisik = deflateRawSync(veri, { level: 9 });
    const ozet = crc32(veri);
    const bas = Buffer.alloc(30);
    bas.writeUInt32LE(0x04034b50, 0);
    bas.writeUInt16LE(20, 4);
    bas.writeUInt16LE(UTF8, 6);
    bas.writeUInt16LE(8, 8);
    bas.writeUInt16LE(saat, 10);
    bas.writeUInt16LE(tarih, 12);
    bas.writeUInt32LE(ozet, 14);
    bas.writeUInt32LE(sikisik.length, 18);
    bas.writeUInt32LE(veri.length, 22);
    bas.writeUInt16LE(isim.length, 26);
    const orta = Buffer.alloc(46);
    orta.writeUInt32LE(0x02014b50, 0);
    orta.writeUInt16LE(20, 4);
    bas.copy(orta, 6, 4, 30); // version needed … name length, extra length: the same fields
    orta.writeUInt32LE(konum, 42);
    parcalar.push(bas, isim, sikisik);
    dizin.push(orta, isim);
    konum += 30 + isim.length + sikisik.length;
  }
  const dizinBayt = dizin.reduce((n, b) => n + b.length, 0);
  const son = Buffer.alloc(22);
  son.writeUInt32LE(0x06054b50, 0);
  son.writeUInt16LE(dosyalar.length, 8);
  son.writeUInt16LE(dosyalar.length, 10);
  son.writeUInt32LE(dizinBayt, 12);
  son.writeUInt32LE(konum, 16);
  return Buffer.concat([...parcalar, ...dizin, son]);
}

/** The ZIP → Map(name → Buffer). `sinir` bounds the unpacked size of everything together. */
export function zipAc(zip, { sinir = 400_000_000 } = {}) {
  try {
    let s = zip.length - 22;
    while (s >= 0 && zip.readUInt32LE(s) !== 0x06054b50) s--;
    if (s < 0) throw bozuk();
    const adet = zip.readUInt16LE(s + 10);
    let o = zip.readUInt32LE(s + 16);
    const cikti = new Map();
    let toplam = 0;
    for (let i = 0; i < adet; i++) {
      if (zip.readUInt32LE(o) !== 0x02014b50) throw bozuk();
      const yontem = zip.readUInt16LE(o + 10);
      const ozet = zip.readUInt32LE(o + 16);
      const sikisikBoy = zip.readUInt32LE(o + 20);
      const boy = zip.readUInt32LE(o + 24);
      const adBoy = zip.readUInt16LE(o + 28);
      const ek = zip.readUInt16LE(o + 30) + zip.readUInt16LE(o + 32);
      const yerel = zip.readUInt32LE(o + 42);
      const ad = zip.toString("utf8", o + 46, o + 46 + adBoy);
      toplam += boy;
      if (yontem !== 8 || toplam > sinir || cikti.has(ad) || zip.readUInt32LE(yerel) !== 0x04034b50) throw bozuk();
      const bas = yerel + 30 + zip.readUInt16LE(yerel + 26) + zip.readUInt16LE(yerel + 28);
      const veri = inflateRawSync(zip.subarray(bas, bas + sikisikBoy), { maxOutputLength: Math.max(1, boy) });
      if (veri.length !== boy || crc32(veri) !== ozet) throw bozuk();
      cikti.set(ad, veri);
      o += 46 + adBoy + ek;
    }
    return cikti;
  } catch {
    throw bozuk();
  }
}
