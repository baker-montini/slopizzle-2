import { Cubie, FacePosition, Sticker, DEFAULT_COLORS, ColorData, Axis } from '../types';

// Initialize a solved NxNxN cube.
// Cubie coordinates are centred on 0, one unit apart:
//   3x3 -> -1, 0, 1          4x4 -> -1.5, -0.5, 0.5, 1.5
// (halves are exact in floating point, and 90deg rotations only swap/negate them)
// Y=1 is Top, Y=-1 is Bottom to match standard 3D math (Y-Up)
export const createSolvedCube = (n: number = 3): Cubie[] => {
  const cubies: Cubie[] = [];
  let idCounter = 0;

  const max = (n - 1) / 2;
  const coords = Array.from({ length: n }, (_, i) => i - max);

  for (const x of coords) {
    for (const y of coords) {
      for (const z of coords) {
        const stickers: Sticker[] = [];

        // Add stickers only to outer faces
        if (y === max) stickers.push({ face: FacePosition.Top, color: DEFAULT_COLORS.top, originalNormal: {x:0, y:1, z:0} });
        if (y === -max) stickers.push({ face: FacePosition.Bottom, color: DEFAULT_COLORS.bottom, originalNormal: {x:0, y:-1, z:0} });

        if (x === -max) stickers.push({ face: FacePosition.Left, color: DEFAULT_COLORS.left, originalNormal: {x:-1, y:0, z:0} });
        if (x === max) stickers.push({ face: FacePosition.Right, color: DEFAULT_COLORS.right, originalNormal: {x:1, y:0, z:0} });

        if (z === max) stickers.push({ face: FacePosition.Front, color: DEFAULT_COLORS.front, originalNormal: {x:0, y:0, z:1} });
        if (z === -max) stickers.push({ face: FacePosition.Back, color: DEFAULT_COLORS.back, originalNormal: {x:0, y:0, z:-1} });

        cubies.push({ id: idCounter++, x, y, z, stickers });
      }
    }
  }
  return cubies;
};

// Work out N from a list of cubies (N^3 of them). Returns null if it isn't a valid cube.
export const inferCubeSize = (cubies: Cubie[]): number | null => {
  if (!Array.isArray(cubies)) return null;
  const n = Math.round(Math.cbrt(cubies.length));
  return n >= 2 && n * n * n === cubies.length ? n : null;
};

// Math Helpers for 90 degree integer rotation steps
// amount: 1 = 90deg CW, -1 = 90deg CCW, 2 = 180deg
const rotateCoords = (a: number, b: number, amount: number): [number, number] => {
    // Normalize amount to 0-3 range (0=0, 1=90, 2=180, 3=270/-90)
    let steps = amount % 4;
    if (steps < 0) steps += 4;
    
    if (steps === 0) return [a, b];
    if (steps === 1) return [b, -a]; // 90 CW: (x,y) -> (y, -x)
    if (steps === 2) return [-a, -b]; // 180: (x,y) -> (-x, -y)
    if (steps === 3) return [-b, a]; // 270 CW / 90 CCW: (x,y) -> (-y, x)
    return [a, b];
};

const getFaceAfterRotation = (face: FacePosition, axis: Axis, amount: number): FacePosition => {
    let steps = amount % 4;
    if (steps < 0) steps += 4;
    if (steps === 0) return face;

    const cycleMap: Record<Axis, FacePosition[]> = {
        x: [FacePosition.Top, FacePosition.Back, FacePosition.Bottom, FacePosition.Front],
        y: [FacePosition.Front, FacePosition.Left, FacePosition.Back, FacePosition.Right],
        z: [FacePosition.Top, FacePosition.Right, FacePosition.Bottom, FacePosition.Left]
    };

    // Check if face is on the rotation axis (invariant)
    if (axis === 'x' && (face === FacePosition.Right || face === FacePosition.Left)) return face;
    if (axis === 'y' && (face === FacePosition.Top || face === FacePosition.Bottom)) return face;
    if (axis === 'z' && (face === FacePosition.Front || face === FacePosition.Back)) return face;

    const cycle = cycleMap[axis];
    const idx = cycle.indexOf(face);
    if (idx === -1) return face;

    return cycle[(idx + steps) % 4];
};

// Apply rotation to the cube state
export const rotateLayer = (cubies: Cubie[], axis: Axis, layerValues: number[], amount: number): Cubie[] => {
  return cubies.map((cubie) => {
    // Only rotate cubies that are in one of the target layers
    if (!layerValues.includes(cubie[axis])) return cubie;

    let newX = cubie.x;
    let newY = cubie.y;
    let newZ = cubie.z;

    // Apply Coordinate Rotation
    if (axis === 'x') {
      const [ny, nz] = rotateCoords(cubie.y, cubie.z, amount);
      newY = ny;
      newZ = nz;
    } else if (axis === 'y') {
      // Rotation around Y
      const [nx, nz] = rotateCoords(cubie.z, cubie.x, amount); 
      newZ = nx;
      newX = nz;
    } else if (axis === 'z') {
      // Rotation around Z
      const [nx, ny] = rotateCoords(cubie.x, cubie.y, amount);
      newX = nx;
      newY = ny;
    }

    // Apply Sticker Face Swap
    const newStickers = cubie.stickers.map(s => ({
        ...s,
        face: getFaceAfterRotation(s.face, axis, amount)
    }));

    return {
      ...cubie,
      x: newX,
      y: newY,
      z: newZ,
      stickers: newStickers
    };
  });
};

