import { useEffect, useState } from "react";

/** A phone is 599 px and under: a list opens its record over itself, a table becomes a list. */
export function useDar(): boolean {
  const oku = () => typeof matchMedia === "function" && matchMedia("(max-width: 599px)").matches;
  const [dar, setDar] = useState(oku);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const m = matchMedia("(max-width: 599px)");
    const dinle = () => setDar(m.matches);
    m.addEventListener("change", dinle);
    return () => m.removeEventListener("change", dinle);
  }, []);
  return dar;
}
