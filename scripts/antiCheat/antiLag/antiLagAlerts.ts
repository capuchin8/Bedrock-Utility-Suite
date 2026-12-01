import { system, world, type Vector3 } from "@minecraft/server";
import { t, tell } from "../../core/lang";
import { canUse, registerPermission } from "../../permissions/permissionStore";
import { getAntiLag, type AntiLagRule } from "./antiLagStore";

/** Who receives the chat alerts. Owner always, operators by default; the owner can grant it to roles. */
const ALERT_KEY = "bus:anti_lag_alerts";
/** A farm that keeps refilling is reported at most this often per rule and area (30 seconds). */
const COOLDOWN_TICKS = 600;
const AREA_SIZE = 32;

registerPermission({
  key: ALERT_KEY,
  label: t("bus.perm.anti_lag_alerts.name"),
  description: t("bus.perm.anti_lag_alerts.desc"),
  category: "feature",
  defaultEveryone: false,
  defaultOperators: true,
});

const lastAlert = new Map<string, number>();

export function alertRemoved(rule: AntiLagRule, dimensionId: string, count: number, at: Vector3): void {
  if (!getAntiLag().alerts) return;

  const now = system.currentTick;
  for (const [k, tick] of lastAlert) if (now - tick >= COOLDOWN_TICKS) lastAlert.delete(k);
  const area = `${rule}|${dimensionId}|${Math.floor(at.x / AREA_SIZE)}|${Math.floor(at.z / AREA_SIZE)}`;
  if (lastAlert.has(area)) return;
  lastAlert.set(area, now);

  const message = t(
    `bus.anti_lag.alert.${rule}`,
    String(count),
    String(Math.floor(at.x)),
    String(Math.floor(at.y)),
    String(Math.floor(at.z))
  );
  for (const player of world.getAllPlayers()) {
    if (canUse(player, ALERT_KEY)) tell(player, message);
  }
}
