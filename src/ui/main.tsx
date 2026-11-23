import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { oturumKur } from "../oturum/oturum";
import { uretimKaynagi } from "../oturum/uretim";
import { Kabuk } from "./app/Kabuk";
import { OturumSaglayici } from "./kancalar";
import "./stil.css";

const kok = document.getElementById("kok");
if (kok) {
  const oturum = oturumKur(uretimKaynagi());
  createRoot(kok).render(
    <StrictMode>
      <OturumSaglayici oturum={oturum}>
        <Kabuk simdi={new Date()} />
      </OturumSaglayici>
    </StrictMode>,
  );
}
