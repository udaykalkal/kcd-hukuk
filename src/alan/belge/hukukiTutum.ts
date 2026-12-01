/** Narrow checks for explicit changes of position in Turkish drafting. Compare the same named role. */
function beyanlar(metin: string) {
  const kayit = new Map<string, Set<string>>();
  const cumleler = metin.toLocaleLowerCase("tr").split(/[.!?;\n]+/);
  for (const cumle of cumleler) {
    const kisiler = [
      ...new Set(
        cumle.match(/(?:müvekkil|davacı|davalı|kiracı|kiraya veren|alıcı|satıcı|işveren|işçi)(?![\p{L}])/gu) ?? [],
      ),
    ];
    if (kisiler.length !== 1) continue;
    // "kabul etmedi / etmez / etmiyor" is a denial; "kabul etti / etmiş / etmektedir" is an admission (the old pattern read "kabul etmektedir" as a denial)
    const tutum = /reddet|redded|ink[âa]r et|kabul etm(?:em|ez|edi|iyo|eye)/u.test(cumle)
      ? "ret"
      : /kabul et(?:ti|miş|mektedir)|kabul edi(?:yor|lir)/u.test(cumle)
        ? "kabul"
        : undefined;
    if (!tutum) continue;
    const kisi = kisiler[0]!;
    const duruslar = kayit.get(kisi) ?? new Set<string>();
    duruslar.add(tutum);
    kayit.set(kisi, duruslar);
  }
  return kayit;
}
export function tutumDegisiklikleri(eski: string, yeni: string): string[] {
  const once = beyanlar(eski);
  return [...beyanlar(yeni)].flatMap(([kisi, sonra]) => {
    const ilk = once.get(kisi);
    return ilk?.size === 1 && [...sonra].some((x) => !ilk.has(x)) ? [kisi + " · kabul/ret beyanı değişiyor"] : [];
  });
}
