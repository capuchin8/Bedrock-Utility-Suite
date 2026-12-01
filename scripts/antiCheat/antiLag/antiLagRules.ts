import type { Dimension, Entity } from "@minecraft/server";
import type { AntiLagRule } from "./antiLagStore";

/** What each anti lag rule looks at, and what it must never remove. */
export interface RuleDefinition {
  /** Could this entity type matter to the rule? Used to wake the sweeper. */
  matches(typeId: string): boolean;
  /** The loaded entities in a dimension that count toward the limit. */
  find(dimension: Dimension): Entity[];
  /** true = each entity type is limited separately (60 cows and 60 sheep are two groups). */
  perType?: boolean;
  /** Counted toward the limit but never removed. */
  keep(entity: Entity): boolean;
  /** Higher = removed first. */
  removeFirst?(entity: Entity): number;
}

const SILVERFISH = "minecraft:silverfish";
const SLIMES = ["minecraft:slime", "minecraft:magma_cube"];
const ITEM = "minecraft:item";
const XP_ORB = "minecraft:xp_orb";
const PROJECTILES = ["minecraft:arrow", "minecraft:snowball", "minecraft:egg"];
const TNT = "minecraft:tnt";

/** Never touched by the "crowded mobs" rule: players, valuable or boss mobs, and mobs with their own rule. */
const MOB_EXCLUDED: ReadonlySet<string> = new Set([
  "minecraft:player",
  "minecraft:villager",
  "minecraft:villager_v2",
  "minecraft:zombie_villager",
  "minecraft:zombie_villager_v2",
  "minecraft:wandering_trader",
  "minecraft:ender_dragon",
  "minecraft:wither",
  "minecraft:warden",
  "minecraft:elder_guardian",
  "minecraft:allay",
  "minecraft:armor_stand",
  SILVERFISH,
  ...SLIMES,
]);

/** Named, tamed, leashed and ridden/riding mobs belong to somebody. BUS entities are never touched. */
function isSomeonesMob(entity: Entity): boolean {
  return (
    entity.typeId.startsWith("bus:") ||
    entity.nameTag !== "" ||
    entity.getComponent("minecraft:is_tamed") !== undefined ||
    entity.getComponent("minecraft:tameable")?.isTamed === true ||
    entity.getComponent("minecraft:leashable")?.isLeashed === true ||
    entity.getComponent("minecraft:riding") !== undefined ||
    (entity.getComponent("minecraft:rideable")?.getRiders().length ?? 0) > 0
  );
}

/** Dropped items worth keeping: renamed, with lore, enchanted, or able to hold other items. */
function isValuableItem(entity: Entity): boolean {
  const stack = entity.getComponent("minecraft:item")?.itemStack;
  if (stack === undefined) return true; // can't tell what it is: leave it
  return (
    stack.nameTag !== undefined ||
    stack.getLore().length > 0 ||
    (stack.getComponent("minecraft:enchantable")?.getEnchantments().length ?? 0) > 0 ||
    stack.typeId.endsWith("shulker_box") ||
    stack.typeId.endsWith("bundle")
  );
}

const byTypes = (types: readonly string[]): Pick<RuleDefinition, "matches" | "find"> => ({
  matches: (typeId) => types.includes(typeId),
  find: (dimension) => types.flatMap((type) => dimension.getEntities({ type })),
});

const never = (): boolean => false;

export const RULE_DEFINITIONS: Record<AntiLagRule, RuleDefinition> = {
  silverfish: { ...byTypes([SILVERFISH]), keep: isSomeonesMob },
  slimes: {
    ...byTypes(SLIMES),
    keep: isSomeonesMob,
    // The variant is the slime's size. Biggest first: they are the ones that would split into more.
    removeFirst: (entity) => entity.getComponent("minecraft:variant")?.value ?? 0,
  },
  mobs: {
    matches: (typeId) => !MOB_EXCLUDED.has(typeId),
    find: (dimension) => dimension.getEntities({ families: ["mob"] }).filter((e) => !MOB_EXCLUDED.has(e.typeId)),
    perType: true,
    keep: isSomeonesMob,
  },
  items: { ...byTypes([ITEM]), keep: isValuableItem },
  xp_orbs: { ...byTypes([XP_ORB]), keep: never },
  projectiles: { ...byTypes(PROJECTILES), perType: true, keep: never },
  tnt: { ...byTypes([TNT]), keep: never },
};
