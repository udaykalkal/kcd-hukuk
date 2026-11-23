let sira = 0;
const gorev = new Map<string, { id: string; metin: string }[]>();
const not = new Map<string, { id: string; metin: string }[]>();
const dinleyici = new Set<() => void>();

function yayin() {
  for (const fn of dinleyici) fn();
}

export function isTaslakDinle(fn: () => void) {
  dinleyici.add(fn);
  return () => {
    dinleyici.delete(fn);
  };
}

export function isTaslakSurum(): number {
  return sira;
}

export function yerelGorevler(dosya: string): readonly { id: string; metin: string }[] {
  return gorev.get(dosya) ?? [];
}

export function yerelNotlar(dosya: string): readonly { id: string; metin: string }[] {
  return not.get(dosya) ?? [];
}

export function yerelGorevEkle(dosya: string, metin: string) {
  const yazi = metin.trim();
  if (!dosya || !yazi) return;
  sira += 1;
  const liste = gorev.get(dosya) ?? [];
  gorev.set(dosya, [...liste, { id: `yerel-g-${sira}`, metin: yazi }]);
  yayin();
}

export function yerelNotEkle(dosya: string, metin: string) {
  const yazi = metin.trim();
  if (!dosya || !yazi) return;
  sira += 1;
  const liste = not.get(dosya) ?? [];
  not.set(dosya, [...liste, { id: `yerel-n-${sira}`, metin: yazi }]);
  yayin();
}
