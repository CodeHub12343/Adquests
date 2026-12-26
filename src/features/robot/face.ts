import type { Eyes, Mouth } from './pose';

export const faceSize = { width: 512, height: 320 };

export type Face = {
  eyes: Eyes;
  mouth: Mouth;
  /** 0 is open and 1 is shut. */
  blink: number;
  /** Where it's looking, from -1 to 1 each way. */
  x: number;
  y: number;
  /** How far the mouth is open while it talks, from 0 to 1. */
  talk: number;
};

/** Draws the face for its screen. One flat colour, no glow. */
export function drawFace(g: CanvasRenderingContext2D, face: Face, ink: string) {
  const { width, height } = faceSize;
  g.clearRect(0, 0, width, height);
  g.fillStyle = ink;
  g.strokeStyle = ink;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  const cx = width / 2 + face.x * 34;
  const cy = height / 2 - 26 + face.y * 22;
  const gap = 104;

  const pill = (x: number, y: number, w: number, h: number) => {
    g.beginPath();
    g.roundRect(x - w / 2, y - h / 2, w, h, Math.min(w, h) / 2);
    g.fill();
  };
  const curve = (x: number, y: number, w: number, bend: number, weight: number) => {
    g.lineWidth = weight;
    g.beginPath();
    g.moveTo(x - w / 2, y);
    g.quadraticCurveTo(x, y + bend * 2, x + w / 2, y);
    g.stroke();
  };

  ([-1, 1] as const).forEach((side) => {
    const x = cx + side * gap;
    const kind = face.eyes === 'wink' ? (side === 1 ? 'happy' : 'open') : face.eyes;
    if (kind === 'happy') curve(x, cy + 16, 78, -27, 23);
    else if (kind === 'closed') curve(x, cy + 2, 74, 17, 21);
    else {
      const w = kind === 'wide' ? 70 : 60;
      const h = kind === 'wide' ? 98 : kind === 'sad' ? 70 : 88;
      pill(x, cy, w + face.blink * 14, Math.max(16, h * (1 - face.blink)));
      if (kind === 'sad') {
        // A lid that slopes away from the middle.
        g.save();
        g.globalCompositeOperation = 'destination-out';
        g.beginPath();
        g.moveTo(x - 50, cy - 56);
        g.lineTo(x + 50, cy - 56);
        g.lineTo(x + 50, cy + (side === 1 ? 4 : -36));
        g.lineTo(x - 50, cy + (side === 1 ? -36 : 4));
        g.fill();
        g.restore();
      }
    }
  });

  const my = cy + 82;
  if (face.talk > 0.02) pill(cx, my + 6, 66 - face.talk * 12, 16 + face.talk * 40);
  else if (face.mouth === 'laugh') {
    g.beginPath();
    g.moveTo(cx - 44, my - 10);
    g.lineTo(cx + 44, my - 10);
    g.quadraticCurveTo(cx + 40, my + 40, cx, my + 40);
    g.quadraticCurveTo(cx - 40, my + 40, cx - 44, my - 10);
    g.fill();
  } else if (face.mouth === 'oh') pill(cx, my + 4, 34, 38);
  else if (face.mouth === 'flat') curve(cx, my + 2, 42, 2, 16);
  else if (face.mouth === 'sad') curve(cx, my + 16, 62, -13, 17);
  else curve(cx, my - 6, 74, 17, 18);
}
