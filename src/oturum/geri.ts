import type { Plan } from "../veri/plan";
import { geriPlan } from "../veri/yurutucu";

const AZAMI = 20;
const SONEK = "~geri";

/**
 * What can still be undone in this session: the plans written and verified, newest last. It lives in memory only; a
 * change of person, Çıkış or a disconnect forgets it (undo is "Geri al" on the answer, not a history, docs/spec/kabuk.md).
 */
export function geriKur() {
  const plan = new Map<string, Plan>();
  return {
    /** Remembers a written plan; an undo plan is not itself undoable. */
    koy(p: Plan): void {
      if (p.komutId.endsWith(SONEK)) {
        plan.delete(p.komutId.slice(0, -SONEK.length));
        return;
      }
      plan.set(p.komutId, p);
      while (plan.size > AZAMI) plan.delete(plan.keys().next().value as string);
    },
    /** The inverse plan of a written command, or null when it is unknown or has no inverse. */
    ters(komutId: string, at: string): Plan | null {
      const p = plan.get(komutId);
      return p ? geriPlan(p, at) : null;
    },
    temizle(): void {
      plan.clear();
    },
  };
}