export const colorToString = (c: ColorData) => `rgba(${c.r}, ${c.g}, ${c.b}, ${c.a})`;

// ---------------------------------------------------------------------------
// Move notation (alg.cubing.net / WCA style), for any cube size N
//
//   R  U  F ...   outer layer
//   2R            only the 2nd layer from R (a slice)
//   Rw  r         outer 2 layers          (same thing, 2Rw)
//   3Rw           outer 3 layers
//   M  E  S       middle slice - odd-sized cubes only
//   x  y  z       whole-cube rotations
//   .             no-op
//   suffixes: ' (inverse), 2 (double), e.g. R2, R', 2R2', 3Rw2
// ---------------------------------------------------------------------------
export interface ParsedMove {
  axis: Axis;
  layers: number[];
  amount: number;
  duration?: number;
}

// side: which end of the axis the face sits on. Also the turn direction (R, U, F are +, L, D, B are -).
const FACE_DEFS: Record<string, { axis: Axis; side: 1 | -1 }> = {
  U: { axis: 'y', side: 1 },
  D: { axis: 'y', side: -1 },
  R: { axis: 'x', side: 1 },
  L: { axis: 'x', side: -1 },
  F: { axis: 'z', side: 1 },
  B: { axis: 'z', side: -1 },
};

const MIDDLE_DEFS: Record<string, { axis: Axis; scalar: 1 | -1 }> = {
  M: { axis: 'x', scalar: -1 },
  E: { axis: 'y', scalar: -1 },
  S: { axis: 'z', scalar: 1 },
};

const NO_OP: ParsedMove = { axis: 'x', layers: [], amount: 0 };

export const parseMove = (moveStr: string, n: number = 3): ParsedMove | null => {
  if (moveStr === '.') return { ...NO_OP };

  const match = moveStr.match(/^(\d*)([UDRLFBudrlfbMESxyz])(w?)(\d*)('?)$/);
  if (!match) return null;

  const [, depthStr, letter, wideStr, countStr, primeStr] = match;
  const max = (n - 1) / 2;
  const explicitDepth = depthStr ? parseInt(depthStr, 10) : undefined;

  let axis: Axis;
  let layers: number[];
  let scalar: 1 | -1 = 1;

  if (letter === 'x' || letter === 'y' || letter === 'z') {
    if (depthStr || wideStr) return null;
    axis = letter;
    layers = Array.from({ length: n }, (_, i) => i - max);
  } else if (letter in MIDDLE_DEFS) {
    if (depthStr || wideStr || n % 2 === 0) return null; // no middle slice on even cubes
    axis = MIDDLE_DEFS[letter].axis;
    scalar = MIDDLE_DEFS[letter].scalar;
    layers = [0];
  } else {
    const isLower = letter === letter.toLowerCase();
    if (isLower && wideStr) return null; // "rw" isn't a thing
    const face = FACE_DEFS[letter.toUpperCase()];
    const isWide = isLower || wideStr === 'w';
    const depth = explicitDepth ?? (isWide ? 2 : 1);
    if (depth < 1 || depth > n) return null;

    // coordinate of the k-th layer counted from this face
    const layerAt = (k: number) => face.side * (max - (k - 1));
    layers = isWide
      ? Array.from({ length: depth }, (_, i) => layerAt(i + 1))
      : [layerAt(depth)];
    axis = face.axis;
    scalar = face.side;
  }

  let amount = countStr ? parseInt(countStr, 10) : 1;
  if (primeStr === "'") amount *= -1;
  amount *= scalar;

  return { axis, layers, amount };
};

export const parseSequence = (text: string, n: number = 3): ParsedMove[] => {
  const tokens = text.trim().split(/[\s\n,]+/);
  const result: ParsedMove[] = [];
  let currentGroup: string[] = [];

  const parseGroup = (group: string[]) =>
    group.map(m => parseMove(m, n)).filter((m): m is ParsedMove => m !== null);

  for (const token of tokens) {
    if (token.includes(':')) {
      // "R U R':2" -> that whole group takes 2 seconds total
      const [movePart, durationPart] = token.split(':');
      const duration = parseFloat(durationPart);
      if (movePart) currentGroup.push(movePart);

      const groupMoves = parseGroup(currentGroup);
      if (groupMoves.length > 0) {
        const moveDuration = !isNaN(duration) ? duration / groupMoves.length : undefined;
        groupMoves.forEach(m => result.push({ ...m, duration: moveDuration }));
      }
      currentGroup = [];
    } else {
      currentGroup.push(token);
    }
  }

  parseGroup(currentGroup).forEach(m => result.push(m));
  return result;
};
