import { Player, world } from "@minecraft/server";
import { onBeforeTeleportMove } from "../teleport/teleportService";
import { getTeleportSettings } from "../teleport/teleportSettings";
import { recordBack } from "./backStore";

// Remember where a player was before every BUS teleport (RTP, TPA, warps, spawn, homes and /back itself,
// so /back twice swaps between two spots). Vanilla /tp and other add-ons can't be seen.
onBeforeTeleportMove((mover) => recordBack(mover));

// And where they died, if the owner left that on in Teleport Rules.
world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
  if (deadEntity instanceof Player && getTeleportSettings().backOnDeath) recordBack(deadEntity, true);
});
