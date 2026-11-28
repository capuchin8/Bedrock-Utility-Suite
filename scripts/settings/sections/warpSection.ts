import type { Player } from "@minecraft/server";
import { CustomForm, ObservableBoolean, ObservableUIRawMessage } from "@minecraft/server-ui";
import { raw, t } from "../../core/lang";
import {
  addWarp,
  clearSpawn,
  describePoint,
  getWarpData,
  MAX_WARPS,
  setSpawn,
  setSpawnOnFirstJoin,
} from "../../warps/warpStore";
import { confirmButton } from "../confirmButton";
import { createGuard } from "../guard";
import { showForm } from "../openForm";
import { registerSettingsSection } from "../registry";
import { openWarpEditor } from "./warpEditor";

const KEY = "bus:warps";

registerSettingsSection({
  id: KEY,
  title: t("bus.section.warps.title"),
  description: t("bus.section.warps.desc"),
  order: 67,
  open: (player, back) => openWarps(player, back),
});

export function openWarps(player: Player, back: () => void): void {
  const guard = createGuard(player, KEY);
  if (!guard.check()) return;
  showForm(player, () => {
    const data = getWarpData();
    const form = guard.attach(new CustomForm(player, t("bus.section.warps.title")));
    form.label(t("bus.warps.intro")).header(t("bus.warps.spawn"));

    const status = new ObservableUIRawMessage(
      data.spawn ? t("bus.warps.spawn_at", describePoint(data.spawn)) : t("bus.warps.spawn_default")
    );
    form.label(status);
    form.button(
      t("bus.warps.spawn_set"),
      guard.click(() => {
        setSpawn(player);
        status.setData(t("bus.warps.spawn_at", describePoint(getWarpData().spawn!)));
      })
    );
    confirmButton(
      form,
      t("bus.warps.spawn_clear"),
      guard.click(() => {
        clearSpawn();
        status.setData(t("bus.warps.spawn_default"));
      })
    );

    const first = new ObservableBoolean(data.spawnOnFirstJoin, { clientWritable: true });
    guard.on(first, (v: boolean) => setSpawnOnFirstJoin(v));
    form.toggle(t("bus.warps.first_join"), first, { description: t("bus.warps.first_join.desc") });

    form.divider().header(t("bus.warps.list"));
    if (data.warps.length === 0) form.label(t("bus.warps.none"));
    for (const w of data.warps) {
      form.button(
        { rawtext: [raw(w.name), raw(w.restricted ? " *" : "")] },
        guard.click(() => {
          form.close();
          openWarpEditor(player, w.id, () => openWarps(player, back));
        })
      );
    }
    if (data.warps.length < MAX_WARPS) {
      form.button(
        t("bus.warps.add"),
        guard.click(() => {
          const result = addWarp(player, `Warp ${data.warps.length + 1}`);
          form.close();
          if (result.ok) openWarpEditor(player, result.id, () => openWarps(player, back));
          else openWarps(player, back);
        })
      );
    }
    form.divider().button(t("bus.common.back"), () => {
      form.close();
      back();
    });
    return form.closeButton();
  });
}
