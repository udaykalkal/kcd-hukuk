/** True when the stored day is more than 30 days behind the injected day. */
export function bellekDustu(son: string, bugunGun: string): boolean {
  if (!son.trim()) return false;
  return gun(bugunGun) - gun(son) > 30;
}

function gun(iso: string): number {
  const [y, a, g] = iso.split("-").map((p) => Number(p));
  if (!y || !a || !g) return 0;
  return y * 372 + a * 31 + g;
}
