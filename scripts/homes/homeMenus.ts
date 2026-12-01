import { system, type Player } from "@minecraft/server";
import { CustomForm } from "@minecraft/server-ui";
import { raw, t } from "../core/lang";
import { confirmButton } from "../settings/confirmButton";
import { showForm } from "../settings/openForm";
import { startHome } from "./homeService";
import { findHome, getHomes, maxHomesFor, removeHome, type Home } from "./homeStore";

const dimName = (h: Home): string => h.dimension.replace("minecraft:", "");

/** A button per home; pressing one picks it. */
export function openHomePicker(player: Player, onPick: (home: Home) => void): void {
  showForm(player, () => {
    const form = new CustomForm(player, t("bus.home.picker.title"));
    const homes = getHomes(player);
    if (homes.length === 0) form.label(t("bus.home.none_menu"));
    for (const h of homes) {
      form.button({ rawtext: [raw(`${h.name} (${dimName(h)})`)] }, () => {
        form.close();
        onPick(h);
      });
    }
    form.divider().button(t("bus.common.cancel"), () => form.close());
    return form.closeButton();
  });
}

/** /bus:homes: list your homes, then go to one or delete it (delete needs two presses). */
export function openHomeManager(player: Player): void {
  showForm(player, () => {
    const form = new CustomForm(player, t("bus.home.manager.title"));
    const homes = getHomes(player);
    form.label(t("bus.home.manager.count", homes.length, maxHomesFor(player)));
    for (const h of homes) {
      form.button(raw(`${h.name} (${dimName(h)})`), () => {
        form.close();
        system.run(() => openHomeDetail(player, h.name));
      });
    }
    form.divider().button(t("bus.common.close"), () => form.close());
    return form.closeButton();
  });
}

function openHomeDetail(player: Player, name: string): void {
  const home = findHome(player, name);
  if (!home) return openHomeManager(player);
  showForm(player, () => {
    const form = new CustomForm(player, raw(home.name));
    form.label(raw(`${dimName(home)}  ${Math.round(home.x)}, ${Math.round(home.y)}, ${Math.round(home.z)}`));
    form.button(t("bus.home.go"), () => {
      form.close();
      system.run(() => startHome(player, home));
    });
    confirmButton(form, t("bus.home.delete"), () => {
      removeHome(player, home.name);
      form.close();
      system.run(() => openHomeManager(player));
    });
    form.button(t("bus.common.back"), () => {
      form.close();
      system.run(() => openHomeManager(player));
    });
    return form.closeButton();
  });
}
