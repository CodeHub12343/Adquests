import { BoxGeometry, CanvasTexture, CapsuleGeometry, CylinderGeometry, type ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type BufferGeometry, type Material } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { palette } from '@/theme/tokens';

/** What's on the phone the robot holds. */
export type Screen = {
  /** Changes whenever something new happens on the phone. Each change is a tap of its thumb. */
  step: string;
  kind: 'watch' | 'ask' | 'rate' | 'write' | 'paid';
  /** Address of the picture of the product. */
  picture: string;
  /** Solid colour behind the product, as hex. */
  fill: string;
  /** Large words, such as "60s" or "$6.00". */
  words: string;
  /** Steps in the ad, and how many are finished. */
  parts: number;
  done: number;
  /** A wrong answer was just picked. */
  wrong?: boolean;
};

const size = { width: 420, height: 780 };
const phoneSize = { width: 0.94, height: 1.68 };
/** The phone's own colours: a dark screen, and lime for "done". */
const look = { case: '#1C2B33', screen: '#0A151B', line: '#33454E', yes: '#B9EC32' };

const star = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const at = (i * Math.PI) / 5 - Math.PI / 2;
    const by = i % 2 ? r * 0.46 : r;
    g.lineTo(x + Math.cos(at) * by, y + Math.sin(at) * by);
  }
  g.closePath();
};

const answerAt = [392, 516] as const;
const starAt = (i: number) => 58 + i * 76;

/** Draws the screen. `since` is the seconds since this step began. Flat colours only. */
function drawScreen(g: CanvasRenderingContext2D, s: Screen, picture: HTMLImageElement | null, since: number, font: string) {
  const { width, height } = size;
  const middle = width / 2;
  const block = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };
  const words = (text: string, y: number, px: number, weight: number, fill: string = palette.white) => {
    g.fillStyle = fill;
    g.font = `${weight} ${px}px ${font}`;
    g.fillText(text, middle, y, width - 40);
  };
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineCap = g.lineJoin = 'round';
  g.fillStyle = look.screen;
  g.fillRect(0, 0, width, height);

  // One block for each step of the ad.
  const each = (width - 88 - 10 * (s.parts - 1)) / s.parts;
  for (let i = 0; i < s.parts; i++) {
    const x = 44 + i * (each + 10);
    block(x, 652, each, 32, 12, look.line);
    const full = i < s.done ? 1 : i === s.done && s.kind === 'watch' ? Math.min(1, since / 3.4) : 0;
    if (full) block(x, 652, Math.max(24, each * full), 32, 12, look.yes);
  }

  if (s.kind === 'paid') {
    const grown = Math.min(1, since / 0.28);
    const r = 92 * (1 + Math.sin(grown * Math.PI) * 0.12);
    block(middle - r, 230 - r, r * 2, r * 2, r, look.yes);
    g.strokeStyle = look.screen;
    g.lineWidth = 24;
    g.beginPath();
    g.moveTo(middle - 40, 234);
    g.lineTo(middle - 11, 263);
    g.lineTo(middle + 42, 202);
    g.stroke();
    words('Paid', 402, 58, 600);
    words(s.words, 518, s.words.length > 5 ? 108 : 124, 800);
  } else if (s.kind === 'watch') {
    block(36, 64, width - 72, 356, 44, s.fill);
    if (picture?.naturalWidth) {
      const by = Math.min(300 / picture.naturalWidth, 290 / picture.naturalHeight);
      const [w, h] = [picture.naturalWidth * by, picture.naturalHeight * by];
      g.drawImage(picture, (width - w) / 2 + Math.sin(since * 1.7) * 14, 242 - h / 2 - Math.abs(Math.sin(since * 3.4)) * 12, w, h);
    }
    words(s.words, 536, 128, 800);
  } else if (s.kind === 'ask') {
    g.strokeStyle = palette.white;
    g.lineWidth = 12;
    g.beginPath();
    g.arc(middle, 208, 86, 0, Math.PI * 2);
    g.stroke();
    words('?', 216, 118, 800);
    answerAt.forEach((y, i) => {
      const chosen = i === 1 && s.wrong;
      block(44, y - 48, width - 88, 96, 48, chosen ? palette.coral : palette.white);
      block(126, y - 9, 168, 18, 9, look.screen);
    });
  } else if (s.kind === 'rate') {
    const given = Math.min(4, Math.max(0, Math.floor((since - 0.35) / 0.22) + 1));
    for (let i = 0; i < 5; i++) {
      star(g, starAt(i), 250, 32);
      g.fillStyle = i < given ? palette.money : look.line;
      g.fill();
    }
    words('My rating', 402, 52, 600);
    words(`${given}/5`, 518, 132, 800);
  } else {
    block(36, 64, width - 72, 356, 44, palette.white);
    [256, 210, 256, 130].forEach((w, i) => {
      const typed = Math.min(1, Math.max(0, since / 0.5 - i));
      if (typed) block(76, 122 + i * 68, w * typed, 24, 12, look.screen);
    });
    words('My words', 536, 74, 800);
  }

  // Where the robot is touching the screen.
  const touch = touchAt(s, since);
  if (touch) {
    g.strokeStyle = palette.white;
    g.lineWidth = 12;
    g.beginPath();
    g.arc(touch.x, touch.y, 26 + touch.grown * 44, 0, Math.PI * 2);
    g.stroke();
  }
}

