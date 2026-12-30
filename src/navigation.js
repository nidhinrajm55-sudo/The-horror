// Lightweight deterministic navigation grid used as a runtime navmesh.
// Obstacles are axis-aligned world-space boxes generated from the same solid meshes
// used by player collision. No external pathfinding runtime is required.
export function isPositionBlocked(x, z, obstacles, options = {}) {
  const radius = options.radius ?? 0.32;
  const feetY = options.feetY ?? 0;
  const height = options.height ?? 1.8;
  const topY = feetY + height;
  return obstacles.some(box =>
    feetY < box.maxY && topY > box.minY &&
    x + radius > box.minX && x - radius < box.maxX &&
    z + radius > box.minZ && z - radius < box.maxZ
  );
}

export function createNavigationGrid(obstacles, options = {}) {
  const minX = options.minX ?? -20;
  const maxX = options.maxX ?? 20;
  const minZ = options.minZ ?? -20;
  const maxZ = options.maxZ ?? 20;
  const cellSize = options.cellSize ?? 0.5;
  const cols = Math.floor((maxX - minX) / cellSize);
  const rows = Math.floor((maxZ - minZ) / cellSize);
  const grid = { minX, minZ, cellSize, cols, rows, obstacles, walkable: new Uint8Array(cols * rows) };
  for (let z = 0; z < rows; z++) for (let x = 0; x < cols; x++) {
    const p = gridPoint(grid, x, z);
    grid.walkable[z * cols + x] = isPositionBlocked(p.x, p.z, obstacles, {
      radius: options.radius ?? 0.38,
      feetY: options.feetY ?? 0,
      height: options.height ?? 1.9
    }) ? 0 : 1;
  }
  return grid;
}

export function gridPoint(grid, x, z) {
  return { x: grid.minX + (x + 0.5) * grid.cellSize, z: grid.minZ + (z + 0.5) * grid.cellSize };
}

function cellAt(grid, x, z) {
  return {
    x: Math.floor((x - grid.minX) / grid.cellSize),
    z: Math.floor((z - grid.minZ) / grid.cellSize)
  };
}

function valid(grid, x, z) {
  return x >= 0 && z >= 0 && x < grid.cols && z < grid.rows && grid.walkable[z * grid.cols + x] === 1;
}

export function nearestWalkable(grid, x, z, maxRadius = 4) {
  const c = cellAt(grid, x, z);
  if (valid(grid, c.x, c.z)) return gridPoint(grid, c.x, c.z);
  let best = null, bestD = Infinity;
  for (let r = 1; r <= maxRadius; r++) {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || !valid(grid, c.x + dx, c.z + dz)) continue;
      const p = gridPoint(grid, c.x + dx, c.z + dz);
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bestD) { best = p; bestD = d; }
    }
    if (best) return best;
  }
  return null;
}

class MinHeap {
  constructor() { this.items = []; }
  push(item) {
    const a = this.items; a.push(item); let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p].f <= item.f) break; a[i] = a[p]; i = p; }
    a[i] = item;
  }
  pop() {
    const a = this.items; if (!a.length) return null;
    const root = a[0], last = a.pop();
    if (a.length) {
      let i = 0;
      while (true) {
        let child = i * 2 + 1; if (child >= a.length) break;
        if (child + 1 < a.length && a[child + 1].f < a[child].f) child++;
        if (a[child].f >= last.f) break;
        a[i] = a[child]; i = child;
      }
      a[i] = last;
    }
    return root;
  }
  get size() { return this.items.length; }
}

export function findPath(grid, from, to) {
  const start = nearestWalkable(grid, from.x, from.z, 5);
  const goal = nearestWalkable(grid, to.x, to.z, 5);
  if (!start || !goal) return [];
  const s = cellAt(grid, start.x, start.z), g = cellAt(grid, goal.x, goal.z);
  const key = (x, z) => z * grid.cols + x;
  const startKey = key(s.x, s.z), goalKey = key(g.x, g.z);
  if (startKey === goalKey) return [goal];
  const count = grid.cols * grid.rows, costs = new Float32Array(count); costs.fill(Infinity);
  const parents = new Int32Array(count); parents.fill(-1);
  const closed = new Uint8Array(count), heap = new MinHeap();
  const heuristic = (x, z) => Math.hypot(g.x - x, g.z - z);
  costs[startKey] = 0; heap.push({ x: s.x, z: s.z, key: startKey, f: heuristic(s.x, s.z) });
  const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  while (heap.size) {
    const cur = heap.pop();
    if (closed[cur.key]) continue;
    if (cur.key === goalKey) break;
    closed[cur.key] = 1;
    for (const [dx, dz] of dirs) {
      const nx = cur.x + dx, nz = cur.z + dz, nk = key(nx, nz);
      if (!valid(grid, nx, nz) || closed[nk]) continue;
      if (dx && dz && (!valid(grid, cur.x + dx, cur.z) || !valid(grid, cur.x, cur.z + dz))) continue;
      const step = dx && dz ? Math.SQRT2 : 1, nextCost = costs[cur.key] + step;
      if (nextCost >= costs[nk]) continue;
      costs[nk] = nextCost; parents[nk] = cur.key;
      heap.push({ x: nx, z: nz, key: nk, f: nextCost + heuristic(nx, nz) });
    }
  }
  if (parents[goalKey] === -1) return [];
  const cells = []; let k = goalKey;
  while (k !== startKey) { cells.push({ x: k % grid.cols, z: Math.floor(k / grid.cols) }); k = parents[k]; if (k < 0) return []; }
  cells.reverse();
  return cells.map(c => gridPoint(grid, c.x, c.z));
}
