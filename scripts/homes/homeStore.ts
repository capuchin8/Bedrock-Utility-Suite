import type { Player } from "@minecraft/server";
import { isRecord } from "../core/storage";
import { canUse } from "../permissions/permissionStore";
import { pointOf, type WarpPoint } from "../warps/warpStore";
import { getHomeConfig, HOME_LIMITS, HOME_UNLIMITED_KEY } from "./homeConfig";

// Homes belong to the player and are saved on them (never in a share code).
const KEY = "bus:homes";
export const MAX_HOME_NAME = 16;
export const DEFAULT_HOME_NAME = "home";

export interface Home extends WarpPoint {
  name: string;
}

export function cleanHomeName(text: string): string {
  return text.replace(/§./g, "").replace(/§/g, "").trim().slice(0, MAX_HOME_NAME);
}

export function getHomes(player: Player): Home[] {
  const raw = player.getDynamicProperty(KEY);
  if (typeof raw !== "string") return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    const n = (x: unknown): number => (typeof x === "number" && Number.isFinite(x) ? x : 0);
    const homes: Home[] = [];
    for (const h of v) {
      if (!isRecord(h) || typeof h.name !== "string" || typeof h.dimension !== "string") continue;
      homes.push({
        name: h.name,
        dimension: h.dimension,
        x: n(h.x),
        y: n(h.y),
        z: n(h.z),
        yaw: n(h.yaw),
        pitch: n(h.pitch),
      });
    }
    return homes;
  } catch {
    return [];
  }
}

function save(player: Player, homes: Home[]): void {
  player.setDynamicProperty(KEY, JSON.stringify(homes));
}

export function findHome(player: Player, name: string): Home | undefined {
  const wanted = cleanHomeName(name).toLowerCase();
  return getHomes(player).find((h) => h.name.toLowerCase() === wanted);
}

export function maxHomesFor(player: Player): number {
  return canUse(player, HOME_UNLIMITED_KEY) ? HOME_LIMITS.maxHomes.max : getHomeConfig().maxHomes;
}

export type SetHomeResult = "created" | "moved" | "full" | "invalid";

/** Why /bus:sethome would be refused (read-only, so it can run inside a command callback). */
export function checkSetHome(player: Player, rawName: string): SetHomeResult | undefined {
  const name = cleanHomeName(rawName);
  if (!name) return "invalid";
  if (!findHome(player, name) && getHomes(player).length >= maxHomesFor(player)) return "full";
  return undefined;
}

/** Creates a home at the player's position, or moves the one with that name. Call inside system.run. */
export function setHome(player: Player, rawName: string): SetHomeResult {
  const refused = checkSetHome(player, rawName);
  if (refused) return refused;
  const name = cleanHomeName(rawName);
  const homes = getHomes(player);
  const point = { ...pointOf(player), name };
  const i = homes.findIndex((h) => h.name.toLowerCase() === name.toLowerCase());
  if (i >= 0) {
    homes[i] = point;
    save(player, homes);
    return "moved";
  }
  save(player, [...homes, point]);
  return "created";
}

export function removeHome(player: Player, name: string): boolean {
  const wanted = cleanHomeName(name).toLowerCase();
  const homes = getHomes(player);
  const next = homes.filter((h) => h.name.toLowerCase() !== wanted);
  if (next.length === homes.length) return false;
  save(player, next);
  return true;
}
