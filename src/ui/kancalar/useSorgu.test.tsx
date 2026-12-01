// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { sahteOturum } from "../../oturum/sahteOturum";
import { OturumSaglayici } from "./OturumBaglami";
import { useSorgu } from "./useSorgu";

afterEach(cleanup);

function kaynaklar(klasor: string): string[] {
  return readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    if (statSync(yol).isDirectory()) return kaynaklar(yol);
    return /\.(ts|tsx)$/.test(ad) && !/\.test\.tsx?$/.test(ad) ? [yol] : [];
  });
}

describe("useSorgu (16-U-02)", () => {
  it("a value derived from a prop is read again when the prop changes, though the store is the same", () => {
    const t = sahteOturum();
    const sarmal = ({ children }: { children: React.ReactNode }) => <OturumSaglayici oturum={t.oturum}>{children}</OturumSaglayici>;
    const { result, rerender } = renderHook(({ n }: { n: number }) => useSorgu(() => n * 2, [n]), { wrapper: sarmal, initialProps: { n: 1 } });
    expect(result.current).toBe(2);
    rerender({ n: 5 });
    expect(result.current).toBe(10);
  });

  it("no screen passes an inline arrow to useSorgu without saying what it depends on", () => {
    const kotu: string[] = [];
    for (const y of kaynaklar("src/ui")) {
      readFileSync(y, "utf8").split("\n").forEach((satir, i) => {
        if (/useSorgu\(\s*(\([^)]*\)|[a-z]\w*)\s*=>/.test(satir) && !/,\s*\[[^\]]*\]\)/.test(satir)) kotu.push(`${y}:${i + 1}`);
      });
    }
    expect(kotu).toEqual([]);
  });
});
