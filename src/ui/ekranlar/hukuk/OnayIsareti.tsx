import { gunMetni } from "../../../cekirdek/tarih";
import { ofisOnayOku } from "../../../servis/ofisOnay";
import { Kapsul } from "../../ds";
import { useOturumOpsiyonel } from "../../kancalar";

/**
 * The office-approval mark of a calculator or deadline family: the grey capsule "Ofis onayı bekliyor" while its id is not
 * approved in Ayarlar › Yönetim › Ofis onayları, and a quiet "Ofis onayladı · gün" once it is.
 */
export function OnayIsareti({ id, baslik }: { id: string; baslik?: string }) {
  const o = useOturumOpsiyonel();
  const kayit = ofisOnayOku(o?.magaza ?? null).harita[id];
  if (!kayit) return <Kapsul ton="kum" baslik={baslik}>Ofis onayı bekliyor</Kapsul>;
  return <span className="small muted">Ofis onayladı · {gunMetni(kayit.zaman)}</span>;
}
