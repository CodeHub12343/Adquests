import { DirectionalLight, HemisphereLight, NeutralToneMapping, PCFSoftShadowMap, PerspectiveCamera, PMREMGenerator, Raycaster, Scene, Vector2, WebGLRenderer, type Object3D } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildRobot } from './model';
import type { Screen } from './phone';
import { holding, moodPose, phonePose, trickPose, type Arm, type Pose } from './pose';
import { reactions, shapes, trickSeconds, type Framing, type Mood, type Part, type Trick } from './types';

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const fullTurn = Math.PI * 2;

type Options = {
  framing: Framing;
  mood: Mood;
  /** Which way it stands, in radians. */
  facing: number;
  /** No idle movement and no tricks. It can still be turned by hand. */
  calm: boolean;
  /** What's on its phone. */
  screen?: Screen;
  /** Someone tapped the phone. */
  onPhone?: () => void;
  /** Keeps the drawing so it can be saved as a picture. */
  keep?: boolean;
};

export type Stage = {
  set: (next: Partial<Pick<Options, 'mood' | 'calm' | 'facing' | 'screen'>>) => void;
  play: (trick: Trick) => void;
  /** Turns it by hand, in radians. */
  turn: (by: number) => void;
  /** Where to look, from -1 to 1 each way. */
  look: (x: number, y: number) => void;
  /** Which part is under this point of the picture, from 0 to 1 each way. */
  partAt: (x: number, y: number) => Part | null;
  tap: (x: number, y: number) => void;
  resize: () => void;
  run: (on: boolean) => void;
  draw: () => void;
  destroy: () => void;
};

const easeArm = (from: Arm, to: Arm, k: number): Arm => ({
  lift: from.lift + (to.lift - from.lift) * k,
  swing: from.swing + (to.swing - from.swing) * k,
  bend: from.bend + (to.bend - from.bend) * k,
  raise: from.raise + (to.raise - from.raise) * k,
  curl: from.curl + (to.curl - from.curl) * k,
  thumb: from.thumb + (to.thumb - from.thumb) * k,
  wrist: (from.wrist ?? 0) + ((to.wrist ?? 0) - (from.wrist ?? 0)) * k,
});

