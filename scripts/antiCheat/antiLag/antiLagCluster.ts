import type { Vector3 } from "@minecraft/server";

/**
 * Groups points that are within `radius` of a shared center point. A grid keeps this close to linear,
 * even with hundreds of entities in one block (comparing every pair would add lag of its own).
 * Centers are tried from the most crowded grid cell first, so a pile isn't split from its edge.
 * Each item ends up in exactly one group.
 */
export function findClusters<T extends { location: Vector3 }>(items: readonly T[], radius: number): T[][] {
  const cellOf = (l: Vector3): [number, number, number] => [
    Math.floor(l.x / radius),
    Math.floor(l.y / radius),
    Math.floor(l.z / radius),
  ];
  const cells = new Map<string, Set<T>>();
  for (const item of items) {
    const key = cellOf(item.location).join(",");
    let cell = cells.get(key);
    if (!cell) cells.set(key, (cell = new Set()));
    cell.add(item);
  }

  const seeds = [...cells.values()].sort((a, b) => b.size - a.size).flatMap((cell) => [...cell]);
  const claimed = new Set<T>();
  const clusters: T[][] = [];

  for (const seed of seeds) {
    if (claimed.has(seed)) continue;
    const c = seed.location;
    const [cx, cy, cz] = cellOf(c);
    const cluster: T[] = [];
    for (let x = cx - 1; x <= cx + 1; x++) {
      for (let y = cy - 1; y <= cy + 1; y++) {
        for (let z = cz - 1; z <= cz + 1; z++) {
          const cell = cells.get(`${x},${y},${z}`);
          if (!cell) continue;
          for (const item of cell) {
            const l = item.location;
            if ((l.x - c.x) ** 2 + (l.y - c.y) ** 2 + (l.z - c.z) ** 2 > radius * radius) continue;
            cluster.push(item);
            claimed.add(item);
            cell.delete(item);
          }
        }
      }
    }
    clusters.push(cluster);
  }
  return clusters;
}
