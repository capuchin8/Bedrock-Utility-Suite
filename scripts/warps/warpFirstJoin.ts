import { system } from "@minecraft/server";
import { onPlayerJoin } from "../events/playerEvents";
import { resolveSpawn } from "./warpService";
import { getWarpData } from "./warpStore";

// Optional: brand-new players are sent to spawn the first time they join (off by default, see Warps settings).
onPlayerJoin((player, firstJoin) => {
  if (!firstJoin || !getWarpData().spawnOnFirstJoin) return;
  // Wait a moment so the player has finished loading in.
  system.runTimeout(() => {
    if (!player.isValid) return;
    resolveSpawn()
      .then((dest) => {
        if (dest && player.isValid) player.teleport(dest.location, { dimension: dest.dimension, ...(dest.rotation ? { rotation: dest.rotation } : {}) });
      })
      .catch((e) => console.warn(`[bus:warps] first-join spawn failed: ${e}`));
  }, 40);
});
