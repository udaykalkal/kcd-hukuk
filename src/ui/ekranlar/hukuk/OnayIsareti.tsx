import { gunMetni } from "../../../cekirdek/tarih";
import { ofisOnayOku } from "../../../servis/ofisOnay";
import { eskiOnayNedeni, onaylandiMi } from "../../../servis/hesapSonuc";
import { Rozet } from "../../ds";
import { useOturumOpsiyonel } from "../../kancalar";

/**
 * The office-approval mark of a calculator or deadline family: the grey capsule "Ofis onayı bekliyor" while it is not approved
 * NOW in Ayarlar › Ofis › Ofis onayları. An approval given before a calculator changed in release 2.20 does not count
 * (`onaylandiMi`): it looks like no approval, never like an approved one. Approved is the normal state: in a list (`sadeceBekleyen`)
 * it is not labelled at all; on the calculator's own page it is one quiet line.
 */
export function OnayIsareti({ id, baslik, sadeceBekleyen = false }: { id: string; baslik?: string; sadeceBekleyen?: boolean }) {
  const o = useOturumOpsiyonel();
  const harita = ofisOnayOku(o?.magaza ?? null).harita;
  if (!onaylandiMi(harita, id)) return <Rozet ton="orange" baslik={eskiOnayNedeni(harita, id) ?? baslik}>Ofis onayı bekliyor</Rozet>;
  if (sadeceBekleyen) return null;
  return <span className="small muted">Ofis onayladı · {gunMetni(harita[id]?.zaman ?? "")}</span>;
}
