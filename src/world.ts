import * as THREE from 'three';
import { CaptureBallItem, MonsterSpecies, WorldBiome, WORLDS } from './catalog';

export type SpecialCatchMode = 'color' | 'find' | 'memory';
export type PowerupType = 'freeze' | 'magnet' | 'star';

export interface ActiveCreature {
  uid: number;
  kind: 'monster' | 'coin' | 'powerup';
  slotIndex: number;
  species?: MonsterSpecies;
  powerupType?: PowerupType;
  isShiny: boolean;
  specialMode?: SpecialCatchMode;
  hp: number;
  maxHp: number;
  lifetime: number;
  maxLifetime: number;
  age: number;
  state: 'spawning' | 'active' | 'caught' | 'escaping';
  stateTimer: number;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  ringMesh?: THREE.Mesh;
  ringMat?: THREE.MeshBasicMaterial;
  hpBarFill?: THREE.Mesh;
  hitsTaken: number;
  worldPos: THREE.Vector3;
  baseScale: number;
}

interface ThrownBall {
  mesh: THREE.Group;
  start: THREE.Vector3;
  target: THREE.Vector3;
  t: number;
  duration: number;
  onImpact: () => void;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  rotSpeed: THREE.Vector3;
  gravity: number;
  isCoin: boolean;
}

// 9 well-spaced spawn slots tuned for portrait mobile framing
export const SPAWN_SLOTS: Array<[number, number]> = [
  [-2.75, -3.1],
  [0.0, -3.45],
  [2.75, -3.1],
  [-3.05, -0.35],
  [0.0, -0.55],
  [3.05, -0.35],
  [-2.55, 2.35],
  [0.0, 2.55],
  [2.55, 2.35],
];

function createGrassTexture(inner = '#4ade80', mid = '#22c55e', outer = '#15803d'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 290);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft grass blades & clover spots
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 3 + Math.random() * 9;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.11)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle sunny clearing path ring
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.24)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(256, 256, 155, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addCuteFace(
  head: THREE.Object3D,
  zOffset: number,
  yOffset: number,
  eyeSpread: number,
  cheekColor?: number,
  angryBrows = false
): void {
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const eyeGeo = new THREE.SphereGeometry(0.11, 12, 10);
  const pupilGeo = new THREE.SphereGeometry(0.072, 10, 8);
  const catchGeo = new THREE.SphereGeometry(0.032, 8, 8);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
    eye.position.set(side * eyeSpread, yOffset, zOffset);
    eye.scale.set(0.95, 1.15, 0.55);
    head.add(eye);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(side * eyeSpread, yOffset - 0.01, zOffset + 0.045);
    pupil.scale.set(0.9, 1.05, 0.5);
    head.add(pupil);

    const catchlight = new THREE.Mesh(catchGeo, eyeWhiteMat);
    catchlight.position.set(side * eyeSpread + 0.032, yOffset + 0.036, zOffset + 0.075);
    head.add(catchlight);

    if (angryBrows) {
      const brow = new THREE.Mesh(
        new THREE.BoxGeometry(0.19, 0.045, 0.05),
        new THREE.MeshBasicMaterial({ color: 0x0f172a })
      );
      brow.position.set(side * eyeSpread, yOffset + 0.13, zOffset + 0.05);
      brow.rotation.z = side * -0.26;
      head.add(brow);
    }

    if (cheekColor !== undefined) {
      const cheek = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 10, 8),
        new THREE.MeshStandardMaterial({ color: cheekColor, roughness: 0.4 })
      );
      cheek.position.set(side * (eyeSpread + 0.11), yOffset - 0.1, zOffset - 0.02);
      cheek.scale.set(1.1, 0.85, 0.5);
      head.add(cheek);
    }
  }

  // Cute smile/nose dot
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.065, 0.018, 6, 12, Math.PI),
    pupilMat
  );
  mouth.position.set(0, yOffset - 0.12, zOffset + 0.04);
  mouth.rotation.z = Math.PI;
  head.add(mouth);
}

