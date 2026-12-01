import type { Player } from "@minecraft/server";
import { t, tell } from "../core/lang";
import { canUse } from "../permissions/permissionStore";
import { beginTeleport } from "../teleport/teleportService";
import { toDestination } from "../warps/warpService";
import type { Home } from "./homeStore";

/** Starts a teleport home. Call inside system.run. */
export function startHome(player: Player, home: Home): void {
  if (!canUse(player, "bus:home")) return tell(player, t("bus.command.no_permission"));
  beginTeleport({ kind: "home", mover: player, resolve: () => toDestination(home) });
}
