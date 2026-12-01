import type { Player } from "@minecraft/server";
import { isRecord } from "../core/storage";
import { pointOf, type WarpPoint } from "../warps/warpStore";

// The one spot /bus:back returns to, saved on the player so it survives a restart.
const KEY = "bus:back";

export interface BackRecord extends WarpPoint {
  /** true = this is where the player died. */
  death: boolean;
}

export function recordBack(player: Player, death = false): void {
  try {
    player.setDynamicProperty(KEY, JSON.stringify({ ...pointOf(player), death }));
  } catch {
    // player invalid
  }
}

export function getBack(player: Player): BackRecord | undefined {
  const raw = player.getDynamicProperty(KEY);
  if (typeof raw !== "string") return undefined;
  try {
    const v: unknown = JSON.parse(raw);
    if (!isRecord(v) || typeof v.dimension !== "string") return undefined;
    const n = (x: unknown): number => (typeof x === "number" && Number.isFinite(x) ? x : 0);
    return {
      dimension: v.dimension,
      x: n(v.x),
      y: n(v.y),
      z: n(v.z),
      yaw: n(v.yaw),
      pitch: n(v.pitch),
      death: v.death === true,
    };
  } catch {
    return undefined;
  }
}
