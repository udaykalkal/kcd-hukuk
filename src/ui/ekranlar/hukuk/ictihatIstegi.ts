/**
 * "İçtihat'ta ara" under an Asistan answer (2.34): the topic goes to Hukuk › İçtihat in memory, once. It is never written
 * into the address, which the browser keeps: a topic can name a client.
 */
let bekleyen: string | null = null;

export function ictihatIste(konu: string): void {
  bekleyen = konu;
}
export const bekleyenIctihat = (): string | null => bekleyen;
export function ictihatIstegiAl(): string | null {
  const k = bekleyen;
  bekleyen = null;
  return k;
}
