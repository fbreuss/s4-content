const NEIGHBOURS = [
  { x: 1, y: 0 },
  // E
  { x: 1, y: 1 },
  // SE
  { x: 0, y: 1 },
  // SW
  { x: -1, y: 0 },
  // W
  { x: -1, y: -1 },
  // NW
  { x: 0, y: -1 }
  // NE
];
function toScreen(p) {
  return { x: p.x - p.y / 2, y: p.y };
}
function distance(a, b2) {
  const dx = b2.x - a.x;
  const dy = b2.y - a.y;
  if (dx >= 0 && dy >= 0 || dx <= 0 && dy <= 0) return Math.max(Math.abs(dx), Math.abs(dy));
  return Math.abs(dx) + Math.abs(dy);
}
const IDENTITY = { a: 1, b: 0, c: 0, d: 1 };
const ROT60 = { a: 1, b: -1, c: 1, d: 0 };
const MIRROR_HORIZONTAL_AXIS = { a: 1, b: -1, c: 0, d: -1 };
function mul(m, n) {
  return {
    a: m.a * n.a + m.b * n.c,
    b: m.a * n.b + m.b * n.d,
    c: m.c * n.a + m.d * n.c,
    d: m.c * n.b + m.d * n.d
  };
}
function apply(m, p) {
  return { x: m.a * p.x + m.b * p.y, y: m.c * p.x + m.d * p.y };
}
function det(m) {
  return m.a * m.d - m.b * m.c;
}
function inverse(m) {
  const dt = det(m);
  return { a: m.d * dt, b: -m.b * dt, c: -m.c * dt, d: m.a * dt };
}
function equal(m, n) {
  return m.a === n.a && m.b === n.b && m.c === n.c && m.d === n.d;
}
function rotation(steps60) {
  let k = (steps60 % 6 + 6) % 6;
  let m = IDENTITY;
  while (k-- > 0) m = mul(ROT60, m);
  return m;
}
function mirror(axis) {
  const steps = axis / 30;
  return mul(rotation(steps), MIRROR_HORIZONTAL_AXIS);
}
[
  ...[0, 1, 2, 3, 4, 5].map((k) => rotation(k)),
  ...[0, 30, 60, 90, 120, 150].map((a) => mirror(a))
];
class Transform {
  constructor(m, tx, ty) {
    this.m = m;
    this.tx = tx;
    this.ty = ty;
  }
  static identity() {
    return new Transform(IDENTITY, 0, 0);
  }
  static linear(m, tx = 0, ty = 0) {
    return new Transform(m, tx, ty);
  }
  /** Transform around a centre given in half-tile units. Snaps the centre if needed. */
  static around(m, cx2, cy2) {
    const mc = apply(m, { x: cx2, y: cy2 });
    let tx2 = cx2 - mc.x;
    let ty2 = cy2 - mc.y;
    if (tx2 % 2 !== 0 || ty2 % 2 !== 0) {
      const candidates = [
        { x: cx2 + 1, y: cy2 },
        { x: cx2, y: cy2 + 1 },
        { x: cx2 + 1, y: cy2 + 1 },
        { x: cx2 - 1, y: cy2 },
        { x: cx2, y: cy2 - 1 },
        { x: cx2 - 1, y: cy2 - 1 }
      ];
      for (const c of candidates) {
        const m2 = apply(m, c);
        const ax = c.x - m2.x;
        const ay = c.y - m2.y;
        if (ax % 2 === 0 && ay % 2 === 0) {
          tx2 = ax;
          ty2 = ay;
          break;
        }
      }
    }
    return new Transform(m, Math.trunc(tx2 / 2), Math.trunc(ty2 / 2));
  }
  apply(p) {
    return {
      x: this.m.a * p.x + this.m.b * p.y + this.tx | 0,
      y: this.m.c * p.x + this.m.d * p.y + this.ty | 0
    };
  }
  then(next) {
    const nt = apply(next.m, { x: this.tx, y: this.ty });
    return new Transform(mul(next.m, this.m), nt.x + next.tx, nt.y + next.ty);
  }
  inverse() {
    const inv = inverse(this.m);
    const t = apply(inv, { x: this.tx, y: this.ty });
    return new Transform(inv, -t.x, -t.y);
  }
  isIdentity() {
    return equal(this.m, IDENTITY) && this.tx === 0 && this.ty === 0;
  }
  /** True if this map reverses orientation (a mirror). */
  isMirror() {
    return det(this.m) < 0;
  }
  /** Transforms a direction index 0..5 of NEIGHBOURS. */
  direction(dir) {
    const v = apply(this.m, NEIGHBOURS[(dir % 6 + 6) % 6]);
    return NEIGHBOURS.findIndex((n) => n.x === v.x && n.y === v.y);
  }
}
function groupMatrices(mode) {
  const mirrors = (axes) => axes.map((a) => mirror(a));
  switch (mode) {
    case "none":
      return [IDENTITY];
    case "point":
      return [IDENTITY, rotation(3)];
    case "diagonal":
      return [IDENTITY, mirror(60)];
    case "antidiagonal":
      return [IDENTITY, mirror(150)];
    case "quad":
      return [IDENTITY, rotation(3), mirror(60), mirror(150)];
    case "mirrorLeftRight":
      return [IDENTITY, mirror(90)];
    case "mirrorTopBottom":
      return [IDENTITY, mirror(0)];
    case "mirrorBoth":
      return [IDENTITY, mirror(0), mirror(90), rotation(3)];
    case "rotate3":
      return [IDENTITY, rotation(2), rotation(4)];
    case "rotate6":
      return [0, 1, 2, 3, 4, 5].map((k) => rotation(k));
    case "kaleidoscope3":
      return [IDENTITY, rotation(2), rotation(4), ...mirrors([30, 90, 150])];
    case "kaleidoscope6":
      return [...[0, 1, 2, 3, 4, 5].map((k) => rotation(k)), ...mirrors([0, 30, 60, 90, 120, 150])];
  }
}
function symmetryTransforms(mode, centreX2, centreY2) {
  const mats = groupMatrices(mode);
  const c = snapCentre(mats, centreX2, centreY2);
  return mats.map((m) => Transform.around(m, c.x, c.y));
}
function snapCentre(mats, cx2, cy2) {
  const ok = (x, y) => mats.every((m) => {
    const tx = x - (m.a * x + m.b * y);
    const ty = y - (m.c * x + m.d * y);
    return tx % 2 === 0 && ty % 2 === 0;
  });
  const offsets = [];
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) offsets.push({ x: dx, y: dy, d: dx * dx + dy * dy });
  offsets.sort((a, b2) => a.d - b2.d);
  for (const o2 of offsets) if (ok(cx2 + o2.x, cy2 + o2.y)) return { x: cx2 + o2.x, y: cy2 + o2.y };
  return { x: cx2 - cx2 % 2, y: cy2 - cy2 % 2 };
}
function mapCentre2(size) {
  return { x: size - 1, y: size - 1 };
}
const GROUND_GROUP = Uint8Array.from([9, 10, 11, 12, 13, 14, 15, 16, 29, 0, 0, 0, 0, 0, 0, 0, 0, 19, 32, 0, 17, 18, 0, 22, 30, 31, 0, 0, 33, 34, 0, 0, 3, 25, 0, 21, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 23, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 24, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 35, 36, 37, 38, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4, 26, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 27, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7, 28, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
Int8Array.from([-1, -1, -1, -1, -1, -1, -1, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1, 1, 0, -1, -1, 0, -1, 2, -1, 0, 0, 20, 21, 0, 0, 8, -1, 0, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 15, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -1, -1, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 17, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 13, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
const GROUP_COUNT = 39;
const TRANSITIONS = [
  [0, 6, 3, 0, 3, 1],
  [0, 9, 3, 0, 18, 1],
  [0, 17, 2, 2, 11, 1],
  [0, 18, 2, 0, 14, 1],
  [0, 19, 2, 0, 9, 1],
  [0, 22, 2, 2, 12, 1],
  [0, 31, 1, 0, 3, 1],
  [0, 32, 3, 2, 3, 1],
  [0, 33, 1, 0, 19, 1],
  [0, 34, 3, 0, 19, 1],
  [0, 35, 0, 0, 18, 1],
  [0, 36, 1, 0, 18, 1],
  [0, 37, 2, 0, 18, 1],
  [0, 38, 3, 0, 18, 1],
  [1, 23, 3, 0, 11, 1],
  [2, 24, 3, 2, 14, 1],
  [3, 21, 2, 0, 16, 1],
  [3, 25, 3, 2, 9, 1],
  [5, 27, 3, 2, 16, 1],
  [6, 0, 2, 0, 3, 1],
  [6, 9, 0, 2, 5, 1],
  [7, 28, 3, 0, 12, 1],
  [9, 0, 3, 2, 18, 1],
  [9, 6, 1, 2, 5, 1],
  [9, 9, 0, 0, 5, 0],
  [9, 10, 0, 0, 6, 0],
  [9, 38, 0, 0, 5, 0],
  [10, 9, 0, 1, 6, 0],
  [10, 10, 1, 0, 5, 0],
  [10, 11, 1, 0, 6, 0],
  [11, 10, 1, 1, 6, 0],
  [11, 11, 2, 0, 5, 0],
  [11, 12, 2, 0, 6, 0],
  [12, 11, 2, 1, 6, 0],
  [12, 12, 3, 0, 5, 0],
  [12, 13, 3, 0, 6, 0],
  [13, 12, 3, 1, 6, 0],
  [13, 13, 0, 1, 5, 0],
  [13, 14, 0, 2, 6, 0],
  [14, 13, 0, 3, 6, 0],
  [14, 14, 1, 1, 5, 0],
  [14, 15, 1, 2, 6, 0],
  [15, 14, 1, 3, 6, 0],
  [15, 15, 2, 1, 5, 0],
  [15, 16, 2, 2, 6, 0],
  [16, 13, 2, 3, 5, 0],
  [16, 14, 2, 2, 5, 0],
  [16, 15, 2, 3, 6, 0],
  [17, 0, 3, 2, 11, 1],
  [17, 17, 0, 0, 11, 0],
  [17, 23, 0, 2, 11, 1],
  [18, 0, 3, 0, 14, 1],
  [18, 18, 0, 0, 14, 0],
  [18, 24, 0, 2, 14, 1],
  [19, 0, 3, 0, 9, 1],
  [19, 19, 0, 0, 9, 0],
  [19, 25, 0, 2, 9, 1],
  [21, 3, 3, 0, 16, 1],
  [21, 21, 0, 0, 16, 0],
  [21, 27, 0, 2, 16, 1],
  [22, 0, 3, 2, 12, 1],
  [22, 22, 0, 0, 12, 0],
  [22, 28, 0, 2, 12, 1],
  [23, 1, 2, 0, 11, 1],
  [23, 17, 1, 2, 11, 1],
  [23, 23, 1, 0, 11, 0],
  [24, 2, 2, 2, 14, 1],
  [24, 18, 1, 2, 14, 1],
  [24, 24, 1, 0, 14, 0],
  [25, 3, 2, 2, 9, 1],
  [25, 19, 1, 2, 9, 1],
  [25, 25, 1, 0, 9, 0],
  [27, 5, 2, 2, 16, 1],
  [27, 21, 1, 2, 16, 1],
  [27, 27, 1, 0, 16, 0],
  [28, 7, 2, 0, 12, 1],
  [28, 22, 1, 2, 12, 1],
  [28, 28, 1, 0, 12, 0],
  [30, 31, 1, 2, 3, 1],
  [31, 0, 0, 0, 3, 1],
  [31, 30, 0, 2, 3, 1],
  [31, 31, 0, 1, 9, 0],
  [32, 0, 2, 2, 3, 1],
  [33, 0, 0, 0, 19, 1],
  [34, 0, 2, 0, 19, 1],
  [35, 0, 0, 2, 18, 1],
  [35, 35, 0, 0, 5, 0],
  [35, 36, 0, 0, 5, 0],
  [35, 37, 0, 0, 5, 0],
  [35, 38, 0, 0, 5, 0],
  [36, 0, 1, 2, 18, 1],
  [36, 35, 0, 0, 5, 0],
  [36, 36, 0, 0, 5, 0],
  [36, 37, 0, 0, 5, 0],
  [36, 38, 0, 0, 5, 0],
  [37, 0, 2, 2, 18, 1],
  [37, 35, 0, 0, 5, 0],
  [37, 36, 0, 0, 5, 0],
  [37, 37, 0, 0, 5, 0],
  [37, 38, 0, 0, 5, 0],
  [38, 0, 3, 2, 18, 1],
  [38, 9, 0, 0, 5, 0],
  [38, 35, 0, 0, 5, 0],
  [38, 36, 0, 0, 5, 0],
  [38, 37, 0, 0, 5, 0],
  [38, 38, 0, 0, 5, 0]
];
var G = /* @__PURE__ */ ((G2) => {
  G2[G2["WATER1"] = 0] = "WATER1";
  G2[G2["WATER2"] = 1] = "WATER2";
  G2[G2["WATER3"] = 2] = "WATER3";
  G2[G2["WATER4"] = 3] = "WATER4";
  G2[G2["WATER5"] = 4] = "WATER5";
  G2[G2["WATER6"] = 5] = "WATER6";
  G2[G2["WATER7"] = 6] = "WATER7";
  G2[G2["WATER8"] = 7] = "WATER8";
  G2[G2["GRASS"] = 16] = "GRASS";
  G2[G2["GRASS_ROCK"] = 17] = "GRASS_ROCK";
  G2[G2["GRASS_ISLE"] = 18] = "GRASS_ISLE";
  G2[G2["GRASS_DESERT"] = 20] = "GRASS_DESERT";
  G2[G2["GRASS_SWAMP"] = 21] = "GRASS_SWAMP";
  G2[G2["GRASS_MUD"] = 23] = "GRASS_MUD";
  G2[G2["DARKGRASS"] = 24] = "DARKGRASS";
  G2[G2["DARKGRASS_GRASS"] = 25] = "DARKGRASS_GRASS";
  G2[G2["SANDYROAD"] = 28] = "SANDYROAD";
  G2[G2["COBBLEDROAD"] = 29] = "COBBLEDROAD";
  G2[G2["ROCK"] = 32] = "ROCK";
  G2[G2["ROCK_GRASS"] = 33] = "ROCK_GRASS";
  G2[G2["ROCK_SNOW"] = 35] = "ROCK_SNOW";
  G2[G2["BEACH"] = 48] = "BEACH";
  G2[G2["DESERT"] = 64] = "DESERT";
  G2[G2["DESERT_GRASS"] = 65] = "DESERT_GRASS";
  G2[G2["SWAMP"] = 80] = "SWAMP";
  G2[G2["SWAMP_GRASS"] = 81] = "SWAMP_GRASS";
  G2[G2["RIVER1"] = 96] = "RIVER1";
  G2[G2["RIVER2"] = 97] = "RIVER2";
  G2[G2["RIVER3"] = 98] = "RIVER3";
  G2[G2["RIVER4"] = 99] = "RIVER4";
  G2[G2["SNOW"] = 128] = "SNOW";
  G2[G2["SNOW_ROCK"] = 129] = "SNOW_ROCK";
  G2[G2["MUD"] = 144] = "MUD";
  G2[G2["MUD_GRASS"] = 145] = "MUD_GRASS";
  return G2;
})(G || {});
const def = (id, key, de, en, parent, color, transition = false) => ({
  id,
  key,
  de,
  en,
  parent,
  color,
  transition,
  water: id <= 7
  /* WATER8 */
});
const GROUNDS = [
  def(7, "water8", "Wasser (Tiefe 8)", "Water (depth 8)", void 0, "#123a6b"),
  def(6, "water7", "Wasser (Tiefe 7)", "Water (depth 7)", 7, "#16427a"),
  def(5, "water6", "Wasser (Tiefe 6)", "Water (depth 6)", 6, "#1a4a85"),
  def(4, "water5", "Wasser (Tiefe 5)", "Water (depth 5)", 5, "#1f5390"),
  def(3, "water4", "Wasser (Tiefe 4)", "Water (depth 4)", 4, "#245c99"),
  def(2, "water3", "Wasser (Tiefe 3)", "Water (depth 3)", 3, "#2a66a2"),
  def(1, "water2", "Wasser (Tiefe 2)", "Water (depth 2)", 2, "#3171aa"),
  def(0, "water1", "Wasser (Tiefe 1)", "Water (depth 1)", 1, "#3a7cb2"),
  def(48, "beach", "Strand", "Beach", 0, "#ebe2bd"),
  def(16, "grass", "Gras", "Grass", 48, "#5f8f2f"),
  def(17, "grassRock", "Gras → Fels", "Grass → rock", 16, "#6f8640", true),
  def(33, "rockGrass", "Fels → Gras", "Rock → grass", 17, "#7c7f5c", true),
  def(32, "rock", "Fels (Gebirge)", "Rock (mountain)", 33, "#7d766c"),
  def(35, "rockSnow", "Fels → Schnee", "Rock → snow", 32, "#9b968f", true),
  def(129, "snowRock", "Schnee → Fels", "Snow → rock", 35, "#c6c4c0", true),
  def(128, "snow", "Schnee", "Snow", 129, "#eef0f2"),
  def(20, "grassDesert", "Gras → Wüste", "Grass → desert", 16, "#8e9a45", true),
  def(65, "desertGrass", "Wüste → Gras", "Desert → grass", 20, "#c2a552", true),
  def(64, "desert", "Wüste", "Desert", 65, "#e3a64a"),
  def(21, "grassSwamp", "Gras → Sumpf", "Grass → swamp", 16, "#567f36", true),
  def(81, "swampGrass", "Sumpf → Gras", "Swamp → grass", 21, "#4d6b3a", true),
  def(80, "swamp", "Sumpf", "Swamp", 81, "#45583d"),
  def(23, "grassMud", "Gras → Schlamm", "Grass → mud", 16, "#6a7a35", true),
  def(145, "mudGrass", "Schlamm → Gras", "Mud → grass", 23, "#6d6337", true),
  def(144, "mud", "Schlamm", "Mud", 145, "#6b5534"),
  def(25, "darkGrassGrass", "Dunkles Gras → Gras", "Dark grass → grass", 16, "#4a7a2c", true),
  def(24, "darkGrass", "Dunkles Gras", "Dark grass", 25, "#3c6624"),
  def(18, "grassIsle", "Grasinsel", "Grassy spot", 16, "#79a03a"),
  def(28, "sandyRoad", "Staubiger Weg", "Dusty road", 16, "#b59c6a"),
  def(29, "cobbledRoad", "Steiniger Weg", "Stony road", 16, "#999084"),
  def(96, "river1", "Fluss (Breite 1)", "River (width 1)", 16, "#4f8fbf"),
  def(97, "river2", "Fluss (Breite 2)", "River (width 2)", 16, "#4787b9"),
  def(98, "river3", "Fluss (Breite 3)", "River (width 3)", 16, "#3f7fb3"),
  def(99, "river4", "Fluss (Breite 4)", "River (width 4)", 16, "#3777ad")
];
const BY_ID$1 = new Array(256);
for (const g2 of GROUNDS) BY_ID$1[g2.id] = g2;
const groundDef = (id) => BY_ID$1[id & 255];
const isKnownGround = (id) => KNOWN[id & 255] === 1;
const isWater = (id) => (id & 255) <= 7;
const isRiver = (id) => id >= 96 && id <= 99;
const SIDE = new Array(256);
for (const g2 of GROUNDS) {
  const child = GROUNDS.find((c) => c.parent === g2.id && !c.transition);
  SIDE[g2.id] = !g2.transition ? g2.id : child?.id ?? g2.parent ?? g2.id;
}
GROUNDS.filter((g2) => !g2.transition);
const N = 256;
const KNOWN = new Uint8Array(N);
for (const g2 of GROUNDS) KNOWN[g2.id] = 1;
const ADJ = Array.from({ length: N }, () => []);
const link = (a, b2) => {
  ADJ[a].push(b2);
  ADJ[b2].push(a);
};
for (const g2 of GROUNDS) if (g2.parent !== void 0) link(g2.id, g2.parent);
link(
  16,
  0
  /* WATER1 */
);
function allPairs(adj) {
  const dist = new Uint8Array(N * N).fill(255);
  const next = new Int16Array(N * N).fill(-1);
  for (const b2 of GROUNDS) {
    const q = [b2.id];
    dist[b2.id * N + b2.id] = 0;
    next[b2.id * N + b2.id] = b2.id;
    for (let k = 0; k < q.length; k++) {
      const a = q[k];
      for (const c of adj[a]) {
        if (dist[c * N + b2.id] !== 255) continue;
        dist[c * N + b2.id] = dist[a * N + b2.id] + 1;
        next[c * N + b2.id] = a;
        q.push(c);
      }
    }
  }
  return { dist, next };
}
const COAST = allPairs(ADJ);
const BEACH_ONLY = allPairs(ADJ.map((l, a) => l.filter((b2) => !(a === 16 && b2 === 0 || a === 0 && b2 === 16))));
const graph = (beach) => beach ? BEACH_ONLY : COAST;
function groundPath(a, b2, beach = false) {
  if (!KNOWN[a & 255]) a = 16;
  if (!KNOWN[b2 & 255]) b2 = 16;
  const next = graph(beach).next;
  const path = [a];
  while (a !== b2) {
    a = next[a * N + b2];
    path.push(a);
  }
  return path;
}
const groundDistance = (a, b2, beach = false) => graph(beach).dist[(a & 255) * N + (b2 & 255)];
const COMPAT = new Uint8Array(N * N);
{
  const group = (id) => GROUND_GROUP[id === 8 ? 48 : id] ?? 0;
  const pairs = /* @__PURE__ */ new Set();
  for (const [maj, min] of TRANSITIONS) pairs.add(maj * GROUP_COUNT + min);
  const allow = (a, b2) => {
    COMPAT[a * N + b2] = 1;
    COMPAT[b2 * N + a] = 1;
  };
  for (const a of GROUNDS)
    for (const b2 of GROUNDS) {
      const ga = group(a.id);
      const gb = group(b2.id);
      if (a.id === b2.id || pairs.has(ga * GROUP_COUNT + gb) || pairs.has(gb * GROUP_COUNT + ga)) allow(a.id, b2.id);
    }
  for (let a = 96; a <= 99; a++) for (let b2 = 96; b2 <= 99; b2++) allow(a, b2);
  allow(
    28,
    29
    /* COBBLEDROAD */
  );
  allow(
    99,
    48
    /* BEACH */
  );
  for (const a of GROUNDS) for (const b2 of ADJ[a.id]) if (!COMPAT[a.id * N + b2]) throw new Error(`ground edge ${a.id}-${b2} has no texture`);
}
const groundsCompatible = (a, b2) => a === b2 || COMPAT[(a & 255) * N + (b2 & 255)] === 1;
const ONE_WAY = new Uint8Array(N * N);
{
  const pairs = new Set(TRANSITIONS.map(([maj, min]) => maj * GROUP_COUNT + min));
  for (const a of GROUNDS)
    for (const b2 of GROUNDS) {
      const ga = GROUND_GROUP[a.id] ?? 0;
      const gb = GROUND_GROUP[b2.id] ?? 0;
      if (a.id !== b2.id && ga !== gb && pairs.has(ga * GROUP_COUNT + gb) !== pairs.has(gb * GROUP_COUNT + ga)) ONE_WAY[a.id * N + b2.id] = 1;
    }
}
const groundsMeet = (a, b2) => groundsCompatible(a, b2) && ONE_WAY[(a & 255) * N + (b2 & 255)] !== 1;
const landAtWater = (a, b2) => {
  const wa = isWater(a);
  const wb = isWater(b2);
  if (wa === wb) return false;
  const land = (wa ? b2 : a) & 255;
  return land !== 48 && !isRiver(land);
};
const paintCompatible = (a, b2, beach = false) => groundsMeet(a, b2) && !(beach && landAtWater(a, b2));
function projectGround(target, current, r, beach = false) {
  const d = groundDistance(target, current, beach);
  if (d === 255) return r === 0 ? target : current;
  if (d <= r) return current;
  return groundPath(target, current, beach)[r];
}
const eccentricity = (beach) => {
  const e = new Uint8Array(256);
  for (const a of GROUNDS) {
    let m = 0;
    for (const b2 of GROUNDS) m = Math.max(m, groundDistance(a.id, b2.id, beach));
    e[a.id] = m;
  }
  return e;
};
const ECC = eccentricity(false);
const ECC_BEACH = eccentricity(true);
function paintGround(layer, seeds, protect, opts = {}) {
  const beach = !!opts.beach;
  const N2 = layer.size;
  const changed = [];
  const ring = /* @__PURE__ */ new Map();
  const src = /* @__PURE__ */ new Map();
  let frontier = [];
  for (const [i, t] of seeds) {
    if (layer.get(i) !== t) {
      layer.set(i, t);
      changed.push(i);
    }
    ring.set(i, 0);
    src.set(i, t);
    frontier.push(i);
  }
  let r = 0;
  while (frontier.length) {
    r++;
    const next = [];
    for (const i of frontier) {
      const t = src.get(i);
      if (r > (beach ? ECC_BEACH : ECC)[t]) continue;
      const x = i % N2;
      const y = (i - x) / N2;
      for (const d of NEIGHBOURS) {
        const nx = x + d.x;
        const ny = y + d.y;
        if (nx < 0 || ny < 0 || nx >= N2 || ny >= N2) continue;
        const j = ny * N2 + nx;
        if (ring.has(j)) continue;
        ring.set(j, r);
        src.set(j, t);
        const cur = layer.get(j);
        const p = paintCompatible(t, cur, beach) ? cur : projectGround(t, cur, r, beach);
        if (p !== cur) {
          layer.set(j, p);
          changed.push(j);
        }
        next.push(j);
      }
    }
    frontier = next;
  }
  repair(layer, changed, (i) => seeds.has(i) || false, 4, beach);
  return changed;
}
function repair(layer, tiles, fixed, passes = 4, beach = false) {
  const ok = (a, b2) => paintCompatible(a, b2, beach);
  const N2 = layer.size;
  const fixedChanged = [];
  const known = GROUNDS.map((g2) => g2.id);
  let work = new Set(tiles);
  for (let pass = 0; pass < passes && work.size; pass++) {
    const nextWork = /* @__PURE__ */ new Set();
    for (const i of work) {
      const x = i % N2;
      const y = (i - x) / N2;
      const cur = layer.get(i);
      const nbs = [];
      let bad = false;
      for (const d of NEIGHBOURS) {
        const nx = x + d.x;
        const ny = y + d.y;
        if (nx < 0 || ny < 0 || nx >= N2 || ny >= N2) continue;
        const j = ny * N2 + nx;
        nbs.push(j);
        if (!ok(cur, layer.get(j))) bad = true;
      }
      if (!bad) continue;
      const candidates = fixed(i) ? [] : [i];
      for (const j of nbs) if (!fixed(j) && !ok(cur, layer.get(j))) candidates.push(j);
      for (const k of candidates) {
        const kx = k % N2;
        const ky = (k - kx) / N2;
        const around = [];
        for (const d of NEIGHBOURS) {
          const nx = kx + d.x;
          const ny = ky + d.y;
          if (nx >= 0 && ny >= 0 && nx < N2 && ny < N2) around.push(layer.get(ny * N2 + nx));
        }
        const kc = layer.get(k);
        let best = kc;
        let bestScore = -Infinity;
        for (const t of known) {
          let good = 0;
          for (const a of around) if (ok(t, a)) good++;
          const score = good * 100 - (isKnownGround(kc) ? groundDistance(t, kc, beach) : 0);
          if (score > bestScore) {
            bestScore = score;
            best = t;
          }
        }
        if (best !== kc) {
          layer.set(k, best);
          fixedChanged.push(k);
          nextWork.add(k);
          for (const d of NEIGHBOURS) {
            const nx = kx + d.x;
            const ny = ky + d.y;
            if (nx >= 0 && ny >= 0 && nx < N2 && ny < N2) nextWork.add(ny * N2 + nx);
          }
        }
        if (k === i) break;
      }
    }
    work = nextWork;
  }
  return fixedChanged;
}
function countGroundViolations(ground, N2, limit = Infinity) {
  let count = 0;
  const samples = [];
  const bad = (i) => {
    count++;
    if (samples.length < 50) samples.push(i);
  };
  for (let y = 0; y < N2; y++) {
    const row = y * N2;
    const last = y + 1 === N2;
    for (let x = 0; x < N2; x++) {
      const i = row + x;
      const a = ground[i];
      if (x + 1 < N2 && a !== ground[i + 1] && !groundsCompatible(a, ground[i + 1])) bad(i);
      if (!last) {
        if (a !== ground[i + N2] && !groundsCompatible(a, ground[i + N2])) bad(i);
        if (x + 1 < N2 && a !== ground[i + N2 + 1] && !groundsCompatible(a, ground[i + N2 + 1])) bad(i);
      }
      if (count >= limit) return { count, samples };
    }
  }
  return { count, samples };
}
new Set(TRANSITIONS.map(([maj, min]) => maj * GROUP_COUNT + min));
const o = (id, cat, de, en, r, extra = {}) => ({
  id,
  cat,
  de,
  en,
  r,
  ...extra
});
const tree = (id, de, en, cat = "tree") => o(id, cat, de, en, 1, { wood: cat === "tree" });
const OBJECTS = [
  tree(1, "Eiche", "Oak"),
  tree(2, "Buche", "Beech"),
  tree(3, "Esche", "Ash"),
  tree(4, "Linde", "Linden"),
  tree(5, "Birke", "Birch"),
  tree(6, "Silberpappel", "White poplar"),
  tree(7, "Kastanie", "Chestnut"),
  tree(8, "Ahorn", "Maple"),
  tree(9, "Tanne", "Fir"),
  tree(10, "Fichte", "Spruce"),
  tree(11, "Kokospalme", "Coconut palm"),
  tree(12, "Dattelpalme", "Date palm"),
  tree(13, "Walnuss", "Walnut"),
  tree(14, "Korkeiche", "Cork oak"),
  tree(15, "Pinie", "Pine"),
  tree(16, "Gemeine Pinie", "Common pine"),
  tree(17, "Großer Olivenbaum", "Large olive tree"),
  tree(18, "Kleiner Olivenbaum", "Small olive tree"),
  tree(19, "Tropische Dattelpalme 1", "Tropical date palm 1"),
  tree(20, "Tropische Dattelpalme 2", "Tropical date palm 2"),
  tree(21, "Dunkelblättrige Palme", "Dark-leaved palm"),
  tree(22, "Tropische Palme", "Tropical palm"),
  tree(23, "Dunkle Kastanie", "Dark chestnut", "darkTree"),
  tree(24, "Dunkle Eiche", "Dark oak", "darkTree"),
  tree(25, "Dunkler Ahorn", "Dark maple", "darkTree"),
  tree(26, "Dunkle Buche", "Dark beech", "darkTree"),
  tree(27, "Dunkle Walnuss", "Dark walnut", "darkTree"),
  tree(28, "Dunkle Korkeiche", "Dark cork oak", "darkTree"),
  tree(29, "Dunkle Tanne", "Dark fir", "darkTree"),
  tree(31, "Dunkler Dattelbaum", "Dark date palm", "darkTree"),
  o(41, "reef", "Zerklüftetes Riff (alt)", "Rugged reef (old)", 1, { water: true }),
  o(42, "special", "Verwildertes Trojanisches Pferd", "Overgrown Trojan horse", 3),
  o(43, "bush", "Ginsterbusch", "Gorse bush", 1),
  o(44, "bush", "Magnolie", "Magnolia", 1),
  o(45, "bush", "Haselnuss", "Hazelnut bush", 1),
  o(46, "bush", "Holunder", "Elderberry bush", 1),
  o(47, "bush", "Liguster", "Privet", 1),
  o(48, "bush", "Weißdorn", "Hawthorn bush", 1),
  o(49, "bush", "Preiselbeere", "Cranberry bush", 1),
  o(50, "desert", "Hoher Kaktus", "High cactus", 1),
  o(51, "plant", "Keltisches Kreuz", "Celtic cross", 1),
  o(52, "desert", "Kuhskelett", "Cow skeleton", 1),
  o(53, "desert", "Menschliches Skelett", "Human skeleton", 1),
  o(54, "desert", "Wagenwrack", "Wagon wreck", 2),
  o(55, "coast", "Schiffswrack", "Shipwreck", 2),
  ...[4, 7, 5, 8, 3, 9, 1, 10, 2, 6].map((s2, i) => o(56 + i, "stone", `Brauner Stein ${s2}/10`, `Brown stone ${s2}/10`, s2 > 6 ? 2 : 1)),
  ...[6, 2, 10, 5, 3, 4, 9, 7, 1, 8].map((s2, i) => o(66 + i, "stone", `Grauer Stein ${s2}/10`, `Grey stone ${s2}/10`, s2 > 6 ? 2 : 1)),
  o(76, "bush", "Nesseln", "Nettles", 0),
  o(77, "bush", "Helles Gras", "Bright grass", 0),
  o(78, "bush", "Dickblatt", "Pygmy weed", 0),
  o(79, "bush", "Löwenzahn", "Dandelion", 0),
  o(80, "bush", "Huflattich", "Coltsfoot", 0),
  o(81, "bush", "Minze", "Mint", 0),
  o(82, "bush", "Beifuß", "Mugwort", 0),
  o(83, "bush", "Hirschzunge", "Hart's tongue fern", 0),
  o(84, "bush", "Sauerampfer", "Sorrel", 0),
  o(85, "bush", "Distel", "Thistles", 0),
  o(87, "plant", "Brunnenruine", "Ruined well", 1),
  o(89, "plant", "Tümpel", "Pond", 2),
  o(90, "plant", "Ruine", "Ruins", 2),
  o(91, "plant", "Vogelscheuche", "Scarecrow", 1),
  o(92, "plant", "Pilzkreis", "Mushroom circle", 1),
  o(93, "darkStone", "Rötlicher Stein", "Reddish stone", 1),
  o(94, "darkStone", "Kleiner dunkler Fels", "Small dark rock", 1),
  o(95, "darkStone", "Rötlicher Fels", "Reddish rock", 1),
  o(96, "darkStone", "Großer rötlicher Fels", "Large reddish rock", 2),
  o(97, "darkStone", "Mittlerer rötlicher Fels", "Medium reddish rock", 1),
  o(98, "darkStone", "Kleiner rötlicher Fels", "Small reddish rock", 1),
  o(99, "darkStone", "Dunkle Felsen", "Dark rocks", 1),
  o(100, "darkStone", "Mittlerer dunkler Fels", "Medium dark rock", 1),
  o(101, "darkStone", "Großer dunkler Fels", "Large dark rock", 2),
  o(102, "darkStone", "Kleiner dunkler Stein", "Small dark stone", 1),
  o(103, "darkOther", "Dunkles Efeu", "Dark ivy", 0),
  o(104, "darkOther", "Böser Fliegenpilz", "Evil fly agaric", 0),
  o(105, "darkOther", "Böser Steinpilz", "Evil porcini", 0),
  o(106, "darkOther", "Böser Champignon", "Evil mushroom", 0),
  o(107, "reef", "Spitzes Riff", "Sharp reef", 1, { water: true }),
  o(108, "reef", "Breites Riff", "Wide reef", 1, { water: true }),
  o(109, "reef", "Zerklüftetes Riff", "Rugged reef", 1, { water: true }),
  o(110, "reef", "Kleines Riff", "Small reef", 1, { water: true }),
  o(111, "darkTree", "Dunkle Haselnuss", "Dark hazelnut bush", 1),
  o(112, "darkTree", "Dunkler Liguster", "Dark privet", 1),
  o(113, "darkTree", "Dunkle Magnolie", "Dark magnolia", 1),
  o(114, "darkTree", "Dunkle Preiselbeere", "Dark cranberry bush", 1),
  o(115, "special", "Morbus-Statuensockel", "Morbus' statue podium", 2),
  o(116, "column", "Säule 1", "Column 1", 1),
  o(117, "special", "Trojanisches Pferd im Bau", "Trojan horse (under construction)", 3),
  o(118, "special", "Trojanisches Pferd", "Trojan horse", 3),
  o(119, "special", "Portal", "Portal", 2),
  o(120, "desert", "Großer Kaktus", "Large cactus", 1),
  o(121, "desert", "Mittlerer Kaktus", "Medium cactus", 1),
  o(122, "desert", "Kleiner Kaktus", "Small cactus", 0),
  o(123, "special", "Planierstöcke", "Grading stakes", 0),
  ...Array.from({ length: 13 }, (_, i) => o(124 + i, "quarry", `Steine zum Bauen ${i + 1}/13`, `Building stones ${i + 1}/13`, i > 7 ? 2 : 1, { stone: i + 1 })),
  ...Array.from({ length: 13 }, (_, i) => o(137 + i, "darkQuarry", `Dunkle Steine zum Bauen ${i + 1}/13`, `Dark building stones ${i + 1}/13`, i > 7 ? 2 : 1, { stone: i + 1 })),
  o(150, "darkOther", "Dunkler Tümpel", "Dark pond", 2),
  o(151, "special", "Dunkler Schneemann", "Dark snowman", 1),
  o(152, "column", "Säule 2", "Column 2", 1),
  o(153, "column", "Säulenecke 1", "Column corner 1", 1),
  o(154, "column", "Säulenecke 2", "Column corner 2", 1),
  o(155, "column", "Säulenecke 3", "Column corner 3", 1),
  o(156, "column", "Säulenecke 4", "Column corner 4", 1),
  o(157, "column", "Umgefallene Säule", "Toppled column", 1),
  o(158, "column", "Halbe Säule", "Half column", 1),
  o(159, "column", "Halb zerfallene Säule", "Half-ruined column", 1),
  o(160, "bush", "Maulbeere", "Mulberries", 1),
  o(161, "plant", "Grab", "Grave", 1),
  o(162, "special", "Reifer Weinstock", "Ripe grapevine", 1),
  o(163, "coast", "Schilfgras", "Reeds", 0),
  o(164, "coast", "Moorbeere", "Moorberries", 0),
  o(165, "coast", "Pampasgras", "Pampas grass", 0),
  o(166, "coast", "Schilfrohr klein", "Small reeds", 0, { water: true }),
  o(167, "coast", "Schilfrohr mittel", "Medium reeds", 0, { water: true }),
  o(168, "coast", "Schilfrohr groß", "Large reeds", 0, { water: true }),
  o(169, "coast", "Muschel groß", "Big mussel", 0),
  o(170, "coast", "Muschel klein", "Small mussel", 0),
  o(171, "coast", "Rote Seerose", "Red waterlily", 0, { water: true }),
  o(172, "coast", "Weiße Seerose", "White waterlily", 0, { water: true }),
  o(173, "coast", "Gelbe Seerose", "Yellow waterlily", 0, { water: true }),
  o(174, "plant", "Trockene Zweige", "Dry branches", 0),
  o(175, "plant", "Trockener Zweig", "Dry branch", 0),
  o(176, "plant", "Trockener Ast", "Dry bough", 0),
  o(177, "plant", "Trockener Busch", "Dry bush", 0),
  o(178, "desert", "Zerfallener Wüstenbusch", "Rotten desert bush", 0),
  o(179, "desert", "Wüstenbusch", "Desert bush", 0),
  o(180, "desert", "Wüstenstrauch", "Desert shrub", 0),
  o(181, "plant", "Fliegenpilz", "Fly agaric", 0),
  o(182, "plant", "Steinpilz", "Porcini", 0),
  o(183, "plant", "Champignon", "Mushroom", 0),
  o(184, "plant", "Blumen weiß/lila", "White/purple flowers", 0),
  o(185, "plant", "Blumen weiß", "White flowers", 0),
  o(186, "plant", "Blumen lila", "Purple flowers", 0),
  o(187, "plant", "Blumen weiß/rosa", "White/pink flowers", 0),
  o(188, "plant", "Blumen rosa", "Pink flowers", 0),
  o(189, "plant", "Kleiner Rindenhaufen", "Small pile of bark", 0),
  o(190, "plant", "Mittlerer Rindenhaufen", "Medium pile of bark", 0),
  o(191, "plant", "Großer Rindenhaufen", "Large pile of bark", 1),
  o(192, "column", "Säulenreihe 1", "Column row 1", 2),
  o(193, "special", "Leeres Schild", "Empty sign", 0),
  ...["Kohle:Coal", "Gold:Gold", "Eisen:Iron", "Stein:Stone", "Schwefel:Sulfur"].flatMap((n, k) => {
    const [de, en] = n.split(":");
    return [1, 2, 3].map((a) => o(194 + k * 3 + a - 1, "special", `Schild ${de}vorkommen ${a}/3`, `Sign: ${en.toLowerCase()} deposit ${a}/3`, 0));
  }),
  o(209, "special", "Überreifes Getreidefeld", "Overripe grain field", 1),
  o(210, "special", "Reifes Getreidefeld", "Ripe grain field", 1),
  o(211, "special", "Agave", "Agave", 0),
  o(212, "special", "Pilz des Dunklen Volks (reif)", "Dark tribe mushroom (ripe)", 0),
  o(213, "special", "Pilz des Dunklen Volks (halbreif)", "Dark tribe mushroom (half-ripe)", 0),
  o(214, "special", "Pilz des Dunklen Volks (unreif)", "Dark tribe mushroom (unripe)", 0),
  o(215, "plant", "Schneemann", "Snowman", 1),
  o(216, "special", "In dunkles Land umwandeln (Effekt)", "Convert to dark land (effect)", 0),
  o(217, "special", "Bienenstock", "Beehive", 0),
  o(218, "column", "Säulenreihe 2", "Column row 2", 2),
  o(219, "column", "Säulenbogen 1", "Column arch 1", 2),
  o(220, "column", "Säulenbogen 2", "Column arch 2", 2),
  o(221, "plant", "Magisches Kraut", "Magic herb", 0),
  o(222, "bush", "Pfaffenhütchen", "Common spindle", 1),
  o(223, "special", "Burg (Kampagne)", "Castle (campaign)", 3),
  o(224, "special", "Turm mit Feuer (Kampagne)", "Tower with fire (campaign)", 3),
  o(225, "special", "Koloss von Rhodos (Kampagne)", "Colossus of Rhodes (campaign)", 3),
  o(226, "special", "Mosaikstatue", "Mosaic statue", 2),
  o(227, "special", "Mosaikstatue im Bau (Kampagne)", "Mosaic statue under construction (campaign)", 2),
  o(228, "special", "MA-MA-Hütte (Kampagne)", "MA MA hut (campaign)", 2),
  o(230, "special", "Tropischer Büschel", "Tropical bush", 0),
  o(231, "plant", "Grab mit Schädel", "Grave with skull", 1),
  o(232, "special", "P-Runen-Pyramide", "P-rune pyramid", 1),
  ...Array.from({ length: 10 }, (_, i) => o(233 + i, "darkStone", `Dunkler Stein ${i + 1}/10`, `Dark stone ${i + 1}/10`, i > 5 ? 2 : 1)),
  ...Array.from({ length: 10 }, (_, i) => o(243 + i, "darkStone", `Roter Stein ${i + 1}/10`, `Red stone ${i + 1}/10`, i > 5 ? 2 : 1)),
  o(253, "darkOther", "Dunkles Riff", "Dark reef", 1, { water: true }),
  o(254, "darkOther", "Dunkle Spuckpflanze", "Dark spit plant", 0),
  o(255, "special", "Sonnenblumen", "Sunflowers", 0)
];
const BY_ID = new Array(256);
for (const d of OBJECTS) BY_ID[d.id] = d;
const objectDef = (id) => BY_ID[id];
const range = (a, b2) => Array.from({ length: b2 - a + 1 }, (_, i) => a + i);
const GAME_DARK = [
  [1, 27],
  [2, 28],
  [3, 23],
  [4, 24],
  [5, 25],
  [6, 26],
  [7, 27],
  [8, 28],
  [9, 29],
  [10, 29],
  [11, 31],
  [12, 31],
  [13, 23],
  [14, 24],
  [43, 114],
  [44, 112],
  [45, 111],
  [46, 113],
  [47, 113],
  [48, 112],
  [49, 111],
  [160, 114],
  ...range(0, 19).map((k) => [56 + k, 233 + k]),
  ...range(0, 12).map((k) => [124 + k, 137 + k]),
  [89, 150],
  [215, 151]
];
const EDITOR_DARK = [
  [15, 29],
  [16, 29],
  [17, 28],
  [18, 28],
  [19, 31],
  [20, 31],
  [21, 31],
  [22, 31],
  [181, 104],
  [182, 105],
  [183, 106]
];
const GREEN_OF = /* @__PURE__ */ new Map();
for (const [g2, k] of [...GAME_DARK, ...EDITOR_DARK]) if (!GREEN_OF.has(k)) GREEN_OF.set(k, g2);
/* @__PURE__ */ new Set([...range(76, 85), 222, ...range(174, 177), ...range(184, 191), 221, 255, 50, 120, 121, 122, 211, 209, 210, 162, ...range(163, 168), 171, 172, 173, 230]);
[
  { key: "forest", de: "Laubwald", en: "Deciduous forest", objects: [1, 1, 2, 2, 3, 4, 5, 6, 7, 8, 13] },
  { key: "conifer", de: "Nadelwald", en: "Conifer forest", objects: [9, 9, 10, 10, 15, 16] },
  { key: "mixedForest", de: "Mischwald", en: "Mixed forest", objects: [1, 2, 3, 4, 5, 8, 9, 10, 13, 16] },
  { key: "south", de: "Südländischer Wald", en: "Southern forest", objects: [11, 12, 14, 14, 15, 17, 18] },
  { key: "stoneField", de: "Steinfeld", en: "Stone field", objects: range(56, 75) },
  { key: "quarry", de: "Steine zum Bauen", en: "Building stones", objects: range(124, 136) },
  { key: "desert", de: "Wüstenobjekte", en: "Desert objects", objects: [50, 120, 120, 121, 121, 122, 122, 178, 179, 179, 180, 180, 52, 53] },
  { key: "swamp", de: "Sumpfpflanzen", en: "Swamp vegetation", objects: [163, 163, 164, 165, 76, 83, 85, 174, 177] },
  { key: "bushes", de: "Büsche und Gräser", en: "Bushes and grasses", objects: [43, 44, 45, 46, 47, 48, 49, 160, 222, 77, 78, 79, 80, 81, 82, 84] },
  { key: "grass", de: "Gräser und Kräuter", en: "Grass objects", objects: range(76, 85) },
  { key: "flowers", de: "Blumen", en: "Flowers", objects: [184, 185, 186, 187, 188, 79] },
  { key: "mushrooms", de: "Pilze und Zweige", en: "Mushrooms and twigs", objects: [181, 182, 183, 174, 175, 176, 189, 190] },
  { key: "reeds", de: "Schilf und Seerosen", en: "Reeds and waterlilies", objects: [166, 167, 168, 166, 167, 171, 172, 173] },
  { key: "reefs", de: "Riffe", en: "Reefs", objects: [107, 108, 109, 110] },
  { key: "darkForest", de: "Dunkler Wald", en: "Dark forest", objects: [23, 24, 25, 26, 27, 28, 29, 31, 111, 112, 113, 114] },
  { key: "darkStones", de: "Steine für das dunkle Land", en: "Stones for the dark land", objects: [...range(233, 252), 93, 99, 100, 101] },
  { key: "darkPlants", de: "Pflanzen des dunklen Landes", en: "Dark land plants", objects: [103, 104, 105, 106, 254] }
];
const STONE_GROUNDS = /* @__PURE__ */ new Set([G.GRASS, G.GRASS_ROCK, G.GRASS_ISLE, G.GRASS_DESERT, G.DARKGRASS, G.DARKGRASS_GRASS, G.ROCK, G.ROCK_GRASS, G.DESERT, G.DESERT_GRASS]);
const QUARRY_GROUNDS = /* @__PURE__ */ new Set([G.GRASS, G.GRASS_ROCK, G.GRASS_ISLE, G.DARKGRASS, G.DARKGRASS_GRASS, G.ROCK, G.ROCK_GRASS]);
const TREE_GROUNDS = /* @__PURE__ */ new Set([G.GRASS, G.GRASS_ROCK, G.GRASS_ISLE, G.DARKGRASS, G.DARKGRASS_GRASS, G.ROCK_GRASS]);
const PALM_GROUNDS = /* @__PURE__ */ new Set([...TREE_GROUNDS, G.BEACH, G.GRASS_DESERT, G.DESERT, G.DESERT_GRASS]);
const PALMS = /* @__PURE__ */ new Set([11, 12, 19, 20, 21, 22]);
const DECOR_GROUNDS = /* @__PURE__ */ new Set([G.GRASS, G.GRASS_ROCK, G.GRASS_ISLE, G.DARKGRASS, G.DARKGRASS_GRASS, G.ROCK, G.ROCK_GRASS]);
const DESERT_GROUNDS = /* @__PURE__ */ new Set([G.DESERT, G.DESERT_GRASS, G.GRASS_DESERT]);
const DESERT_DECOR = /* @__PURE__ */ new Set([...range(174, 177), 254, 211, 42, 115, 117, 118, 119, ...range(223, 228)]);
const DARK_PALM = 31;
const SNOW_GROUNDS = /* @__PURE__ */ new Set([G.SNOW]);
const SNOWMEN = /* @__PURE__ */ new Set([215, 151]);
const MUSHROOM_CIRCLE = 92;
const SWAMP_GROUNDS = /* @__PURE__ */ new Set([G.SWAMP, G.SWAMP_GRASS, G.GRASS_SWAMP]);
const SHIPWRECK = 55;
const REEFS = /* @__PURE__ */ new Set([41, 107, 108, 109, 110, 253]);
const MUSSELS = /* @__PURE__ */ new Set([169, 170]);
const SHORE = 2;
const isCoastal = (id) => BY_ID[id]?.cat === "coast";
const isShoreGround = (g2) => isWater(g2) || isRiver(g2) || g2 === G.BEACH || g2 === G.SWAMP || g2 === G.SWAMP_GRASS;
function atShore(ground, N2, x, y) {
  for (let dy = -SHORE; dy <= SHORE; dy++) {
    const Y = y + dy;
    if (Y < 0 || Y >= N2) continue;
    for (let dx = -SHORE; dx <= SHORE; dx++) {
      const X = x + dx;
      if (X < 0 || X >= N2 || dx * dy < 0 && Math.abs(dx) + Math.abs(dy) > SHORE) continue;
      if (isShoreGround(ground[Y * N2 + X])) return true;
    }
  }
  return false;
}
function objectFitsGround(id, g2) {
  if (isRiver(g2)) return false;
  const def2 = objectDef(id);
  if (REEFS.has(id)) return isWater(g2);
  if (id === SHIPWRECK) return isWater(g2) || g2 === G.BEACH;
  if (def2?.cat === "coast") return g2 === G.BEACH || (isWater(g2) ? !MUSSELS.has(id) : DECOR_GROUNDS.has(g2));
  if (isWater(g2)) return false;
  if (SNOWMEN.has(id)) return SNOW_GROUNDS.has(g2);
  switch (def2?.cat) {
    case "quarry":
      return QUARRY_GROUNDS.has(g2);
    case "stone":
    case "darkStone":
    case "darkQuarry":
      return STONE_GROUNDS.has(g2);
    case "tree":
    case "bush":
      return (PALMS.has(id & 255) ? PALM_GROUNDS : TREE_GROUNDS).has(g2);
    case "darkTree":
      return TREE_GROUNDS.has(g2) || id === DARK_PALM && g2 === G.BEACH;
    case "desert":
      return DESERT_GROUNDS.has(g2);
    case "column":
      return DECOR_GROUNDS.has(g2) || DESERT_GROUNDS.has(g2);
    default:
      return DECOR_GROUNDS.has(g2) || DESERT_DECOR.has(id) && DESERT_GROUNDS.has(g2) || id === MUSHROOM_CIRCLE && SWAMP_GROUNDS.has(g2);
  }
}
function objectFitsAt(ground, N2, x, y, id) {
  const g2 = ground[y * N2 + x];
  if (!objectFitsGround(id, g2)) return false;
  return !isCoastal(id) || isShoreGround(g2) || atShore(ground, N2, x, y);
}
const carriesOre = (g2, underSnow = false) => g2 === G.ROCK || underSnow && (g2 === G.ROCK_SNOW || g2 === G.SNOW_ROCK || g2 === G.SNOW);
var Tribe = /* @__PURE__ */ ((Tribe2) => {
  Tribe2[Tribe2["Roman"] = 0] = "Roman";
  Tribe2[Tribe2["Viking"] = 1] = "Viking";
  Tribe2[Tribe2["Maya"] = 2] = "Maya";
  Tribe2[Tribe2["Dark"] = 3] = "Dark";
  Tribe2[Tribe2["Trojan"] = 4] = "Trojan";
  Tribe2[Tribe2["Free"] = 255] = "Free";
  return Tribe2;
})(Tribe || {});
const MASK_RVMT = 1 | 2 | 4 | 16;
const MASK_RMT = 1 | 4 | 16;
const MASK_ALL = 31;
const b = (id, group, de, en, tribes = MASK_RVMT, extra = {}) => ({
  id,
  group,
  de,
  en,
  tribes,
  ...extra
});
const ORNAMENTS = {
  // Roman, Mayan, Viking, Trojan
  64: [{ de: "Büste", en: "Bust" }, { de: "Blumenvase", en: "Flower vase" }, { de: "Runde Bank", en: "Round bench" }, { de: "Sonnenuhr", en: "Sundial" }],
  65: [{ de: "Denkmal", en: "Monument" }, { de: "Steinkopf", en: "Stone head" }, { de: "Wappen", en: "Coat of arms" }, { de: "Mosaik", en: "Mosaic" }],
  66: [{ de: "Standarte", en: "Standard" }, { de: "Kriegerstatue", en: "Warrior statue" }, { de: "Zwei Blumentöpfe", en: "Two flowerpots" }, { de: "Astrolabium", en: "Astrolabe" }],
  67: [{ de: "Obelisk", en: "Obelisk" }, { de: "Wächterstatue", en: "Guardian statue" }, { de: "Blumenkorb", en: "Flower basket" }, { de: "Säulen der Ahnen", en: "Pillars of our ancestors" }],
  68: [{ de: "Bank", en: "Bench" }, { de: "Vase", en: "Vase" }, { de: "Kleiner Garten", en: "Small garden" }, { de: "Vase", en: "Vase" }],
  69: [{ de: "Torbögen", en: "Archway" }, { de: "Obelisk", en: "Obelisk" }, { de: "Heiliger Holzschnitt", en: "Holy carving" }, { de: "Amphore", en: "Amphora" }],
  70: [{ de: "Blume/Pflanze", en: "Flower/plant" }, { de: "Denkmal", en: "Monument" }, { de: "Heiliger Stamm", en: "Holy trunk" }, { de: "Helena", en: "Helen" }],
  71: [{ de: "Grabstein", en: "Tombstone" }, { de: "Totempfahl", en: "Totem pole" }, { de: "Großer Krieger", en: "Great warrior" }, { de: "Epharistos", en: "Epharistos" }],
  72: [{ de: "Steintafel", en: "Stone plaque" }, { de: "Feuerschale", en: "Fire bowl" }, { de: "Großer Bauer", en: "Great farmer" }, { de: "Gedächtnismonument", en: "Monument of remembrance" }],
  73: [{ de: "Vase", en: "Vase" }, { de: "Grabstein", en: "Tombstone" }, { de: "Park des Friedens", en: "Park of peace" }, { de: "Triumphbogen", en: "Triumphal arch" }],
  74: [{ de: "Ritter", en: "Knight" }, { de: "Bodenplatte", en: "Ring of stone" }, { de: "Grabkammer", en: "Burial chamber" }, { de: "Wasserspiel", en: "Waterworks" }],
  75: [{ de: "Blume/Pflanze 2", en: "Flower/plant 2" }, { de: "Blumenvasen", en: "Flower vases" }, { de: "Brunnen", en: "Fountain" }, { de: "Olympisches Feuer", en: "Olympic fire" }]
};
const BUILDINGS = [
  b(46, "foundation", "Kleiner Wachturm", "Small guard tower", MASK_RVMT, { garrison: true, territory: 1 }),
  b(47, "foundation", "Großer Wachturm", "Large guard tower", MASK_RVMT, { garrison: true, territory: 2 }),
  b(48, "foundation", "Burg", "Castle", MASK_RVMT, { garrison: true, territory: 3 }),
  b(14, "heavy", "Steinmine", "Stone mine"),
  b(15, "heavy", "Eisenerzmine", "Iron mine"),
  b(16, "heavy", "Goldmine", "Gold mine"),
  b(17, "heavy", "Kohlenmine", "Coal mine"),
  b(18, "heavy", "Schwefelmine", "Sulfur mine"),
  b(19, "heavy", "Goldschmelze", "Gold smelting works"),
  b(20, "heavy", "Eisenschmelze", "Iron smelting works"),
  b(21, "heavy", "Werkzeugschmiede", "Toolsmith's works"),
  b(10, "food", "Bäckerei", "Bakery"),
  b(8, "food", "Metzgerei", "Slaughterhouse"),
  b(5, "food", "Wasserwerk", "Waterworker's hut"),
  b(6, "food", "Fischerhütte", "Fisherman's hut"),
  b(7, "food", "Jagdhütte", "Hunter's hut"),
  b(9, "food", "Mühle", "Mill"),
  b(11, "food", "Getreidefarm", "Grain farm"),
  b(12, "food", "Tierzucht", "Animal ranch", MASK_RVMT, {
    perTribe: {
      [Tribe.Roman]: { de: "Schafzucht", en: "Sheep ranch" },
      [Tribe.Viking]: { de: "Schweinezucht", en: "Pig ranch" },
      [Tribe.Maya]: { de: "Ziegenzucht", en: "Goat ranch" },
      [Tribe.Trojan]: { de: "Gänsezucht", en: "Goose farm" }
    }
  }),
  b(35, "alcohol", "Weingut", "Vineyard", 1),
  b(36, "alcohol", "Agavenfarm", "Agave farm", 4),
  b(37, "alcohol", "Tequiladestille", "Tequila maker's works", 4),
  b(38, "alcohol", "Imkerei", "Beekeeper's hut", 2),
  b(39, "alcohol", "Metbrauerei", "Mead maker's hut", 2),
  b(82, "alcohol", "Sonnenblumenfarm", "Sunflower farm", 16),
  b(81, "alcohol", "Ölpresse", "Oil press", 16),
  b(4, "workshop", "Steinmetzhütte", "Stonecutter's hut"),
  b(1, "workshop", "Holzfällerhütte", "Woodcutter's hut"),
  b(2, "workshop", "Försterhütte", "Forester's hut"),
  b(3, "workshop", "Sägewerk", "Sawmill"),
  b(25, "workshop", "Köhlerei", "Coal maker's hut", 2),
  b(49, "dark", "Pilzfarm", "Mushroom farm", 8),
  b(50, "dark", "Dunkler Tempel", "Dark temple", 8),
  b(51, "dark", "Festung", "Fortress", 8),
  b(80, "dark", "Manakoptermanufaktur", "Manacopter hall", 8),
  b(28, "military", "Munitionsmanufaktur", "Ammo maker's works", MASK_RMT),
  b(22, "military", "Waffenschmiede", "Weaponsmith's works"),
  b(45, "military", "Aussichtsturm", "Lookout tower"),
  b(24, "military", "Kaserne", "Barracks"),
  b(40, "military", "Kleines Wohnhaus", "Small residence"),
  b(41, "military", "Mittleres Wohnhaus", "Medium residence"),
  b(42, "military", "Großes Wohnhaus", "Large residence"),
  b(23, "special", "Fahrzeugmanufaktur", "Vehicle hall"),
  b(27, "special", "Lazarett", "Healer's quarters"),
  b(13, "special", "Eselzucht", "Donkey ranch"),
  b(58, "special", "Werft", "Shipyard"),
  b(52, "special", "Anlegestelle", "Harbor"),
  b(33, "special", "Marktplatz", "Marketplace"),
  b(43, "special", "Kleiner Tempel", "Small temple"),
  b(44, "special", "Großer Tempel", "Large temple"),
  b(34, "special", "Lagerplatz", "Storage area"),
  // never offered (the original hides them; harbour and shipyard turn by themselves or by the port direction)
  b(26, "hidden", "Trainingszentrum", "Training center"),
  b(30, "hidden", "Landschaftsgärtner", "Landscape maker"),
  // in no tribe's list of the game (buildingInfo.xml): the Maya make their ammunition in the ammo maker's works
  b(29, "hidden", "Schießpulvermacher", "Gunpowder maker", 0),
  // further orientations of harbor (52 = A) and shipyard (58 = A) that campaign maps use
  ...[53, 54, 55, 56, 57, 78, 79].map((id) => {
    const v = "ABCDEFGH"[id <= 57 ? id - 52 : id - 72];
    return b(id, "hidden", `Anlegestelle (Ausrichtung ${v})`, `Harbor (orientation ${v})`);
  }),
  ...[59, 60, 61, 62, 63, 76, 77].map((id) => {
    const v = "ABCDEFGH"[id <= 63 ? id - 58 : id - 70];
    return b(id, "hidden", `Werft (Ausrichtung ${v})`, `Shipyard (orientation ${v})`);
  }),
  ...Object.entries(ORNAMENTS).map(
    ([id, names]) => b(Number(id), "ornament", `Zierobjekt ${Number(id) - 63}`, `Ornament ${Number(id) - 63}`, MASK_RVMT, {
      perTribe: { [Tribe.Roman]: names[0], [Tribe.Maya]: names[1], [Tribe.Viking]: names[2], [Tribe.Trojan]: names[3] }
    })
  )
];
new Map(BUILDINGS.map((d) => [d.id, d]));
const s = (id, group, de, en, tribes = MASK_RVMT, level) => ({
  id,
  group,
  de,
  en,
  tribes,
  level
});
const ranks = [["Gefreiter", "private"], ["Sergeant", "sergeant"], ["Hauptmann", "captain"]];
const soldier = (id, de, en, tribes) => ranks.map(([rd, re], i) => s(id + i, "military", `${de} (${rd})`, `${en} (${re})`, tribes, i + 1));
const SETTLERS = [
  s(1, "craft", "Träger", "Carrier", MASK_ALL),
  s(2, "craft", "Planierer", "Digger"),
  s(3, "craft", "Bauarbeiter", "Builder"),
  s(4, "craft", "Holzfäller", "Woodcutter"),
  s(5, "craft", "Steinmetz", "Stonecutter"),
  s(6, "craft", "Förster", "Forester"),
  s(12, "craft", "Sägewerker", "Sawmill worker"),
  s(13, "craft", "Schmelzer", "Smelter"),
  s(14, "craft", "Minenarbeiter", "Miner"),
  s(15, "craft", "Schmied", "Smith"),
  s(19, "craft", "Werftarbeiter", "Shipyard worker"),
  s(20, "craft", "Heiler", "Healer"),
  s(21, "craft", "Köhler", "Coal maker", 2),
  s(22, "craft", "Munitionsmacher", "Ammo maker", MASK_RMT),
  s(23, "craft", "Wagenbauer", "Vehicle maker"),
  s(24, "alcohol", "Winzer", "Vintner", 1),
  s(25, "alcohol", "Imker", "Beekeeper", 2),
  s(26, "alcohol", "Metbrauer", "Mead maker", 2),
  s(27, "alcohol", "Agavenbauer", "Agave farmer", 4),
  s(28, "alcohol", "Tequilabrenner", "Tequila maker", 4),
  s(64, "alcohol", "Sonnenblumenbauer", "Sunflower farmer", 16),
  s(65, "alcohol", "Ölpresser", "Oil presser", 16),
  s(7, "food", "Bauer", "Farmer"),
  s(8, "food", "Tierzüchter", "Animal rancher"),
  s(9, "food", "Fischer", "Fisherman"),
  s(10, "food", "Wasserwerker", "Waterworker"),
  s(11, "food", "Jäger", "Hunter"),
  s(16, "food", "Müller", "Miller"),
  s(17, "food", "Bäcker", "Baker"),
  s(18, "food", "Metzger", "Butcher"),
  ...soldier(29, "Schwertkämpfer", "Swordsman", MASK_ALL),
  ...soldier(32, "Bogenschütze", "Bowman", MASK_ALL),
  ...soldier(35, "Sanitäter", "Medic", 1),
  ...soldier(38, "Axtkämpfer", "Axe warrior", 2),
  ...soldier(41, "Blasrohrschütze", "Blowgun warrior", 4),
  ...soldier(61, "Rucksackkatapultist", "Backpack catapultist", 16),
  s(44, "military", "Gruppenführer", "Squad leader", MASK_RVMT),
  s(46, "specialist", "Saboteur", "Saboteur"),
  s(45, "specialist", "Priester", "Priest"),
  s(47, "specialist", "Pionier", "Pioneer"),
  s(48, "specialist", "Dieb", "Thief"),
  s(49, "specialist", "Geologe", "Geologist"),
  s(50, "specialist", "Grüner Gärtner", "Green gardener"),
  s(60, "specialist", "Esel", "Donkey"),
  s(52, "dark", "Dunkler Gärtner", "Dark gardener", 8),
  s(54, "dark", "Schamane", "Shaman", 8),
  s(53, "dark", "Pilzbauer", "Mushroom farmer", 8)
];
new Map(SETTLERS.map((d) => [d.id, d]));
const g = (id, group, de, en, tribes) => ({ id, group, de, en, tribes });
const GOODS = [
  g(22, "building", "Baumstämme", "Logs"),
  g(7, "building", "Bretter", "Boards"),
  g(32, "building", "Steine", "Stones"),
  g(20, "raw", "Eisen", "Iron"),
  g(21, "raw", "Eisenerz", "Iron ore"),
  g(14, "raw", "Gold", "Gold"),
  g(15, "raw", "Golderz", "Gold ore"),
  g(10, "raw", "Kohle", "Coal"),
  g(33, "raw", "Schwefel", "Sulfur"),
  g(25, "tools", "Spitzhacke", "Pickaxe"),
  g(18, "tools", "Hammer", "Hammer"),
  g(31, "tools", "Schaufel", "Shovel"),
  g(4, "tools", "Axt", "Axe"),
  g(28, "tools", "Säge", "Saw"),
  g(29, "tools", "Sense", "Scythe"),
  g(27, "tools", "Angel", "Fishing rod"),
  g(16, "food", "Getreide", "Grain"),
  g(24, "food", "Fleisch", "Meat"),
  g(9, "food", "Brot", "Bread"),
  g(11, "food", "Fisch", "Fish"),
  g(12, "food", "Mehl", "Flour"),
  g(26, "food", "Schweine", "Pigs", 2),
  g(30, "food", "Schafe", "Sheep", 1),
  g(13, "food", "Ziegen", "Goats", 4),
  g(39, "food", "Gänse", "Geese", 16),
  g(36, "food", "Wasser", "Water"),
  g(1, "alcohol", "Agaven", "Agave", 4),
  g(35, "alcohol", "Tequila", "Tequila", 4),
  g(19, "alcohol", "Honig", "Honey", 2),
  g(23, "alcohol", "Met", "Mead", 2),
  g(37, "alcohol", "Wein", "Wine", 1),
  g(42, "alcohol", "Sonnenblumen", "Sunflowers", 16),
  g(41, "alcohol", "Sonnenblumenöl", "Sunflower oil", 16),
  g(2, "military", "Munition", "Ammunition", MASK_RMT),
  g(3, "military", "Rüstungen", "Armor"),
  g(5, "military", "Kriegsaxt", "Battleaxe", 2),
  g(6, "military", "Blasrohr", "Blowgun", 4),
  g(8, "military", "Bogen", "Bow"),
  g(17, "military", "Schießpulver", "Gunpowder", 4),
  g(34, "military", "Schwert", "Sword"),
  g(40, "military", "Explosivpfeile", "Exploding arrows", 16),
  g(38, "military", "Rucksackkatapulte", "Backpack catapults", 16)
];
new Map(GOODS.map((d) => [d.id, d]));
var Res = /* @__PURE__ */ ((Res2) => {
  Res2[Res2["Fish"] = 0] = "Fish";
  Res2[Res2["Coal"] = 1] = "Coal";
  Res2[Res2["Iron"] = 2] = "Iron";
  Res2[Res2["Gold"] = 3] = "Gold";
  Res2[Res2["Sulfur"] = 4] = "Sulfur";
  Res2[Res2["StoneOre"] = 5] = "StoneOre";
  return Res2;
})(Res || {});
const makeRes = (type, amount) => amount <= 0 ? 0 : (type & 15) << 4 | Math.min(15, amount);
const SETTLER_LUA = {
  1: "CARRIER",
  2: "DIGGER",
  3: "BUILDER",
  4: "WOODCUTTER",
  5: "STONECUTTER",
  6: "FORESTER",
  7: "FARMERGRAIN",
  8: "FARMERANIMALS",
  9: "FISHER",
  10: "WATERWORKER",
  11: "HUNTER",
  12: "SAWMILLWORKER",
  13: "SMELTER",
  14: "MINEWORKER",
  15: "SMITH",
  16: "MILLER",
  17: "BAKER",
  18: "BUTCHER",
  19: "SHIPYARDWORKER",
  20: "HEALER",
  21: "CHARCOALMAKER",
  22: "AMMOMAKER",
  23: "VEHICLEMAKER",
  24: "VINTNER",
  25: "BEEKEEPER",
  26: "MEADMAKER",
  27: "AGAVEFARMER",
  28: "TEQUILAMAKER",
  29: "SWORDSMAN_01",
  30: "SWORDSMAN_02",
  31: "SWORDSMAN_03",
  32: "BOWMAN_01",
  33: "BOWMAN_02",
  34: "BOWMAN_03",
  35: "MEDIC_01",
  36: "MEDIC_02",
  37: "MEDIC_03",
  38: "AXEWARRIOR_01",
  39: "AXEWARRIOR_02",
  40: "AXEWARRIOR_03",
  41: "BLOWGUNWARRIOR_01",
  42: "BLOWGUNWARRIOR_02",
  43: "BLOWGUNWARRIOR_03",
  44: "SQUADLEADER",
  45: "PRIEST",
  46: "SABOTEUR",
  47: "PIONEER",
  48: "THIEF",
  49: "GEOLOGIST",
  50: "GARDENER",
  51: "LANDSCAPER",
  52: "DARKGARDENER",
  53: "MUSHROOMFARMER",
  54: "SHAMAN",
  55: "SLAVED_SETTLER",
  56: "TEMPLE_SERVANT",
  60: "DONKEY",
  61: "BACKPACKCATAPULTIST_01",
  62: "BACKPACKCATAPULTIST_02",
  63: "BACKPACKCATAPULTIST_03",
  64: "SUNFLOWERFARMER",
  65: "SUNFLOWEROILMAKER",
  66: "MANACOPTERMASTER"
};
new Map(Object.entries(SETTLER_LUA).map(([id, n]) => [`SETTLER_${n}`, Number(id)]));
const TYPE_NAMES = [
  "NO_BUILDING",
  "WOODCUTTERHUT",
  "FORESTERHUT",
  "SAWMILL",
  "STONECUTTERHUT",
  "WATERWORKHUT",
  "FISHERHUT",
  "HUNTERHUT",
  "SLAUGHTERHOUSE",
  "MILL",
  "BAKERY",
  "GRAINFARM",
  "ANIMALRANCH",
  "DONKEYRANCH",
  "STONEMINE",
  "IRONMINE",
  "GOLDMINE",
  "COALMINE",
  "SULFURMINE",
  "SMELTGOLD",
  "SMELTIRON",
  "TOOLSMITH",
  "WEAPONSMITH",
  "VEHICLEHALL",
  "BARRACKS",
  "CHARCOALMAKER",
  "TRAININGCENTER",
  "HEALERHUT",
  "AMMOMAKERHUT",
  "GUNPOWDERMAKERHUT",
  "LANDSCAPEMAKERHUT",
  "SHIPYARD",
  "PORT",
  "MARKETPLACE",
  "STORAGEAREA",
  "VINYARD",
  "AGAVEFARMERHUT",
  "TEQUILAMAKERHUT",
  "BEEKEEPERHUT",
  "MEADMAKERHUT",
  "RESIDENCESMALL",
  "RESIDENCEMEDIUM",
  "RESIDENCEBIG",
  "SMALLTEMPLE",
  "BIGTEMPLE",
  "LOOKOUTTOWER",
  "GUARDTOWERSMALL",
  "GUARDTOWERBIG",
  "CASTLE",
  "MUSHROOMFARM",
  "DARKTEMPLE",
  "FORTRESS",
  "PORTA",
  "PORTB",
  "PORTC",
  "PORTD",
  "PORTE",
  "PORTF",
  "SHIPYARDA",
  "SHIPYARDB",
  "SHIPYARDC",
  "SHIPYARDD",
  "SHIPYARDE",
  "SHIPYARDF",
  "EYECATCHER01",
  "EYECATCHER02",
  "EYECATCHER03",
  "EYECATCHER04",
  "EYECATCHER05",
  "EYECATCHER06",
  "EYECATCHER07",
  "EYECATCHER08",
  "EYECATCHER09",
  "EYECATCHER10",
  "EYECATCHER11",
  "EYECATCHER12",
  "SHIPYARDG",
  "SHIPYARDH",
  "PORTG",
  "PORTH",
  "MANACOPTERHALL",
  "SUNFLOWEROILMAKERHUT",
  "SUNFLOWERFARMERHUT"
];
new Map(TYPE_NAMES.map((n, i) => [`BUILDING_${n}`, i]));
const SEA_BORDER = 9;
const treeDistance = (type) => {
  const d = groundDistance(G.WATER8, type);
  return d === 255 ? groundDistance(G.WATER8, G.GRASS) : d;
};
function minRing(type) {
  return type === G.WATER8 ? 0 : treeDistance(type) + 1;
}
Math.max(SEA_BORDER, ...GROUNDS.map((g2) => minRing(g2.id)));
const HITBOXES = [
  [1, 29, 1, 1],
  [31, 31, 1, 1],
  [41, 41, 2, 1],
  [42, 42, 3, 2],
  [50, 50, 1, 1],
  [51, 51, 2, 1],
  [54, 54, 2, 2],
  [56, 60, 1, 1],
  [61, 61, 2, 2],
  [62, 63, 1, 1],
  [65, 65, 1, 1],
  [66, 66, 2, 2],
  [67, 75, 1, 1],
  [87, 87, 2, 1],
  [89, 89, 3, 1],
  [90, 90, 3, 3],
  [91, 91, 1, 1],
  [92, 92, 2, 1],
  [93, 100, 1, 1],
  [101, 101, 2, 2],
  [102, 102, 1, 1],
  [104, 107, 1, 1],
  [109, 109, 1, 1],
  [115, 116, 1, 1],
  [117, 117, 6, 2],
  [118, 118, 5, 2],
  [119, 119, 5, 1],
  [120, 122, 1, 1],
  [124, 149, 2, 1],
  [150, 150, 3, 1],
  [151, 152, 1, 1],
  [153, 156, 2, 1],
  [157, 157, 3, 2],
  [158, 158, 1, 1],
  [159, 159, 2, 1],
  [161, 161, 1, 1],
  [192, 192, 2, 1],
  [212, 215, 1, 1],
  [216, 216, 0, 1],
  [217, 217, 1, 1],
  [218, 220, 2, 1],
  [223, 223, 8, 2],
  [224, 225, 5, 1],
  [226, 226, 2, 1],
  [227, 227, 4, 1],
  [228, 228, 3, 1],
  [231, 237, 1, 1],
  [238, 238, 2, 2],
  [239, 240, 1, 1],
  [243, 243, 2, 2],
  [244, 252, 1, 1],
  [253, 253, 2, 1]
];
const BLOCKING = new Uint8Array(256);
const AREA = new Uint8Array(256);
const REACH = new Uint8Array(256).fill(1);
for (const [a, b2, bl, bu] of HITBOXES)
  for (let id = a; id <= b2; id++) {
    BLOCKING[id] = bl;
    AREA[id] = bl + bu;
    REACH[id] = Math.max(1, bl + bu);
  }
const MAX_OBJECT_REACH = 10;
const objectReach = (id) => REACH[id & 255];
const hexd = (dx, dy) => dx * dy >= 0 ? Math.max(Math.abs(dx), Math.abs(dy)) : Math.abs(dx) + Math.abs(dy);
function objectHasRoom(object, size, x, y, id, widest = MAX_OBJECT_REACH) {
  const r = REACH[id & 255];
  const R2 = r + widest - 2;
  for (let dy = -R2; dy <= R2; dy++) {
    const Y = y + dy;
    if (Y < 0 || Y >= size) continue;
    for (let dx = -R2; dx <= R2; dx++) {
      const X = x + dx;
      if (X < 0 || X >= size || dx === 0 && dy === 0) continue;
      const o2 = object[Y * size + X];
      if (o2 && hexd(dx, dy) < r + REACH[o2] - 1) return false;
    }
  }
  return true;
}
function crowdedNodes(object, N2, group = (i) => i) {
  const list = [];
  for (let i = 0; i < N2 * N2; i++) if (object[i]) list.push(i);
  const key = /* @__PURE__ */ new Map();
  for (const i of list) key.set(i, group(i));
  list.sort((a, b2) => REACH[object[b2]] - REACH[object[a]] || key.get(a) - key.get(b2) || a - b2);
  const kept = new Uint8Array(N2 * N2);
  let widest = 0;
  const fits = (i, r) => {
    const R2 = r + widest - 2;
    const x = i % N2;
    const y = (i - x) / N2;
    for (let dy = -R2; dy <= R2; dy++) {
      const Y = y + dy;
      if (Y < 0 || Y >= N2) continue;
      for (let dx = -R2; dx <= R2; dx++) {
        const X = x + dx;
        if (X < 0 || X >= N2) continue;
        const k = kept[Y * N2 + X];
        if (k && hexd(dx, dy) < r + k - 1) return false;
      }
    }
    return true;
  };
  const out = [];
  for (let s2 = 0; s2 < list.length; ) {
    let e = s2 + 1;
    while (e < list.length && key.get(list[e]) === key.get(list[s2])) e++;
    let ok = true;
    for (let k = s2; k < e && ok; k++) {
      const i = list[k];
      const r = REACH[object[i]];
      if (fits(i, r)) {
        kept[i] = r;
        widest = Math.max(widest, r);
      } else ok = false;
    }
    if (!ok)
      for (let k = s2; k < e; k++) {
        kept[list[k]] = 0;
        out.push(list[k]);
      }
    s2 = e;
  }
  return out.sort((a, b2) => a - b2);
}
const HEADER_KEY = "01234567890123456789";
function makeKeystream(len) {
  const MASK_A = 2147483746, MASK_B = 1073741856, MASK_C = 268435458;
  const ROT0_A = 2147483647, ROT0_B = 1073741823, ROT0_C = 268435455;
  const ROT1_A = 2147483648, ROT1_B = 3221225472, ROT1_C = 4026531840;
  const k = [...HEADER_KEY].map((c2) => c2.charCodeAt(0));
  let a = 324508639, b2 = 610839776, c = 4256789809;
  for (let i = 0; i < 4; i++) {
    const s2 = (v) => (v > 127 ? v - 256 : v) >>> 0;
    a = (a << 8 | s2(k[i])) >>> 0;
    b2 = (b2 << 8 | s2(k[i + 4])) >>> 0;
    c = (c << 8 | s2(k[i + 8])) >>> 0;
  }
  if (!a) a = 324508639;
  if (!b2) b2 = 610839776;
  if (!c) c = 4256789809;
  const out = new Uint8Array(len);
  for (let n = 0; n < len; n++) {
    let outB = b2 & 1, outC = c & 1, crypt = 0;
    for (let i = 0; i < 8; i++) {
      if (a & 1) {
        a = ((a ^ MASK_A) >>> 1 | ROT1_A) >>> 0;
        if (b2 & 1) {
          b2 = ((b2 ^ MASK_B) >>> 1 | ROT1_B) >>> 0;
          outB = 1;
        } else {
          b2 = (b2 >>> 1 & ROT0_B) >>> 0;
          outB = 0;
        }
      } else {
        a = (a >>> 1 & ROT0_A) >>> 0;
        if (c & 1) {
          c = ((c ^ MASK_C) >>> 1 | ROT1_C) >>> 0;
          outC = 1;
        } else {
          c = (c >>> 1 & ROT0_C) >>> 0;
          outC = 0;
        }
      }
      crypt = (crypt << 1 | outB ^ outC) & 255;
    }
    out[n] = crypt;
  }
  return out;
}
makeKeystream(24);
(() => {
  const t = new Uint16Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 40961 : c >>> 1;
    t[i] = c;
  }
  return t;
})();
const HIGH = [
  8364,
  129,
  8218,
  402,
  8222,
  8230,
  8224,
  8225,
  710,
  8240,
  352,
  8249,
  338,
  141,
  381,
  143,
  144,
  8216,
  8217,
  8220,
  8221,
  8226,
  8211,
  8212,
  732,
  8482,
  353,
  8250,
  339,
  157,
  382,
  376
];
const REVERSE = /* @__PURE__ */ new Map();
HIGH.forEach((cp, i) => REVERSE.set(cp, 128 + i));
Uint16Array.from([
  333,
  300,
  267,
  234,
  168,
  135,
  102,
  69,
  //   0..  7
  12614,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  //   8.. 15
  384,
  1313,
  3464,
  0,
  6432,
  3360,
  0,
  2308,
  //  16.. 23
  4386,
  7555,
  0,
  0,
  11594,
  8423,
  0,
  0,
  //  24.. 31
  4227,
  2274,
  0,
  7431,
  0,
  0,
  0,
  0,
  //  32.. 39
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  //  40.. 47
  12614,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  //  48.. 55
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  //  56.. 63
  12544,
  9472,
  0,
  0,
  0,
  0,
  0,
  0,
  //  64.. 71
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  //  72.. 79
  7168,
  4288,
  0,
  0,
  0,
  0,
  0,
  0,
  //  80.. 87
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  //  88.. 95
  6412,
  6444,
  7436,
  6348,
  0,
  0,
  0,
  0,
  //  96..103
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 104..111
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 112..119
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 120..127
  10603,
  9513,
  0,
  0,
  0,
  0,
  0,
  0,
  // 128..135
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 136..143
  4198,
  3238,
  0,
  0,
  0,
  0,
  0,
  0,
  // 144..151
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 152..159
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 160..167
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 168..175
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 176..183
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 184..191
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 192..199
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 200..207
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 208..215
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 216..223
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 224..231
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 232..239
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  // 240..247
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0
  // 248..255
]);
const f32 = new Float32Array(1);
new Uint32Array(f32.buffer);
const MIN_MAP_SIZE = 256;
const MAX_MAP_SIZE = 1024;
const MAP_SIZE_STEP = 64;
Array.from({ length: (MAX_MAP_SIZE - MIN_MAP_SIZE) / MAP_SIZE_STEP + 1 }, (_, i) => MIN_MAP_SIZE + i * MAP_SIZE_STEP);
const MAX_HEIGHT = 225;
var SlotType = /* @__PURE__ */ ((SlotType2) => {
  SlotType2[SlotType2["Open"] = 0] = "Open";
  SlotType2[SlotType2["Human"] = 1] = "Human";
  SlotType2[SlotType2["Computer"] = 2] = "Computer";
  return SlotType2;
})(SlotType || {});
(() => {
  const t = new Uint8Array(256 * 3);
  for (let id = 0; id < 256; id++) {
    const c = groundDef(id)?.color ?? "#ff00ff";
    t[id * 3] = parseInt(c.slice(1, 3), 16);
    t[id * 3 + 1] = parseInt(c.slice(3, 5), 16);
    t[id * 3 + 2] = parseInt(c.slice(5, 7), 16);
  }
  return t;
})();
const LIGHT_SPAN = 14;
const SPANS = [
  { x: 0, y: 2 },
  { x: 0, y: -2 },
  { x: 2, y: 2 },
  { x: -2, y: -2 }
];
function lightSpans(copies) {
  if (copies.length < 2) return SPANS;
  const out = [...SPANS];
  for (const c of copies) {
    const o2 = c.apply({ x: 0, y: 0 });
    for (const s2 of SPANS) {
      const p = c.apply(s2);
      const d = { x: p.x - o2.x, y: p.y - o2.y };
      if (d.x % 2 || d.y % 2 || distance({ x: 0, y: 0 }, d) !== 2 || out.some((q) => q.x === d.x && q.y === d.y)) continue;
      out.push(d);
    }
  }
  return out;
}
function hashSeed(s2) {
  let h = 2166136261;
  for (let i = 0; i < s2.length; i++) {
    h ^= s2.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
class Rng {
  a;
  b;
  c;
  d;
  constructor(seed) {
    this.a = 2654435769;
    this.b = 608135816;
    this.c = 3084996962;
    this.d = seed >>> 0;
    for (let i = 0; i < 15; i++) this.next();
  }
  /** uint32 */
  nextU32() {
    const t = (this.a + this.b | 0) + this.d | 0;
    this.d = this.d + 1 | 0;
    this.a = this.b ^ this.b >>> 9;
    this.b = this.c + (this.c << 3) | 0;
    this.c = this.c << 21 | this.c >>> 11;
    this.c = this.c + t | 0;
    return t >>> 0;
  }
  /** [0, 1) */
  next() {
    return this.nextU32() / 4294967296;
  }
  range(min, max) {
    return min + (max - min) * this.next();
  }
  int(min, maxInclusive) {
    return min + Math.floor(this.next() * (maxInclusive - min + 1));
  }
  chance(p) {
    return this.next() < p;
  }
  pick(arr) {
    return arr[Math.floor(this.next() * arr.length)];
  }
  /** picks by weight */
  weighted(items) {
    let total = 0;
    for (const i of items) total += Math.max(0, i.weight);
    let r = this.next() * total;
    for (const i of items) {
      r -= Math.max(0, i.weight);
      if (r < 0) return i.item;
    }
    return items[items.length - 1].item;
  }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  fork(salt) {
    return new Rng((this.nextU32() ^ hashSeed(salt)) >>> 0);
  }
}
const GRAD2 = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.7071, 0.7071],
  [-0.7071, 0.7071],
  [0.7071, -0.7071],
  [-0.7071, -0.7071]
];
class Simplex {
  perm = new Uint8Array(512);
  constructor(seed) {
    const rng = new Rng(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      const t = p[i];
      p[i] = p[j];
      p[j] = t;
    }
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
  }
  noise(xin, yin) {
    const F2 = 0.5 * (Math.sqrt(3) - 1);
    const G2 = (3 - Math.sqrt(3)) / 6;
    const s2 = (xin + yin) * F2;
    const i = Math.floor(xin + s2);
    const j = Math.floor(yin + s2);
    const t = (i + j) * G2;
    const x0 = xin - (i - t);
    const y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0;
    const j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2;
    const y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2;
    const y2 = y0 - 1 + 2 * G2;
    const ii = i & 255;
    const jj = j & 255;
    const perm = this.perm;
    let n = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 > 0) {
      const g2 = GRAD2[perm[ii + perm[jj]] % 12];
      t0 *= t0;
      n += t0 * t0 * (g2[0] * x0 + g2[1] * y0);
    }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 > 0) {
      const g2 = GRAD2[perm[ii + i1 + perm[jj + j1]] % 12];
      t1 *= t1;
      n += t1 * t1 * (g2[0] * x1 + g2[1] * y1);
    }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 > 0) {
      const g2 = GRAD2[perm[ii + 1 + perm[jj + 1]] % 12];
      t2 *= t2;
      n += t2 * t2 * (g2[0] * x2 + g2[1] * y2);
    }
    return 70 * n;
  }
  /** fractal Brownian motion, roughly [-1, 1] */
  fbm(x, y, octaves, lacunarity = 2, gain = 0.5) {
    let amp = 1;
    let freq = 1;
    let sum = 0;
    let norm = 0;
    for (let o2 = 0; o2 < octaves; o2++) {
      sum += amp * this.noise(x * freq, y * freq);
      norm += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return sum / norm;
  }
  /** ridged multifractal in [0, 1]: sharp ridges, good for mountain chains */
  ridged(x, y, octaves, lacunarity = 2, gain = 0.5) {
    let amp = 0.5;
    let freq = 1;
    let sum = 0;
    let norm = 0;
    let weight = 1;
    for (let o2 = 0; o2 < octaves; o2++) {
      let v = 1 - Math.abs(this.noise(x * freq, y * freq));
      v *= v * weight;
      weight = Math.min(1, Math.max(0, v * 2));
      sum += v * amp;
      norm += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return sum / norm;
  }
}
function smoothstep(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
class SymmetricSampler {
  constructor(mode, size, kappa = 10, refAngleDeg = 17) {
    this.mode = mode;
    this.kappa = kappa;
    const ts = symmetryTransforms(mode, size - 1, size - 1);
    this.inverses = ts.map((t) => t.inverse());
    const c = toScreen({ x: (size - 1) / 2, y: (size - 1) / 2 });
    this.cx = c.x;
    this.cy = c.y * 0.8660254;
    this.refAngle = refAngleDeg * Math.PI / 180;
  }
  inverses;
  cx;
  cy;
  refAngle;
  get copies() {
    return this.inverses.length;
  }
  /** The preimages of a tile (including itself). */
  preimages(p) {
    return this.inverses.map((t) => t.apply(p));
  }
  sample(p, f) {
    if (this.inverses.length === 1) return f(p.x, p.y);
    let sum = 0;
    let wsum = 0;
    const ws = [];
    let maxLog = -Infinity;
    const pts = this.preimages(p).sort((a, b2) => a.y - b2.y || a.x - b2.x);
    for (const q of pts) {
      const s2 = toScreen(q);
      const a = Math.atan2(s2.y * 0.8660254 - this.cy, s2.x - this.cx);
      const l = this.kappa * Math.cos(a - this.refAngle);
      ws.push(l);
      if (l > maxLog) maxLog = l;
    }
    for (let i = 0; i < pts.length; i++) {
      const w = Math.exp(ws[i] - maxLog);
      sum += w * f(pts[i].x, pts[i].y);
      wsum += w;
    }
    return sum / wsum;
  }
  /** Images of a tile under the group (where its copies go), for placing objects symmetrically. */
  images(p) {
    return this.inverses.map((t) => t.inverse().apply(p));
  }
  /** True if the tile is the representative of its orbit (to generate each orbit once). */
  isRepresentative(p) {
    let best = p;
    for (const q of this.images(p)) if (q.y < best.y || q.y === best.y && q.x < best.x) best = q;
    return best.x === p.x && best.y === p.y;
  }
}
var T = /* @__PURE__ */ ((T2) => {
  T2[T2["DeepWater"] = 0] = "DeepWater";
  T2[T2["Water"] = 1] = "Water";
  T2[T2["ShallowWater"] = 2] = "ShallowWater";
  T2[T2["Beach"] = 3] = "Beach";
  T2[T2["Grass"] = 4] = "Grass";
  T2[T2["GrassDark"] = 5] = "GrassDark";
  T2[T2["Meadow"] = 6] = "Meadow";
  T2[T2["Steppe"] = 7] = "Steppe";
  T2[T2["Desert"] = 8] = "Desert";
  T2[T2["Swamp"] = 9] = "Swamp";
  T2[T2["Mud"] = 10] = "Mud";
  T2[T2["MountainFoot"] = 11] = "MountainFoot";
  T2[T2["Mountain"] = 12] = "Mountain";
  T2[T2["Snow"] = 13] = "Snow";
  T2[T2["River"] = 14] = "River";
  return T2;
})(T || {});
var O = /* @__PURE__ */ ((O2) => {
  O2[O2["None"] = 0] = "None";
  O2[O2["TreeLeaf"] = 1] = "TreeLeaf";
  O2[O2["TreeConifer"] = 2] = "TreeConifer";
  O2[O2["TreePalm"] = 3] = "TreePalm";
  O2[O2["TreeSwamp"] = 4] = "TreeSwamp";
  O2[O2["TreeDry"] = 5] = "TreeDry";
  O2[O2["StoneBig"] = 6] = "StoneBig";
  O2[O2["StoneSmall"] = 7] = "StoneSmall";
  O2[O2["Bush"] = 8] = "Bush";
  O2[O2["Flowers"] = 9] = "Flowers";
  O2[O2["Mushroom"] = 10] = "Mushroom";
  O2[O2["Reed"] = 11] = "Reed";
  O2[O2["Cactus"] = 12] = "Cactus";
  O2[O2["Rock"] = 13] = "Rock";
  return O2;
})(O || {});
var R = /* @__PURE__ */ ((R2) => {
  R2[R2["None"] = 0] = "None";
  R2[R2["Coal"] = 1] = "Coal";
  R2[R2["Iron"] = 2] = "Iron";
  R2[R2["Gold"] = 3] = "Gold";
  R2[R2["Sulfur"] = 4] = "Sulfur";
  R2[R2["Stone"] = 5] = "Stone";
  R2[R2["Gems"] = 6] = "Gems";
  R2[R2["Fish"] = 7] = "Fish";
  return R2;
})(R || {});
const QUICK_WATER = 0;
const QUICK_LAND = 1;
const QUICK_MOUNTAIN = 2;
const QUICK_COAST = 3;
function generateQuick(params, sketch, q = 160) {
  return run(params, () => void 0, sketch, q);
}
function generate(params, progress = () => void 0, sketch) {
  return run(params, progress, sketch, 0);
}
function run(params, progress, sketch, quick) {
  const N2 = params.size;
  const NN = N2 * N2;
  const log = [];
  const rng = new Rng(hashSeed(params.seed));
  const sym = new SymmetricSampler(params.symmetry, N2);
  const centre = { x: (N2 - 1) / 2, y: (N2 - 1) / 2 };
  const featureScale = 0.6 + params.scale * 1.4;
  const freq = 1 / (N2 * 0.22 * featureScale);
  const noiseH = new Simplex(rng.nextU32());
  const noiseW = new Simplex(rng.nextU32());
  const noiseM = new Simplex(rng.nextU32());
  const noiseB1 = new Simplex(rng.nextU32());
  const noiseB2 = new Simplex(rng.nextU32());
  const noiseF = new Simplex(rng.nextU32());
  const noiseR = new Simplex(rng.nextU32());
  const noiseD = new Simplex(rng.nextU32());
  const orbitSalt = rng.nextU32();
  const idx = (x, y) => y * N2 + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < N2 && y < N2;
  const sp = (x, y) => {
    const s2 = toScreen({ x, y });
    return { x: s2.x, y: s2.y * 0.8660254 };
  };
  const sc = sp(centre.x, centre.y);
  const screenDist = (ax, ay, bx, by) => {
    const a = sp(ax, ay);
    const b3 = sp(bx, by);
    return Math.hypot(a.x - b3.x, a.y - b3.y);
  };
  const orbitRand = (x, y, salt) => {
    let best = { x, y };
    for (const q of sym.images({ x, y })) if (q.y < best.y || q.y === best.y && q.x < best.x) best = q;
    let h = (Math.imul(best.x + 40503, 2246822507) ^ Math.imul(best.y + 32586, 3266489909) ^ salt ^ orbitSalt) >>> 0;
    h = Math.imul(h ^ h >>> 16, 73244475) >>> 0;
    h = Math.imul(h ^ h >>> 16, 73244475) >>> 0;
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  };
  const field = (f) => {
    const out = new Float32Array(NN);
    for (let y = 0; y < N2; y++) for (let x = 0; x < N2; x++) out[idx(x, y)] = sym.sample({ x, y }, f);
    return out;
  };
  const edgeDist = (x, y) => Math.min(x, y, N2 - 1 - x, N2 - 1 - y);
  const quickSketch = (q) => {
    const at = (i) => Math.min(N2 - 1, Math.floor((i + 0.5) * N2 / q));
    const lv = new Float32Array(q * q);
    const mv = new Float32Array(q * q);
    for (let qy = 0; qy < q; qy++)
      for (let qx = 0; qx < q; qx++) {
        const x = at(qx);
        const y = at(qy);
        let h = sym.sample({ x, y }, landAt);
        const e = edgeDist(x, y);
        if (e < params.border + 8) h -= (1 - smoothstep(params.border, params.border + 8, e)) * 1.5;
        if (sketch) {
          const k = sketch[y * N2 + x];
          if (k === 0) h = Math.min(h, -0.3);
          else if (k === 1 || k === 2) h = Math.max(h, 0.3);
        }
        lv[qy * q + qx] = h;
        mv[qy * q + qx] = sym.sample({ x, y }, mountainAt);
      }
    const level = quantile(lv, 1 - landRatio);
    const kind = new Uint8Array(q * q);
    for (let i = 0; i < q * q; i++) kind[i] = lv[i] > level ? QUICK_LAND : QUICK_WATER;
    const wet = (qx, qy) => qx >= 0 && qy >= 0 && qx < q && qy < q && kind[qy * q + qx] === QUICK_WATER;
    const out = kind.slice();
    for (let qy = 0; qy < q; qy++)
      for (let qx = 0; qx < q; qx++) {
        const i = qy * q + qx;
        if (kind[i] !== QUICK_LAND) continue;
        if (wet(qx - 1, qy) || wet(qx + 1, qy) || wet(qx, qy - 1) || wet(qx, qy + 1) || wet(qx - 1, qy - 1) || wet(qx + 1, qy + 1)) out[i] = QUICK_COAST;
        else if (mv[i] > mountainThreshold) out[i] = QUICK_MOUNTAIN;
      }
    return { q, kind: out, starts };
  };
  progress("starts", 0.02);
  const starts = placeStarts(params, sym, rng, N2);
  log.push(`start positions: ${starts.map((s2) => `(${s2.x},${s2.y})`).join(" ")}`);
  progress("land", 0.08);
  const warp = (x, y) => {
    const s2 = sp(x, y);
    const wx = noiseW.fbm(s2.x * freq * 0.7, s2.y * freq * 0.7, 3) * 0.6;
    const wy = noiseW.fbm(s2.x * freq * 0.7 + 31.7, s2.y * freq * 0.7 - 11.3, 3) * 0.6;
    return { x: s2.x * freq + wx, y: s2.y * freq + wy };
  };
  const maxR = Math.hypot(sp(0, 0).x - sc.x, sp(0, 0).y - sc.y);
  const landAt = (x, y) => {
    const w = warp(x, y);
    let h = noiseH.fbm(w.x, w.y, 5) * 0.55;
    const s2 = sp(x, y);
    const r = Math.hypot(s2.x - sc.x, s2.y - sc.y) / (maxR * 0.75);
    switch (params.layout) {
      case "continent":
        h += 0.45 - r * r * 0.9;
        break;
      case "islands": {
        let best = -1;
        for (const st of starts) best = Math.max(best, 0.55 - screenDist(x, y, st.x, st.y) / (N2 * 0.16));
        h = Math.max(h * 0.8 - 0.25, best + h * 0.35) + 0.05 - r * 0.15;
        break;
      }
      case "lakes":
        h += 0.38 - r * 0.25;
        break;
      case "rivers": {
        const rv = 1 - Math.abs(noiseD.fbm(w.x * 0.8, w.y * 0.8, 4));
        h = 0.35 + h * 0.4 - smoothstep(0.9, 0.985, rv) * 1.2 - r * 0.2;
        break;
      }
      case "land":
        h = 0.6 + h * 0.4;
        break;
      case "coast": {
        const a = Math.atan2(s2.y - sc.y, s2.x - sc.x);
        h += 0.2 + 0.35 * Math.cos(a - 0.3) * Math.min(1, r * 1.4);
        break;
      }
    }
    for (const st of starts) {
      const d = screenDist(x, y, st.x, st.y);
      h += 0.6 * (1 - smoothstep(params.startRadius * 0.8, params.startRadius * 2.2, d));
    }
    return h;
  };
  const mfreq = freq * 1.6;
  const mountainAt = (x, y) => {
    const w = warp(x, y);
    let m = noiseM.ridged(w.x * mfreq / freq, w.y * mfreq / freq, 5);
    for (const st of starts) {
      const d = screenDist(x, y, st.x, st.y);
      m -= 0.8 * (1 - smoothstep(params.startRadius + 2, params.startRadius + 10, d));
    }
    return m;
  };
  const mountainThreshold = 1 - params.mountains * 0.42 - 0.1;
  const landRatio = params.layout === "land" ? Math.max(params.landRatio, 0.92) : params.landRatio;
  if (quick > 0) return quickSketch(quick);
  const land = field(landAt);
  for (let y = 0; y < N2; y++)
    for (let x = 0; x < N2; x++) {
      const e = edgeDist(x, y);
      if (e < params.border + 8) land[idx(x, y)] -= (1 - smoothstep(params.border, params.border + 8, e)) * 1.5;
    }
  if (sketch) {
    for (let i = 0; i < NN; i++) {
      if (sketch[i] === 0) land[i] = Math.min(land[i], -0.3);
      else if (sketch[i] === 1 || sketch[i] === 2) land[i] = Math.max(land[i], 0.3);
    }
  }
  const waterLevel = quantile(land, 1 - landRatio);
  const isLand = new Uint8Array(NN);
  for (let i = 0; i < NN; i++) isLand[i] = land[i] > waterLevel ? 1 : 0;
  removeSmallBlobs(isLand, N2, Math.max(12, Math.round(N2 * N2 * 4e-4)));
  progress("mountains", 0.22);
  const mountainField = field(mountainAt);
  const isMountain = new Uint8Array(NN);
  for (let i = 0; i < NN; i++) {
    const y = Math.floor(i / N2);
    const x = i - y * N2;
    if (!isLand[i] || distToWaterApprox(isLand, N2, x, y, 3)) continue;
    if (mountainField[i] > mountainThreshold) isMountain[i] = 1;
  }
  if (params.fairStart && params.mountains > 0.05) ensureStartMountains(params, starts, sym, isLand, isMountain, N2, rng, log);
  removeSmallBlobs(isMountain, N2, 20);
  progress("heights", 0.34);
  const hillField = field((x, y) => {
    const w = warp(x, y);
    return noiseH.fbm(w.x * 2.1 + 7.7, w.y * 2.1 - 3.1, 4);
  });
  const waterDist = distanceField(N2, (i) => isLand[i] === 0);
  const landDist = distanceField(N2, (i) => isLand[i] === 1);
  const mountainDist = distanceField(N2, (i) => isMountain[i] === 1);
  const height = new Float32Array(NN);
  for (let i = 0; i < NN; i++) {
    if (!isLand[i]) {
      height[i] = Math.max(0, 0.18 - landDist[i] * 0.012);
      continue;
    }
    const coast = smoothstep(0, 6, waterDist[i]);
    let h = 0.22 + coast * (0.05 + params.hills * 0.12 * (hillField[i] * 0.5 + 0.5));
    if (isMountain[i]) {
      const inner = smoothstep(0, 14, mountainDist[i] === 0 ? distToEdgeOf(isMountain, N2, i) : 0);
      h += 0.18 + inner * 0.5 * (0.6 + mountainField[i] * 0.6);
    } else {
      h += (1 - smoothstep(0, 4, mountainDist[i])) * 0.06;
    }
    height[i] = clamp(h, 0, 1);
  }
  smooth(height, N2, 2);
  progress("biomes", 0.46);
  const b1 = field((x, y) => {
    const w = warp(x, y);
    return noiseB1.fbm(w.x * 1.3 + 50, w.y * 1.3 - 20, 4);
  });
  const b2 = field((x, y) => {
    const w = warp(x, y);
    return noiseB2.fbm(w.x * 1.8 - 13, w.y * 1.8 + 77, 4);
  });
  const desertT = quantile(b1, 1 - params.desert * 0.45);
  const swampT = quantile(b2, 1 - params.swamp * 0.3);
  const terrain = new Uint8Array(NN);
  const snowLine = 1 - params.snow * 0.35;
  for (let i = 0; i < NN; i++) {
    if (!isLand[i]) {
      const d = landDist[i];
      terrain[i] = d <= 2 ? 2 : d <= 7 ? 1 : 0;
      continue;
    }
    if (isMountain[i]) {
      terrain[i] = height[i] > snowLine && params.snow > 0.02 ? 13 : 12;
      continue;
    }
    if (mountainDist[i] <= 1) {
      terrain[i] = 11;
      continue;
    }
    if (waterDist[i] <= 1 + (b2[i] > 0.3 ? 1 : 0)) {
      terrain[i] = 3;
      continue;
    }
    if (params.desert > 0.01 && b1[i] > desertT) {
      terrain[i] = b1[i] > desertT + 0.12 ? 8 : 7;
      continue;
    }
    if (params.swamp > 0.01 && b2[i] > swampT && height[i] < 0.42) {
      terrain[i] = b2[i] > swampT + 0.1 ? 9 : 10;
      continue;
    }
    const v = b2[i] - b1[i] * 0.5;
    terrain[i] = v > 0.35 ? 5 : v < -0.45 ? 6 : 4;
  }
  if (params.layout === "rivers") {
    for (let i = 0; i < NN; i++) if (!isLand[i] && waterDist[i] === 0 && landDist[i] <= 3) terrain[i] = 14;
  }
  progress("connect", 0.55);
  if (params.connectPlayers && params.layout !== "islands" && starts.length > 1) {
    const bridged = connectStarts(starts, isLand, terrain, height, N2, sym);
    if (bridged > 0) log.push(`land bridges: ${bridged}`);
  }
  progress("starts", 0.6);
  const startArea = new Uint8Array(NN);
  {
    const r = params.startRadius;
    const bases = starts.map((st) => {
      let base = 0;
      let n = 0;
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const x = st.x + dx;
          const y = st.y + dy;
          if (!inside(x, y) || distance(st, { x, y }) > r) continue;
          base += height[idx(x, y)];
          n++;
        }
      return n ? base / n : 0.3;
    });
    const tArr = new Float32Array(NN);
    const bArr = new Float32Array(NN);
    starts.forEach((st, k) => {
      for (let dy = -r - 4; dy <= r + 4; dy++)
        for (let dx = -r - 4; dx <= r + 4; dx++) {
          const x = st.x + dx;
          const y = st.y + dy;
          if (!inside(x, y)) continue;
          const d = distance(st, { x, y });
          if (d > r + 4) continue;
          const i = idx(x, y);
          const t = 1 - smoothstep(r - 2, r + 4, d);
          if (t > tArr[i] || t === tArr[i] && bases[k] > bArr[i]) {
            tArr[i] = t;
            bArr[i] = bases[k];
          }
          if (d <= r) {
            startArea[i] = 1;
            isLand[i] = 1;
            isMountain[i] = 0;
            if (terrain[i] !== 4 && terrain[i] !== 5 && terrain[i] !== 6) terrain[i] = 4;
          }
        }
    });
    for (let i = 0; i < NN; i++) if (tArr[i] > 0) height[i] = height[i] * (1 - tArr[i]) + bArr[i] * tArr[i];
  }
  progress("resources", 0.7);
  const resource = new Uint8Array(NN);
  const resourceAmount = new Uint8Array(NN);
  const rich = params.resources;
  if (rich > 0) {
    const kinds = [
      1,
      2,
      3,
      4,
      5,
      6
      /* Gems */
    ];
    const weights = [0.34, 0.26, 0.12, 0.1, 0.12, 0.06];
    for (let y = 0; y < N2; y++)
      for (let x = 0; x < N2; x++) {
        const i = idx(x, y);
        if (isMountain[i]) {
          let best = -1;
          let bestV = -Infinity;
          sp(x, y);
          for (let k = 0; k < kinds.length; k++) {
            const v = sym.sample({ x, y }, (qx, qy) => {
              const q = sp(qx, qy);
              return noiseR.noise(q.x * freq * 3.2 + k * 17.3, q.y * freq * 3.2 - k * 9.1);
            }) + weights[k] * 1.2;
            if (v > bestV) {
              bestV = v;
              best = k;
            }
          }
          if (bestV > 0.55 - rich * 0.15) {
            resource[i] = kinds[best];
            resourceAmount[i] = clamp(Math.round((bestV - 0.3) * 14 * rich + orbitRand(x, y, 11) * 3), 1, 15);
          }
        } else if (!isLand[i] && terrain[i] !== 0) {
          if (orbitRand(x, y, 12) < 0.35 * rich) {
            resource[i] = 7;
            resourceAmount[i] = clamp(Math.round(4 + orbitRand(x, y, 13) * 8 * rich), 1, 15);
          }
        }
      }
  }
  progress("objects", 0.82);
  const objects = new Uint8Array(NN);
  const forestField = field((x, y) => {
    const w = warp(x, y);
    return noiseF.fbm(w.x * 2.4 + 3, w.y * 2.4 + 9, 5);
  });
  const forestT = quantile(forestField, 1 - params.forest * 0.55);
  for (let y = 0; y < N2; y++)
    for (let x = 0; x < N2; x++) {
      const i = idx(x, y);
      if (!isLand[i] || startArea[i]) continue;
      const ter = terrain[i];
      const r1 = orbitRand(x, y, 21);
      const r2 = orbitRand(x, y, 22);
      if (ter === 12 || ter === 13) {
        if (r1 < 0.015 * params.decoration) objects[i] = 13;
        continue;
      }
      const f = forestField[i];
      if (f > forestT && ter !== 3 && ter !== 11) {
        const density = smoothstep(forestT, forestT + 0.25, f) * 0.75;
        if (r1 < density) {
          objects[i] = ter === 8 || ter === 7 ? r2 < 0.6 ? 5 : 3 : ter === 9 || ter === 10 ? 4 : height[i] > 0.4 || r2 < 0.3 ? 2 : 1;
          continue;
        }
      }
      if (ter === 3 && r1 < 0.03 * params.decoration) {
        objects[i] = r2 < 0.5 ? 3 : 8;
        continue;
      }
      if ((ter === 9 || ter === 10) && r1 < 0.06 * params.decoration) {
        objects[i] = 11;
        continue;
      }
      if (ter === 8 && r1 < 0.02 * params.decoration) {
        objects[i] = 12;
        continue;
      }
      if (r1 < 0.012 * params.decoration) objects[i] = r2 < 0.4 ? 8 : r2 < 0.8 ? 9 : 10;
    }
  const stoneClusters = Math.round(N2 * N2 / 9e3 * params.stones);
  const stoneOk = (x, y) => isLand[idx(x, y)] === 1 && !startArea[idx(x, y)] && !isMountain[idx(x, y)];
  const perCopy = Math.max(0, Math.round(stoneClusters / sym.copies));
  for (let c = 0; c < perCopy; c++) {
    const x = rng.int(0, N2 - 1);
    const y = rng.int(0, N2 - 1);
    if (stoneOk(x, y)) placeStones({ x, y }, rng.int(3, 6), rng, sym, N2, stoneOk, objects);
  }
  for (const st of starts) placeNear(st, params.startRadius + 3, params.startRadius + 12, 2, rng, sym, N2, isLand, startArea, isMountain, objects, [
    6,
    7
    /* StoneSmall */
  ], 3);
  for (const st of starts) placeNear(st, params.startRadius + 2, params.startRadius + 14, 2, rng, sym, N2, isLand, startArea, isMountain, objects, [
    1,
    2
    /* TreeConifer */
  ], 14);
  progress("animals", 0.92);
  const animals = [];
  const animalCount = Math.round(N2 * N2 / 2500 * params.animals);
  for (let k = 0; k < animalCount; k++) {
    const x = rng.int(0, N2 - 1);
    const y = rng.int(0, N2 - 1);
    const i = idx(x, y);
    if (!isLand[i] || isMountain[i] || startArea[i] || objects[i]) continue;
    const kind = rng.weighted([
      { item: "deer", weight: 3 },
      { item: "rabbit", weight: 2 },
      { item: "sheep", weight: 1 },
      { item: "boar", weight: 1 }
    ]);
    for (const q of sym.images({ x, y })) if (inside(q.x, q.y) && isLand[idx(q.x, q.y)]) animals.push({ x: q.x, y: q.y, kind });
  }
  progress("done", 1);
  return { size: N2, terrain, height, objects, resource, resourceAmount, starts, animals, startArea, log };
}
function quantile(a, q) {
  const step = Math.max(1, Math.floor(a.length / 2e4));
  const s2 = [];
  for (let i = 0; i < a.length; i += step) s2.push(a[i]);
  s2.sort((x, y) => x - y);
  return s2[Math.min(s2.length - 1, Math.max(0, Math.floor(q * s2.length)))];
}
function distanceField(N2, src, max = 255) {
  const d = new Uint8Array(N2 * N2).fill(max);
  const q = new Int32Array(N2 * N2);
  let head = 0;
  let tail = 0;
  for (let i = 0; i < N2 * N2; i++)
    if (src(i)) {
      d[i] = 0;
      q[tail++] = i;
    }
  while (head < tail) {
    const i = q[head++];
    const y = Math.floor(i / N2);
    const x = i - y * N2;
    const nd = d[i] + 1;
    if (nd >= max) continue;
    for (const n of NEIGHBOURS) {
      const nx = x + n.x;
      const ny = y + n.y;
      if (nx < 0 || ny < 0 || nx >= N2 || ny >= N2) continue;
      const j = ny * N2 + nx;
      if (d[j] > nd) {
        d[j] = nd;
        q[tail++] = j;
      }
    }
  }
  return d;
}
function distToWaterApprox(isLand, N2, x, y, r) {
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= N2 || ny >= N2) continue;
      if (!isLand[ny * N2 + nx]) return true;
    }
  return false;
}
function distToEdgeOf(mask, N2, i) {
  const y = Math.floor(i / N2);
  const x = i - y * N2;
  for (let r = 1; r <= 14; r++) {
    for (const n of NEIGHBOURS) {
      const nx = x + n.x * r;
      const ny = y + n.y * r;
      if (nx < 0 || ny < 0 || nx >= N2 || ny >= N2 || !mask[ny * N2 + nx]) return r;
    }
  }
  return 14;
}
function smooth(a, N2, passes) {
  const tmp = new Float32Array(a.length);
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < N2; y++)
      for (let x = 0; x < N2; x++) {
        let s2 = a[y * N2 + x] * 2;
        let n = 2;
        for (const o2 of NEIGHBOURS) {
          const nx = x + o2.x;
          const ny = y + o2.y;
          if (nx < 0 || ny < 0 || nx >= N2 || ny >= N2) continue;
          s2 += a[ny * N2 + nx];
          n++;
        }
        tmp[y * N2 + x] = s2 / n;
      }
    a.set(tmp);
  }
}
function removeSmallBlobs(mask, N2, minSize) {
  const seen = new Uint8Array(N2 * N2);
  const stack = [];
  const blob = [];
  for (let s2 = 0; s2 < N2 * N2; s2++) {
    if (!mask[s2] || seen[s2]) continue;
    blob.length = 0;
    stack.push(s2);
    seen[s2] = 1;
    while (stack.length) {
      const i = stack.pop();
      blob.push(i);
      const y = Math.floor(i / N2);
      const x = i - y * N2;
      for (const n of NEIGHBOURS) {
        const nx = x + n.x;
        const ny = y + n.y;
        if (nx < 0 || ny < 0 || nx >= N2 || ny >= N2) continue;
        const j = ny * N2 + nx;
        if (mask[j] && !seen[j]) {
          seen[j] = 1;
          stack.push(j);
        }
      }
    }
    if (blob.length < minSize) for (const i of blob) mask[i] = 0;
  }
}
function placeStarts(p, sym, rng, N2) {
  const copies = sym.copies;
  const centre = { x: (N2 - 1) / 2, y: (N2 - 1) / 2 };
  const transforms = symmetryTransforms(p.symmetry, mapCentre2(N2).x, mapCentre2(N2).y);
  const base = Math.ceil(p.players / copies);
  const margin = p.border + Math.min(p.startRadius, Math.floor(N2 / 10));
  const wantDist = Math.min(50, N2 * 0.2);
  let best = null;
  let bestScore = -Infinity;
  for (let relax = 0; relax < 8; relax++) {
    const radius = N2 * (p.players <= 2 ? 0.3 : 0.34) * (1 - relax * 0.06);
    const minDist = wantDist * (1 - relax * 0.1);
    for (let attempt = 0; attempt < 80; attempt++) {
      const baseStarts = [];
      for (let k = 0; k < base; k++) {
        const sector = 2 * Math.PI / Math.max(1, copies);
        const a = copies === 1 ? rng.range(0, 2 * Math.PI) + k * 2 * Math.PI / base : 0.3 + rng.range(-0.25, 0.25) * sector + k * sector / base;
        const r = radius * rng.range(0.85, 1.08);
        const sx = Math.cos(a) * r;
        const sy = Math.sin(a) * r / 0.8660254;
        baseStarts.push({ x: Math.round(centre.x + sx + sy / 2), y: Math.round(centre.y + sy) });
      }
      const uniq = [];
      for (const b2 of baseStarts)
        for (const t of transforms) {
          const q = t.apply(b2);
          if (!uniq.some((u) => u.x === q.x && u.y === q.y)) uniq.push(q);
        }
      if (uniq.length < p.players) continue;
      const chosen = uniq.slice(0, p.players);
      if (!chosen.every((q) => q.x >= margin && q.y >= margin && q.x < N2 - margin && q.y < N2 - margin)) continue;
      let minD = Infinity;
      for (let i = 0; i < chosen.length; i++)
        for (let j = i + 1; j < chosen.length; j++) minD = Math.min(minD, distance(chosen[i], chosen[j]));
      if (minD >= minDist) return chosen;
      if (minD > bestScore) {
        bestScore = minD;
        best = chosen;
      }
    }
  }
  if (best) return best;
  const pts = [];
  for (const t of transforms) {
    const q = t.apply({ x: Math.round(centre.x + N2 * 0.2), y: Math.round(centre.y) });
    if (!pts.some((u) => u.x === q.x && u.y === q.y)) pts.push(q);
  }
  while (pts.length < p.players) pts.push({ x: Math.round(centre.x), y: Math.round(centre.y) });
  return pts.slice(0, p.players);
}
function ensureStartMountains(p, starts, sym, isLand, isMountain, N2, rng, log) {
  const near = p.startRadius + 30;
  for (const st of starts) {
    let found = false;
    for (let dy = -near; dy <= near && !found; dy += 2)
      for (let dx = -near; dx <= near && !found; dx += 2) {
        const x = st.x + dx;
        const y = st.y + dy;
        if (x >= 0 && y >= 0 && x < N2 && y < N2 && isMountain[y * N2 + x] && distance(st, { x, y }) <= near) found = true;
      }
    if (found) continue;
    const a = rng.range(0, Math.PI * 2);
    const d = p.startRadius + 14;
    const cx = Math.round(st.x + Math.cos(a) * d + Math.sin(a) * d / 2);
    const cy = Math.round(st.y + Math.sin(a) * d);
    const r = 6 + Math.round(p.mountains * 4);
    for (const c of sym.images({ x: cx, y: cy })) {
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r * 2; dx <= r * 2; dx++) {
          const x = c.x + dx;
          const y = c.y + dy;
          if (x < 0 || y < 0 || x >= N2 || y >= N2) continue;
          if (distance(c, { x, y }) > r) continue;
          if (starts.some((s2) => distance(s2, { x, y }) < p.startRadius + 3)) continue;
          isMountain[y * N2 + x] = 1;
          isLand[y * N2 + x] = 1;
        }
    }
    log.push(`added a mountain near start (${st.x},${st.y})`);
  }
}
function connectStarts(starts, isLand, terrain, height, N2, sym) {
  const comp = new Int32Array(N2 * N2).fill(-1);
  let id = 0;
  const fill = (s2) => {
    const stack = [s2];
    comp[s2] = id;
    while (stack.length) {
      const i = stack.pop();
      const y = Math.floor(i / N2);
      const x = i - y * N2;
      for (const n of NEIGHBOURS) {
        const nx = x + n.x;
        const ny = y + n.y;
        if (nx < 0 || ny < 0 || nx >= N2 || ny >= N2) continue;
        const j = ny * N2 + nx;
        if (isLand[j] && comp[j] === -1) {
          comp[j] = id;
          stack.push(j);
        }
      }
    }
    id++;
  };
  let bridges = 0;
  for (let round = 0; round < starts.length; round++) {
    comp.fill(-1);
    id = 0;
    for (let i = 0; i < N2 * N2; i++) if (isLand[i] && comp[i] === -1) fill(i);
    const c0 = comp[starts[0].y * N2 + starts[0].x];
    const other = starts.find((s2) => comp[s2.y * N2 + s2.x] !== c0);
    if (!other) break;
    const a = starts[0];
    const b2 = other;
    const steps = Math.max(Math.abs(b2.x - a.x), Math.abs(b2.y - a.y)) * 2;
    for (let s2 = 0; s2 <= steps; s2++) {
      const x = Math.round(a.x + (b2.x - a.x) * s2 / steps);
      const y = Math.round(a.y + (b2.y - a.y) * s2 / steps);
      for (const q of sym.images({ x, y }))
        for (const n of [{ x: 0, y: 0 }, ...NEIGHBOURS, { x: 2, y: 1 }, { x: -2, y: -1 }]) {
          const nx = q.x + n.x;
          const ny = q.y + n.y;
          if (nx < 0 || ny < 0 || nx >= N2 || ny >= N2) continue;
          const j = ny * N2 + nx;
          if (!isLand[j]) {
            isLand[j] = 1;
            terrain[j] = 3;
            height[j] = Math.max(height[j], 0.23);
          }
        }
    }
    bridges++;
  }
  return bridges;
}
const STONE_GAP = 5;
const isStone = (o2) => o2 === 6 || o2 === 7;
function stoneTooClose(objects, N2, x, y) {
  const r = STONE_GAP - 1;
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const px = x + dx;
      const py = y + dy;
      if (px < 0 || py < 0 || px >= N2 || py >= N2 || !isStone(objects[py * N2 + px])) continue;
      if (distance({ x, y }, { x: px, y: py }) < STONE_GAP) return true;
    }
  return false;
}
function placeStones(at, n, rng, sym, N2, ok, objects) {
  const placed = [];
  const put = (p) => {
    const imgs = sym.images(p).filter((q, i, a) => a.findIndex((r) => r.x === q.x && r.y === q.y) === i);
    for (const q of imgs) if (q.x < 0 || q.y < 0 || q.x >= N2 || q.y >= N2 || !ok(q.x, q.y) || stoneTooClose(objects, N2, q.x, q.y)) return false;
    for (let i = 0; i < imgs.length; i++) for (let j = i + 1; j < imgs.length; j++) if (distance(imgs[i], imgs[j]) < STONE_GAP) return false;
    const kind = rng.next() < 0.5 ? 6 : 7;
    for (const q of imgs) objects[q.y * N2 + q.x] = kind;
    placed.push(p);
    return true;
  };
  if (!put(at)) return;
  for (let k = 1; k < n; k++) {
    for (let attempt = 0; attempt < 16; attempt++) {
      const base = rng.pick(placed);
      const want = rng.next() < 0.8 ? STONE_GAP : STONE_GAP + rng.int(1, 2);
      const dx = rng.int(-want, want);
      const dy = rng.int(-want, want);
      const p = { x: base.x + dx, y: base.y + dy };
      if (distance(base, p) !== want) continue;
      if (put(p)) break;
    }
  }
}
function placeNear(st, rMin, rMax, clusters, rng, sym, N2, isLand, startArea, isMountain, objects, kinds, size) {
  if (!sym.isRepresentative(st) && sym.copies > 1) return;
  for (let c = 0; c < clusters; c++) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(rMin, rMax);
      const sy = Math.sin(a) * r / 0.8660254;
      const x = Math.round(st.x + Math.cos(a) * r + sy / 2);
      const y = Math.round(st.y + sy);
      const fits = (px, py) => px >= 0 && py >= 0 && px < N2 && py < N2 && isLand[py * N2 + px] === 1 && !startArea[py * N2 + px] && !isMountain[py * N2 + px];
      if (!fits(x, y)) continue;
      if (kinds.some(isStone)) {
        if (stoneTooClose(objects, N2, x, y)) continue;
        placeStones({ x, y }, size, rng, sym, N2, fits, objects);
        break;
      }
      const tiles = [{ x, y }];
      for (let k = 1; k < size; k++) {
        const base = rng.pick(tiles);
        const d = rng.pick(NEIGHBOURS);
        tiles.push({ x: base.x + d.x, y: base.y + d.y });
      }
      const kind = rng.pick(kinds);
      for (const t of tiles) for (const q of sym.images(t)) if (fits(q.x, q.y)) objects[q.y * N2 + q.x] = kind;
      break;
    }
  }
}
const OBJECT_IDS = {
  [O.TreeLeaf]: [1, 2, 3, 4, 5, 6, 7, 8, 13],
  [O.TreeConifer]: [9, 10, 15, 16],
  [O.TreePalm]: [11, 12, 19, 20, 21, 22],
  [O.TreeSwamp]: [5, 6, 14],
  [O.TreeDry]: [17, 18, 14],
  // quarry stones only (124..136); never the dark land ids above
  [O.StoneBig]: [131, 132, 133, 134, 135, 136],
  [O.StoneSmall]: [124, 125, 126, 127, 128, 129, 130],
  [O.Bush]: [43, 44, 45, 46, 47, 48, 49, 160, 222],
  [O.Flowers]: [184, 185, 186, 187, 188, 79, 81],
  [O.Mushroom]: [181, 182, 183, 92],
  [O.Reed]: [163, 164, 165],
  [O.Cactus]: [50, 120, 121, 122, 179, 180],
  [O.Rock]: [56, 57, 58, 60, 62, 66, 68, 69, 70, 72]
};
const WATER_REED = [166, 167, 168];
const RES_MAP = {
  [R.None]: -1,
  [R.Coal]: Res.Coal,
  [R.Iron]: Res.Iron,
  [R.Gold]: Res.Gold,
  [R.Sulfur]: Res.Sulfur,
  [R.Stone]: Res.StoneOre,
  [R.Gems]: -1,
  [R.Fish]: Res.Fish
};
const CLASS_GROUND = {
  [T.Beach]: G.BEACH,
  [T.Grass]: G.GRASS,
  [T.GrassDark]: G.DARKGRASS,
  [T.Meadow]: G.GRASS_ISLE,
  [T.Steppe]: G.GRASS_DESERT,
  [T.Desert]: G.DESERT,
  [T.Swamp]: G.SWAMP,
  [T.Mud]: G.MUD,
  [T.MountainFoot]: G.GRASS_ROCK,
  [T.Mountain]: G.ROCK,
  [T.Snow]: G.SNOW,
  [T.River]: G.RIVER4
};
const PAINT_ORDER = [G.GRASS, G.BEACH, G.GRASS_ISLE, G.DARKGRASS, G.GRASS_DESERT, G.DESERT, G.SWAMP, G.MUD, G.GRASS_ROCK, G.ROCK, G.SNOW, G.RIVER4];
function generateS4(params, progress = () => void 0, sketch) {
  const res = generate(params, (s2, f) => progress(s2, f * 0.75), sketch);
  return adapt(res, params, progress);
}
function adapt(res, params, progress = () => void 0) {
  const N2 = res.size;
  const NN = N2 * N2;
  const log = [...res.log];
  new Rng(hashSeed(`${params.seed}/s4`));
  const water = (c) => c === T.DeepWater || c === T.Water || c === T.ShallowWater;
  progress("ground", 0.78);
  const ground = new Uint8Array(NN).fill(G.WATER8);
  const access = { size: N2, get: (i) => ground[i], set: (i, v) => void (ground[i] = v) };
  for (const type of PAINT_ORDER) {
    const seeds = /* @__PURE__ */ new Map();
    for (let i = 0; i < NN; i++) {
      const c = res.terrain[i];
      if (water(c)) continue;
      const target = CLASS_GROUND[c] ?? G.GRASS;
      if (type === G.GRASS ? target !== G.RIVER4 : target === type) seeds.set(i, type);
    }
    if (seeds.size) paintGround(access, seeds);
  }
  progress("water", 0.84);
  progress("heights", 0.86);
  const height = new Uint8Array(NN);
  for (let i = 0; i < NN; i++) {
    if (isWater(ground[i])) continue;
    const h = Math.max(0, (res.height[i] - 0.15) / 0.85);
    height[i] = Math.max(1, Math.min(MAX_HEIGHT, Math.round(4 + Math.pow(h, 1.25) * 190)));
  }
  const middle = mapCentre2(N2);
  const spans = lightSpans(symmetryTransforms(params.symmetry, middle.x, middle.y));
  limitSlopes(height, ground, N2, 6, 12, void 0, spans);
  const sym = new SymmetricSampler(params.symmetry, N2);
  if (params.symmetry !== "none") {
    progress("symmetry", 0.9);
    for (let y = 0; y < N2; y++)
      for (let x = 0; x < N2; x++) {
        const i = y * N2 + x;
        let rep = i;
        for (const q of sym.images({ x, y })) {
          if (q.x < 0 || q.y < 0 || q.x >= N2 || q.y >= N2) continue;
          rep = Math.min(rep, q.y * N2 + q.x);
        }
        if (rep !== i) {
          ground[i] = ground[rep];
          height[i] = height[rep];
        }
      }
    const bad = [];
    for (let i = 0; i < NN; i++) {
      const x = i % N2;
      const y = (i - x) / N2;
      for (const n of NEIGHBOURS) {
        const nx = x + n.x;
        const ny = y + n.y;
        if (nx < 0 || ny < 0 || nx >= N2 || ny >= N2) continue;
        if (!groundsCompatible(ground[i], ground[ny * N2 + nx])) {
          bad.push(i);
          break;
        }
      }
    }
    if (bad.length) {
      repair(access, bad, () => false);
      log.push(`symmetry seam repaired: ${bad.length} tiles`);
    }
    for (let i = 0; i < NN; i++) if (isWater(ground[i])) height[i] = 0;
    limitSlopes(height, ground, N2, 6, 12, void 0, spans);
  }
  progress("objects", 0.94);
  const object = new Uint8Array(NN);
  const orbit = new Int32Array(NN);
  for (let i = 0; i < NN; i++) {
    const o2 = res.objects[i];
    if (!o2) continue;
    const g2 = ground[i];
    let ids = OBJECT_IDS[o2];
    if (o2 === O.Reed && isWater(g2)) ids = WATER_REED;
    else if (isWater(g2) || g2 >= G.RIVER1 && g2 <= G.RIVER4) continue;
    if (!ids) continue;
    const x = i % N2;
    const y = (i - x) / N2;
    let rep = i;
    for (const q of sym.images({ x, y })) if (q.x >= 0 && q.y >= 0 && q.x < N2 && q.y < N2) rep = Math.min(rep, q.y * N2 + q.x);
    const fits = (id) => objectFitsAt(ground, N2, x, y, id);
    let fit = ids.filter(fits);
    if (!fit.length && o2 === O.TreeDry) fit = OBJECT_IDS[O.TreePalm].filter(fits);
    if (!fit.length) continue;
    object[i] = fit[hashSeed(`${params.seed}:${rep}`) % fit.length];
    orbit[i] = rep;
  }
  const crowded = crowdedNodes(object, N2, (i) => orbit[i]);
  for (const i of crowded) object[i] = 0;
  if (crowded.length) log.push(`objects without room removed: ${crowded.length}`);
  const resource = new Uint8Array(NN);
  for (let i = 0; i < NN; i++) {
    const r = RES_MAP[res.resource[i]] ?? -1;
    if (r < 0) continue;
    const g2 = ground[i];
    if (r === Res.Fish ? !isWater(g2) : !carriesOre(g2)) continue;
    resource[i] = makeRes(r, Math.max(1, Math.min(15, res.resourceAmount[i])));
  }
  const players = res.starts.slice(0, Math.max(1, params.players)).map((s2) => ({ tribe: Tribe.Roman, startX: s2.x, startY: s2.y, aiName: "" }));
  while (players.length < params.players) players.push({ tribe: Tribe.Roman, startX: N2 >> 1, startY: N2 >> 1, aiName: "" });
  const teams = standardTeams(players.length);
  progress("done", 1);
  return { size: N2, height, ground, object, resource, players, teams, log };
}
function standardTeams(n) {
  const slots = (team) => Array.from({ length: n }, (_, i) => ({ team: team(i), type: i === 0 ? SlotType.Human : SlotType.Open }));
  const teams = [{ name: "Jeder gegen jeden", slots: slots((i) => i) }];
  if (n >= 4 && n % 2 === 0) teams.push({ name: "2 Teams", slots: slots((i) => i % 2) });
  return teams;
}
function limitSlopes(height, ground, N2, maxSlope, maxRock, floor, spans = SPANS) {
  const rock = (g2) => g2 === G.ROCK || g2 === G.SNOW || g2 === G.SNOW_ROCK || g2 === G.ROCK_SNOW;
  const steps = [...NEIGHBOURS.map((d) => ({ d, span: false })), ...spans.map((d) => ({ d, span: true }))];
  const buckets = Array.from({ length: 256 }, () => []);
  for (let i = 0; i < N2 * N2; i++) buckets[height[i]].push(i);
  for (let h = 0; h < 256; h++) {
    const bucket = buckets[h];
    for (let k = 0; k < bucket.length; k++) {
      const i = bucket[k];
      if (height[i] !== h) continue;
      const x = i % N2;
      const y = (i - x) / N2;
      for (const { d, span } of steps) {
        const nx = x + d.x;
        const ny = y + d.y;
        if (nx < 0 || ny < 0 || nx >= N2 || ny >= N2) continue;
        const j = ny * N2 + nx;
        const g2 = ground[j];
        if (isWater(g2)) continue;
        const want = Math.max(0, h + (span ? LIGHT_SPAN : rock(g2) ? maxRock : maxSlope));
        if (height[j] > want) {
          height[j] = want;
          buckets[want].push(j);
        }
      }
    }
  }
}
const DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUV";
function encodeOriginalKey(p) {
  let v = p.players - 1 + (p.resources / 5 - 1) * 2 ** 3 + (p.size / 64 - 4) * 2 ** 5 + (p.mirror & 3) * 2 ** 9 + (Math.round(p.landmass / 10) - 1) * 2 ** 11 + (p.seed & 1048575) * 2 ** 15;
  let s2 = "";
  for (let i = 0; i < 8; i++) {
    s2 += DIGITS[v % 32];
    v = Math.floor(v / 32);
  }
  return s2;
}
function parseOriginalOutput(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 88 || String.fromCharCode(...bytes.subarray(0, 4)) !== "S4RG" || dv.getUint32(4, true) !== 1) throw new Error("unexpected generator output");
  const size = dv.getUint32(8, true);
  const ok = dv.getUint32(12, true) !== 0;
  let o2 = 20;
  const starts = [];
  for (let i = 0; i < 8; i++, o2 += 8) {
    const x = dv.getInt32(o2, true);
    const y = dv.getInt32(o2 + 4, true);
    starts.push(x >= 0 && y >= 0 && x < size && y < size ? { x, y } : null);
  }
  const n = dv.getUint32(o2, true);
  o2 += 4;
  const objects = [];
  for (let i = 0; i < n; i++, o2 += 8) objects.push({ x: dv.getUint16(o2, true), y: dv.getUint16(o2 + 2, true), id: dv.getUint16(o2 + 4, true) });
  const len = size * size * 4;
  if (bytes.length < o2 + 2 * len) throw new Error("generator output is truncated");
  return { size, ok, starts, objects, land: bytes.slice(o2, o2 + len), data: bytes.slice(o2 + len, o2 + 2 * len) };
}
const WATER_BEACH = 8;
function originalToRmgData(out, p) {
  const N2 = out.size;
  const n = N2 * N2;
  const height = new Uint8Array(n);
  const ground = new Uint8Array(n);
  const object = new Uint8Array(n);
  const resource = new Uint8Array(n);
  let unknown = 0;
  for (let i = 0; i < n; i++) {
    height[i] = out.land[i * 4];
    let g2 = out.land[i * 4 + 1];
    if (g2 === WATER_BEACH) g2 = G.BEACH;
    else if (!isKnownGround(g2)) {
      g2 = G.GRASS;
      unknown++;
    }
    ground[i] = g2;
    resource[i] = out.data[i * 4 + 3];
  }
  let refused = 0;
  let widest = 1;
  for (const c of out.objects) {
    const i = c.y * N2 + c.x;
    if (c.id > 0 && c.id < 256 && objectFitsGround(c.id, ground[i]) && objectHasRoom(object, N2, c.x, c.y, c.id, widest)) {
      object[i] = c.id;
      widest = Math.max(widest, objectReach(c.id));
    } else refused++;
  }
  const bad = countGroundViolations(ground, N2).count;
  if (bad) {
    const tiles = [];
    for (let i = 0; i < n; i++) tiles.push(i);
    repair({ size: N2, get: (i) => ground[i], set: (i, v) => void (ground[i] = v) }, tiles, () => false, 3);
    for (let i = 0; i < n; i++) if (object[i] && !objectFitsGround(object[i], ground[i])) object[i] = 0;
  }
  const players = Array.from({ length: p.players }, (_, k) => {
    const s2 = out.starts[k];
    return { tribe: Tribe.Roman, startX: s2?.x ?? N2 >> 1, startY: s2?.y ?? N2 >> 1, aiName: "" };
  });
  let placed = 0;
  for (let i = 0; i < n; i++) if (object[i]) placed++;
  const log = [`Original: ${encodeOriginalKey(p)}`, `${placed} objects${refused ? ` (${refused} refused)` : ""}`];
  if (bad) log.push(`${bad} transitions repaired`);
  if (unknown) log.push(`${unknown} unknown ground tiles`);
  if (!out.ok) log.push("generator reported failure");
  return { size: N2, height, ground, object, resource, players, teams: standardTeams(p.players), log };
}
const QUICK_SAMPLES = 128;
const ctx = self;
ctx.onmessage = (e) => {
  const req = e.data;
  const t0 = performance.now();
  if (req.kind === "quick") {
    try {
      const quick = generateQuick(req.params, req.sketch, QUICK_SAMPLES);
      ctx.postMessage({ id: req.id, kind: "quick", quick }, [quick.kind.buffer]);
    } catch (err) {
      ctx.postMessage({ id: req.id, kind: "error", message: err instanceof Error ? err.message : String(err) });
    }
    return;
  }
  if (req.kind === "original") {
    try {
      const data = originalToRmgData(parseOriginalOutput(req.bytes), req.params);
      ctx.postMessage({ id: req.id, kind: "done", data, ms: performance.now() - t0 }, [data.height.buffer, data.ground.buffer, data.object.buffer, data.resource.buffer]);
    } catch (err) {
      ctx.postMessage({ id: req.id, kind: "error", message: err instanceof Error ? err.message : String(err) });
    }
    return;
  }
  const { id, params, sketch } = req;
  try {
    let last = 0;
    const data = generateS4(
      params,
      (step, fraction) => {
        const now = performance.now();
        if (now - last < 50 && fraction < 1) return;
        last = now;
        ctx.postMessage({ id, kind: "progress", step, fraction });
      },
      sketch
    );
    ctx.postMessage({ id, kind: "done", data, ms: performance.now() - t0 }, [data.height.buffer, data.ground.buffer, data.object.buffer, data.resource.buffer]);
  } catch (err) {
    ctx.postMessage({ id, kind: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
