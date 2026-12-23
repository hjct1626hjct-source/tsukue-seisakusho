export type Genre = "platformer" | "shooter";

export interface PaletteSpec {
  bg: string;
  terrain: string;
  player: string;
  enemy: string;
  accent: string;
  hazard: string;
  ink: string;
}

export interface FeelSpec {
  screenShake: number; // 0..1.5
  hitStopFrames: number; // 0..10
  trailLength: number; // 0..12
  particleDensity: number; // 0..2
}

export type SoundWaveType = "triangle" | "square" | "sine" | "sawtooth";
export type SoundScale = "major" | "minor" | "pentatonic" | "yo";

export interface SoundSpec {
  tempoBpm: number; // 70..180
  waveType: SoundWaveType;
  sfxVolume: number; // 0..1
  bgmVolume: number; // 0..1
  scale: SoundScale;
}

export interface PassCriteria {
  minClearRate: number; // 0.1..1
  maxStuckRate: number; // 0..0.5
  forbidIdleWin: boolean;
  maxRuntimeErrors: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

// ============================================================
// Platformer Types
// ============================================================

export type PlatformKind = "solid" | "moving" | "oneway" | "spring";

export interface PlatformEntity {
  id: string;
  label: string;
  kind: PlatformKind;
  x: number;
  y: number;
  w: number;
  h: number;
  moveAxis?: "x" | "y";
  moveRange?: number;
  moveSpeed?: number;
  springPower?: number;
}

export type PlatformerEnemyKind = "walker" | "hopper" | "turret";

export interface PlatformerEnemyEntity {
  id: string;
  label: string;
  kind: PlatformerEnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  patrolRange: number;
  speed: number;
  fireIntervalFrames?: number;
  bulletSpeed?: number;
}

export interface HazardEntity {
  id: string;
  label: string;
  kind: "spikes";
  x: number;
  y: number;
  w: number;
  h: number;
}

export type CollectibleKind = "coin" | "heart" | "star";

export interface CollectibleEntity {
  id: string;
  label: string;
  kind: CollectibleKind;
  x: number;
  y: number;
}

export interface PlatformerStage {
  id: string;
  name: string;
  width: number;
  height: number;
  timeLimitSec: number;
  spawn: Vec2;
  goal: { x: number; y: number; w: number; h: number };
  platforms: PlatformEntity[];
  enemies: PlatformerEnemyEntity[];
  hazards: HazardEntity[];
  collectibles: CollectibleEntity[];
}

export interface PlatformerPlayerParams {
  moveSpeed: number;
  accel: number;
  airAccel: number;
  friction: number;
  gravity: number;
  jumpVelocity: number;
  coyoteFrames: number;
  jumpBufferFrames: number;
  maxHp: number;
}

export interface PlatformerConfig {
  playerParams: PlatformerPlayerParams;
  stages: PlatformerStage[];
}

// ============================================================
// Shooter Types
// ============================================================

export type ShooterEnemyKind = "chaser" | "orbiter" | "sniper" | "spiral" | "splitter";
export type BulletPattern = "aimed" | "spread3" | "ring8" | "spiral";
export type PowerUpKind = "spread" | "rapid" | "shield" | "heal";

export interface ShooterEnemySpawn {
  id: string;
  label: string;
  kind: ShooterEnemyKind;
  x: number;
  y: number;
  hp: number;
  speed: number;
  bulletPattern: BulletPattern;
  fireIntervalFrames: number;
  bulletSpeed: number;
  dropPowerUp?: PowerUpKind;
}

export interface ShooterWave {
  id: string;
  name: string;
  spawns: ShooterEnemySpawn[];
}

export interface ShooterObstacle {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ShooterBossConfig {
  id: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  speed: number;
  phase1Pattern: BulletPattern;
  phase2Pattern: BulletPattern;
  fireIntervalFrames: number;
  bulletSpeed: number;
}

export interface ShooterPlayerParams {
  moveSpeed: number;
  fireIntervalFrames: number;
  bulletSpeed: number;
  bulletDamage: number;
  maxHp: number;
  dashCooldownFrames: number;
  hitboxRadius: number;
}

export interface ShooterConfig {
  arenaWidth: number;
  arenaHeight: number;
  playerParams: ShooterPlayerParams;
  waves: ShooterWave[];
  obstacles: ShooterObstacle[];
  boss: ShooterBossConfig;
}

// ============================================================
// Unified GameSpec (Contract-First single schema)
// ============================================================

export interface GameSpec {
  schemaVersion: 1;
  id: string;
  title: string;
  subtitle: string;
  genre: Genre;
  pitch: string;
  heroName: string;
  heroQuote: string;
  palette: PaletteSpec;
  feel: FeelSpec;
  sound: SoundSpec;
  passCriteria: PassCriteria;
  platformer?: PlatformerConfig;
  shooter?: ShooterConfig;
}

// ============================================================
// Input & Events & Simulation States
// ============================================================

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  jumpPressed: boolean;
  fire: boolean;
  dashPressed: boolean;
}

export type SimEventType =
  | "jump"
  | "land"
  | "spring"
  | "stomp"
  | "shoot"
  | "dash"
  | "hit"
  | "enemyDown"
  | "coin"
  | "star"
  | "powerup"
  | "graze"
  | "bossPhase2"
  | "stageClear"
  | "gameClear"
  | "gameOver";

export interface SimEvent {
  type: SimEventType;
  x: number;
  y: number;
  value?: number;
}

export interface TrailPoint {
  x: number;
  y: number;
  alpha: number;
  scaleX?: number;
  scaleY?: number;
}

export interface ParticleState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface FloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface DeathPoint {
  stageIndex: number;
  x: number;
  y: number;
  cause: string;
  frame: number;
}

export interface SimProjectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  fromPlayer: boolean;
  damage: number;
  grazed?: boolean;
  life: number;
}

