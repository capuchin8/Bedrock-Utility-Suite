import { CustomCommandStatus, Player, system } from "@minecraft/server";
import { defineBusCommand } from "../commands/busCommand";
import { reply } from "../core/commandResult";
import { t, tell } from "../core/lang";
import { canUse, registerPermission } from "../permissions/permissionStore";
import { beginTeleport, checkTeleport, denialResult } from "../teleport/teleportService";
import { toDestination } from "../warps/warpService";
import { getBack } from "./backStore";

export const BACK_DEATH_KEY = "bus:back_death";

registerPermission({
  key: BACK_DEATH_KEY,
  label: t("bus.perm.back_death.name"),
  description: t("bus.perm.back_death.desc"),
  category: "feature",
  defaultEveryone: true,
});

defineBusCommand({
  name: "bus:back",
  description: "bus.command.back.description",
  permission: { defaultEveryone: true },
  run: (origin) => {
    const player = origin.sourceEntity;
    if (!(player instanceof Player)) {
      return reply(origin, CustomCommandStatus.Failure, "bus.command.players_only", "Only players can use this.");
    }
    const record = getBack(player);
    if (!record) return reply(origin, CustomCommandStatus.Failure, "bus.back.none", "You have nowhere to go back to.");
    if (record.death && !canUse(player, BACK_DEATH_KEY)) {
      return reply(
        origin,
        CustomCommandStatus.Failure,
        "bus.back.no_death_access",
        "You can't use /back to return to where you died."
      );
    }
    const denied = checkTeleport("back", player);
    if (denied) return denialResult(origin, denied);

    system.run(() => {
      if (!canUse(player, "bus:back")) return tell(player, t("bus.command.no_permission"));
      beginTeleport({ kind: "back", mover: player, resolve: () => toDestination(record) });
    });
    return { status: CustomCommandStatus.Success };
  },
});