function buildMonsterMesh(species: MonsterSpecies, isShiny: boolean): THREE.Group {
  const group = new THREE.Group();
  const primaryHex = isShiny ? 0xfde047 : species.primaryColor;
  const secondaryHex = isShiny ? 0xf59e0b : species.secondaryColor;
  const accentHex = isShiny ? 0xffffff : species.accentColor;

  const mainMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: isShiny ? 0.2 : 0.42,
    metalness: isShiny ? 0.45 : 0.06,
    emissive: isShiny ? 0x92400e : 0x000000,
    emissiveIntensity: isShiny ? 0.28 : 0,
  });
  const secMat = new THREE.MeshStandardMaterial({
    color: secondaryHex,
    roughness: isShiny ? 0.22 : 0.48,
    metalness: isShiny ? 0.35 : 0.05,
  });
  const accMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.35,
    metalness: 0.1,
  });

  switch (species.shape) {
    case 'mouse': {
      // Electric mouse with long tipped ears & lightning bolt tail
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 16), mainMat);
      body.scale.set(0.95, 1.08, 0.92);
      body.position.y = 0.52;
      body.castShadow = true;
      group.add(body);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 16), mainMat);
      head.position.set(0, 1.05, 0.04);
      head.castShadow = true;
      group.add(head);
      addCuteFace(head, 0.36, 0.03, 0.15, isShiny ? 0xf97316 : 0xef4444);

      for (const side of [-1, 1]) {
        const ear = new THREE.Group();
        ear.position.set(side * 0.22, 1.38, 0);
        ear.rotation.z = side * -0.32;
        const earBase = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.46, 10), mainMat);
        earBase.position.y = 0.2;
        ear.add(earBase);
        const earTip = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.18, 10), accMat);
        earTip.position.y = 0.38;
        ear.add(earTip);
        group.add(ear);
      }

      // Little paws for Pikachu
      for (const side of [-1, 1]) {
        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mainMat);
        foot.scale.set(1.0, 0.65, 1.35);
        foot.position.set(side * 0.22, 0.1, 0.18);
        group.add(foot);
      }

      // Zig-zag lightning tail
      const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.08), mainMat);
      tail1.position.set(0.28, 0.65, -0.45);
      tail1.rotation.z = -0.5;
      group.add(tail1);
      const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 0.08), mainMat);
      tail2.position.set(0.48, 0.98, -0.5);
      tail2.rotation.z = -0.25;
      group.add(tail2);
      break;
    }

    case 'lizard': {
      // Fire lizard with cream belly & glowing flame tail
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.4, 10, 16), mainMat);
      body.position.y = 0.58;
      body.castShadow = true;
      group.add(body);

      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), secMat);
      belly.scale.set(0.85, 1.05, 0.55);
      belly.position.set(0, 0.55, 0.25);
      group.add(belly);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 16), mainMat);
      head.position.set(0, 1.12, 0.08);
      head.scale.set(0.95, 0.96, 1.1);
      head.castShadow = true;
      group.add(head);
      addCuteFace(head, 0.38, 0.04, 0.14);

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 10), mainMat);
      tail.position.set(0.26, 0.45, -0.42);
      tail.rotation.x = -0.95;
      tail.rotation.z = -0.35;
      group.add(tail);

      const flame = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      flame.scale.set(0.85, 1.45, 0.85);
      flame.position.set(0.44, 0.72, -0.7);
      group.add(flame);
      break;
    }

    case 'turtle': {
      // Water turtle with domed shell & cute head
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 16), mainMat);
      body.position.y = 0.54;
      body.castShadow = true;
      group.add(body);

      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 14), secMat);
      shell.scale.set(1.02, 1.06, 0.72);
      shell.position.set(0, 0.58, -0.18);
      shell.castShadow = true;
      group.add(shell);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.06, 8, 20), accMat);
      rim.position.set(0, 0.58, -0.02);
      group.add(rim);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 16), mainMat);
      head.position.set(0, 1.12, 0.14);
      head.castShadow = true;
      group.add(head);
      addCuteFace(head, 0.34, 0.02, 0.14, 0x93c5fd);
      break;
    }

    case 'dino': {
      // Cute Bulbasaur-style dino with 4 chunky legs, little ears, big bulb & optional flower/crystals
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 16), mainMat);
      body.scale.set(1.12, 0.84, 1.22);
      body.position.y = 0.5;
      body.castShadow = true;
      group.add(body);

      // 4 stubby legs
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.34, 10), mainMat);
          leg.position.set(sx * 0.34, 0.17, sz * 0.34);
          leg.castShadow = true;
          group.add(leg);
        }
      }

      const bulb = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.66, 14), secMat);
      bulb.position.set(0, 1.0, -0.14);
      bulb.castShadow = true;
      group.add(bulb);

      if (species.accessory === 'flower') {
        const petalMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35 });
        for (let p = 0; p < 5; p++) {
          const ang = (p / 5) * Math.PI * 2;
          const petal = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), petalMat);
          petal.scale.set(1.2, 0.45, 1.2);
          petal.position.set(Math.cos(ang) * 0.28, 1.34, -0.14 + Math.sin(ang) * 0.28);
          group.add(petal);
        }
        const center = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 10, 8),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        center.position.set(0, 1.38, -0.14);
        group.add(center);
      } else if (species.accessory === 'crystal') {
        const crysMat = new THREE.MeshStandardMaterial({
          color: accentHex,
          roughness: 0.15,
          metalness: 0.5,
          emissive: accentHex,
          emissiveIntensity: 0.35,
        });
        for (let c = 0; c < 3; c++) {
          const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), crysMat);
          shard.position.set((c - 1) * 0.24, 1.38 + (c === 1 ? 0.16 : 0), -0.14);
          group.add(shard);
        }
      }

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 14), mainMat);
      head.position.set(0, 0.72, 0.52);
      head.castShadow = true;
      group.add(head);
      addCuteFace(head, 0.35, 0.05, 0.14, 0x15803d);

      // Cute triangular Bulbasaur ears
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 6), mainMat);
        ear.position.set(side * 0.24, 1.05, 0.44);
        ear.rotation.z = side * -0.35;
        group.add(ear);
      }
      break;
    }

    case 'cat': {
      // Floating psychic cat with long curled tail
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), mainMat);
      body.scale.set(0.88, 1.15, 0.85);
      body.position.y = 0.82;
      body.castShadow = true;
      group.add(body);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 16), mainMat);
      head.position.set(0, 1.32, 0.04);
      head.castShadow = true;
      group.add(head);
      addCuteFace(head, 0.35, 0.02, 0.14, 0xfbcfe8);

      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 8), mainMat);
        ear.position.set(side * 0.24, 1.66, 0);
        ear.rotation.z = side * -0.3;
        group.add(ear);
      }

      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), accMat);
      gem.position.set(0, 1.48, 0.36);
      group.add(gem);
      break;
    }

    case 'ghost': {
      // Floating shadowy orb with spiky crown & glowing eyes
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.52, 18, 16), mainMat);
      body.position.y = 0.92;
      body.castShadow = true;
      group.add(body);

      for (let i = 0; i < 5; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.36, 8), secMat);
        const angle = (i / 5) * Math.PI * 2;
        spike.position.set(Math.cos(angle) * 0.28, 1.42, Math.sin(angle) * 0.22);
        spike.rotation.z = -Math.cos(angle) * 0.35;
        group.add(spike);
      }

      addCuteFace(body, 0.48, 0.04, 0.18, undefined, true);
      break;
    }

    case 'fox': {
      // Crystal ice fox with spiky ice collar & fluffy tail
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.42, 10, 14), mainMat);
      body.position.y = 0.56;
      body.castShadow = true;
      group.add(body);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 14), secMat);
      head.position.set(0, 1.1, 0.1);
      head.castShadow = true;
      group.add(head);
      addCuteFace(head, 0.36, 0.03, 0.14);

      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 8), accMat);
        ear.position.set(side * 0.24, 1.48, 0.04);
        ear.rotation.z = side * -0.25;
        group.add(ear);
      }

      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), secMat);
      tail.scale.set(0.8, 1.25, 0.9);
      tail.position.set(0, 0.72, -0.48);
      group.add(tail);
      break;
    }

    case 'golem': {
      // Rocky boulder golem with glowing amber core
      const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), mainMat);
      body.position.y = 0.68;
      body.castShadow = true;
      group.add(body);

      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.22, 0),
        new THREE.MeshBasicMaterial({ color: accentHex })
      );
      core.position.set(0, 0.68, 0.48);
      group.add(core);

      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), secMat);
        arm.position.set(side * 0.66, 0.62, 0.1);
        arm.castShadow = true;
        group.add(arm);
      }

      addCuteFace(body, 0.46, 0.18, 0.18, undefined, true);
      break;
    }

    case 'phoenix': {
      // Legendary Solar Phoenix Boss with sweeping wings & golden crest
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.52, 18, 16), mainMat);
      body.scale.set(0.95, 1.15, 1.05);
      body.position.y = 0.95;
      body.castShadow = true;
      group.add(body);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 16), mainMat);
      head.position.set(0, 1.56, 0.12);
      head.castShadow = true;
      group.add(head);
      addCuteFace(head, 0.35, 0.04, 0.15, undefined, true);

      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.48, 8), accMat);
      crown.position.set(0, 2.02, 0.06);
      group.add(crown);

      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.46), secMat);
        wing.position.set(side * 0.88, 1.15, -0.08);
        wing.rotation.z = side * 0.35;
        wing.castShadow = true;
        group.add(wing);
      }
      break;
    }

    case 'dragon': {
      // Legendary Storm Dragon Boss with horns, wings & electric aura
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.55, 10, 16), mainMat);
      body.position.y = 0.85;
      body.castShadow = true;
      group.add(body);

      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), secMat);
      belly.scale.set(0.85, 1.15, 0.6);
      belly.position.set(0, 0.82, 0.32);
      group.add(belly);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 16), mainMat);
      head.position.set(0, 1.54, 0.14);
      head.castShadow = true;
      group.add(head);
      addCuteFace(head, 0.39, 0.04, 0.16, undefined, true);

      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 8), secMat);
        horn.position.set(side * 0.24, 1.98, -0.02);
        horn.rotation.z = side * -0.3;
        group.add(horn);

        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.14, 0.52), accMat);
        wing.position.set(side * 0.9, 1.18, -0.2);
        wing.rotation.z = side * 0.3;
        wing.castShadow = true;
        group.add(wing);
      }
      break;
    }

    case 'ninja': {
      // Greninja: sleek blue ninja frog with pink scarf, head fins & glowing water shuriken!
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.52, 10, 14), mainMat);
      body.position.y = 0.64;
      body.castShadow = true;
      group.add(body);

      // Cream chest
      const chest = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 })
      );
      chest.scale.set(0.85, 1.15, 0.5);
      chest.position.set(0, 0.66, 0.22);
      group.add(chest);

      // Pink ninja scarf wrapped around neck + flowing tail
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.11, 10, 20), secMat);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.set(0, 0.98, 0.02);
      group.add(scarf);
      const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.1), secMat);
      scarfTail.position.set(0.28, 0.92, -0.38);
      scarfTail.rotation.x = 0.65;
      scarfTail.rotation.z = -0.35;
      group.add(scarfTail);

      // Head + ninja ear fins
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), mainMat);
      head.position.set(0, 1.28, 0.06);
      head.scale.set(1.04, 0.92, 1.08);
      head.castShadow = true;
      group.add(head);
      addCuteFace(head, 0.34, 0.02, 0.15, undefined, true);

      for (const side of [-1, 1]) {
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.48, 6), mainMat);
        fin.position.set(side * 0.32, 1.44, -0.08);
        fin.rotation.z = side * -0.85;
        fin.rotation.x = -0.35;
        group.add(fin);
      }

      // Glowing Water Shuriken on back!
      const shurikenMat = new THREE.MeshBasicMaterial({ color: accentHex });
      const star1 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.06), shurikenMat);
      star1.position.set(0, 0.85, -0.38);
      group.add(star1);
      const star2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.75, 0.06), shurikenMat);
      star2.position.set(0, 0.85, -0.38);
      group.add(star2);
      break;
    }

    case 'fish': {
      // Magikarp: plump orange fish with golden crown fin, whiskers & flopping tail!
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 16), mainMat);
      body.scale.set(0.82, 1.0, 1.28);
      body.position.set(0, 0.68, 0);
      body.castShadow = true;
      group.add(body);

      // Golden crown dorsal fin
      for (let i = -1; i <= 1; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 6), secMat);
        spike.position.set(0, 1.22, i * 0.16);
        spike.rotation.x = i * 0.25;
        group.add(spike);
      }

      // Big white tail fin
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.55, 6), accMat);
      tail.position.set(0, 0.68, -0.68);
      tail.rotation.x = Math.PI / 2;
      tail.scale.set(0.35, 1, 1.1);
      group.add(tail);

      // Golden whiskers
      for (const side of [-1, 1]) {
        const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.42, 6), secMat);
        whisker.position.set(side * 0.34, 0.55, 0.48);
        whisker.rotation.z = side * 0.8;
        group.add(whisker);
      }

      addCuteFace(body, 0.48, 0.06, 0.22);
      break;
    }

    case 'serpent': {
      // Gyarados: long sinuous blue water serpent with cream belly, white dorsal fins & dragon head!
      const segPositions: Array<[number, number, number, number]> = [
        [0.0, 0.35, -0.85, 0.32],
        [-0.36, 0.62, -0.52, 0.36],
        [-0.22, 0.98, -0.15, 0.39],
        [0.24, 1.25, 0.15, 0.41],
        [0.08, 1.62, 0.28, 0.44],
      ];
      for (const [sx, sy, sz, sr] of segPositions) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(sr, 14, 12), mainMat);
        seg.position.set(sx, sy, sz);
        seg.castShadow = true;
        group.add(seg);

        const belly = new THREE.Mesh(new THREE.SphereGeometry(sr * 0.72, 10, 8), secMat);
        belly.position.set(sx, sy - 0.08, sz + sr * 0.42);
        group.add(belly);

        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 6), accMat);
        fin.position.set(sx, sy + sr + 0.1, sz - 0.08);
        group.add(fin);
      }

      // Fierce dragon head + whiskers + 3-point crest
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 14), mainMat);
      head.scale.set(1.05, 0.95, 1.18);
      head.position.set(0, 1.92, 0.42);
      head.castShadow = true;
      group.add(head);
      addCuteFace(head, 0.44, 0.04, 0.17, undefined, true);

      for (let i = -1; i <= 1; i++) {
        const crest = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.46, 6), mainMat);
        crest.position.set(i * 0.22, 2.38, 0.32);
        crest.rotation.z = i * -0.4;
        group.add(crest);
      }
      for (const side of [-1, 1]) {
        const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.65, 6), accMat);
        whisker.position.set(side * 0.52, 1.85, 0.62);
        whisker.rotation.z = side * 1.1;
        group.add(whisker);
      }
      break;
    }

    case 'eevee': {
      // Eevee: fluffy cream collar, big fox ears & bushy cream-tipped tail!
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 16), mainMat);
      body.scale.set(0.95, 0.9, 1.15);
      body.position.set(0, 0.48, 0);
      body.castShadow = true;
      group.add(body);

      // 4 cute paws
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const paw = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), mainMat);
          paw.scale.set(0.9, 0.8, 1.15);
          paw.position.set(sx * 0.22, 0.12, sz * 0.24);
          group.add(paw);
        }
      }

      // Fluffy cream mane/collar
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2;
        const fluff = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), secMat);
        fluff.position.set(Math.cos(ang) * 0.26, 0.78, 0.06 + Math.sin(ang) * 0.24);
        group.add(fluff);
      }

      // Cute fox head
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.37, 18, 16), mainMat);
      head.position.set(0, 1.08, 0.14);
      head.castShadow = true;
      group.add(head);
      addCuteFace(head, 0.34, 0.02, 0.14, 0xfca5a5);

      // Big expressive fox ears
      for (const side of [-1, 1]) {
        const earGroup = new THREE.Group();
        earGroup.position.set(side * 0.22, 1.38, 0.08);
        earGroup.rotation.z = side * -0.42;
        const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 10), mainMat);
        outerEar.position.y = 0.24;
        outerEar.scale.set(1, 1, 0.55);
        earGroup.add(outerEar);
        const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.36, 8), accMat);
        innerEar.position.set(0, 0.2, 0.05);
        innerEar.scale.set(1, 1, 0.45);
        earGroup.add(innerEar);
        group.add(earGroup);
      }

      // Bushy tail with cream tip
      const tailBase = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), mainMat);
      tailBase.scale.set(0.9, 1.25, 0.95);
      tailBase.position.set(0, 0.7, -0.48);
      tailBase.rotation.x = -0.35;
      group.add(tailBase);
      const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), secMat);
      tailTip.scale.set(0.95, 1.2, 0.95);
      tailTip.position.set(0, 0.98, -0.62);
      group.add(tailTip);
      break;
    }

    case 'puff': {
      // Jigglypuff: round pink puffball, big teal eyes, curl tuft & microphone!
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.56, 20, 18), mainMat);
      body.position.set(0, 0.62, 0);
      body.castShadow = true;
      group.add(body);

      // Signature forehead curl tuft
      const curl = new THREE.Mesh(
        new THREE.TorusGeometry(0.15, 0.072, 10, 18, Math.PI * 1.45),
        mainMat
      );
      curl.position.set(0, 1.15, 0.24);
      curl.rotation.z = 0.4;
      group.add(curl);
      const curlDot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), mainMat);
      curlDot.position.set(-0.04, 1.14, 0.26);
      group.add(curlDot);

      // Cat-like triangular ears
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 8), mainMat);
        ear.position.set(side * 0.34, 1.1, -0.02);
        ear.rotation.z = side * -0.48;
        group.add(ear);
        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.17, 6), accMat);
        inner.position.set(side * 0.34, 1.09, 0.06);
        inner.rotation.z = side * -0.48;
        group.add(inner);
      }

      // Big expressive teal eyes
      const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
      for (const side of [-1, 1]) {
        const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), eyeWhiteMat);
        sclera.scale.set(1, 1.05, 0.48);
        sclera.position.set(side * 0.2, 0.72, 0.49);
        group.add(sclera);

        const iris = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), secMat);
        iris.scale.set(1, 1.05, 0.48);
        iris.position.set(side * 0.2, 0.72, 0.53);
        group.add(iris);

        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), pupilMat);
        pupil.scale.set(1, 1, 0.45);
        pupil.position.set(side * 0.2, 0.71, 0.57);
        group.add(pupil);

        const shine = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), eyeWhiteMat);
        shine.position.set(side * 0.2 + 0.04, 0.77, 0.59);
        group.add(shine);
      }

      // Cute singing smile
      const smile = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 12, Math.PI), pupilMat);
      smile.position.set(0, 0.54, 0.54);
      smile.rotation.z = Math.PI;
      group.add(smile);

      // Stubby arms & oval feet
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mainMat);
        arm.scale.set(1.2, 0.85, 0.85);
        arm.position.set(side * 0.56, 0.56, 0.14);
        group.add(arm);

        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mainMat);
        foot.scale.set(0.95, 0.6, 1.35);
        foot.position.set(side * 0.24, 0.1, 0.14);
        group.add(foot);
      }

      // Cute little microphone in right hand!
      const micGroup = new THREE.Group();
      micGroup.position.set(0.68, 0.64, 0.28);
      micGroup.rotation.z = -0.35;
      const micHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.36, 10), accMat);
      micGroup.add(micHandle);
      const micHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.25 })
      );
      micHead.position.y = 0.22;
      micGroup.add(micHead);
      const micRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 6, 14), secMat);
      micRing.rotation.x = Math.PI / 2;
      micRing.position.y = 0.22;
      micGroup.add(micRing);
      group.add(micGroup);
      break;
    }

    case 'snorlax': {
      // Snorlax: big round sleepy teal giant with cream belly, cute closed happy eyes & little ears!
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.66, 20, 18), mainMat);
      body.scale.set(1.12, 1.02, 0.98);
      body.position.set(0, 0.72, 0);
      body.castShadow = true;
      group.add(body);

      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.54, 18, 16), secMat);
      belly.scale.set(1.02, 0.94, 0.56);
      belly.position.set(0, 0.68, 0.42);
      group.add(belly);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.41, 18, 16), mainMat);
      head.position.set(0, 1.44, 0.08);
      head.castShadow = true;
      group.add(head);

      const facePatch = new THREE.Mesh(new THREE.SphereGeometry(0.33, 16, 14), secMat);
      facePatch.scale.set(1.04, 0.88, 0.55);
      facePatch.position.set(0, 1.41, 0.34);
      group.add(facePatch);

      // Little triangular teal ears
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 8), mainMat);
        ear.position.set(side * 0.28, 1.82, 0.04);
        ear.rotation.z = side * -0.25;
        group.add(ear);
      }

      // Cute closed happy sleeping eyes & gentle smile
      const lineMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
      for (const side of [-1, 1]) {
        const closedEye = new THREE.Mesh(
          new THREE.TorusGeometry(0.085, 0.022, 6, 12, Math.PI),
          lineMat
        );
        closedEye.position.set(side * 0.14, 1.46, 0.51);
        group.add(closedEye);
      }
      const mouth = new THREE.Mesh(
        new THREE.TorusGeometry(0.075, 0.02, 6, 12, Math.PI),
        lineMat
      );
      mouth.position.set(0, 1.35, 0.52);
      mouth.rotation.z = Math.PI;
      group.add(mouth);

      // Chunky sleepy arms & big cream feet
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.32, 8, 12), mainMat);
        arm.position.set(side * 0.72, 0.92, 0.14);
        arm.rotation.z = side * 0.55;
        arm.castShadow = true;
        group.add(arm);

        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), secMat);
        foot.scale.set(1.0, 0.65, 1.25);
        foot.position.set(side * 0.38, 0.16, 0.44);
        group.add(foot);

        const pad = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), accMat);
        pad.scale.set(1, 0.5, 0.6);
        pad.position.set(side * 0.38, 0.15, 0.7);
        group.add(pad);
      }
      break;
    }

    case 'mewtwo': {
      // Mewtwo: sleek psychic lavender figure with purple tail & glowing psychic orb!
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.52, 10, 16), mainMat);
      torso.position.set(0, 0.96, 0);
      torso.castShadow = true;
      group.add(torso);

      const lowerBody = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 12), secMat);
      lowerBody.scale.set(1.0, 0.95, 1.05);
      lowerBody.position.set(0, 0.62, 0.04);
      group.add(lowerBody);

      // Hovering sleek legs & raised psychic arms
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.4, 8, 10), mainMat);
        leg.position.set(side * 0.2, 0.36, 0.06);
        leg.rotation.x = 0.15;
        group.add(leg);

        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.38, 8, 10), mainMat);
        arm.position.set(side * 0.36, 1.12, 0.18);
        arm.rotation.z = side * 0.55;
        arm.rotation.x = -0.6;
        group.add(arm);
      }

      // Sleek cat-like psychic head
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), mainMat);
      head.scale.set(0.95, 1.0, 1.12);
      head.position.set(0, 1.54, 0.06);
      head.castShadow = true;
      group.add(head);
      addCuteFace(head, 0.32, 0.03, 0.13, undefined, true);

      // Short upright ears
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 8), mainMat);
        ear.position.set(side * 0.18, 1.86, 0.02);
        ear.rotation.z = side * -0.18;
        group.add(ear);
      }

      // Iconic neck tube
      const neckTube = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.052, 8, 14, Math.PI),
        mainMat
      );
      neckTube.position.set(0, 1.32, -0.14);
      neckTube.rotation.y = Math.PI / 2;
      group.add(neckTube);

      // Long curving purple tail
      const tailPts: Array<[number, number, number, number]> = [
        [0.0, 0.58, -0.32, 0.14],
        [0.24, 0.66, -0.58, 0.13],
        [0.48, 0.92, -0.64, 0.12],
        [0.56, 1.24, -0.52, 0.13],
      ];
      for (const [tx, ty, tz, tr] of tailPts) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(tr, 10, 8), secMat);
        seg.position.set(tx, ty, tz);
        group.add(seg);
      }

      // Glowing psychic energy orb floating in front!
      const orbCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 16, 14),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: accentHex,
          emissiveIntensity: 0.95,
          roughness: 0.1,
        })
      );
      orbCore.position.set(0, 1.06, 0.56);
      group.add(orbCore);
      const orbAura = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 14, 12),
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.36,
        })
      );
      orbAura.position.set(0, 1.06, 0.56);
      group.add(orbAura);
      break;
    }
  }

  // Fun accessories for Pikachu variants
  if (species.accessory === 'cap') {
    const capTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
    );
    capTop.position.set(0, 1.18, 0.04);
    group.add(capTop);
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.06, 16, 1, false, -0.9, 1.8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
    );
    brim.position.set(0, 1.24, 0.28);
    group.add(brim);
  } else if (species.accessory === 'crown') {
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.7,
      roughness: 0.2,
      emissive: 0xca8a04,
      emissiveIntensity: 0.3,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.2, 12), crownMat);
    base.position.set(0, 1.54, 0.04);
    group.add(base);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 6), crownMat);
      tip.position.set(Math.cos(a) * 0.22, 1.72, 0.04 + Math.sin(a) * 0.22);
      group.add(tip);
    }
  } else if (species.accessory === 'surf') {
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.09, 1.45),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25 })
    );
    board.position.set(0, 0.07, 0);
    group.add(board);
  } else if (species.accessory === 'scarf') {
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.09, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 })
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 0.82, 0.04);
    group.add(scarf);
  }

  // Shiny golden halo ring
  if (isShiny) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.045, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.95;
    group.add(halo);
  }

  return group;
}

