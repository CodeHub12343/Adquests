import {
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { palette } from '@/theme/tokens';
import { drawFace, faceSize, type Face } from './face';
import { buildPhone } from './phone';
import type { Arm, Pose } from './pose';
import type { Framing, Part } from './types';

/** Heights are in the robot's own units: the ground is 0 and the top of the headphones is about 3.3. */
const hip = 0.74;
const upperArm = 0.4;
const forearm = 0.36;

type ArmParts = { shoulder: Group; elbow: Group; hand: Group; fingers: Group[]; thumb: Group };

/** Where the phone is held, from the middle of the robot's hips: up at its side, screen facing us. */
const held = { at: [1.5, 1.16, 0.3], tilt: -0.09 } as const;

export function buildRobot(framing: Framing) {
  const shell = new MeshStandardMaterial({ color: palette.shell, roughness: 0.42 });
  const accent = new MeshStandardMaterial({ color: palette.money, roughness: 0.46 });
  const warm = new MeshStandardMaterial({ color: palette.coral, roughness: 0.5 });
  const joint = new MeshStandardMaterial({ color: palette.deep, roughness: 0.62 });
  const screen = new MeshStandardMaterial({ color: palette.ink, roughness: 0.22 });

  const part = (geometry: BufferGeometry, material: Material, parent: Object3D, at: readonly [number, number, number] = [0, 0, 0]) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...at);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const named = (name: Part, parent: Object3D) => {
    const group = new Group();
    group.userData.part = name;
    parent.add(group);
    return group;
  };
  /** A flat plate with properly round corners and a soft edge. */
  const plate = (width: number, height: number, corner: number, depth: number) => {
    const [x, y] = [width / 2, height / 2];
    const s = new Shape();
    s.moveTo(-x + corner, -y);
    s.lineTo(x - corner, -y).absarc(x - corner, -y + corner, corner, -Math.PI / 2, 0);
    s.lineTo(x, y - corner).absarc(x - corner, y - corner, corner, 0, Math.PI / 2);
    s.lineTo(-x + corner, y).absarc(-x + corner, y - corner, corner, Math.PI / 2, Math.PI);
    s.lineTo(-x, -y + corner).absarc(-x + corner, -y + corner, corner, Math.PI, Math.PI * 1.5);
    return new ExtrudeGeometry(s, { depth, curveSegments: 20, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 5 });
  };
  const play = (size: number, depth: number) => {
    const s = new Shape();
    s.moveTo(-0.72 * size, 0.92 * size);
    s.lineTo(0.95 * size, 0);
    s.lineTo(-0.72 * size, -0.92 * size);
    s.closePath();
    return new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: size * 0.2, bevelThickness: size * 0.16, bevelSegments: 4 });
  };

  /** root turns, body crouches and leans, and the feet stay where they are. */
  const root = new Group();
  const lift = new Group();
  root.add(lift);

  const legs = ([-1, 1] as const).map((side) => {
    const leg = named('leg', lift);
    leg.position.x = side * 0.31;
    part(new RoundedBoxGeometry(0.46, 0.25, 0.7, 5, 0.12), shell, leg, [0, 0.17, 0.09]);
    part(new RoundedBoxGeometry(0.49, 0.09, 0.74, 4, 0.045), accent, leg, [0, 0.045, 0.09]);
    const shin = new Group();
    shin.position.y = 0.24;
    leg.add(shin);
    part(new CylinderGeometry(0.12, 0.12, 0.6, 24), joint, shin, [0, 0.26, 0]);
    part(new CapsuleGeometry(0.17, 0.12, 8, 28), shell, shin, [0, 0.2, 0]);
    return shin;
  });

  const body = named('chest', lift);
  body.position.y = hip;
  part(new SphereGeometry(0.4, 32, 20), joint, body, [0, 0.08, 0]).scale.set(1, 0.5, 0.86);
  part(new RoundedBoxGeometry(1.1, 0.98, 0.86, 10, 0.4), shell, body, [0, 0.56, 0]);
  part(plate(0.5, 0.3, 0.13, 0.05), screen, body, [0, 0.6, 0.39]);
  part(play(0.115, 0.05), accent, body, [0, 0.6, 0.47]);
  part(new CylinderGeometry(0.17, 0.2, 0.26, 28), joint, body, [0, 1.12, 0]);

  const head = named('head', body);
  head.position.y = 1.16;
  const skull = new Group();
  skull.position.y = 0.62;
  head.add(skull);
  part(new RoundedBoxGeometry(1.66, 1.22, 1.24, 12, 0.52), shell, skull);
  part(plate(1.3, 0.82, 0.32, 0.1), screen, skull, [0, -0.02, 0.53]);
  const picture = document.createElement('canvas');
  picture.width = faceSize.width;
  picture.height = faceSize.height;
  const pen = picture.getContext('2d')!;
  const texture = new CanvasTexture(picture);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const face = new Mesh(new PlaneGeometry(1.24, 0.775), new MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }));
  face.position.set(0, -0.02, 0.672);
  skull.add(face);

  const band = part(new TorusGeometry(0.9, 0.075, 16, 56, Math.PI), accent, skull, [0, 0, -0.04]);
  band.scale.y = 0.8;
  ([-1, 1] as const).forEach((side) => {
    const cushion = part(new CylinderGeometry(0.33, 0.33, 0.13, 40), joint, skull, [side * 0.84, -0.03, -0.04]);
    cushion.rotation.z = Math.PI / 2;
    const cup = part(new CylinderGeometry(0.24, 0.31, 0.15, 40), accent, skull, [side * 0.96, -0.03, -0.04]);
    cup.rotation.z = side * -Math.PI / 2;
    const cap = part(new CylinderGeometry(0.13, 0.13, 0.04, 32), warm, skull, [side * 1.04, -0.03, -0.04]);
    cap.rotation.z = Math.PI / 2;
  });

  const makeArm = (side: -1 | 1): ArmParts => {
    const shoulder = named('arm', body);
    shoulder.position.set(side * 0.6, 0.84, 0);
    shoulder.rotation.order = 'ZXY';
    part(new SphereGeometry(0.17, 28, 20), joint, shoulder);
    part(new CapsuleGeometry(0.125, upperArm - 0.16, 8, 24), shell, shoulder, [0, -upperArm / 2 - 0.02, 0]);
    const elbow = new Group();
    elbow.position.y = -upperArm;
    elbow.rotation.order = 'ZXY';
    shoulder.add(elbow);
    part(new SphereGeometry(0.115, 24, 18), joint, elbow);
    part(new CapsuleGeometry(0.135, forearm - 0.18, 8, 24), shell, elbow, [0, -forearm / 2 - 0.02, 0]);
    part(new CylinderGeometry(0.1, 0.1, 0.1, 24), joint, elbow, [0, -forearm - 0.02, 0]);

    const hand = new Group();
    hand.position.y = -forearm - 0.16;
    hand.scale.setScalar(1.18);
    elbow.add(hand);
    part(new RoundedBoxGeometry(0.29, 0.25, 0.17, 6, 0.08), shell, hand);
    const fingers = [-1, 0, 1].map((i) => {
      const finger = new Group();
      finger.position.set(i * 0.092, -0.1, 0.02);
      finger.rotation.z = i * 0.13;
      hand.add(finger);
      part(new CapsuleGeometry(0.049, 0.11, 6, 16), shell, finger, [0, -0.085, 0]);
      return finger;
    });
    const thumb = new Group();
    thumb.position.set(-side * 0.12, 0, 0.03);
    hand.add(thumb);
    part(new CapsuleGeometry(0.064, 0.09, 6, 16), shell, thumb, [0, -0.1, 0]);
    return { shoulder, elbow, hand, fingers, thumb };
  };
  // The robot faces us, so its right hand is on the left of the picture. "right" here means the right of the picture.
  const left = makeArm(-1);
  const right = makeArm(1);

  const phone = framing === 'phone' ? buildPhone({ shell, accent, joint, part, plate, play }) : null;
  if (phone) {
    phone.group.position.set(...held.at);
    phone.group.rotation.z = held.tilt;
    phone.group.userData.part = 'phone' satisfies Part;
    body.add(phone.group);
    // The phone brings its own hand.
    right.hand.visible = false;
  }

  const shadow = new Mesh(new CircleGeometry(0.86, 56), new MeshBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.32, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.002, 0.08);
  shadow.scale.y = 0.72;
  root.add(shadow);

  const setArm = (arm: ArmParts, side: -1 | 1, a: Arm) => {
    arm.shoulder.rotation.set(-a.swing, 0, side * a.lift);
    arm.elbow.rotation.set(-a.bend, 0, side * a.raise);
    arm.fingers.forEach((f) => (f.rotation.x = -a.curl * 2.3));
    arm.thumb.rotation.z = -side * 0.95 * (1 - a.thumb);
    arm.thumb.position.y = -0.07 * a.thumb;
    arm.hand.rotation.z = side * (a.wrist ?? 0) * 1.5;
  };

  if (framing === 'head') {
    legs.forEach((shin) => (shin.parent!.visible = false));
    body.children.forEach((c) => (c.visible = c === head));
    shadow.visible = false;
  }

  let drawn = '';

  return {
    root,
    phone,
    pose(p: Pose) {
      lift.position.y = p.height;
      body.position.set(p.lean * -0.5, hip - p.crouch, 0);
      body.rotation.z = p.lean;
      legs.forEach((shin) => (shin.scale.y = 1 - p.crouch * 1.7));
      head.rotation.set(p.nod, p.turn, p.tilt, 'YXZ');
      setArm(left, -1, p.left);
      setArm(right, 1, p.right);
      const size = 1 - p.height * 0.5;
      shadow.scale.set(size, size * 0.72, 1);
    },
    /** Redraws the face only when something in it has changed. */
    face(f: Face) {
      const key = [f.eyes, f.mouth, f.blink.toFixed(1), f.x.toFixed(2), f.y.toFixed(2), f.talk.toFixed(1)].join();
      if (key === drawn) return;
      drawn = key;
      drawFace(pen, f, palette.money);
      texture.needsUpdate = true;
    },
    dispose() {
      root.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        (o.material as Material).dispose();
      });
      texture.dispose();
      phone?.dispose();
    },
  };
}

export type RobotModel = ReturnType<typeof buildRobot>;
