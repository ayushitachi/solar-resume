// What people built on the sea bed of Taith: homes blown like bubbles, street lamps, and the two landmarks. An old diving
// helmet as big as a house, and an anchor whose chain climbs to a ship at the surface.
import * as THREE from 'three';
import { TOP } from './lagoon';
import { ball, BODY, box, build, DARK, lathe, LIGHT, type Piece, rod, SKIN, TRIM, V } from './models';

/** A window with something lit behind it. */
const GLASS = 8;
const PI = Math.PI;
/** A flat ring of metal round a hole, with a rounded edge. */
const hoop = (r: number, thick: number, sides: number) =>
  lathe(
    [
      [r - thick, -thick * 0.6],
      [r - thick, thick * 0.5],
      [r - thick * 0.5, thick],
      [r + thick * 0.5, thick],
      [r + thick, thick * 0.4],
      [r + thick, -thick * 0.9],
    ],
    sides,
  ).rotateX(PI / 2);
const bent = (r: number, thin: number, from: number, to: number, parts: number, k = 6) => {
  const g = new THREE.TorusGeometry(r, thin, k, parts, to - from);
  return g.rotateZ(from);
};

/** A home: a copper bubble on a ring of stone, held by ribs, with a round front window and a hatch to swim in by. */
export function home(full: boolean) {
  const k = full ? 1 : 0.5,
    n = (v: number) => Math.max(5, Math.round(v * k)),
    wall = (t: number) => [Math.cos(t) ** 0.8, 0.1 + Math.sin(t) * 0.98],
    out: Piece[] = [
      [
        lathe(
          Array.from({ length: n(18) + 1 }, (_, i) => wall(((i / n(18)) * PI) / 2 - 0.0001)),
          n(56),
        ),
        BODY,
      ],
      [
        lathe(
          [
            [1.2, -0.3],
            [1.17, 0.02],
            [1.1, 0.1],
            [0.98, 0.13],
          ],
          n(40),
        ),
        DARK,
      ],
      [
        hoop(1.0, 0.035, n(48))
          .rotateX(PI / 2)
          .translate(0, 0.17, 0),
        TRIM,
      ],
      [
        hoop(0.75, 0.022, n(40))
          .rotateX(PI / 2)
          .translate(0, 0.755, 0),
        TRIM,
      ],
      // on top: a small lantern room, and the pipe that lets old air out
      [
        lathe(
          [
            [0.2, 1.04],
            [0.19, 1.1],
            [0.15, 1.12],
          ],
          n(20),
        ),
        TRIM,
      ],
      [new THREE.CylinderGeometry(0.13, 0.13, 0.16, n(16)).translate(0, 1.18, 0), LIGHT],
      [
        lathe(
          [
            [0.17, 1.25],
            [0.16, 1.29],
            [0.06, 1.36],
            [0.03, 1.44],
            [0, 1.45],
          ],
          n(18),
        ),
        TRIM,
      ],
      [rod(V(-0.42, 0.7, -0.45), V(-0.42, 1.18, -0.45), 0.05, 0.05, n(12)), TRIM],
      [new THREE.TorusGeometry(0.09, 0.05, n(9), n(10), PI).translate(-0.33, 1.18, -0.45), TRIM],
    ];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2 + PI / 10;
    for (let j = 0; j < n(10); j++) {
      const p = (t: number) => {
        const [r, y] = wall(0.06 + t * 1.38);
        return V(Math.sin(a) * r * 1.008, y, Math.cos(a) * r * 1.008);
      };
      if (i === 9 && j < n(6)) continue; // no rib across the hatch
      out.push([rod(p(j / n(10)), p((j + 1) / n(10)), 0.021, 0.021, 5), TRIM]);
    }
    if (full)
      for (let j = 0; j < 9; j++)
        for (const s of [-1, 1]) {
          const [r, y] = wall(0.16 + j * 0.13),
            b = a + (s * 0.055) / Math.max(r, 0.3);
          out.push([ball(0.012, 0.012, 0.012, Math.sin(b) * r * 1.006, y, Math.cos(b) * r * 1.006, 5), TRIM]);
        }
  }
  // windows: each is a short pipe through the wall with glass at the end
  const window2 = (turn: number, tip: number, r: number, reach: number, y: number, grid: number) => {
    const put = (g: THREE.BufferGeometry) => g.rotateX(-tip).translate(0, y, 0).rotateY(turn);
    out.push(
      [
        put(
          new THREE.CylinderGeometry(r * 1.02, r * 1.12, 0.3, n(28), 1, true)
            .rotateX(PI / 2)
            .translate(0, 0, reach - 0.13),
        ),
        BODY,
      ],
      [put(hoop(r, r * 0.13, n(30)).translate(0, 0, reach)), TRIM],
      [
        put(
          new THREE.SphereGeometry(r * 1.6, n(18), 6, 0, PI * 2, 0, 0.62)
            .rotateX(PI / 2)
            .translate(0, 0, reach - r * 1.36),
        ),
        GLASS,
      ],
    );
    for (let i = 1 - grid; i < grid; i += 2)
      for (const flip of [0, PI / 2])
        out.push([
          put(
            rod(
              V((i / grid) * r, -r * Math.sqrt(1 - (i / grid) ** 2), 0),
              V((i / grid) * r, r * Math.sqrt(1 - (i / grid) ** 2), 0),
              r * 0.045,
              r * 0.045,
              5,
            )
              .rotateZ(flip)
              .translate(0, 0, reach + 0.03),
          ),
          TRIM,
        ]);
    if (full)
      for (let i = 0; i < 12; i++)
        out.push([
          put(
            ball(
              r * 0.05,
              r * 0.05,
              r * 0.05,
              Math.sin(i * 0.5236) * r * 1.03,
              Math.cos(i * 0.5236) * r * 1.03,
              reach + r * 0.13,
              5,
            ),
          ),
          DARK,
        ]);
  };
  window2(0, 0.12, 0.34, 0.98, 0.5, 2);
  for (const a of [1.57, 2.6, 3.75]) window2(a, 0.2, 0.15, 0.95, 0.52, 0);
  // the hatch, with its wheel
  const at = (g: THREE.BufferGeometry) => g.rotateY(-0.78);
  out.push(
    [at(new THREE.CylinderGeometry(0.29, 0.29, 0.6, n(24), 1, true).rotateX(PI / 2).translate(0, 0.3, 1.0)), BODY],
    [at(hoop(0.29, 0.04, n(26)).translate(0, 0.3, 1.3)), TRIM],
    [at(hoop(0.29, 0.03, n(26)).translate(0, 0.3, 1.12)), TRIM],
    [at(new THREE.SphereGeometry(0.4, n(20), 6, 0, PI * 2, 0, 0.8).rotateX(PI / 2).translate(0, 0.3, 1.0)), BODY],
    [at(new THREE.TorusGeometry(0.11, 0.016, 6, n(18)).translate(0, 0.3, 1.47)), TRIM],
    [at(rod(V(0, 0.3, 1.34), V(0, 0.3, 1.47), 0.022)), TRIM],
    [at(rod(V(-0.11, 0.3, 1.47), V(0.11, 0.3, 1.47), 0.012)), TRIM],
    [at(rod(V(0, 0.19, 1.47), V(0, 0.41, 1.47), 0.012)), TRIM],
  );
  return build(...out);
}