function buildGoldCoinMesh(): THREE.Group {
  const group = new THREE.Group();
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.2,
    metalness: 0.65,
    emissive: 0xca8a04,
    emissiveIntensity: 0.35,
  });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.14, 24), coinMat);
  coin.rotation.x = Math.PI / 2;
  coin.position.y = 0.72;
  coin.castShadow = true;
  group.add(coin);

  const star = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
  );
  star.position.set(0, 0.72, 0.08);
  group.add(star);
  return group;
}

function buildPowerupMesh(type: PowerupType): THREE.Group {
  const group = new THREE.Group();
  if (type === 'freeze') {
    // Glowing icy snowflake crystal
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      roughness: 0.15,
      metalness: 0.3,
    });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), iceMat);
    core.position.y = 0.82;
    core.castShadow = true;
    group.add(core);
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.11, 0.11), iceMat);
      bar.position.y = 0.82;
      bar.rotation.z = (i * Math.PI) / 3;
      group.add(bar);
    }
  } else if (type === 'magnet') {
    // Glowing red & silver horseshoe magnet
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.35,
    });
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.75,
      roughness: 0.2,
    });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 10, 20, Math.PI), redMat);
    arch.position.y = 0.96;
    arch.castShadow = true;
    group.add(arch);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 12), redMat);
      leg.position.set(side * 0.32, 0.78, 0);
      group.add(leg);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.15, 12), tipMat);
      tip.position.set(side * 0.32, 0.56, 0);
      group.add(tip);
    }
  } else {
    // Glowing cosmic Fever Star
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xd97706,
      emissiveIntensity: 0.7,
      roughness: 0.18,
      metalness: 0.55,
    });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), starMat);
    core.position.y = 0.82;
    core.castShadow = true;
    group.add(core);
    for (let i = 0; i < 3; i++) {
      const spike = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), starMat);
      spike.scale.set(0.42, 1.45, 0.42);
      spike.position.y = 0.82;
      spike.rotation.z = (i * Math.PI) / 3;
      group.add(spike);
    }
  }
  return group;
}

