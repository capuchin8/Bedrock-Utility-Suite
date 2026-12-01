import {
  CustomCommandParamType,
  CustomCommandStatus,
  Player,
  system,
  type CustomCommandOrigin,
  type CustomCommandResult,
} from "@minecraft/server";
import { defineBusCommand } from "../commands/busCommand";
import { reply } from "../core/commandResult";
import { t, tell } from "../core/lang";
import { checkTeleport, denialResult } from "../teleport/teleportService";
import { openHomeManager, openHomePicker } from "./homeMenus";
import { startHome } from "./homeService";
import { checkSetHome, DEFAULT_HOME_NAME, findHome, getHomes, removeHome, setHome } from "./homeStore";

const FAIL = CustomCommandStatus.Failure;
const OK: CustomCommandResult = { status: CustomCommandStatus.Success };
const NAME_PARAM = { name: "name", type: CustomCommandParamType.String } as const;

function playerOf(origin: CustomCommandOrigin): Player | CustomCommandResult {
  const p = origin.sourceEntity;
  return p instanceof Player ? p : reply(origin, FAIL, "bus.command.players_only", "Only players can use this.");
}

// /bus:home [name]: one home = go straight there; several and no name = pick from a list.
defineBusCommand({
  name: "bus:home",
  description: "bus.command.home.description",
  optionalParameters: [NAME_PARAM],
  permission: { defaultEveryone: true },
  run: (origin, name?: string) => {
    const player = playerOf(origin);
    if (!(player instanceof Player)) return player;
    const homes = getHomes(player);
    if (homes.length === 0) return reply(origin, FAIL, "bus.home.none", "You have no homes. Use /bus:sethome.");
    const denied = checkTeleport("home", player);
    if (denied) return denialResult(origin, denied);

    if (name === undefined) {
      if (homes.length === 1) {
        system.run(() => startHome(player, homes[0]));
      } else {
        const named = findHome(player, DEFAULT_HOME_NAME);
        if (named) system.run(() => startHome(player, named));
        else system.run(() => openHomePicker(player, (h) => system.run(() => startHome(player, h))));
      }
      return OK;
    }
    const home = findHome(player, name);
    if (!home) return reply(origin, FAIL, "bus.home.not_found", "You don't have a home with that name.");
    system.run(() => startHome(player, home));
    return OK;
  },
});

defineBusCommand({
  name: "bus:sethome",
  description: "bus.command.sethome.description",
  optionalParameters: [NAME_PARAM],
  permission: { defaultEveryone: true },
  run: (origin, name?: string) => {
    const player = playerOf(origin);
    if (!(player instanceof Player)) return player;
    const wanted = name ?? DEFAULT_HOME_NAME;
    const refused = checkSetHome(player, wanted);
    if (refused === "invalid") return reply(origin, FAIL, "bus.home.invalid", "That name isn't valid.");
    if (refused === "full") return reply(origin, FAIL, "bus.home.full", "You have reached your home limit.");
    const existed = findHome(player, wanted) !== undefined;
    system.run(() => {
      setHome(player, wanted);
    });
    return existed
      ? reply(origin, CustomCommandStatus.Success, "bus.home.moved", "Home moved to your position.")
      : reply(origin, CustomCommandStatus.Success, "bus.home.created", "Home set at your position.");
  },
});

defineBusCommand({
  name: "bus:delhome",
  description: "bus.command.delhome.description",
  optionalParameters: [NAME_PARAM],
  permission: { defaultEveryone: true },
  run: (origin, name?: string) => {
    const player = playerOf(origin);
    if (!(player instanceof Player)) return player;
    const wanted = name ?? DEFAULT_HOME_NAME;
    if (!findHome(player, wanted))
      return reply(origin, FAIL, "bus.home.not_found", "You don't have a home with that name.");
    system.run(() => {
      removeHome(player, wanted);
      tell(player, t("bus.home.deleted"));
    });
    return OK;
  },
});

defineBusCommand({
  name: "bus:homes",
  description: "bus.command.homes.description",
  permission: { defaultEveryone: true },
  run: (origin) => {
    const player = playerOf(origin);
    if (!(player instanceof Player)) return player;
    system.run(() => openHomeManager(player));
    return OK;
  },
});
