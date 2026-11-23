import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Kabuk } from "./app/Kabuk";
import "./stil.css";

const kok = document.getElementById("kok");
if (kok) {
  createRoot(kok).render(
    <StrictMode>
      <Kabuk simdi={new Date()} />
    </StrictMode>,
  );
}
