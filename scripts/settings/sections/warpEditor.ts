import type { Player } from "@minecraft/server";
import { CustomForm, ObservableBoolean, ObservableString, ObservableUIRawMessage } from "@minecraft/server-ui";
import { t } from "../../core/lang";
import { describePoint, getWarpById, moveWarp, removeWarp, updateWarp } from "../../warps/warpStore";
import { confirmButton } from "../confirmButton";
import { createGuard } from "../guard";
import { showForm } from "../openForm";

const KEY = "bus:warps";

export function openWarpEditor(player: Player, warpId: string, back: () => void): void {
  const guard = createGuard(player, KEY);
  if (!guard.check()) return;
  const warp = getWarpById(warpId);
  if (!warp) {
    back();
    return;
  }
  showForm(player, () => {
    const form = guard.attach(new CustomForm(player, t("bus.warps.edit.title")));

    // Feedback lives in the form: chat isn't visible while it is open.
    const note = new ObservableUIRawMessage(t("bus.warps.edit.at", describePoint(warp)));

    const name = new ObservableString(warp.name, { clientWritable: true });
    guard.on(name, (v: string) => {
      // Only a valid, unused name is saved; otherwise the old one stays.
      note.setData(updateWarp(warpId, { name: v }) ? t("bus.warps.edit.saved") : t("bus.warps.edit.name_bad"));
    });
    const restricted = new ObservableBoolean(warp.restricted, { clientWritable: true });
    guard.on(restricted, (v: boolean) => updateWarp(warpId, { restricted: v }));

    form.label(note);
    form.textField(t("bus.warps.edit.name"), name, { description: t("bus.warps.edit.name.desc") });
    form.toggle(t("bus.warps.edit.restricted"), restricted, { description: t("bus.warps.edit.restricted.desc") });
    form.button(
      t("bus.warps.edit.move"),
      guard.click(() => {
        moveWarp(warpId, player);
        const moved = getWarpById(warpId);
        if (moved) note.setData(t("bus.warps.edit.at", describePoint(moved)));
      })
    );
    form.divider();
    confirmButton(
      form,
      t("bus.warps.edit.delete"),
      guard.click(() => {
        removeWarp(warpId);
        form.close();
        back();
      })
    );
    form.button(t("bus.common.back"), () => {
      form.close();
      back();
    });
    return form.closeButton();
  });
}
