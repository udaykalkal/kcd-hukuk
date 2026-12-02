import { fireEvent, within } from "@testing-library/react";

/** For tests: types `aranan` into the searchable picker named `etiket` and presses the row whose text holds it. */
export function aramaliSec(etiket: string, aranan: string, kap: HTMLElement = document.body): void {
  const alan = within(kap).getByRole("combobox", { name: etiket });
  fireEvent.change(alan, { target: { value: aranan } });
  const q = aranan.toLocaleLowerCase("tr");
  const satir = within(kap).getAllByRole("option").find((o) => (o.textContent ?? "").toLocaleLowerCase("tr").includes(q));
  if (!satir) throw new Error(`No row for "${aranan}" in "${etiket}"`);
  fireEvent.click(satir);
}
