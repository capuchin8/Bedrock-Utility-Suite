import { DimensionTypes, system, world, type Dimension, type Entity, type Vector3 } from "@minecraft/server";
import { onEntityLoad } from "../../events/entityLoadEvents";
import { onEntitySpawn } from "../../events/entitySpawnEvents";
import { alertRemoved } from "./antiLagAlerts";
import { findClusters } from "./antiLagCluster";
import { RULE_DEFINITIONS, type RuleDefinition } from "./antiLagRules";
import { ANTI_LAG_RULES, getAntiLag, onAntiLagChanged, type AntiLagRule } from "./antiLagStore";

/**
 * Mobs can walk or be washed into one spot long after they spawn, so a spawn event alone can't find
 * crowds. Instead: a spawn or load of something a rule cares about starts a slow repeating sweep, and
 * the sweep stops itself once nothing relevant is loaded. With anti lag off nothing is subscribed.
 */

/** Most entities removed in one sweep, so the clean-up doesn't cause a lag spike. The rest go next time. */
const MAX_REMOVALS_PER_SWEEP = 250;

interface Found {
  entity: Entity;
  location: Vector3;
}

let removers: (() => void)[] = [];
let timer: number | undefined;
let timerSeconds = 0;

const activeRules = (): AntiLagRule[] => {
  const s = getAntiLag();
  return s.enabled ? ANTI_LAG_RULES.filter((rule) => s.rules[rule].enabled) : [];
};

function findIn(dimension: Dimension, definition: RuleDefinition): Found[] {
  const found: Found[] = [];
  for (const entity of definition.find(dimension)) {
    try {
      found.push({ entity, location: entity.location });
    } catch {
      // removed or unloaded since the query
    }
  }
  return found;
}

/** Removes up to `budget` entities that are over the limit. Returns how many were removed. */
function trim(cluster: Found[], definition: RuleDefinition, limit: number, budget: number): number {
  const excess = Math.min(cluster.length - limit, budget);
  if (excess <= 0) return 0;

  const candidates: { entity: Entity; priority: number }[] = [];
  for (const { entity } of cluster) {
    try {
      if (!definition.keep(entity)) candidates.push({ entity, priority: definition.removeFirst?.(entity) ?? 0 });
    } catch {
      // gone
    }
  }
  candidates.sort((a, b) => b.priority - a.priority);

  let removed = 0;
  for (const { entity } of candidates) {
    if (removed >= excess) break;
    try {
      entity.remove(); // no death: nothing drops, no slime splitting, no oozing/infested spawns
      removed++;
    } catch {
      // gone
    }
  }
  return removed;
}

function sweep(): void {
  const settings = getAntiLag();
  let budget = MAX_REMOVALS_PER_SWEEP;
  let seen = 0;

  for (const type of DimensionTypes.getAll()) {
    for (const rule of activeRules()) {
      const definition = RULE_DEFINITIONS[rule];
      const { limit } = settings.rules[rule];
      try {
        const dimension = world.getDimension(type.typeId);
        const found = findIn(dimension, definition);
        seen += found.length;
        if (found.length <= limit) continue;

        const groups = new Map<string, Found[]>();
        for (const f of found) {
          const key = definition.perType ? f.entity.typeId : "";
          let group = groups.get(key);
          if (!group) groups.set(key, (group = []));
          group.push(f);
        }
        for (const group of groups.values()) {
          if (group.length <= limit) continue;
          for (const cluster of findClusters(group, settings.radius)) {
            const removed = trim(cluster, definition, limit, budget);
            if (removed === 0) continue;
            budget -= removed;
            alertRemoved(rule, dimension.id, removed, cluster[0].location);
          }
        }
      } catch (e) {
        console.warn(`[bus:anti_lag] ${rule} in ${type.typeId} failed: ${e}`);
      }
    }
  }

  if (seen === 0) stopTimer();
}

function stopTimer(): void {
  if (timer !== undefined) system.clearRun(timer);
  timer = undefined;
}

function startTimer(): void {
  if (timer !== undefined) return;
  timerSeconds = getAntiLag().interval;
  timer = system.runInterval(sweep, timerSeconds * 20);
}

function wake({ entity }: { entity: Entity }): void {
  if (timer !== undefined || !entity.isValid) return;
  if (activeRules().some((rule) => RULE_DEFINITIONS[rule].matches(entity.typeId))) startTimer();
}

function sync(): void {
  if (activeRules().length === 0) {
    for (const remove of removers) remove();
    removers = [];
    stopTimer();
    return;
  }
  if (removers.length === 0) removers = [onEntitySpawn(wake), onEntityLoad(wake)];
  if (timer !== undefined && timerSeconds !== getAntiLag().interval) stopTimer();
  // Covers entities that are already there; stops itself again if there are none.
  startTimer();
}

onAntiLagChanged(() => system.run(sync));
system.run(sync);
