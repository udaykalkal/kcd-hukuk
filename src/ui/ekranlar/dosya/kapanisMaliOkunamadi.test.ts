import { describe, expect, it } from "vitest";
import { kapanisParasi } from "./kapanisParasi";

describe("kapanışta okunamayan para (2.22 büro)", () => {
  it("R-40a: kapanisParasi does not turn an unread masraf ledger into 'nothing owed' (same output as a ledger at zero)", () => {
    const okunmadi = kapanisParasi({ anlasmalar: [], masraf: null }, "D-0118");
    const sifir = kapanisParasi({ anlasmalar: [], masraf: { bakiye: 0 } }, "D-0118");
    expect(okunmadi).not.toEqual(sifir);
  });
});
