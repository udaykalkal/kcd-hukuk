// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { KisiListesi } from "./KisilerSecimi";

afterEach(cleanup);
const ekip = [{ kisa: "AY", ad: "Ayşe" }, { kisa: "MK", ad: "Mert" }];

describe("several attendees (publish 1.18)", () => {
  it("ticks and unticks people, keeping the office's order, and keeps a name that is not on the team", () => {
    let son = "";
    function K() {
      const [v, setV] = useState("MK, Dış Avukat");
      son = v;
      return <KisiListesi etiket="Katılan" ekip={ekip} deger={v} onDegis={setV} />;
    }
    render(<K />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Ayşe · AY" }));
    expect(son).toBe("AY, MK, Dış Avukat");
    fireEvent.click(screen.getByRole("checkbox", { name: "Mert · MK" }));
    expect(son).toBe("AY, Dış Avukat");
  });
});
