import { describe, expect, it } from "vitest";
import type { Plan } from "../veri/plan";
import type { Plan as KayitPlan } from "./kayit/tipler";
import type { SurePlan } from "./sure/plan";

describe("the slices' plans are the one Plan", () => {
  it("a deadline plan and a record plan are accepted wherever the shared Plan is (checked by the compiler)", () => {
    const sure: Plan = {} as SurePlan;
    const kayit: Plan = {} as KayitPlan;
    expect([typeof sure, typeof kayit]).toEqual(["object", "object"]);
  });
});
