import { t } from "../core/lang";
import { isRecord, readWorldJson, writeWorldJson } from "../core/storage";
import { registerPermission } from "../permissions/permissionStore";
import { registerShareable } from "../share/shareRegistry";

const KEY = "bus:home_config";

export const HOME_LIMITS = { maxHomes: { min: 1, max: 50 } } as const;
export const HOME_UNLIMITED_KEY = "bus:home_unlimited";

registerPermission({
  key: HOME_UNLIMITED_KEY,
  label: t("bus.perm.home_unlimited.name"),
  description: t("bus.perm.home_unlimited.desc"),
  category: "feature",
  defaultEveryone: false,
  defaultOperators: true,
});

export interface HomeConfig {
  /** Homes each player may have (players with the unlimited permission can have up to 50). */
  maxHomes: number;
}

export function normalizeHomeConfig(v: unknown): HomeConfig | undefined {
  if (!isRecord(v)) return undefined;
  const n = typeof v.maxHomes === "number" && Number.isFinite(v.maxHomes) ? Math.round(v.maxHomes) : 3;
  return { maxHomes: Math.min(HOME_LIMITS.maxHomes.max, Math.max(HOME_LIMITS.maxHomes.min, n)) };
}

export function getHomeConfig(): HomeConfig {
  return normalizeHomeConfig(readWorldJson<unknown>(KEY, {})) ?? { maxHomes: 3 };
}

export function setHomeConfig(patch: Partial<HomeConfig>): void {
  const next = normalizeHomeConfig({ ...getHomeConfig(), ...patch });
  if (next) writeWorldJson(KEY, next);
}

registerShareable({
  id: "bus:home",
  label: t("bus.share.home"),
  export: () => getHomeConfig(),
  import: (data) => {
    const next = normalizeHomeConfig(data);
    if (!next) return t("bus.share.error.generic");
    writeWorldJson(KEY, next);
    return undefined;
  },
});
