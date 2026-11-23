import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { sayfaKaynagi } from "../oturum/kaynak";
import { oturumKur } from "../oturum/oturum";
import { Kabuk } from "./app/Kabuk";
import { OturumSaglayici } from "./kancalar";
import "./stil.css";

const kok = document.getElementById("kok");
if (kok) {
  void sayfaKaynagi().then((kaynak) => {
    const oturum = oturumKur(kaynak);
    createRoot(kok).render(
      <StrictMode>
        <OturumSaglayici oturum={oturum}>
          <Kabuk simdi={new Date()} />
        </OturumSaglayici>
      </StrictMode>,
    );
  });
}