/** Draws the robot on a canvas and keeps it moving. Nothing here knows about React. */
export function createStage(canvas: HTMLCanvasElement, options: Options): Stage {
  let { mood, calm, facing, screen } = options;
  const { framing, keep = false } = options;

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: keep });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const light = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const surroundings = light.fromScene(room, 0.035);
  scene.environment = surroundings.texture;
  scene.environmentIntensity = 0.5;
  scene.add(new HemisphereLight('#ffffff', '#5f7d70', 0.75));
  const sun = new DirectionalLight('#fff6e4', 2.3);
  sun.position.set(-2.6, 5.2, 4.4);
  sun.target.position.set(0, 1.5, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -2.4, right: 2.4, top: 2.6, bottom: -2.4, near: 1, far: 12 });
  scene.add(sun, sun.target);

  const robot = buildRobot(framing);
  scene.add(robot.root);

  const camera = new PerspectiveCamera(24, shapes[framing], 0.1, 40);
  if (framing === 'full') {
    camera.position.set(0, 2.15, 9.6);
    camera.lookAt(0, 1.72, 0);
  } else if (framing === 'phone') {
    camera.fov = 21.6;
    camera.position.set(0.38, 2.1, 9.6);
    camera.lookAt(0.38, 1.66, 0);
  } else {
    camera.position.set(0, 2.72, 4.7);
    camera.lookAt(0, 2.54, 0);
  }

  const phone = robot.phone;
  if (screen) phone?.show(screen);
  const rest = (time: number) => (phone && screen ? phonePose(screen, time) : moodPose(mood, time));

  let current: Pose = rest(0);
  let gaze = { x: 0, y: 0 };
  let eyes = { x: 0, y: 0 };
  let yaw = facing;
  let push = 0;
  let held = 0;
  let trick: { name: Trick; at: number } | null = null;
  let clock = 0;
  let blink = 0;
  let nextBlink = 2;
  let last = 0;
  let frame = 0;

  const step = (dt: number) => {
    clock += dt;

    const resting = rest(calm ? 0 : clock);
    let goal = resting;
    if (trick) {
      trick.at += dt;
      if (trick.at >= trickSeconds[trick.name]) trick = null;
      else goal = trickPose(trick.name, trick.at, resting);
    }
    // It never lets go of the phone.
    if (phone) goal = { ...goal, left: trick?.name === 'hello' ? goal.right : goal.left, right: holding };
    phone?.step(dt, calm);

    // Arms and head ease towards the pose. Jumps and spins are already smooth, so they're used as they are.
    const quick = calm ? 1 : 1 - Math.exp(-dt * 11);
    const breath = calm ? 0 : Math.sin(clock * 1.9);
    const sees = mood === 'asleep' ? 0 : 1;
    eyes = { x: eyes.x + (gaze.x - eyes.x) * (calm ? 1 : 1 - Math.exp(-dt * 8)), y: eyes.y + (gaze.y - eyes.y) * (calm ? 1 : 1 - Math.exp(-dt * 8)) };
    current = {
      ...goal,
      left: easeArm(current.left, goal.left, quick),
      right: easeArm(current.right, goal.right, quick),
      turn: current.turn + (goal.turn + eyes.x * 0.55 * sees - current.turn) * quick,
      nod: current.nod + (goal.nod + eyes.y * 0.26 * sees - current.nod) * quick,
      tilt: current.tilt + (goal.tilt - eyes.x * 0.05 - current.tilt) * quick,
      lean: current.lean + (goal.lean - current.lean) * quick,
    };
    robot.pose({ ...current, crouch: goal.crouch + (goal.height > 0 ? 0 : 0.012 + breath * 0.012) });

    // A push keeps it turning for a while, then it comes round to face you again.
    held = Math.max(0, held - dt);
    if (!held) {
      yaw += push * dt;
      push *= Math.exp(-dt * 2.4);
      if (Math.abs(push) < 0.5) {
        const home = facing + Math.round((yaw - facing) / fullTurn) * fullTurn;
        yaw += (home - yaw) * (calm ? 1 : 1 - Math.exp(-dt * 2.6));
      }
    }
    robot.root.rotation.y = yaw + (goal.spin || 0);

    if (clock > nextBlink) {
      blink = 1;
      nextBlink = clock + 2.2 + Math.random() * 3.4;
    }
    blink = Math.max(0, blink - dt * 7);
    robot.face({
      eyes: goal.eyes,
      mouth: goal.mouth,
      blink: calm ? 0 : Math.sin(Math.min(1, blink) * Math.PI),
      x: clamp(eyes.x * sees + (phone ? goal.turn * 1.1 : 0), -1, 1),
      y: clamp(eyes.y * sees + (phone ? goal.nod : 0), -1, 1),
      talk: mood === 'talking' && !calm && !trick ? Math.abs(Math.sin(clock * 8.5) * Math.sin(clock * 3.3 + 1)) : 0,
    });
    renderer.render(scene, camera);
  };

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    // The first frame can be stamped earlier than the moment we started, so time never runs backwards here.
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    step(dt);
  };
  const run = (on: boolean) => {
    if (on === frame > 0) return;
    if (on) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  const resize = () => {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    if (!frame) step(0);
  };

  const ray = new Raycaster();
  const partAt = (x: number, y: number): Part | null => {
    ray.setFromCamera(new Vector2(x * 2 - 1, 1 - y * 2), camera);
    const hit = ray.intersectObject(robot.root, true)[0];
    for (let o: Object3D | null = hit?.object ?? null; o; o = o.parent) if (o.userData.part) return o.userData.part as Part;
    return null;
  };

  const play = (name: Trick) => {
    if (!calm) trick = { name, at: 0 };
  };

  resize();
  step(0);

  return {
    set(next) {
      mood = next.mood ?? mood;
      calm = next.calm ?? calm;
      facing = next.facing ?? facing;
      if (next.screen) {
        // What happens on the phone matters more than saying hello.
        if (screen?.step !== next.screen.step && trick?.name === 'hello') trick = null;
        screen = next.screen;
        phone?.show(next.screen);
      }
      if (calm) trick = null;
      if (!frame) step(0);
    },
    play,
    turn(by) {
      yaw += by;
      push = clamp(by * 60, -14, 14);
      held = 0.09;
      if (!frame) step(0);
    },
    look(x, y) {
      gaze = { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
      if (!frame) step(0);
    },
    partAt,
    tap(x, y) {
      const part = partAt(x, y);
      if (part === 'phone') options.onPhone?.();
      else if (part) play(reactions[part]);
    },
    resize,
    run,
    draw: () => step(0),
    destroy() {
      run(false);
      robot.dispose();
      surroundings.dispose();
      room.dispose();
      light.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
