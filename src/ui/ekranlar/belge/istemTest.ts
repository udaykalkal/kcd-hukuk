/** Test helpers: the parts of the request the model finally gets (the one message `hazirla` builds). */
const bolum = (istem: string, baslik: string): string => {
  const bas = istem.indexOf(`\n${baslik}\n`);
  if (bas < 0) return "";
  const rest = istem.slice(bas + baslik.length + 2);
  const son = rest.search(/\n(?:GÖREV|KURALLAR|OFİS TALİMATI|DOSYA BİLGİLERİ|KAPSAM UYARISI|OKUNACAK BELGELER|AÇIK BELGE|DÜZENLENECEK SEÇİM|ŞABLON|ÖNCEKİ KONUŞMA|SORU|SON HATIRLATMA)(?:\n|:)/);
  return son < 0 ? rest : rest.slice(0, son);
};

/** The trusted question of the request: the instruction only. */
export const soruBolumu = (istem: string): string => bolum(istem, "SORU"); // katman: baslik-degil
/** The fenced selection of the request ("DÜZENLENECEK SEÇİM"). */
export const secimBolumu = (istem: string): string => bolum(istem, "DÜZENLENECEK SEÇİM"); // katman: baslik-degil
/** The fenced open document of the request. */
export const acikBelgeBolumu = (istem: string): string => bolum(istem, "AÇIK BELGE"); // katman: baslik-degil
