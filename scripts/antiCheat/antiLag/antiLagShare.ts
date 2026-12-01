import { t } from "../../core/lang";
import { registerShareable } from "../../share/shareRegistry";
import { getAntiLag, parseAntiLag, updateAntiLag } from "./antiLagStore";

registerShareable({
  id: "bus:anti_lag",
  label: t("bus.share.anti_lag"),
  export: () => ({ ...getAntiLag() }),
  import: (data) => {
    const parsed = parseAntiLag(data, getAntiLag()); // validate first, then apply
    if (!parsed) return t("bus.share.anti_lag.invalid");
    updateAntiLag((s) => Object.assign(s, parsed));
    return undefined;
  },
});
