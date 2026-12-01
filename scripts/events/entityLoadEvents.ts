import { world, type EntityLoadAfterEvent } from "@minecraft/server";
import { createHub } from "./eventHub";

/** The ONE entityLoad subscription (after-event). Returns a function that removes the handler. */
export const onEntityLoad = createHub<EntityLoadAfterEvent>(world.afterEvents.entityLoad, "entity_load");