/** The ring that spreads from each touch: on the answer it picked, then on each star. */
function touchAt(s: Screen, since: number) {
  if (s.kind === 'ask' && s.wrong && since < 0.6) return { x: size.width / 2, y: answerAt[1], grown: since / 0.6 };
  if (s.kind !== 'rate') return null;
  const i = Math.floor((since - 0.3) / 0.22);
  return i >= 0 && i < 4 ? { x: starAt(i), y: 250, grown: ((since - 0.3) % 0.22) / 0.22 } : null;
}

type Kit = {
  shell: Material;
  accent: Material;
  joint: Material;
  part: (geometry: BufferGeometry, material: Material, parent: Group, at?: readonly [number, number, number]) => Mesh;
  plate: (width: number, height: number, corner: number, depth: number) => ExtrudeGeometry;
  play: (size: number, depth: number) => ExtrudeGeometry;
};

/** Turned towards the robot while it does something, and out to us to show what it was paid. */
const turned = { busy: -0.44, showing: -0.16 };

/** The phone, and the hand around it. The arm ends just below and behind it, so the two always meet. */
export function buildPhone({ shell, accent, joint, part, plate, play }: Kit) {
  const group = new Group();
  group.rotation.y = turned.showing;
  const { width, height } = phoneSize;
  const body = new MeshStandardMaterial({ color: look.case, roughness: 0.34 });
  part(plate(width - 0.07, height - 0.07, 0.1, 0.05), body, group, [0, 0, -0.05]);

  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const pen = canvas.getContext('2d')!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  // The screen lights itself, so its colours match the page.
  const glass = new Mesh(new PlaneGeometry(width - 0.1, height - 0.12), new MeshBasicMaterial({ map: texture, toneMapped: false }));
  glass.position.z = 0.037;
  group.add(glass);
  // Seen from behind, once someone turns the robot round.
  const mark = part(play(0.13, 0.03), accent, group, [0, 0.34, -0.09]);
  mark.rotation.y = Math.PI;
  part(new BoxGeometry(0.03, 0.24, 0.045), body, group, [width / 2 + 0.005, 0.4, -0.02]);

  // The palm is behind the lower half. Fingers come round one edge and the thumb round the other.
  part(new RoundedBoxGeometry(0.62, 0.5, 0.2, 6, 0.1), shell, group, [0.06, -0.48, -0.2]);
  part(new CylinderGeometry(0.1, 0.1, 0.16, 24), joint, group, [-0.12, -0.72, -0.2]).rotation.z = -0.5;
  [0, 1, 2].forEach((i) => {
    const y = -0.33 - i * 0.155;
    part(new CapsuleGeometry(0.072, 0.2, 6, 18), shell, group, [width / 2 - 0.1, y, -0.16]).rotation.z = Math.PI / 2;
    part(new CapsuleGeometry(0.072, 0.07, 6, 18), shell, group, [width / 2 + 0.03, y, 0.0]).rotation.set(0, 0.75, Math.PI / 2);
  });
  const thumb = new Group();
  thumb.position.set(-width / 2 - 0.03, -0.62, -0.02);
  group.add(thumb);
  part(new CapsuleGeometry(0.095, 0.24, 8, 20), shell, thumb, [0, 0.1, 0.03]).rotation.set(0.1, 0, -0.32);

  const font = getComputedStyle(document.body).fontFamily;
  const pictures = new Map<string, HTMLImageElement>();
  const pictureOf = (address: string) => {
    let img = pictures.get(address);
    if (!img) {
      img = new Image();
      img.onload = () => (stale = true);
      img.src = address;
      pictures.set(address, img);
    }
    return img;
  };
  let shown: Screen | null = null;
  let since = 0;
  let wait = 0;
  let stale = true;

  return {
    group,
    show(next: Screen) {
      if (shown?.step !== next.step) since = 0;
      shown = next;
      stale = true;
      pictureOf(next.picture);
    },
    /** Moves the thumb and redraws the screen, at most 24 times a second. */
    step(dt: number, calm: boolean) {
      since += dt;
      wait -= dt;
      const press = calm || since > 0.42 ? 0 : Math.sin((since / 0.42) * Math.PI);
      thumb.rotation.set(press * 0.3, 0, -press * 0.55);
      const facing = shown?.kind === 'paid' ? turned.showing : turned.busy;
      group.rotation.y += (facing - group.rotation.y) * (calm ? 1 : 1 - Math.exp(-dt * 7));
      if (!shown || (!stale && (calm || wait > 0 || (shown.kind !== 'watch' && since > 2.6)))) return;
      wait = 1 / 24;
      stale = false;
      drawScreen(pen, shown, pictureOf(shown.picture), calm ? 9 : since, font);
      texture.needsUpdate = true;
    },
    dispose: () => texture.dispose(),
  };
}

export type Phone = ReturnType<typeof buildPhone>;
