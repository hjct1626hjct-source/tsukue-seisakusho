import type { SimEventType, SoundScale, SoundSpec } from "@/game-core";

const SCALES: Record<SoundScale, number[]> = {
  major: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
  minor: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0],
  pentatonic: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
  yo: [293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
};

export interface SfxCatalogItem {
  id: SimEventType;
  label: string;
  desc: string;
}

export const SFX_CATALOG: SfxCatalogItem[] = [
  { id: "jump", label: "ジャンプ", desc: "軽やかな上昇音" },
  { id: "spring", label: "バネ跳躍", desc: "弾む二段上昇音" },
  { id: "stomp", label: "踏みつけ", desc: "爽快な打撃音" },
  { id: "shoot", label: "ショット", desc: "短いパルス発射音" },
  { id: "dash", label: "回避ダッシュ", desc: "風切りの降下音" },
  { id: "coin", label: "コイン・得点", desc: "明るいベル音" },
  { id: "powerup", label: "強化・回復", desc: "上昇アルペジオ" },
  { id: "hit", label: "被弾", desc: "低い衝撃音" },
  { id: "stageClear", label: "面クリア", desc: "小ファンファーレ" },
  { id: "gameOver", label: "ゲームオーバー", desc: "静かな下降和音" },
];

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;
  private currentSound: SoundSpec = {
    tempoBpm: 124,
    waveType: "triangle",
    sfxVolume: 0.6,
    bgmVolume: 0.35,
    scale: "major",
  };
  private bgmActive = false;

  public unlock(): void {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.14;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {
        /* ignore browser autoplay rejection */
      });
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.14, this.ctx.currentTime, 0.02);
    }
  }

  public configure(sound: SoundSpec): void {
    const tempoChanged = sound.tempoBpm !== this.currentSound.tempoBpm;
    this.currentSound = { ...sound };
    if (this.bgmActive && tempoChanged) {
      this.stopBgm();
      this.startBgm();
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    vol: number,
    endFreq?: number,
    delaySec = 0
  ): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, vol), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playSfx(event: SimEventType): void {
    const v = Math.max(0.05, this.currentSound.sfxVolume);
    const wave = this.currentSound.waveType;
    switch (event) {
      case "jump":
        this.playTone(290, 0.12, wave, 0.5 * v, 560);
        break;
      case "land":
        this.playTone(150, 0.06, "triangle", 0.28 * v, 85);
        break;
      case "spring":
        this.playTone(260, 0.16, "triangle", 0.55 * v, 740);
        this.playTone(440, 0.16, "sine", 0.35 * v, 920, 0.05);
        break;
      case "stomp":
        this.playTone(220, 0.1, "square", 0.35 * v, 90);
        this.playTone(520, 0.11, "triangle", 0.4 * v, 780, 0.04);
        break;
      case "shoot":
        this.playTone(680, 0.055, "square", 0.16 * v, 340);
        break;
      case "dash":
        this.playTone(480, 0.11, "triangle", 0.35 * v, 190);
        break;
      case "hit":
        this.playTone(170, 0.18, "sawtooth", 0.42 * v, 64);
        break;
      case "enemyDown":
        this.playTone(300, 0.11, "square", 0.28 * v, 110);
        this.playTone(560, 0.1, "triangle", 0.22 * v, 840, 0.04);
        break;
      case "coin":
      case "graze":
        this.playTone(660, 0.08, "sine", 0.28 * v, 880);
        this.playTone(988, 0.1, "sine", 0.24 * v, 1046, 0.05);
        break;
      case "star":
        this.playTone(523, 0.09, "triangle", 0.4 * v);
        this.playTone(659, 0.09, "triangle", 0.4 * v, undefined, 0.07);
        this.playTone(784, 0.16, "triangle", 0.45 * v, undefined, 0.14);
        break;
      case "powerup":
        this.playTone(392, 0.09, "triangle", 0.4 * v);
        this.playTone(523, 0.09, "triangle", 0.4 * v, undefined, 0.06);
        this.playTone(659, 0.18, "sine", 0.4 * v, undefined, 0.12);
        break;
      case "bossPhase2":
        this.playTone(220, 0.28, "sawtooth", 0.35 * v, 140);
        this.playTone(330, 0.28, "triangle", 0.35 * v, 440, 0.1);
        break;
      case "stageClear":
      case "gameClear":
        this.playTone(523.25, 0.12, "triangle", 0.42 * v);
        this.playTone(659.25, 0.12, "triangle", 0.42 * v, undefined, 0.1);
        this.playTone(783.99, 0.14, "triangle", 0.42 * v, undefined, 0.2);
        this.playTone(1046.5, 0.28, "triangle", 0.45 * v, undefined, 0.32);
        break;
      case "gameOver":
        this.playTone(392, 0.2, "triangle", 0.38 * v, 349);
        this.playTone(329, 0.22, "triangle", 0.36 * v, 261, 0.18);
        this.playTone(220, 0.34, "triangle", 0.32 * v, 174, 0.38);
        break;
    }
  }

  public startBgm(): void {
    if (this.bgmTimer || typeof window === "undefined") return;
    this.bgmActive = true;
    const stepMs = Math.max(110, Math.round((60_000 / Math.max(70, this.currentSound.tempoBpm)) / 2));
    const pattern = [0, 2, 3, 2, 4, 3, 1, 2, 0, 1, 2, 4, 5, 4, 2, 1];
    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== "running") return;
      const scale = SCALES[this.currentSound.scale] ?? SCALES.major;
      const vol = this.currentSound.bgmVolume * 0.24;
      const idx = pattern[this.bgmStep % pattern.length] ?? 0;
      const freq = scale[idx % scale.length]!;
      this.playTone(freq, (stepMs / 1000) * 0.72, "triangle", vol);
      if (this.bgmStep % 4 === 0) {
        this.playTone(scale[0]! * 0.5, (stepMs / 1000) * 1.6, "sine", vol * 0.9);
      }
      this.bgmStep += 1;
    }, stepMs);
  }

  public stopBgm(): void {
    this.bgmActive = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public dispose(): void {
    this.stopBgm();
    if (this.ctx) {
      this.ctx.close().catch(() => {
        /* ignore */
      });
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
