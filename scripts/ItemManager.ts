import { world, system, Player } from "@minecraft/server";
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
  player.runCommand("tag @s remove parkour");
  player.runCommand("tp @s 308 69 251");
  player.runCommand("scoreboard players set @s parkour 0");
  player.runCommand("scoreboard players add @s parkour_leaves 1");
  player.runCommand("clear @s bus:leave");
  // Delay the playsound command by 5 ticks so the player can hear it.
  system.runTimeout(() => {
    if (player.isValid) {
      player.runCommand("playsound parkour_leave @s");
      player.runCommand("bus:inventory restore @s");
      player.runCommand("bus:god @s false");
    }
  }, 5);
}
