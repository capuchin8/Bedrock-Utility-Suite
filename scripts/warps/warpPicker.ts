import type { Player } from "@minecraft/server";
import { CustomForm } from "@minecraft/server-ui";
import { t } from "../core/lang";
import { showForm } from "../settings/openForm";
import { canUseWarp } from "./warpService";
import { getWarpData, type Warp } from "./warpStore";

/** A button per warp this player may use. */
export function openWarpPicker(player: Player, onPick: (warp: Warp) => void): void {
  showForm(player, () => {
    const form = new CustomForm(player, t("bus.warp.picker.title"));
    const warps = getWarpData().warps.filter((w) => canUseWarp(player, w));
    if (warps.length === 0) form.label(t("bus.warp.picker.empty"));
    for (const w of warps) {
      form.button({ text: w.name }, () => {
        form.close();
        onPick(w);
      });
    }
    form.divider().button(t("bus.common.cancel"), () => form.close());
    return form.closeButton();
  });
}
