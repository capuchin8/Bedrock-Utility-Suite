import { isRecord, readWorldJson, writeWorldJson } from "../../core/storage";

/**
 * Anti lag settings, stored as one world dynamic property.
 * A "limit" is how many of that thing may be within `radius` blocks of each other; extras are removed.
 * Only the rules that were asked for (silverfish, slimes) start on: the others delete things players
 * may want to keep.
 */
const KEY = "bus:anti_lag";

export const ANTI_LAG_RULES = ["silverfish", "slimes", "mobs", "items", "xp_orbs", "projectiles", "tnt"] as const;
export type AntiLagRule = (typeof ANTI_LAG_RULES)[number];

export const LIMIT_RANGE = { min: 1, max: 1000 };
export const RADIUS_RANGE = { min: 2, max: 32 };
export const INTERVAL_RANGE = { min: 1, max: 60 }; // seconds

export interface RuleSettings {
  enabled: boolean;
  limit: number;
}

export interface AntiLagState {
  enabled: boolean;
  alerts: boolean;
  radius: number;
  interval: number;
  rules: Record<AntiLagRule, RuleSettings>;
}

const defaults = (): AntiLagState => ({
  enabled: true,
  alerts: true,
  radius: 8,
  interval: 3,
  rules: {
    silverfish: { enabled: true, limit: 20 },
    slimes: { enabled: true, limit: 24 },
    mobs: { enabled: false, limit: 60 },
    items: { enabled: false, limit: 150 },
    xp_orbs: { enabled: false, limit: 100 },
    projectiles: { enabled: false, limit: 60 },
    tnt: { enabled: false, limit: 100 },
  },
});

const isIn = (v: unknown, range: { min: number; max: number }): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= range.min && v <= range.max;

/**
 * Applies `data` on top of `base`. Returns undefined if anything present has the wrong type or is out
 * of range; missing values keep the base value.
 */
export function parseAntiLag(data: unknown, base: AntiLagState = defaults()): AntiLagState | undefined {
  if (!isRecord(data)) return undefined;
  const out: AntiLagState = JSON.parse(JSON.stringify(base)) as AntiLagState;
  for (const key of ["enabled", "alerts"] as const) {
    const v = data[key];
    if (v === undefined) continue;
    if (typeof v !== "boolean") return undefined;
    out[key] = v;
  }
  if (data.radius !== undefined) {
    if (!isIn(data.radius, RADIUS_RANGE)) return undefined;
    out.radius = data.radius;
  }
  if (data.interval !== undefined) {
    if (!isIn(data.interval, INTERVAL_RANGE)) return undefined;
    out.interval = data.interval;
  }
  if (data.rules !== undefined) {
    if (!isRecord(data.rules)) return undefined;
    for (const rule of ANTI_LAG_RULES) {
      const r = data.rules[rule];
      if (r === undefined) continue;
      if (!isRecord(r) || typeof r.enabled !== "boolean" || !isIn(r.limit, LIMIT_RANGE)) return undefined;
      out.rules[rule] = { enabled: r.enabled, limit: r.limit };
    }
  }
  return out;
}

let state: AntiLagState | undefined;
const listeners: (() => void)[] = [];

export function getAntiLag(): AntiLagState {
  state ??= parseAntiLag(readWorldJson<unknown>(KEY, {})) ?? defaults();
  return state;
}

/** Changes the settings, saves them and tells the sweeper. */
export function updateAntiLag(change: (s: AntiLagState) => void): void {
  const s = getAntiLag();
  change(s);
  writeWorldJson(KEY, s);
  for (const listener of listeners) listener();
}

export function onAntiLagChanged(listener: () => void): void {
  listeners.push(listener);
}
