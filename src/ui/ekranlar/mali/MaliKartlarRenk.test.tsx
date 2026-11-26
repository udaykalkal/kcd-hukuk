// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Sayi } from "./MaliKartlar";
import { Tutar } from "./MaliOrtak";

afterEach(cleanup);

describe("Mali: amounts are ink (U10)", () => {
  it("a negative amount in a table or window has no danger class", () => {
    const { container } = render(<Tutar p={-120000} />);
    expect(container.querySelector(".mali-eksi")).toBeNull();
  });

  it("a negative figure tile is not red unless it is an owed balance (borc)", () => {
    const duz = render(<Sayi ad="Fark" deger={-120000} acik={() => undefined} />);
    expect(duz.container.querySelector(".rk-deger.bad")).toBeNull();
    cleanup();
    const borc = render(<Sayi ad="Alınacak" deger={120000} borc acik={() => undefined} />);
    expect(borc.container.querySelector(".rk-deger.bad")).not.toBeNull();
  });
});
