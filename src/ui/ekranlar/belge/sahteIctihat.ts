import { ictihatSahte, type IctihatPlug } from "../../../servis/ictihat";

/** The made-up decision search of the FAKE build only, with the Yargıtay source already downloaded (the published page never builds it). */
export function sahteIctihatKur(): IctihatPlug {
  const f = ictihatSahte();
  void f.indir("yargitay");
  f.ilerlet();
  f.ilerlet();
  return f;
}
