import { world, system, Player } from "@minecraft/server";
import { t, tell } from "./core/lang";
import { setGod } from "./utils/godMode";
import { restoreInventory } from "./utils/inventoryVault";

system.beforeEvents.startup.subscribe((eventData) => {
  eventData.itemComponentRegistry.registerCustomComponent("bus_leave:trigger", {
    onUse: (e) => {
      leave(e.source);
    },
  });
});

system.afterEvents.scriptEventReceive.subscribe((event) => {
  if (event.id === "bus_leave:trigger") {
    const source = event.sourceEntity;

    if (source instanceof Player) {
      leave(source);
    }
  }
});

function leave(player: Player) {
  system.run(() => {
    if (!player.isValid) return;

    player.runCommand("clear @s bus:leave");
    setGod(player, false);

    // Restore before teleporting, while the storage entity is more likely to be loaded.
    const result = restoreInventory(player);
    if (!result.ok && result.error !== "not_hidden") {
      console.warn(`[bus:leave] restore failed for ${player.name}: ${result.error}`);
      tell(player, t(`bus.inventory.error.${result.error}`, player.name));
    }

    player.runCommand("tag @s remove parkour");
    player.runCommand("tp @s 308 69 251");
    player.runCommand("scoreboard players set @s parkour 0");
    player.runCommand("scoreboard players add @s parkour_leaves 1");

    // Delay the sound by 5 ticks so the player can hear it.
    system.runTimeout(() => {
      if (player.isValid) player.runCommand("playsound parkour_leave @s");
    }, 5);
  });
}