/** A street lamp: an iron post with a hook, and a caged globe that hangs from it. */
export function lamp(full: boolean) {
  const n = full ? 1 : 0.5,
    out: Piece[] = [
      [
        lathe(
          [
            [0.4, -0.3],
            [0.38, 0.1],
            [0.2, 0.2],
            [0.13, 0.5],
            [0.085, 0.6],
            [0.075, 2.7],
            [0.11, 2.75],
            [0.075, 2.8],
            [0.06, 3.1],
          ],
          12 * n + 2,
        ),
        DARK,
      ],
      [bent(0.36, 0.05, 0, PI, 14 * n, 7).translate(0.36, 3.1, 0), DARK],
      [rod(V(0.72, 3.1, 0), V(0.72, 2.9, 0), 0.03), DARK],
      [
        lathe(
          [
            [0, 2.95],
            [0.09, 2.92],
            [0.24, 2.82],
            [0.26, 2.76],
            [0.1, 2.76],
          ],
          16 * n,
        ).translate(0.72, 0, 0),
        TRIM,
      ],
      [ball(0.2, 0.25, 0.2, 0.72, 2.52, 0, 14 * n + 2), LIGHT],
      [
        lathe(
          [
            [0.1, 2.3],
            [0.17, 2.28],
            [0.12, 2.2],
            [0, 2.18],
          ],
          12 * n,
        ).translate(0.72, 0, 0),
        TRIM,
      ],
    ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2,
      p = (t: number) =>
        V(
          0.72 + Math.cos(a) * 0.25 * Math.sin(0.5 + t * 2.14),
          2.78 - t * 0.5,
          Math.sin(a) * 0.25 * Math.sin(0.5 + t * 2.14),
        );
    for (let j = 0; j < 4; j++) out.push([rod(p(j / 4), p((j + 1) / 4), 0.012, 0.012, 4), DARK]);
  }
  return build(...out);
}

