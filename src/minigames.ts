import { audio } from './audio';

export type ColoringTemplateId = 'pikachu' | 'bulbasaur' | 'charmander' | 'squirtle' | 'greninja' | 'pokeball';

export const COLORING_TEMPLATES: Array<{ id: ColoringTemplateId; label: string; emoji: string }> = [
  { id: 'pikachu', label: 'Pikachu', emoji: '⚡' },
  { id: 'bulbasaur', label: 'Bulbasaur', emoji: '🌿' },
  { id: 'charmander', label: 'Charmander', emoji: '🔥' },
  { id: 'squirtle', label: 'Squirtle', emoji: '💧' },
  { id: 'greninja', label: 'Greninja', emoji: '🥷' },
  { id: 'pokeball', label: 'Pokébola', emoji: '🔴' },
];

export const CRAYON_COLORS = [
  '#facc15', // Amarillo Pikachu
  '#22c55e', // Verde Bulbasaur
  '#f97316', // Naranja Charmander
  '#38bdf8', // Azul Squirtle
  '#ef4444', // Rojo
  '#ec4899', // Rosado
];

/**
 * Draws crisp thick black outlines for a chosen character onto an overlay canvas
 * so kids can color freely underneath without ever erasing the lines!
 */
function drawOutline(ctx: CanvasRenderingContext2D, template: ColoringTemplateId, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const cx = w / 2;
  const cy = h / 2;

  if (template === 'pokeball') {
    ctx.beginPath();
    ctx.arc(cx, cy, 130, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 130, cy);
    ctx.lineTo(cx - 38, cy);
    ctx.moveTo(cx + 38, cy);
    ctx.lineTo(cx + 130, cy);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();
  } else if (template === 'pikachu') {
    // Ears
    ctx.beginPath();
    ctx.moveTo(cx - 65, cy - 60);
    ctx.quadraticCurveTo(cx - 125, cy - 165, cx - 105, cy - 175);
    ctx.quadraticCurveTo(cx - 50, cy - 140, cx - 25, cy - 88);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + 65, cy - 60);
    ctx.quadraticCurveTo(cx + 125, cy - 165, cx + 105, cy - 175);
    ctx.quadraticCurveTo(cx + 50, cy - 140, cx + 25, cy - 88);
    ctx.stroke();

    // Head
    ctx.beginPath();
    ctx.ellipse(cx, cy - 18, 92, 82, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Body
    ctx.beginPath();
    ctx.ellipse(cx, cy + 98, 72, 68, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx - 34, cy - 28, 12, 0, Math.PI * 2);
    ctx.arc(cx + 34, cy - 28, 12, 0, Math.PI * 2);
    ctx.fill();

    // Cheeks
    ctx.beginPath();
    ctx.arc(cx - 60, cy + 4, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 60, cy + 4, 20, 0, Math.PI * 2);
    ctx.stroke();

    // Smile
    ctx.beginPath();
    ctx.arc(cx - 10, cy + 4, 12, 0.1 * Math.PI, 0.95 * Math.PI);
    ctx.arc(cx + 10, cy + 4, 12, 0.05 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();

    // Lightning tail
    ctx.beginPath();
    ctx.moveTo(cx + 68, cy + 105);
    ctx.lineTo(cx + 125, cy + 72);
    ctx.lineTo(cx + 112, cy + 40);
    ctx.lineTo(cx + 165, cy - 15);
    ctx.lineTo(cx + 130, cy - 28);
    ctx.lineTo(cx + 88, cy + 32);
    ctx.lineTo(cx + 98, cy + 58);
    ctx.lineTo(cx + 62, cy + 84);
    ctx.stroke();
  } else if (template === 'bulbasaur') {
    // Big bulb on back
    ctx.beginPath();
    ctx.moveTo(cx - 75, cy - 18);
    ctx.quadraticCurveTo(cx - 85, cy - 125, cx, cy - 155);
    ctx.quadraticCurveTo(cx + 85, cy - 125, cx + 75, cy - 18);
    ctx.stroke();

    // Bulb leaf lines
    ctx.beginPath();
    ctx.moveTo(cx, cy - 155);
    ctx.quadraticCurveTo(cx - 25, cy - 85, cx - 20, cy - 25);
    ctx.moveTo(cx, cy - 155);
    ctx.quadraticCurveTo(cx + 25, cy - 85, cx + 20, cy - 25);
    ctx.stroke();

    // Ears
    ctx.beginPath();
    ctx.moveTo(cx - 72, cy - 25);
    ctx.lineTo(cx - 95, cy - 68);
    ctx.lineTo(cx - 42, cy - 42);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + 72, cy - 25);
    ctx.lineTo(cx + 95, cy - 68);
    ctx.lineTo(cx + 42, cy - 42);
    ctx.stroke();

    // Wide cute head/body
    ctx.beginPath();
    ctx.ellipse(cx, cy + 32, 108, 76, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Legs
    ctx.beginPath();
    ctx.roundRect(cx - 86, cy + 88, 42, 62, 16);
    ctx.roundRect(cx + 44, cy + 88, 42, 62, 16);
    ctx.stroke();

    // Eyes & wide smile
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx - 42, cy + 16, 13, 0, Math.PI * 2);
    ctx.arc(cx + 42, cy + 16, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy + 44, 42, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
  } else if (template === 'charmander') {
    // Head
    ctx.beginPath();
    ctx.arc(cx - 10, cy - 62, 68, 0, Math.PI * 2);
    ctx.stroke();

    // Body
    ctx.beginPath();
    ctx.ellipse(cx - 8, cy + 68, 66, 78, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Belly oval
    ctx.beginPath();
    ctx.ellipse(cx - 8, cy + 78, 42, 54, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Tail + big flame
    ctx.beginPath();
    ctx.moveTo(cx + 52, cy + 95);
    ctx.quadraticCurveTo(cx + 125, cy + 95, cx + 128, cy + 25);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + 128, cy + 25);
    ctx.quadraticCurveTo(cx + 92, cy - 18, cx + 128, cy - 68);
    ctx.quadraticCurveTo(cx + 166, cy - 18, cx + 128, cy + 25);
    ctx.stroke();

    // Eyes & smile
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx - 34, cy - 70, 11, 0, Math.PI * 2);
    ctx.arc(cx + 14, cy - 70, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx - 10, cy - 42, 26, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (template === 'squirtle') {
    // Head
    ctx.beginPath();
    ctx.arc(cx, cy - 62, 66, 0, Math.PI * 2);
    ctx.stroke();

    // Round shell body
    ctx.beginPath();
    ctx.ellipse(cx, cy + 68, 78, 82, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Shell lines
    ctx.beginPath();
    ctx.ellipse(cx, cy + 68, 56, 60, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 56, cy + 68);
    ctx.lineTo(cx + 56, cy + 68);
    ctx.moveTo(cx, cy + 8);
    ctx.lineTo(cx, cy + 128);
    ctx.stroke();

    // Curled tail
    ctx.beginPath();
    ctx.arc(cx + 104, cy + 88, 36, 0, Math.PI * 1.65);
    ctx.stroke();

    // Eyes & happy smile
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx - 26, cy - 70, 11, 0, Math.PI * 2);
    ctx.arc(cx + 26, cy - 70, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy - 42, 26, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
  } else if (template === 'greninja') {
    // Head fins
    ctx.beginPath();
    ctx.moveTo(cx - 65, cy - 82);
    ctx.lineTo(cx - 140, cy - 120);
    ctx.lineTo(cx - 48, cy - 45);
    ctx.moveTo(cx + 65, cy - 82);
    ctx.lineTo(cx + 140, cy - 120);
    ctx.lineTo(cx + 48, cy - 45);
    ctx.stroke();

    // Head
    ctx.beginPath();
    ctx.ellipse(cx, cy - 68, 74, 58, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Big ninja scarf
    ctx.beginPath();
    ctx.roundRect(cx - 88, cy - 22, 176, 48, 22);
    ctx.stroke();

    // Body
    ctx.beginPath();
    ctx.ellipse(cx, cy + 85, 62, 72, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Water Shuriken beside Greninja
    const sx = cx + 118;
    const sy = cy + 68;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 46);
    ctx.lineTo(sx + 14, sy - 14);
    ctx.lineTo(sx + 46, sy);
    ctx.lineTo(sx + 14, sy + 14);
    ctx.lineTo(sx, sy + 46);
    ctx.lineTo(sx - 14, sy + 14);
    ctx.lineTo(sx - 46, sy);
    ctx.lineTo(sx - 14, sy - 14);
    ctx.closePath();
    ctx.stroke();

    // Fierce ninja eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(cx - 46, cy - 82);
    ctx.lineTo(cx - 14, cy - 68);
    ctx.lineTo(cx - 42, cy - 60);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 46, cy - 82);
    ctx.lineTo(cx + 14, cy - 68);
    ctx.lineTo(cx + 42, cy - 60);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export class ColoringStudio {
  private readonly paintCanvas: HTMLCanvasElement;
  private readonly lineCanvas: HTMLCanvasElement;
  private readonly paintCtx: CanvasRenderingContext2D;
  private readonly lineCtx: CanvasRenderingContext2D;

  private currentColor = CRAYON_COLORS[0];
  private brushSize = 28;
  private currentTemplate: ColoringTemplateId = 'pikachu';
  private drawing = false;
  private lastX = 0;
  private lastY = 0;

  constructor(paintCanvas: HTMLCanvasElement, lineCanvas: HTMLCanvasElement) {
    this.paintCanvas = paintCanvas;
    this.lineCanvas = lineCanvas;
    this.paintCtx = paintCanvas.getContext('2d')!;
    this.lineCtx = lineCanvas.getContext('2d')!;

    this.clearPaint();
    this.setTemplate('pikachu');
    this.bindPointerEvents();
  }

  public setColor(hex: string): void {
    this.currentColor = hex;
  }

  public setBrushSize(size: number): void {
    this.brushSize = size;
  }

  public setTemplate(template: ColoringTemplateId): void {
    this.currentTemplate = template;
    this.clearPaint();
    drawOutline(this.lineCtx, template, this.lineCanvas.width, this.lineCanvas.height);
  }

  public clearPaint(): void {
    this.paintCtx.fillStyle = '#ffffff';
    this.paintCtx.fillRect(0, 0, this.paintCanvas.width, this.paintCanvas.height);
  }

  public getTemplate(): ColoringTemplateId {
    return this.currentTemplate;
  }

  private getCanvasPoint(e: PointerEvent): { x: number; y: number } {
    const rect = this.paintCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * this.paintCanvas.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * this.paintCanvas.height,
    };
  }

  private bindPointerEvents(): void {
    this.lineCanvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.lineCanvas.setPointerCapture(e.pointerId);
      this.drawing = true;
      const pt = this.getCanvasPoint(e);
      this.lastX = pt.x;
      this.lastY = pt.y;
      this.paintDot(pt.x, pt.y);
    });

    this.lineCanvas.addEventListener('pointermove', (e) => {
      if (!this.drawing) return;
      e.preventDefault();
      const pt = this.getCanvasPoint(e);
      this.paintStroke(this.lastX, this.lastY, pt.x, pt.y);
      this.lastX = pt.x;
      this.lastY = pt.y;
    });

    const stop = () => {
      this.drawing = false;
    };
    this.lineCanvas.addEventListener('pointerup', stop);
    this.lineCanvas.addEventListener('pointercancel', stop);
  }

  private paintDot(x: number, y: number): void {
    this.paintCtx.fillStyle = this.currentColor;
    this.paintCtx.beginPath();
    this.paintCtx.arc(x, y, this.brushSize / 2, 0, Math.PI * 2);
    this.paintCtx.fill();
  }

  private paintStroke(x1: number, y1: number, x2: number, y2: number): void {
    this.paintCtx.strokeStyle = this.currentColor;
    this.paintCtx.lineWidth = this.brushSize;
    this.paintCtx.lineCap = 'round';
    this.paintCtx.lineJoin = 'round';
    this.paintCtx.beginPath();
    this.paintCtx.moveTo(x1, y1);
    this.paintCtx.lineTo(x2, y2);
    this.paintCtx.stroke();
  }
}

// === BUSCA Y ENCUENTRA (CHERCHE ET TROUVE) WITH REAL POKÉMON ILLUSTRATIONS ===
export interface FindTarget {
  id: string;
  name: string;
  bg: string;
  svg: string;
}

const FIND_CHARACTERS: FindTarget[] = [
  {
    id: 'pikachu',
    name: 'Pikachu',
    bg: '#fef9c3',
    svg: `<svg viewBox="0 0 64 64" class="poke-svg">
      <polygon points="14,24 6,4 25,16" fill="#facc15" stroke="#0f172a" stroke-width="2.5"/>
      <polygon points="6,4 13,13 10,16" fill="#0f172a"/>
      <polygon points="50,24 58,4 39,16" fill="#facc15" stroke="#0f172a" stroke-width="2.5"/>
      <polygon points="58,4 51,13 54,16" fill="#0f172a"/>
      <circle cx="32" cy="36" r="21" fill="#facc15" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="24" cy="32" r="3.4" fill="#0f172a"/><circle cx="25" cy="31" r="1.2" fill="#fff"/>
      <circle cx="40" cy="32" r="3.4" fill="#0f172a"/><circle cx="41" cy="31" r="1.2" fill="#fff"/>
      <circle cx="17" cy="40" r="4.8" fill="#ef4444"/>
      <circle cx="47" cy="40" r="4.8" fill="#ef4444"/>
      <path d="M26 41 Q32 46 38 41" fill="none" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'bulbasaur',
    name: 'Bulbasaur',
    bg: '#dcfce7',
    svg: `<svg viewBox="0 0 64 64" class="poke-svg">
      <path d="M16,28 Q32,4 48,28 Z" fill="#15803d" stroke="#0f172a" stroke-width="2.5"/>
      <polygon points="15,28 10,16 23,23" fill="#34d399" stroke="#0f172a" stroke-width="2.5"/>
      <polygon points="49,28 54,16 41,23" fill="#34d399" stroke="#0f172a" stroke-width="2.5"/>
      <ellipse cx="32" cy="40" rx="22" ry="17" fill="#34d399" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="23" cy="36" r="3.5" fill="#0f172a"/><circle cx="24" cy="35" r="1.2" fill="#fff"/>
      <circle cx="41" cy="36" r="3.5" fill="#0f172a"/><circle cx="42" cy="35" r="1.2" fill="#fff"/>
      <path d="M22 45 Q32 52 42 45" fill="none" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'charmander',
    name: 'Charmander',
    bg: '#ffedd5',
    svg: `<svg viewBox="0 0 64 64" class="poke-svg">
      <path d="M51,42 Q61,32 54,20 Q47,29 51,42 Z" fill="#fde047" stroke="#ef4444" stroke-width="2"/>
      <circle cx="30" cy="35" r="20" fill="#f97316" stroke="#0f172a" stroke-width="2.5"/>
      <ellipse cx="30" cy="48" rx="11" ry="6" fill="#fef08a"/>
      <circle cx="23" cy="31" r="3.4" fill="#0f172a"/><circle cx="24" cy="30" r="1.2" fill="#fff"/>
      <circle cx="37" cy="31" r="3.4" fill="#0f172a"/><circle cx="38" cy="30" r="1.2" fill="#fff"/>
      <path d="M23 40 Q30 46 37 40" fill="none" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'squirtle',
    name: 'Squirtle',
    bg: '#e0f2fe',
    svg: `<svg viewBox="0 0 64 64" class="poke-svg">
      <circle cx="32" cy="42" r="18" fill="#92400e" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="32" cy="33" r="19" fill="#38bdf8" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="24" cy="30" r="3.4" fill="#0f172a"/><circle cx="25" cy="29" r="1.2" fill="#fff"/>
      <circle cx="40" cy="30" r="3.4" fill="#0f172a"/><circle cx="41" cy="29" r="1.2" fill="#fff"/>
      <path d="M24 39 Q32 45 40 39" fill="none" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'greninja',
    name: 'Greninja',
    bg: '#dbeafe',
    svg: `<svg viewBox="0 0 64 64" class="poke-svg">
      <polygon points="16,24 4,14 19,32" fill="#1d4ed8" stroke="#0f172a" stroke-width="2.2"/>
      <polygon points="48,24 60,14 45,32" fill="#1d4ed8" stroke="#0f172a" stroke-width="2.2"/>
      <ellipse cx="32" cy="30" rx="18" ry="15" fill="#1d4ed8" stroke="#0f172a" stroke-width="2.5"/>
      <rect x="12" y="38" width="40" height="14" rx="7" fill="#f472b6" stroke="#0f172a" stroke-width="2.5"/>
      <polygon points="18,26 28,31 20,33" fill="#fef08a" stroke="#0f172a" stroke-width="1.5"/>
      <polygon points="46,26 36,31 44,33" fill="#fef08a" stroke="#0f172a" stroke-width="1.5"/>
    </svg>`,
  },
  {
    id: 'magikarp',
    name: 'Magikarp',
    bg: '#fef3c7',
    svg: `<svg viewBox="0 0 64 64" class="poke-svg">
      <polygon points="22,20 26,8 32,17 38,8 42,20" fill="#facc15" stroke="#0f172a" stroke-width="2.2"/>
      <ellipse cx="32" cy="37" rx="21" ry="16" fill="#f97316" stroke="#0f172a" stroke-width="2.5"/>
      <circle cx="24" cy="33" r="4.5" fill="#fff" stroke="#0f172a" stroke-width="2"/><circle cx="24" cy="33" r="2" fill="#0f172a"/>
      <circle cx="40" cy="33" r="4.5" fill="#fff" stroke="#0f172a" stroke-width="2"/><circle cx="40" cy="33" r="2" fill="#0f172a"/>
      <path d="M12,42 Q6,46 10,50 M52,42 Q58,46 54,50" fill="none" stroke="#facc15" stroke-width="3" stroke-linecap="round"/>
      <circle cx="32" cy="44" r="4.5" fill="#fca5a5" stroke="#0f172a" stroke-width="2"/>
    </svg>`,
  },
  {
    id: 'gyarados',
    name: 'Gyarados',
    bg: '#cffafe',
    svg: `<svg viewBox="0 0 64 64" class="poke-svg">
      <polygon points="18,18 14,6 26,15" fill="#0284c7" stroke="#0f172a" stroke-width="2.2"/>
      <polygon points="32,14 32,4 38,15" fill="#0284c7" stroke="#0f172a" stroke-width="2.2"/>
      <polygon points="46,18 50,6 38,15" fill="#0284c7" stroke="#0f172a" stroke-width="2.2"/>
      <ellipse cx="32" cy="36" rx="20" ry="18" fill="#0284c7" stroke="#0f172a" stroke-width="2.5"/>
      <polygon points="20,30 28,34 21,36" fill="#ef4444"/>
      <polygon points="44,30 36,34 43,36" fill="#ef4444"/>
      <path d="M22,44 L26,48 L30,44 L34,48 L38,44 L42,48" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>
    </svg>`,
  },
];

export class ChercheEtTrouve {
  private readonly boardEl: HTMLElement;
  private readonly promptEl: HTMLElement;
  private readonly onComplete: (coinsEarned: number) => void;

  private target: FindTarget = FIND_CHARACTERS[0];
  private targetCount = 3;
  private foundCount = 0;
  private roundNum = 1;

  private oneShotDone: (() => void) | null = null;

  constructor(boardEl: HTMLElement, promptEl: HTMLElement, onComplete: (coinsEarned: number) => void) {
    this.boardEl = boardEl;
    this.promptEl = promptEl;
    this.onComplete = onComplete;
  }

  public startQuickCatchChallenge(onCaught: () => void): void {
    this.oneShotDone = onCaught;
    this.startNewPuzzle(12, 2);
  }

  public startNewPuzzle(totalTiles = 20, forcedCount?: number): void {
    this.target = FIND_CHARACTERS[Math.floor(Math.random() * FIND_CHARACTERS.length)];
    this.targetCount = forcedCount ?? Math.min(5, 3 + Math.floor((this.roundNum - 1) / 2));
    this.foundCount = 0;
    this.updatePrompt();

    const items: FindTarget[] = [];
    for (let i = 0; i < this.targetCount; i++) {
      items.push(this.target);
    }
    const others = FIND_CHARACTERS.filter((c) => c.id !== this.target.id);
    while (items.length < totalTiles) {
      items.push(others[Math.floor(Math.random() * others.length)]);
    }

    // Shuffle
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }

    this.boardEl.innerHTML = '';
    items.forEach((char) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'find-tile';
      const rot = Math.round((Math.random() - 0.5) * 18);
      btn.style.background = char.bg;
      btn.style.transform = `rotate(${rot}deg)`;
      btn.innerHTML = `${char.svg}`;

      let found = false;
      btn.addEventListener('click', () => {
        if (found) return;
        if (char.id === this.target.id) {
          found = true;
          this.foundCount += 1;
          btn.classList.add('found');
          btn.innerHTML = `${char.svg}<span class="find-check">⭐</span>`;
          audio.playCatch(this.foundCount * 2, false);
          this.updatePrompt();
          if (this.foundCount >= this.targetCount) {
            audio.playBossCatch();
            if (this.oneShotDone) {
              const cb = this.oneShotDone;
              this.oneShotDone = null;
              window.setTimeout(cb, 450);
            } else {
              this.roundNum += 1;
              this.onComplete(60);
              window.setTimeout(() => this.startNewPuzzle(), 1100);
            }
          }
        } else {
          btn.classList.remove('wrong-wiggle');
          void btn.offsetWidth;
          btn.classList.add('wrong-wiggle');
          audio.playEscape();
        }
      });

      this.boardEl.appendChild(btn);
    });
  }

  private updatePrompt(): void {
    this.promptEl.innerHTML = `
      <span class="prompt-thumb">${this.target.svg}</span>
      <span>¡Encuentra a <strong>${this.target.name}</strong>! (${this.foundCount}/${this.targetCount})</span>
    `;
  }
}
