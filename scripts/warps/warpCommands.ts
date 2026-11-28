import { CustomCommandParamType, CustomCommandStatus, Player, system, type CustomCommandOrigin, type CustomCommandResult } from "@minecraft/server";
import { defineBusCommand } from "../commands/busCommand";
import { reply } from "../core/commandResult";
import { t, tell } from "../core/lang";
import { checkTeleport, denialResult } from "../teleport/teleportService";
import { openWarpPicker } from "./warpPicker";
import { canUseWarp, startSpawn, startWarp } from "./warpService";
import { addWarp, cleanWarpName, clearSpawn, findWarp, getWarpData, MAX_WARPS, removeWarp, setSpawn } from "./warpStore";

const FAIL = CustomCommandStatus.Failure;
const OK: CustomCommandResult = { status: CustomCommandStatus.Success };

function playerOf(origin: CustomCommandOrigin): Player | CustomCommandResult {
  const p = origin.sourceEntity;
  return p instanceof Player ? p : reply(origin, FAIL, "bus.command.players_only", "Only players can use this.");
}

// /bus:warp [name]  (put names with spaces in quotes). No name opens a list.
defineBusCommand({
  name: "bus:warp",
  description: "bus.command.warp.description",
  optionalParameters: [{ name: "name", type: CustomCommandParamType.String }],
  permission: { defaultEveryone: true },
  run: (origin, name?: string) => {
    const player = playerOf(origin);
    if (!(player instanceof Player)) return player;
    const denied = checkTeleport("warp", player);
    if (denied) return denialResult(origin, denied);
    if (name === undefined) {
      system.run(() => openWarpPicker(player, (w) => system.run(() => startWarp(player, "bus:warp", w))));
      return OK;
    }
    const warp = findWarp(name);
    if (!warp) return reply(origin, FAIL, "bus.warp.not_found", "That warp doesn't exist.");
    if (!canUseWarp(player, warp)) return reply(origin, FAIL, "bus.warp.no_access", "You can't use that warp.");
    system.run(() => startWarp(player, "bus:warp", warp));
    return OK;
  },
});

defineBusCommand({
  name: "bus:spawn",
  description: "bus.command.spawn.description",
  permission: { defaultEveryone: true },
  run: (origin) => {
    const player = playerOf(origin);
    if (!(player instanceof Player)) return player;
    const denied = checkTeleport("spawn", player);
    if (denied) return denialResult(origin, denied);
    system.run(() => startSpawn(player, "bus:spawn"));
    return OK;
  },
});

defineBusCommand({
  name: "bus:setwarp",
  description: "bus.command.setwarp.description",
  mandatoryParameters: [{ name: "name", type: CustomCommandParamType.String }],
  permission: { defaultEveryone: false },
  run: (origin, name: string) => {
    const player = playerOf(origin);
    if (!(player instanceof Player)) return player;
    // Validate now (read-only) so the reply is right; the write itself is deferred.
    const clean = cleanWarpName(name);
    const data = getWarpData();
    const bad = !clean ? "invalid" : data.warps.length >= MAX_WARPS ? "full" : data.warps.some((w) => w.name.toLowerCase() === clean.toLowerCase()) ? "exists" : undefined;
    if (bad) {
      return reply(origin, FAIL, `bus.warp.add.${bad}`, { invalid: "That name isn't valid.", exists: "A warp with that name already exists.", full: "The warp limit has been reached." }[bad]);
    }
    system.run(() => {
      addWarp(player, clean);
    });
    return reply(origin, CustomCommandStatus.Success, "bus.warp.add.ok", "Warp created at your position.");
  },
});

defineBusCommand({
  name: "bus:delwarp",
  description: "bus.command.delwarp.description",
  mandatoryParameters: [{ name: "name", type: CustomCommandParamType.String }],
  permission: { defaultEveryone: false },
  run: (origin, name: string) => {
    const warp = findWarp(name);
    if (!warp) return reply(origin, FAIL, "bus.warp.not_found", "That warp doesn't exist.");
    system.run(() => removeWarp(warp.id));
    return reply(origin, CustomCommandStatus.Success, "bus.warp.deleted", "Warp deleted.");
  },
});

defineBusCommand({
  name: "bus:setspawn",
  description: "bus.command.setspawn.description",
  optionalParameters: [{ name: "reset", type: CustomCommandParamType.Boolean }],
  permission: { defaultEveryone: false },
  run: (origin, reset?: boolean) => {
    const player = playerOf(origin);
    if (!(player instanceof Player)) return player;
    if (reset === true) {
      system.run(() => clearSpawn());
      return reply(origin, CustomCommandStatus.Success, "bus.warp.spawn_cleared", "Spawn reset to the world's default spawn.");
    }
    system.run(() => {
      setSpawn(player);
      tell(player, t("bus.warp.spawn_set"));
    });
    return OK;
  },
});
