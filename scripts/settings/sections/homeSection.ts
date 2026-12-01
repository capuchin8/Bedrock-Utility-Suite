import type { Player } from "@minecraft/server";
import { CustomForm } from "@minecraft/server-ui";
import { t } from "../../core/lang";
import { getHomeConfig, HOME_LIMITS, setHomeConfig } from "../../homes/homeConfig";
import { createGuard } from "../guard";
import { numberField } from "../numberField";
import { showForm } from "../openForm";
import { registerSettingsSection } from "../registry";

const KEY = "bus:home_settings";

registerSettingsSection({
  id: KEY,
  title: t("bus.section.home.title"),
  description: t("bus.section.home.desc"),
  order: 68,
  open: (player, back) => openHomeSettings(player, back),
});

function openHomeSettings(player: Player, back: () => void): void {
  const guard = createGuard(player, KEY);
  if (!guard.check()) return;
  showForm(player, () => {
    const form = guard.attach(new CustomForm(player, t("bus.section.home.title")));
    form.label(t("bus.home.intro"));
    numberField(
      form,
      guard,
      "bus.home.max",
      getHomeConfig().maxHomes,
      HOME_LIMITS.maxHomes.min,
      HOME_LIMITS.maxHomes.max,
      (n) => setHomeConfig({ maxHomes: n }),
      {
        desc: "bus.home.max.desc",
      }
    );
    form.divider().button(t("bus.common.back"), () => {
      form.close();
      back();
    });
    return form.closeButton();
  });
}