/** The great helmet, with steps up to a door in its collar. Its window looks along +z. */
export function helmet(full: boolean) {
  const k = full ? 1 : 0.5,
    n = (v: number) => Math.max(6, Math.round(v * k)),
    out: Piece[] = [
      [new THREE.SphereGeometry(1, n(110), n(70), 0, PI * 2, 0, 2.52).scale(8.9, 9.3, 9.1).translate(0, 12.6, 0), BODY],
      // the neck, with the notches that lock helmet to collar
      [
        lathe(
          [
            [5.3, 5.2],
            [7.0, 5.0],
            [7.3, 4.7],
            [7.3, 4.1],
            [6.9, 3.8],
          ],
          n(90),
        ),
        TRIM,
      ],
      [
        lathe(
          [
            [7.0, 3.9],
            [7.9, 3.7],
            [8.1, 3.4],
            [8.1, 2.9],
            [7.4, 2.7],
          ],
          n(90),
        ),
        TRIM,
      ],
      // the collar that lay on the diver's shoulders, half in the sand
      [
        lathe(
          [
            [7.3, 3.0],
            [8.4, 2.75],
            [10.2, 2.0],
            [11.6, 0.7],
            [12.3, -0.9],
            [12.4, -2.4],
          ],
          n(90),
        ).scale(1, 1, 0.94),
        BODY,
      ],
      [
        lathe(
          [
            [11.3, 1.45],
            [11.75, 1.4],
            [12.5, 0.1],
            [12.4, -0.2],
            [11.9, 0],
          ],
          n(90),
        ).scale(1, 1, 0.94),
        TRIM,
      ],
    ];
  for (let i = 0; i < 14; i++) {
    // studs and wing nuts round the collar
    const a = (i / 14) * PI * 2 + 0.224,
      x = Math.sin(a) * 11.9,
      z = Math.cos(a) * 11.9 * 0.94,
      at = (g: THREE.BufferGeometry) => g.rotateY(a).translate(x, 0.8, z);
    out.push(
      [at(new THREE.CylinderGeometry(0.3, 0.36, 1.0, n(12)).translate(0, 0.35, 0)), TRIM],
      [at(new THREE.CylinderGeometry(0.5, 0.56, 0.34, 6).translate(0, 0.36, 0)), TRIM],
      [at(ball(0.62, 0.3, 0.14, 0, 0.82, 0, n(10))), TRIM],
    );
  }
  for (let i = 0; i < 4; i++) {
    const a = i * (PI / 2) + PI / 4;
    out.push([box(1.5, 0.75, 1.0, 0, 4.4, 7.3).rotateY(a), TRIM]);
  }
  if (full)
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * PI * 2;
      out.push([ball(0.11, 0.11, 0.11, Math.sin(a) * 7.36, 4.4, Math.cos(a) * 7.36, 6), DARK]);
    }
  const port = (turn: number, tip: number, r: number, far: number, bars: number) => {
    const put = (g: THREE.BufferGeometry) => g.translate(0, 0, far).rotateX(-tip).rotateY(turn).translate(0, 12.6, 0),
      bar = (t: number) => r * Math.sqrt(Math.max(0, 1 - t * t));
    out.push(
      [
        put(new THREE.CylinderGeometry(r * 1.12, r * 1.3, 2.4, n(56), 1, true).rotateX(PI / 2).translate(0, 0, -1)),
        BODY,
      ],
      [put(hoop(r * 1.12, r * 0.15, n(64)).translate(0, 0, 0.1)), TRIM],
      [put(hoop(r * 0.96, r * 0.07, n(60)).translate(0, 0, 0.42)), TRIM],
      [
        put(new THREE.SphereGeometry(r * 2.4, n(32), 8, 0, PI * 2, 0, 0.43).rotateX(PI / 2).translate(0, 0, -r * 2.22)),
        GLASS,
      ],
    );
    for (let i = 0; i < n(16); i++) {
      const a = (i / n(16)) * PI * 2;
      out.push([
        put(ball(r * 0.055, r * 0.055, r * 0.05, Math.sin(a) * r * 1.13, Math.cos(a) * r * 1.13, 0.1 + r * 0.15, 7)),
        DARK,
      ]);
    }
    for (let i = 1 - bars; i < bars; i += 2)
      for (const flip of [0, PI / 2]) {
        const t = i / bars;
        out.push([
          put(
            rod(V(t * r, -bar(t), 0), V(t * r, bar(t), 0), r * 0.042, r * 0.042, 7)
              .rotateZ(flip)
              .translate(0, 0, 0.62),
          ),
          TRIM,
        ]);
      }
  };
  port(0, 0, 3.9, 8.9, 0);
  port(1.38, 0, 2.6, 8.6, 3);
  port(-1.38, 0, 2.6, 8.6, 3);
  port(0, 1.02, 2.0, 8.9, 3);
  // the hinge and the clasp of the front window
  out.push(
    [rod(V(-4.9, 11.2, 8.7), V(-4.9, 14, 8.7), 0.42, 0.42, 12), TRIM],
    [box(1.4, 1.1, 0.5, -4.4, 12.6, 9.0), TRIM],
    [box(1.5, 0.8, 0.5, 4.6, 12.6, 9.1), TRIM],
    [rod(V(5.0, 12.6, 9.0), V(5.1, 12.6, 10.4), 0.24, 0.2, 10), TRIM],
    [ball(0.95, 0.4, 0.2, 5.1, 12.6, 10.5, 12), TRIM],
    // the elbow where air came in, and a hose that lies on the sand
    [rod(V(-3.4, 17.5, -7), V(-4, 18, -9.2), 1.05, 1.0, n(20)), TRIM],
    [new THREE.CylinderGeometry(1.35, 1.35, 0.5, 6).rotateX(PI / 2).translate(-4, 18, -9.3), TRIM],
    // the valve by the ear, for old air
    [rod(V(6.2, 9.2, 5.0), V(7.6, 8.8, 6.2), 0.9, 0.9, n(18)), TRIM],
    [
      new THREE.CylinderGeometry(1.25, 1.25, 0.6, n(20))
        .rotateX(PI / 2)
        .rotateY(0.85)
        .translate(7.8, 8.75, 6.35),
      TRIM,
    ],
    // the door in the collar
    [box(3.6, 4.4, 1.4, 0, 1.0, 10.9), BODY],
    [box(2.5, 3.6, 0.3, 0, 0.9, 11.62), GLASS],
    [box(3.9, 0.36, 1.7, 0, 3.3, 11.0), TRIM],
    [box(0.36, 4.2, 1.6, 1.62, 1.0, 11.1), TRIM],
    [box(0.36, 4.2, 1.6, -1.62, 1.0, 11.1), TRIM],
    [rod(V(0, -0.9, 11.8), V(0, 2.8, 11.8), 0.09), TRIM],
    [rod(V(-1.3, 1.1, 11.8), V(1.3, 1.1, 11.8), 0.07), TRIM],
  );
  for (let i = 0; i < 3; i++) out.push([box(3.4 + i * 0.7, 0.34, 0.9, 0, -0.5 - i * 0.3, 12.2 + i * 0.75), SKIN]);
  const hose = new THREE.CatmullRomCurve3([
    V(-4, 18, -9.4),
    V(-4.6, 17.4, -13.5),
    V(-7, 9, -17),
    V(-11, 1.2, -17.5),
    V(-17, 0.5, -12),
    V(-20, 0.6, -3),
    V(-17.5, 0.5, 5),
    V(-20, 0.4, 11),
  ]);
  out.push([new THREE.TubeGeometry(hose, n(90), 0.85, n(14)), DARK]);
  for (let i = 1; i < n(60); i++) {
    const t = i / n(60),
      g = new THREE.TorusGeometry(0.88, 0.1, 5, n(12)),
      d = hose.getTangentAt(t),
      p = hose.getPointAt(t);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d));
    out.push([g.translate(p.x, p.y, p.z), DARK]);
  }
  // a ladder, for whoever polishes the glass
  for (const s of [-0.65, 0.65]) out.push([rod(V(6.6 + s, -0.8, 14.6), V(5.6 + s, 13.4, 10.6), 0.13, 0.12), SKIN]);
  for (let i = 0; i < 13; i++) {
    const t = (i + 1) / 14;
    out.push([
      rod(V(5.95 - t, -0.8 + 14.2 * t, 14.6 - 4 * t), V(7.25 - t, -0.8 + 14.2 * t, 14.6 - 4 * t), 0.085),
      SKIN,
    ]);
  }
  return build(...out);
}

