import { world, type Player } from "@minecraft/server";
import { t } from "../core/lang";
import { isRecord, readWorldJson, writeWorldJson } from "../core/storage";
import { registerShareable } from "../share/shareRegistry";

const KEY = "bus:warps";

export const MAX_WARPS = 50;
export const MAX_WARP_NAME = 24;

export interface WarpPoint {
  dimension: string;
  x: number;
  y: number;
  z: number;
  /** Facing: yaw (left/right) and pitch (up/down). */
  yaw: number;
  pitch: number;
}

export interface Warp extends WarpPoint {
  id: string;
  name: string;
  /** true = only players with the "Use restricted warps" permission can use it. */
  restricted: boolean;
}

export interface WarpData {
  warps: Warp[];
  /** The point /bus:spawn sends players to. Unset = the world's default spawn. */
  spawn?: WarpPoint;
  /** Send brand-new players to spawn the first time they join. */
  spawnOnFirstJoin: boolean;
}

function num(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function normalizePoint(v: unknown): WarpPoint | undefined {
  if (!isRecord(v) || typeof v.dimension !== "string" || v.dimension.length === 0 || v.dimension.length > 64) return undefined;
  return { dimension: v.dimension, x: num(v.x), y: num(v.y), z: num(v.z), yaw: num(v.yaw), pitch: num(v.pitch) };
}

/** Removes colour codes and trims, so names can't spoof formatting. */
export function cleanWarpName(text: string): string {
  return text.replace(/§./g, "").replace(/§/g, "").trim().slice(0, MAX_WARP_NAME);
}

export function normalizeWarps(v: unknown): WarpData | undefined {
  if (!isRecord(v)) return undefined;
  const warps: Warp[] = [];
  const ids = new Set<string>();
  const names = new Set<string>();
  if (Array.isArray(v.warps)) {
    for (const w of v.warps) {
      const p = normalizePoint(w);
      if (!p || !isRecord(w) || warps.length >= MAX_WARPS) continue;
      const name = typeof w.name === "string" ? cleanWarpName(w.name) : "";
      const id = typeof w.id === "string" && w.id.length > 0 && w.id.length <= 16 ? w.id : "";
      if (!name || !id || ids.has(id) || names.has(name.toLowerCase())) continue;
      ids.add(id);
      names.add(name.toLowerCase());
      warps.push({ ...p, id, name, restricted: w.restricted === true });
    }
  }
  return { warps, spawn: normalizePoint(v.spawn), spawnOnFirstJoin: v.spawnOnFirstJoin === true };
}

export function getWarpData(): WarpData {
  return normalizeWarps(readWorldJson<unknown>(KEY, {})) ?? { warps: [], spawnOnFirstJoin: false };
}

function save(data: WarpData): void {
  writeWorldJson(KEY, data);
}

export function pointOf(player: Player): WarpPoint {
  const l = player.location;
  const r = player.getRotation();
  return { dimension: player.dimension.id, x: l.x, y: l.y, z: l.z, yaw: r.y, pitch: r.x };
}

export function findWarp(name: string): Warp | undefined {
  const wanted = cleanWarpName(name).toLowerCase();
  return getWarpData().warps.find((w) => w.name.toLowerCase() === wanted);
}

export function getWarpById(id: string): Warp | undefined {
  return getWarpData().warps.find((w) => w.id === id);
}

export type AddResult = { ok: true; id: string } | { ok: false; reason: "invalid" | "exists" | "full" };

/** Creates a warp at the player's position. */
export function addWarp(player: Player, rawName: string): AddResult {
  const name = cleanWarpName(rawName);
  if (!name) return { ok: false, reason: "invalid" };
  const data = getWarpData();
  if (data.warps.length >= MAX_WARPS) return { ok: false, reason: "full" };
  if (data.warps.some((w) => w.name.toLowerCase() === name.toLowerCase())) return { ok: false, reason: "exists" };
  let n = data.warps.length + 1;
  while (data.warps.some((w) => w.id === `w${n}`)) n++;
  const id = `w${n}`;
  save({ ...data, warps: [...data.warps, { ...pointOf(player), id, name, restricted: false }] });
  return { ok: true, id };
}

/** Renames and/or changes a warp. Returns false if the new name is empty or taken. */
export function updateWarp(id: string, patch: { name?: string; restricted?: boolean }): boolean {
  const data = getWarpData();
  let name: string | undefined;
  if (patch.name !== undefined) {
    name = cleanWarpName(patch.name);
    if (!name || data.warps.some((w) => w.id !== id && w.name.toLowerCase() === name!.toLowerCase())) return false;
  }
  save({
    ...data,
    warps: data.warps.map((w) =>
      w.id === id ? { ...w, ...(name !== undefined ? { name } : {}), ...(patch.restricted !== undefined ? { restricted: patch.restricted } : {}) } : w
    ),
  });
  return true;
}

export function moveWarp(id: string, player: Player): void {
  const data = getWarpData();
  save({ ...data, warps: data.warps.map((w) => (w.id === id ? { ...w, ...pointOf(player) } : w)) });
}

export function removeWarp(id: string): void {
  const data = getWarpData();
  save({ ...data, warps: data.warps.filter((w) => w.id !== id) });
}

export function setSpawn(player: Player): void {
  save({ ...getWarpData(), spawn: pointOf(player) });
}

export function clearSpawn(): void {
  const { spawn: _spawn, ...rest } = getWarpData();
  save(rest);
}

export function setSpawnOnFirstJoin(on: boolean): void {
  save({ ...getWarpData(), spawnOnFirstJoin: on });
}

/** x/z of the world's default spawn (the y it reports is not a real height). */
export function getWorldSpawnXZ(): { x: number; z: number } {
  const s = world.getDefaultSpawnLocation();
  return { x: s.x, z: s.z };
}

export function describePoint(p: WarpPoint): string {
  return `${p.dimension.replace("minecraft:", "")} ${Math.round(p.x)}, ${Math.round(p.y)}, ${Math.round(p.z)}`;
}

registerShareable({
  id: "bus:warps",
  label: t("bus.share.warps"),
  export: () => getWarpData(),
  import: (data) => {
    const next = normalizeWarps(data);
    if (!next) return t("bus.share.error.generic");
    save(next);
    return undefined;
  },
});
