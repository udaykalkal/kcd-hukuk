import { useMemo } from "react";
import type { Magaza } from "../../oturum/baglan";
import { useOturum } from "./OturumBaglami";

/**
 * A query over this session's store. `sec` must be pure: it runs again only when a new read replaces the store.
 * Screens read data only through here; they never see a plug.
 */
export function useSorgu<T>(sec: (m: Magaza | null) => T): T {
  const { magaza } = useOturum();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `sec` is a module-level pure function by contract
  return useMemo(() => sec(magaza), [magaza]);
}
