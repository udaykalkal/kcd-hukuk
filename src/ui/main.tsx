import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./stil.css";
import { Kabuk } from "./app/Kabuk";

const kok = document.getElementById("kok");
if (kok) {
  createRoot(kok).render(
    <StrictMode>
      <Kabuk />
    </StrictMode>,
  );
}
