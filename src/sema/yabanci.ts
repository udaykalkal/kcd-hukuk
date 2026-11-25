/**
 * Foreign words (English, Russian and other given names, business words) whose capital I is lowered the plain way: "ELITE" is
 * "Elite", not "Elıte". Lower case, plain letters. A word holding q, w or x is foreign without being listed; a word holding a
 * Turkish letter never is. Extend when the office types a new one (naming rule, src/alan/yazim/harf.ts).
 */
export const YABANCI_SOZCUKLER: ReadonlySet<string> = new Set([
  "africa", "alexei", "alice", "andrei", "benjamin", "brian", "building", "business", "capital", "china", "christina",
  "christopher", "city", "clinic", "daniel", "david", "dennis", "design", "digital", "dimitri", "electric", "electronic",
  "elite", "elizabeth", "emily", "engineering", "eric", "fitness", "francis", "inbody", "india", "international", "investment",
  "italy", "jennifer", "kevin", "kimberly", "king", "liam", "life", "limited", "linda", "line", "link", "living", "logistics",
  "louis", "luis", "maria", "marine", "medical", "michael", "mining", "mobile", "nicholas", "nikita", "nikolai", "office",
  "oliver", "olivia", "online", "optic", "patricia", "patrick", "philip", "plastic", "premium", "prestige", "prime",
  "residence", "richard", "sergei", "service", "shipping", "smith", "solution", "sophia", "spring", "time", "trading",
  "united", "victoria", "vincent", "virginia", "vision", "vladimir", "william",
]);

/** Company-kind and joining words: they say nothing about whether the rest of a name is foreign (lower case, letters only). */
export const YABANCI_TARAFSIZ: ReadonlySet<string> = new Set(["ltd", "sti", "as", "anonim", "sirketi", "sirket", "limited", "san", "tic", "sanayi", "ticaret", "ve", "ile", "inc", "llc", "gmbh", "co", "corp", "plc", "sa"]);