function buildCaptureBall(item: CaptureBallItem): THREE.Group {
  const g = new THREE.Group();
  const r = 0.34;
  const top = new THREE.Mesh(
    new THREE.SphereGeometry(r, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: item.topColor, roughness: 0.25, metalness: 0.25 })
  );
  g.add(top);

  const bot = new THREE.Mesh(
    new THREE.SphereGeometry(r, 18, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: item.bottomColor, roughness: 0.25, metalness: 0.15 })
  );
  g.add(bot);

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.08, 20),
    new THREE.MeshStandardMaterial({ color: item.bandColor, roughness: 0.4 })
  );
  g.add(band);

  const btn = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 12, 10),
    new THREE.MeshStandardMaterial({
      color: item.buttonColor,
      emissive: item.buttonColor,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    })
  );
  btn.position.set(0, 0, r * 0.92);
  g.add(btn);

  return g;
}

function createBadgeSprite(emoji: string, bgHex: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.font = '64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.92, 0.92, 1);
  return sprite;
}

export class SafariWorld {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;

  private readonly canvas: HTMLCanvasElement;
  private readonly dirLight: THREE.DirectionalLight;
  private readonly skyMat: THREE.MeshBasicMaterial;
  private groundMat!: THREE.MeshStandardMaterial;
  private waterMat!: THREE.MeshStandardMaterial;
  private leafMat1!: THREE.MeshStandardMaterial;
  private leafMat2!: THREE.MeshStandardMaterial;
  private padMat!: THREE.MeshStandardMaterial;
  private currentBiome: WorldBiome = WORLDS[0];
  private readonly clouds: THREE.Group[] = [];
  private readonly trees: THREE.Group[] = [];
  private readonly creatures: ActiveCreature[] = [];
  private readonly thrownBalls: ThrownBall[] = [];
  private readonly particles: Particle[] = [];

