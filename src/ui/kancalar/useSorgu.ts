import { useMemo } from "react";
import type { Magaza } from "../../oturum/baglan";
import { useOturum } from "./OturumBaglami";

/**
 * A query over this session's store. `sec` must be pure and must not close over props or state: it runs again only when a
 * new read replaces the store. A value that depends on a prop is derived with the explicit list `bagimlilik` (the props it
 * reads); when any of them changes the query runs again over the same store. A module-level selector needs no list.
 * Screens read data only through here; they never see a plug.
 */
export function useSorgu<T>(sec: (m: Magaza | null) => T, bagimlilik: readonly unknown[] = []): T {
  const { magaza } = useOturum();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller lists what `sec` reads; the store is always a dependency
  return useMemo(() => sec(magaza), [magaza, ...bagimlilik]);
}
