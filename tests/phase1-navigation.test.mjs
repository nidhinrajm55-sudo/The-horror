import test from 'node:test';
import assert from 'node:assert/strict';
import { createNavigationGrid, findPath, isPositionBlocked, nearestWalkable } from '../src/navigation.js';

const obstacles = [
  // A room divider with a 3.2 m doorway; the doorway must remain traversable.
  { minX: -6, maxX: -1.6, minY: 0, maxY: 3.3, minZ: -6.12, maxZ: -5.88 },
  { minX: 1.6, maxX: 6, minY: 0, maxY: 3.3, minZ: -6.12, maxZ: -5.88 },
  // Door lintel above normal character height.
  { minX: -1.6, maxX: 1.6, minY: 2.7, maxY: 3, minZ: -6.12, maxZ: -5.88 },
  // Cabinet obstacle used to verify spawn correction and path routing.
  { minX: 14.05, maxX: 15.35, minY: 0, maxY: 2.5, minZ: -5.15, maxZ: -4.05 }
];
const grid = createNavigationGrid(obstacles, { minX: -2, maxX: 19, minZ: -10, maxZ: 5, cellSize: 0.25 });

test('door lintels do not block a standing character', () => {
  assert.equal(isPositionBlocked(0, -6, obstacles, { radius: 0.3, feetY: 0, height: 1.8 }), false);
});
test('solid wall segments still block movement', () => {
  assert.equal(isPositionBlocked(-3, -6, obstacles, { radius: 0.3, feetY: 0, height: 1.8 }), true);
});
test('navigation routes through the doorway rather than through the wall', () => {
  const path = findPath(grid, { x: 0, z: -4 }, { x: 0, z: -8 });
  assert.ok(path.length > 0, 'expected a route through the doorway');
  assert.ok(path.every(p => !isPositionBlocked(p.x, p.z, obstacles, { radius: 0.38, feetY: 0, height: 1.9 })));
});
test('Voss spawn is relocated to a walkable point', () => {
  const spawn = nearestWalkable(grid, 14, -4);
  assert.ok(spawn);
  assert.equal(isPositionBlocked(spawn.x, spawn.z, obstacles, { radius: 0.38, feetY: 0, height: 1.9 }), false);
});
test('all investigation targets have a path from the safe spawn', () => {
  const start = nearestWalkable(grid, 14, -4);
  const targets = [
    ['ledger', -1, -1], ['watch', 0, 0], ['receipt', 10, 0],
    ['photograph', -1, -4], ['crate', -1, 4],
    ['dishes', 10, 0], ['pantry', 15, 2], ['guest room', -1, 2],
    ['study wardrobe', -1, -4], ['pantry cupboard', 13, 3], ['front exit', 0, 4]
  ];
  for (const [name, x, z] of targets) assert.ok(findPath(grid, start, { x, z }).length, name + ' must be reachable');
});