/** Where the chain runs: up from the ring of the anchor, and in a long curve to the bow of the ship. */
export const chainAt = (t: number) =>
  V(1.8 + 24.2 * t ** 1.25, 14.3 + (TOP - 15.9) * t - Math.sin(PI * t) * 5, 8.8 * t - 0.8);
/** An anchor of the old kind, one arm deep in the sand, with a wooden bar across its top. */
export function anchor(full: boolean) {
  const n = full ? 1 : 0.5,
    out: Piece[] = [],
    lean = new THREE.Matrix4().makeRotationZ(-0.14).setPosition(0, 0.6, 0),
    add = (g: THREE.BufferGeometry, role: number) => out.push([g.applyMatrix4(lean), role]);
  // shank: eight-sided, and thicker toward the crown
  add(new THREE.CylinderGeometry(0.42, 0.8, 11.6, 8).translate(0, 6.2, 0), BODY);
  add(new THREE.CylinderGeometry(0.62, 0.62, 1.7, 8).translate(0, 11.2, 0), BODY);
  const arm = (t: number) => V(Math.sin(t) * 6.6, 6.9 - Math.cos(t) * 6.6, 0);
  for (const s of [1, -1])
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 1.12,
        b = ((i + 1) / 12) * 1.12;
      add(rod(arm(s * a), arm(s * b), 0.88 - i * 0.042, 0.88 - (i + 1) * 0.042, 8), BODY);
    }
  add(ball(1.15, 0.95, 0.95, 0, 0.25, 0, 16 * n), BODY);
  for (const s of [1, -1]) {
    // flukes: broad blades that end in a point
    const blade = new THREE.CylinderGeometry(1, 1, 0.34, 3).rotateX(PI / 2),
      p = blade.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXY(i, p.getX(i) * 1.55, p.getY(i) * 2.1);
    blade.computeVertexNormals();
    add(
      blade
        .rotateY(PI / 2)
        .rotateZ(s * -0.62)
        .translate(s * 5.55, 4.55, 0),
      BODY,
    );
    add(new THREE.ConeGeometry(0.42, 1.8, 6).rotateZ(s * -0.55).translate(s * 6.55, 5.6, 0), BODY);
    // the bar: two halves of oak that taper, bound with iron
    add(rod(V(0, 10.9, s * 0.3), V(0, 10.9, s * 6.3), 0.72, 0.4, 8), SKIN);
    for (const z of [0.9, 2.3, 3.8, 5.3])
      add(
        new THREE.CylinderGeometry(0.76 - z * 0.05, 0.78 - z * 0.05, 0.36, 12)
          .rotateX(PI / 2)
          .translate(0, 10.9, s * z),
        DARK,
      );
  }
  add(new THREE.TorusGeometry(1.25, 0.24, 10, 28 * n).translate(0, 13.0, 0), BODY);
  return build(...out);
}
/** Links, each turned a quarter from the one before. */
export function chain(full: boolean) {
  const out: Piece[] = [],
    N = full ? 46 : 32,
    long = 62 / N,
    q = new THREE.Quaternion(),
    turn = new THREE.Quaternion();
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N,
      p = chainAt(t),
      d = chainAt(t + 0.005)
        .sub(chainAt(t - 0.005))
        .normalize(),
      g = new THREE.TorusGeometry(0.42, 0.13, full ? 7 : 5, full ? 16 : 10),
      v = g.attributes.position;
    for (let j = 0; j < v.count; j++) v.setY(j, v.getY(j) + Math.sign(v.getY(j)) * Math.max(0, long * 0.62 - 0.42));
    q.setFromUnitVectors(V(0, 1, 0), d);
    turn.setFromAxisAngle(V(0, 1, 0), (i % 2) * (PI / 2) + i * 0.05);
    g.applyQuaternion(q.multiply(turn));
    out.push([g.translate(p.x, p.y, p.z), BODY]);
  }
  return build(...out);
}

