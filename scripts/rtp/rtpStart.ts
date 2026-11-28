import { Player, world, type Vector3 } from "@minecraft/server";
import { t, tell } from "../core/lang";
import { canUse } from "../permissions/permissionStore";
import { beginTeleport } from "../teleport/teleportService";
import { getWarpData, getWorldSpawnXZ } from "../warps/warpStore";
import { getRtp, type RtpCenter, type RtpRange } from "./rtpStore";
import { findSafeLocation } from "./rtpSearch";

/** Starts a random teleport with the chosen dimension and range. Call inside system.run. */
export function startRtp(player: Player, permissionKey: string, dimensionId: string, range: RtpRange): void {
  // Re-check at the moment of use (the picker may have been open for a while).
  if (!canUse(player, permissionKey)) {
    tell(player, t("bus.command.no_permission"));
    return;
  }
  beginTeleport({
    kind: "rtp",
    mover: player,
    resolve: async () => {
      const s = getRtp();
      const dimension = world.getDimension(dimensionId);
      const center = centerOf(s.center, player);
      const spot = await findSafeLocation(dimension, center, range.min, range.max, s.attempts);
      return spot ? { dimension, location: spot } : undefined;
    },
    onArrived: (mover) => {
      const seconds = getRtp().protection;
      if (seconds > 0) mover.addEffect("resistance", seconds * 20, { amplifier: 4, showParticles: false });
    },
  });
}

function centerOf(center: RtpCenter, player: Player): Vector3 {
  switch (center) {
    case "player":
      return player.location;
    case "world_spawn": {
      const s = getWorldSpawnXZ();
      return { x: s.x, y: 0, z: s.z };
    }
    case "spawn_warp": {
      // The /bus:spawn point if one is set, otherwise the world spawn.
      const p = getWarpData().spawn;
      if (p) return { x: p.x, y: 0, z: p.z };
      const s = getWorldSpawnXZ();
      return { x: s.x, y: 0, z: s.z };
    }
    default:
      return { x: 0, y: 0, z: 0 };
  }
}