export interface PlatformerRuntimePlatform {
  data: PlatformEntity;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  phase: number;
}

export interface PlatformerRuntimeEnemy {
  data: PlatformerEnemyEntity;
  x: number;
  y: number;
  vx: number;
  vy: number;
  alive: boolean;
  originX: number;
  dir: 1 | -1;
  fireTimer: number;
  hopTimer: number;
  hurtTimer: number;
  squash: number;
}

export interface PlatformerSimState {
  genre: "platformer";
  status: "playing" | "stage_clear" | "cleared" | "gameover";
  frame: number;
  stageIndex: number;
  stageFrame: number;
  score: number;
  combo: number;
  comboTimer: number;
  coinsCollected: number;
  starsCollected: number;
  hitStopTimer: number;
  shakeTimer: number;
  shakeMag: number;
  cameraX: number;
  blinkTimer: number;
  player: {
    x: number;
    y: number;
    w: number;
    h: number;
    vx: number;
    vy: number;
    facing: 1 | -1;
    grounded: boolean;
    hp: number;
    maxHp: number;
    invulnTimer: number;
    coyoteTimer: number;
    jumpBufferTimer: number;
    scaleX: number;
    scaleY: number;
    trail: TrailPoint[];
  };
  platforms: PlatformerRuntimePlatform[];
  enemies: PlatformerRuntimeEnemy[];
  collectedIds: Record<string, boolean>;
  projectiles: SimProjectile[];
  particles: ParticleState[];
  popups: FloatingPopup[];
  deaths: DeathPoint[];
  events: SimEvent[];
  nextProjId: number;
  stageClearPause: number;
  maxReachedX: number;
  rngState: number;
  runtimeError: string | null;
}

export interface ShooterRuntimeEnemy {
  id: string;
  label: string;
  kind: ShooterEnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  bulletPattern: BulletPattern;
  fireIntervalFrames: number;
  bulletSpeed: number;
  dropPowerUp?: PowerUpKind;
  fireTimer: number;
  angle: number;
  originX: number;
  originY: number;
  hurtTimer: number;
  alive: boolean;
  isMini?: boolean;
}

export interface ShooterRuntimePowerUp {
  id: number;
  kind: PowerUpKind;
  x: number;
  y: number;
  vy: number;
  life: number;
}

export interface ShooterRuntimeBoss {
  active: boolean;
  defeated: boolean;
  name: string;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  phase: 1 | 2;
  fireTimer: number;
  hurtTimer: number;
  moveAngle: number;
  spiralAngle: number;
  phaseBannerTimer: number;
}

export interface ShooterSimState {
  genre: "shooter";
  status: "playing" | "cleared" | "gameover";
  frame: number;
  waveIndex: number;
  waveBannerTimer: number;
  score: number;
  grazeCount: number;
  combo: number;
  comboTimer: number;
  hitStopTimer: number;
  shakeTimer: number;
  shakeMag: number;
  blinkTimer: number;
  player: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    aimX: number;
    aimY: number;
    hp: number;
    maxHp: number;
    invulnTimer: number;
    fireCooldown: number;
    dashCooldown: number;
    dashActiveTimer: number;
    dashDirX: number;
    dashDirY: number;
    spreadTimer: number;
    rapidTimer: number;
    shield: number;
    trail: TrailPoint[];
  };
  enemies: ShooterRuntimeEnemy[];
  boss: ShooterRuntimeBoss;
  powerUps: ShooterRuntimePowerUp[];
  projectiles: SimProjectile[];
  particles: ParticleState[];
  popups: FloatingPopup[];
  deaths: DeathPoint[];
  events: SimEvent[];
  nextProjId: number;
  nextPowerUpId: number;
  rngState: number;
  runtimeError: string | null;
}

export type SimState = PlatformerSimState | ShooterSimState;

// ============================================================
// Editor Selection & Patch Types
// ============================================================

export type EditableEntityKind =
  | "platform"
  | "enemy"
  | "hazard"
  | "collectible"
  | "goal"
  | "spawn"
  | "obstacle"
  | "shooterEnemy"
  | "boss";

export interface EditableEntitySummary {
  id: string;
  label: string;
  kind: EditableEntityKind;
  stageOrWaveIndex: number;
  x: number;
  y: number;
  w?: number;
  h?: number;
  speed?: number;
  hp?: number;
  fireIntervalFrames?: number;
  patrolRange?: number;
  moveRange?: number;
  springPower?: number;
}

export interface EntityPatch {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  speed?: number;
  hp?: number;
  fireIntervalFrames?: number;
  bulletSpeed?: number;
  patrolRange?: number;
  moveRange?: number;
  springPower?: number;
  label?: string;
}

// ============================================================
// Headless Bot Report Types
// ============================================================

export interface ReachabilityIssue {
  stageIndex: number;
  stageName: string;
  fromPlatformId: string;
  toPlatformId: string;
  gapX: number;
  maxReachX: number;
  deltaY: number;
  maxJumpHeight: number;
  message: string;
}

export interface BotTestReport {
  timestamp: string;
  specId: string;
  specTitle: string;
  genre: Genre;
  tacticalEpisodes: number;
  tacticalClears: number;
  tacticalClearRate: number;
  randomEpisodes: number;
  randomClears: number;
  randomClearRate: number;
  avgPlayFrames: number;
  avgPlaySeconds: number;
  avgScore: number;
  stuckCount: number;
  idleWinDetected: boolean;
  runtimeErrors: string[];
  deathPoints: DeathPoint[];
  reachabilityIssues: ReachabilityIssue[];
  stageClearCounts: number[];
  passed: boolean;
  summary: string;
  failureDiagnosis: string[];
}