  private nextUid = 1;
  private shakeTime = 0;
  private shakeMag = 0;
  private feverActive = false;
  private elapsed = 0;
  private lastCanvasW = 0;
  private lastCanvasH = 0;

  private readonly particleGeo = new THREE.SphereGeometry(0.11, 8, 8);
  private readonly coinParticleGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.05, 12);

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x7dd3fc, 0.015);

    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 120);
    this.camera.position.set(0, 11.4, 12.6);
    this.camera.lookAt(0, 0.25, 0.35);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    // Sky dome
    this.skyMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.BackSide });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(65, 24, 16), this.skyMat);
    this.scene.add(sky);

    // Lighting
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x166534, 0.95);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
    this.dirLight.position.set(8, 18, 10);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 42;
    const d = 10;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);

    this.buildEnvironment();
    this.resize();
  }

  private buildEnvironment(): void {
    // Lush meadow ground
    const grassTex = createGrassTexture();
    this.groundMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.85 });
    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(11.5, 10.2, 1.8, 40),
      this.groundMat
    );
    ground.position.y = -0.9;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Decorative outer water ocean ring
    this.waterMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.25, metalness: 0.1 });
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(55, 40),
      this.waterMat
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -1.2;
    this.scene.add(water);

    // Subtle soft landing spots for the 9 slots
    this.padMat = new THREE.MeshStandardMaterial({
      color: 0x86efac,
      roughness: 0.9,
      transparent: true,
      opacity: 0.36,
    });
    for (const [x, z] of SPAWN_SLOTS) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.92, 20), this.padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, 0.015, z);
      this.scene.add(pad);
    }

    // Perimeter stylized trees & glowing crystals
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    this.leafMat1 = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });
    this.leafMat2 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65 });
    const treePositions: Array<[number, number, number]> = [
      [-6.4, -5.8, 1.15],
      [-3.5, -6.9, 1.0],
      [0.2, -7.2, 1.25],
      [3.8, -6.7, 1.05],
      [6.6, -5.4, 1.15],
      [-6.9, -1.5, 1.1],
      [6.9, -1.2, 1.05],
      [-6.5, 2.8, 0.95],
      [6.5, 2.9, 0.95],
    ];

    for (const [x, z, s] of treePositions) {
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);
      tree.scale.setScalar(s);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.4, 8), trunkMat);
      trunk.position.y = 0.7;
      trunk.castShadow = true;
      tree.add(trunk);
      const crown1 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 10), this.leafMat1);
      crown1.position.y = 1.9;
      crown1.castShadow = true;
      tree.add(crown1);
      const crown2 = new THREE.Mesh(new THREE.SphereGeometry(0.76, 12, 10), this.leafMat2);
      crown2.position.set(0.32, 2.55, 0.15);
      tree.add(crown2);
      this.scene.add(tree);
      this.trees.push(tree);
    }

    // Fluffy clouds drifting in the sky
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 6; i++) {
      const cloud = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(1.1 - j * 0.18, 10, 8), cloudMat);
        puff.position.set((j - 1) * 1.05, j === 1 ? 0.35 : 0, 0);
        cloud.add(puff);
      }
      cloud.position.set(-18 + i * 7.5, 10.5 + (i % 2) * 2.2, -16 - (i % 3) * 4);
      this.scene.add(cloud);
      this.clouds.push(cloud);
    }
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width || window.innerWidth));
    const height = Math.max(1, Math.round(rect.height || window.innerHeight));
    if (width === this.lastCanvasW && height === this.lastCanvasH) return;
    this.lastCanvasW = width;
    this.lastCanvasH = height;

    this.camera.aspect = width / height;
    // Slightly pull back on narrow portrait screens so all 9 slots fit comfortably
    if (this.camera.aspect < 0.62) {
      this.camera.fov = 50;
      this.camera.position.set(0, 12.2, 13.8);
    } else {
      this.camera.fov = 44;
      this.camera.position.set(0, 11.2, 12.4);
    }
    this.camera.lookAt(0, 0.25, 0.35);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
  }

  public applyBiome(biome: WorldBiome): void {
    this.currentBiome = biome;
    if (!this.feverActive) {
      this.skyMat.color.setHex(biome.skyColor);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(biome.fogColor);
      }
    }
    this.waterMat.color.setHex(biome.waterColor);
    this.leafMat1.color.setHex(biome.treeLeaf1);
    this.leafMat2.color.setHex(biome.treeLeaf2);
    this.padMat.color.setHex(biome.padColor);
    const oldMap = this.groundMat.map;
    this.groundMat.map = createGrassTexture(biome.grassInner, biome.grassMid, biome.grassOuter);
    this.groundMat.needsUpdate = true;
    oldMap?.dispose();
  }

  public setFever(active: boolean): void {
    this.feverActive = active;
    this.skyMat.color.setHex(active ? 0xf59e0b : this.currentBiome.skyColor);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(active ? 0xfde68a : this.currentBiome.fogColor);
    }
  }

  public triggerShake(magnitude = 0.22, duration = 0.18): void {
    this.shakeMag = Math.max(this.shakeMag, magnitude);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  public getOccupiedSlots(): Set<number> {
    const set = new Set<number>();
    for (const c of this.creatures) {
      if (c.state === 'spawning' || c.state === 'active') {
        set.add(c.slotIndex);
      }
    }
    return set;
  }

  public getActiveCreatures(): ActiveCreature[] {
    return this.creatures;
  }

  public clearAllCreatures(): void {
    for (const c of this.creatures) {
      this.scene.remove(c.root);
    }
    this.creatures.length = 0;
  }

  public spawnMonster(
    species: MonsterSpecies,
    slotIndex: number,
    isShiny: boolean,
    lifetime: number,
    specialMode?: SpecialCatchMode
  ): ActiveCreature {
    const [x, z] = SPAWN_SLOTS[slotIndex];
    const root = new THREE.Group();
    root.position.set(x, 0, z);

    const bodyGroup = buildMonsterMesh(species, isShiny);
    bodyGroup.scale.setScalar(0.01);
    root.add(bodyGroup);

    if (specialMode) {
      const badgeEmoji = specialMode === 'color' ? '🎨' : specialMode === 'find' ? '🔍' : '🃏';
      const badgeBg = specialMode === 'color' ? '#ec4899' : specialMode === 'find' ? '#06b6d4' : '#a855f7';
      const badge = createBadgeSprite(badgeEmoji, badgeBg);
      badge.position.set(0, 2.25, 0);
      root.add(badge);
    }

    // Shrinking countdown ring on ground
    const ringMat = new THREE.MeshBasicMaterial({
      color:
        specialMode === 'color'
          ? 0xec4899
          : specialMode === 'find'
            ? 0x06b6d4
            : specialMode === 'memory'
              ? 0xa855f7
              : isShiny
                ? 0xfacc15
                : 0x22c55e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.94, 32), ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.04;
    root.add(ringMesh);

    const maxHp = species.isBoss ? species.bossHp ?? 10 : 1;
    let hpBarFill: THREE.Mesh | undefined;
    if (species.isBoss && maxHp > 1) {
      const barBg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.7, 0.24),
        new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
      );
      barBg.position.set(0, 2.95, 0);
      barBg.rotation.x = -0.55;
      root.add(barBg);

      hpBarFill = new THREE.Mesh(
        new THREE.PlaneGeometry(1.58, 0.14),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
      );
      hpBarFill.position.set(0, 2.95, 0.02);
      hpBarFill.rotation.x = -0.55;
      root.add(hpBarFill);
    }

    this.scene.add(root);

    const entity: ActiveCreature = {
      uid: this.nextUid++,
      kind: 'monster',
      slotIndex,
      species,
      isShiny,
      specialMode,
      hp: maxHp,
      maxHp,
      hitsTaken: 0,
      lifetime,
      maxLifetime: lifetime,
      age: 0,
      state: 'spawning',
      stateTimer: 0,
      root,
      bodyGroup,
      ringMesh,
      ringMat,
      hpBarFill,
      worldPos: new THREE.Vector3(x, 0.85, z),
      baseScale: species.scale,
    };
    this.creatures.push(entity);
    return entity;
  }

  public spawnBonusCoin(slotIndex: number, lifetime: number): ActiveCreature {
    const [x, z] = SPAWN_SLOTS[slotIndex];
    const root = new THREE.Group();
    root.position.set(x, 0, z);

    const bodyGroup = buildGoldCoinMesh();
    bodyGroup.scale.setScalar(0.01);
    root.add(bodyGroup);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 24), ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.04;
    root.add(ringMesh);

    this.scene.add(root);
    const entity: ActiveCreature = {
      uid: this.nextUid++,
      kind: 'coin',
      slotIndex,
      isShiny: false,
      hp: 1,
      maxHp: 1,
      hitsTaken: 0,
      lifetime,
      maxLifetime: lifetime,
      age: 0,
      state: 'spawning',
      stateTimer: 0,
      root,
      bodyGroup,
      ringMesh,
      ringMat,
      worldPos: new THREE.Vector3(x, 0.72, z),
      baseScale: 1.05,
    };
    this.creatures.push(entity);
    return entity;
  }

  public spawnPowerup(slotIndex: number, type: PowerupType, lifetime: number): ActiveCreature {
    const [x, z] = SPAWN_SLOTS[slotIndex];
    const root = new THREE.Group();
    root.position.set(x, 0, z);

    const bodyGroup = buildPowerupMesh(type);
    bodyGroup.scale.setScalar(0.01);
    root.add(bodyGroup);

    const badgeEmoji = type === 'freeze' ? '❄️' : type === 'magnet' ? '🧲' : '⭐';
    const badgeBg = type === 'freeze' ? '#0ea5e9' : type === 'magnet' ? '#ef4444' : '#eab308';
    const badge = createBadgeSprite(badgeEmoji, badgeBg);
    badge.position.set(0, 1.95, 0);
    root.add(badge);

    const ringHex = type === 'freeze' ? 0x38bdf8 : type === 'magnet' ? 0xef4444 : 0xfacc15;
    const ringMat = new THREE.MeshBasicMaterial({
      color: ringHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.9, 28), ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.04;
    root.add(ringMesh);

    this.scene.add(root);
    const entity: ActiveCreature = {
      uid: this.nextUid++,
      kind: 'powerup',
      powerupType: type,
      slotIndex,
      isShiny: false,
      hp: 1,
      maxHp: 1,
      hitsTaken: 0,
      lifetime,
      maxLifetime: lifetime,
      age: 0,
      state: 'spawning',
      stateTimer: 0,
      root,
      bodyGroup,
      ringMesh,
      ringMat,
      worldPos: new THREE.Vector3(x, 0.85, z),
      baseScale: 1.08,
    };
    this.creatures.push(entity);
    return entity;
  }

  public relocateCreature(entity: ActiveCreature, newSlotIndex: number): void {
    const [nx, nz] = SPAWN_SLOTS[newSlotIndex];
    entity.slotIndex = newSlotIndex;
    entity.root.position.set(nx, 0, nz);
    entity.worldPos.set(nx, 0.85, nz);
    entity.bodyGroup.scale.setScalar(entity.baseScale * 0.6);
  }

  public projectToScreen(pos: THREE.Vector3): { x: number; y: number } {
    const v = pos.clone().project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((v.x + 1) * 0.5) * rect.width,
      y: ((-v.y + 1) * 0.5) * rect.height,
    };
  }

  /**
   * Generous 2D screen-space picking so fast mobile taps never miss a creature!
   */
  public pickCreatureAtClientPoint(clientX: number, clientY: number): ActiveCreature | null {
    const rect = this.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;

    let best: ActiveCreature | null = null;
    let bestDist = Infinity;

    for (const c of this.creatures) {
      if (c.state !== 'active' && c.state !== 'spawning') continue;
      const center = c.worldPos.clone();
      center.y = c.species?.isBoss ? 1.15 : 0.85;
      const screen = this.projectToScreen(center);
      const dx = localX - screen.x;
      const dy = localY - screen.y;
      const dist = Math.hypot(dx, dy);
      const hitRadius = (c.species?.isBoss ? 78 : 58) * Math.min(1.25, rect.width / 380);
      if (dist <= hitRadius && dist < bestDist) {
        bestDist = dist;
        best = c;
      }
    }
    return best;
  }

  public throwCaptureBall(
    targetWorldPos: THREE.Vector3,
    ballItem: CaptureBallItem,
    onImpact: () => void,
    startXOffset = 0
  ): void {
    const mesh = buildCaptureBall(ballItem);
    const start = new THREE.Vector3(startXOffset, 1.5, 9.5);
    mesh.position.copy(start);
    this.scene.add(mesh);

    this.thrownBalls.push({
      mesh,
      start,
      target: targetWorldPos.clone(),
      t: 0,
      duration: 0.16,
      onImpact,
    });
  }

  public spawnCaptureBurst(pos: THREE.Vector3, colorHex: number, coinCount: number): void {
    // Colorful sparkle burst
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(pos);
      const angle = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 2.6 + Math.random() * 3.4;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(angle) * speed, 3.5 + Math.random() * 3.5, Math.sin(angle) * speed),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.25,
        rotSpeed: new THREE.Vector3(6, 6, 6),
        gravity: 12,
        isCoin: false,
      });
    }

    // Flying golden coins!
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.7,
      roughness: 0.2,
      emissive: 0xca8a04,
      emissiveIntensity: 0.4,
    });
    const clampedCoins = Math.min(12, Math.max(2, coinCount));
    for (let i = 0; i < clampedCoins; i++) {
      const mesh = new THREE.Mesh(this.coinParticleGeo, coinMat);
      mesh.position.copy(pos);
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 2.8;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(angle) * speed, 5.2 + Math.random() * 3.2, Math.sin(angle) * speed),
        life: 0,
        maxLife: 0.65 + Math.random() * 0.25,
        rotSpeed: new THREE.Vector3(0, 12, 8),
        gravity: 14,
        isCoin: true,
      });
    }
  }

  public update(dt: number, onEscaped?: (c: ActiveCreature) => void, lifetimeScale = 1): void {
    // Keep aspect ratio synced every frame on iOS Safari when address bar expands/collapses
    this.resize();
    this.elapsed += dt;

    // Drift clouds & sway trees
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.position.x += dt * (0.55 + (i % 3) * 0.2);
      if (c.position.x > 22) c.position.x = -22;
    }
    for (let i = 0; i < this.trees.length; i++) {
      this.trees[i].rotation.z = Math.sin(this.elapsed * 1.4 + i) * 0.03;
    }

    // Fever subtle light pulse
    if (this.feverActive) {
      this.dirLight.intensity = 1.45 + Math.sin(this.elapsed * 8) * 0.18;
    } else {
      this.dirLight.intensity = 1.35;
    }

    // Camera shake
    const baseCamX = 0;
    const baseCamY = this.camera.aspect < 0.62 ? 12.2 : 11.2;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const amt = this.shakeMag * (this.shakeTime / 0.18);
      this.camera.position.x = baseCamX + (Math.random() - 0.5) * amt;
      this.camera.position.y = baseCamY + (Math.random() - 0.5) * amt;
    } else {
      this.camera.position.x = baseCamX;
      this.camera.position.y = baseCamY;
      this.shakeMag = 0;
    }

    // Update creatures
    for (let i = this.creatures.length - 1; i >= 0; i--) {
      const c = this.creatures[i];
      c.age += dt;

      if (c.state === 'spawning') {
        c.stateTimer += dt;
        const p = Math.min(1, c.stateTimer / 0.18);
        // Elastic pop-in
        const s = c.baseScale * (p < 0.7 ? (p / 0.7) * 1.15 : 1.15 - ((p - 0.7) / 0.3) * 0.15);
        c.bodyGroup.scale.setScalar(Math.max(0.01, s));
        if (p >= 1) {
          c.state = 'active';
          c.stateTimer = 0;
        }
      } else if (c.state === 'active') {
        c.lifetime -= dt * lifetimeScale;
        const ratio = Math.max(0, c.lifetime / c.maxLifetime);

        // Bouncy idle animation
        if (c.kind === 'coin' || c.kind === 'powerup') {
          c.bodyGroup.rotation.y += dt * (c.kind === 'powerup' ? 3.2 : 4.5);
          c.bodyGroup.position.y = Math.sin(c.age * 6) * 0.16;
        } else {
          const hop = Math.abs(Math.sin(c.age * 5.2 + c.uid));
          c.bodyGroup.position.y = hop * 0.22;
          c.bodyGroup.rotation.y = Math.sin(c.age * 2.6 + c.uid) * 0.22;
          // Panic wiggle when about to escape!
          if (ratio < 0.32) {
            c.bodyGroup.rotation.z = Math.sin(c.age * 26) * 0.14;
          } else {
            c.bodyGroup.rotation.z = 0;
          }
        }

        // Update shrinking escape ring
        if (c.ringMesh && c.ringMat) {
          const ringScale = 0.35 + ratio * 0.75;
          c.ringMesh.scale.setScalar(ringScale);
          if (ratio > 0.5) {
            const baseRingColor =
              c.specialMode === 'color'
                ? 0xec4899
                : c.specialMode === 'find'
                  ? 0x06b6d4
                  : c.specialMode === 'memory'
                    ? 0xa855f7
                    : c.kind === 'powerup'
                      ? c.powerupType === 'freeze'
                        ? 0x38bdf8
                        : c.powerupType === 'magnet'
                          ? 0xef4444
                          : 0xfacc15
                      : c.isShiny || c.kind === 'coin'
                        ? 0xfacc15
                        : 0x22c55e;
            c.ringMat.color.setHex(baseRingColor);
          } else if (ratio > 0.25) {
            c.ringMat.color.setHex(0xf59e0b);
          } else {
            c.ringMat.color.setHex(0xef4444);
          }
        }

        // Update boss HP bar
        if (c.hpBarFill) {
          const hpRatio = Math.max(0.02, c.hp / Math.max(1, c.maxHp));
          c.hpBarFill.scale.x = hpRatio;
          c.hpBarFill.position.x = -(1 - hpRatio) * 0.79;
        }

        if (c.lifetime <= 0) {
          c.state = 'escaping';
          c.stateTimer = 0;
          if (onEscaped) onEscaped(c);
        }
      } else if (c.state === 'caught') {
        c.stateTimer += dt;
        const p = Math.min(1, c.stateTimer / 0.18);
        c.bodyGroup.scale.setScalar(Math.max(0.01, c.baseScale * (1 - p)));
        c.bodyGroup.rotation.y += dt * 18;
        c.bodyGroup.position.y += dt * 2.5;
        if (c.ringMesh) c.ringMesh.visible = false;
        if (p >= 1) {
          this.scene.remove(c.root);
          this.creatures.splice(i, 1);
        }
      } else if (c.state === 'escaping') {
        c.stateTimer += dt;
        const p = Math.min(1, c.stateTimer / 0.22);
        c.bodyGroup.scale.setScalar(Math.max(0.01, c.baseScale * (1 - p)));
        c.bodyGroup.position.y += dt * 3.8;
        if (c.ringMesh) c.ringMesh.visible = false;
        if (p >= 1) {
          this.scene.remove(c.root);
          this.creatures.splice(i, 1);
        }
      }
    }

    // Update thrown capture balls
    for (let i = this.thrownBalls.length - 1; i >= 0; i--) {
      const b = this.thrownBalls[i];
      b.t += dt / b.duration;
      const p = Math.min(1, b.t);
      b.mesh.position.lerpVectors(b.start, b.target, p);
      b.mesh.position.y += Math.sin(p * Math.PI) * 2.4;
      b.mesh.rotation.x += dt * 18;
      if (p >= 1) {
        this.scene.remove(b.mesh);
        this.thrownBalls.splice(i, 1);
        b.onImpact();
      }
    }

    // Update burst particles & flying coins
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.vel.y -= pt.gravity * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      pt.mesh.rotation.x += pt.rotSpeed.x * dt;
      pt.mesh.rotation.y += pt.rotSpeed.y * dt;
      pt.mesh.rotation.z += pt.rotSpeed.z * dt;
      const fade = 1 - pt.life / pt.maxLife;
      pt.mesh.scale.setScalar(Math.max(0.01, fade));
    }

    this.renderer.render(this.scene, this.camera);
  }
}
