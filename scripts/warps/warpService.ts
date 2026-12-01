import { world, type Player } from "@minecraft/server";
import { t, tell } from "../core/lang";
import { canUse, registerPermission } from "../permissions/permissionStore";
import { findSafeLocation } from "../rtp/rtpSearch";
import { beginTeleport, type Destination } from "../teleport/teleportService";
import { getWarpData, type Warp, type WarpPoint } from "./warpStore";

export const WARP_RESTRICTED_KEY = "bus:warp_restricted";

registerPermission({
  key: WARP_RESTRICTED_KEY,
  label: t("bus.perm.warp_restricted.name"),
  description: t("bus.perm.warp_restricted.desc"),
  category: "feature",
  defaultEveryone: false,
  defaultOperators: true,
});

export function canUseWarp(player: Player, warp: Warp): boolean {
  return !warp.restricted || canUse(player, WARP_RESTRICTED_KEY);
}

export function toDestination(p: WarpPoint): Destination | undefined {
  try {
    return {
      dimension: world.getDimension(p.dimension),
      location: { x: p.x, y: p.y, z: p.z },
      rotation: { x: p.pitch, y: p.yaw },
    };
  } catch {
    return undefined; // dimension no longer exists
  }
}

/** Starts a warp teleport. Call inside system.run. */
export function startWarp(player: Player, permissionKey: string, warp: Warp): void {
  if (!canUse(player, permissionKey)) return tell(player, t("bus.command.no_permission"));
  if (!canUseWarp(player, warp)) return tell(player, t("bus.warp.no_access"));
  beginTeleport({ kind: "warp", mover: player, resolve: () => toDestination(warp) });
}

/** Where /bus:spawn goes: the set spawn point, otherwise the world's default spawn. */
export async function resolveSpawn(): Promise<Destination | undefined> {
  const set = getWarpData().spawn;
  if (set) return toDestination(set);
  const dimension = world.getDimension("minecraft:overworld");
  const s = world.getDefaultSpawnLocation();
  // A real height means the spawn is fixed; 32767 means "find the ground".
  if (s.y < 1000) return { dimension, location: { x: s.x + 0.5, y: s.y, z: s.z + 0.5 } };
  const spot = await findSafeLocation(dimension, { x: s.x, y: 0, z: s.z }, 0, 0, 3);
  return spot ? { dimension, location: spot } : undefined;
}

/** Starts a teleport to spawn. Call inside system.run. */
export function startSpawn(player: Player, permissionKey: string): void {
  if (!canUse(player, permissionKey)) return tell(player, t("bus.command.no_permission"));
  beginTeleport({ kind: "spawn", mover: player, resolve: resolveSpawn });
}