/** A tall ship from below: a planked hull with a deep keel, a rudder, two masts and their sails. Forty-six metres long, bow at +z. */
export function tallShip(full: boolean) {
  const A = full ? 44 : 22,
    B = full ? 18 : 10,
    p: number[] = [],
    index: number[] = [],
    at = (u: number, v: number) => {
      // u: -1 at the stern, 1 at the bow. v: 0 at the keel, 1 at the rail.
      const fore = Math.max(0, u),
        aft = Math.max(0, -u),
        wide = 5.4 * (1 - fore ** 2.6) * (1 - 0.42 * aft ** 3),
        fine = 1 + 1.7 * fore ** 2 + 1.5 * aft ** 1.6, // the ends are sharp under water and full above it
        x = wide * Math.min(1, v * 1.02) ** (0.42 * fine),
        y = -4.6 + 8.6 * v + 2.2 * fore ** 3 * v + 1.9 * aft ** 3 * v + 1.3 * fore ** 4 * (1 - v);
      return [x, y, u * 21 + 2.6 * fore ** 2 * v - 0.8 * aft ** 2 * v];
    };
  for (const s of [1, -1])
    for (let i = 0; i <= A; i++)
      for (let j = 0; j <= B; j++) {
        const [x, y, z] = at((i / A) * 2 - 1, j / B),
          o = p.length / 3;
        p.push(x * s, y, z);
        if (i < A && j < B) index.push(o, o + B + 1, o + 1, o + 1, o + B + 1, o + B + 2);
      }
  const hull = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  hull.setIndex(index);
  hull.computeVertexNormals();
  const sail = (x: number, y: number, z: number, w: number, h: number) => {
      const g = new THREE.PlaneGeometry(w, h, 10, 8),
        q = g.attributes.position;
      for (let i = 0; i < q.count; i++)
        q.setZ(i, 1.6 * Math.cos((q.getX(i) / w) * PI) * Math.cos((q.getY(i) / h) * 2.4));
      g.computeVertexNormals();
      return g.translate(x, y, z);
    },
    out: Piece[] = [
      [hull, BODY],
      [box(0.5, 0.9, 40, 0, -4.9, 0), DARK],
      [box(0.42, 6.4, 2.0, 0, -1.9, -21.8), DARK],
      [rod(V(0, 4, 22), V(0, 7, 33), 0.4, 0.2, 8), DARK],
      [rod(V(0, -3, 7), V(0, 30, 7), 0.55, 0.3, 10), DARK],
      [rod(V(0, -3, -9), V(0, 26, -9), 0.5, 0.28, 10), DARK],
    ];
  for (const [z, y, w, h] of [
    [7.6, 11, 15, 9],
    [7.6, 20, 12, 7],
    [-8.4, 10, 13, 8],
    [-8.4, 18, 10, 6],
  ])
    out.push(
      [sail(0, y, z, w, h), SKIN],
      [rod(V(-w * 0.52, y + h * 0.5, z), V(w * 0.52, y + h * 0.5, z), 0.2, 0.2, 6), DARK],
    );
  return build(...out);
}
