// Shared source of truth for room collision geometry. Both the live Three.js level
// and Node regression tests consume these exact descriptors.
export function roomWallBoxes(x, z, w = 12, d = 12) {
  const gap = 3.2, seg = (w - gap) / 2, side = (d - gap) / 2;
  const boxes = [];
  for (const zz of [z - d / 2, z + d / 2]) {
    boxes.push(
      { x: x - w / 2 + seg / 2, y: 1.65, z: zz, w: seg, h: 3.3, d: .22, role: 'wall' },
      { x: x + w / 2 - seg / 2, y: 1.65, z: zz, w: seg, h: 3.3, d: .22, role: 'wall' },
      { x, y: 2.85, z: zz, w: gap, h: .3, d: .22, role: 'lintel' }
    );
  }
  for (const xx of [x - w / 2, x + w / 2]) {
    boxes.push(
      { x: xx, y: 1.65, z: z - d / 2 + side / 2, w: .22, h: 3.3, d: side, role: 'wall' },
      { x: xx, y: 1.65, z: z + d / 2 - side / 2, w: .22, h: 3.3, d: side, role: 'wall' },
      { x: xx, y: 2.85, z, w: .22, h: .3, d: gap, role: 'lintel' }
    );
  }
  return boxes;
}

// Four existing perimeter seals plus the eight flank openings in the four side rooms.
// The only intentional opening to the exterior is the front entrance in the central room.
export const OUTER_DOOR_SEALS = [
  { x: 0, y: 1.65, z: -19, w: 3.2, h: 3.3, d: .24, role: 'outer-seal' },
  { x: 19, y: 1.65, z: 0, w: .24, h: 3.3, d: 3.2, role: 'outer-seal' },
  { x: -19, y: 1.65, z: 0, w: .24, h: 3.3, d: 3.2, role: 'outer-seal' },
  { x: 0, y: 1.65, z: 19, w: 3.2, h: 3.3, d: .24, role: 'outer-seal' },
  // North side room: west and east walls.
  { x: -6, y: 1.65, z: -13, w: .22, h: 3.3, d: 3.2, role: 'outer-seal' },
  { x: 6, y: 1.65, z: -13, w: .22, h: 3.3, d: 3.2, role: 'outer-seal' },
  // East side room: north and south walls.
  { x: 13, y: 1.65, z: -6, w: 3.2, h: 3.3, d: .22, role: 'outer-seal' },
  { x: 13, y: 1.65, z: 6, w: 3.2, h: 3.3, d: .22, role: 'outer-seal' },
  // West side room: north and south walls.
  { x: -13, y: 1.65, z: -6, w: 3.2, h: 3.3, d: .22, role: 'outer-seal' },
  { x: -13, y: 1.65, z: 6, w: 3.2, h: 3.3, d: .22, role: 'outer-seal' },
  // South side room: west and east walls.
  { x: -6, y: 1.65, z: 13, w: .22, h: 3.3, d: 3.2, role: 'outer-seal' },
  { x: 6, y: 1.65, z: 13, w: .22, h: 3.3, d: 3.2, role: 'outer-seal' }
];

export const KITCHEN_CABINET = Object.freeze({
  x: 14.7, y: 1.2, z: -4.6, w: 1.3, h: 2.3, d: 1.1
});

// Shared patrol route; the final kitchen waypoint is deliberately clear of the cabinet.
export const VOSS_PATROL_POINTS = Object.freeze([
  [13, 0, -3], [9, 0, -3], [8, 0, 3], [13, 0, 3], [12.5, 0, -3.5]
]);

// The hunter may reach a hiding place only if the player was observed entering it.
export function canGrabPlayer(hidden, hideCompromised) {
  return !hidden || hideCompromised;
}
