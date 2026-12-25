/** Engine-independent contracts. Simulation owns live values; React and Phaser views only read. */
export type ProfessionId='paladin'|'assassin'|'guardian'|'priest'|'elementalist';
export type CommandDirection='up'|'down'|'left'|'right';

export type ClassId = 'swordsman' | 'mage';
export type Difficulty = 'explore' | 'standard' | 'challenge';
export type Direction = -1 | 1;
export type Element = 'sword' | 'fire' | 'ice' | 'lightning' | 'arcane' | 'physical' | string;
export interface Vec3 { x: number; y: number; z: number }
export type ShieldStroke = 'drive' | 'brace' | 'lift' | 'drop' | 'fist';
export type ActionPhase = 'startup' | 'active' | 'recovery';
export type ActorPose = 'idle' | 'walk' | 'run' | 'turn' | 'jump' | 'air' | 'land' | 'attack' | 'heavy' | 'charge' | 'cast' | 'guard' | 'dodge' | 'hurt' | 'knockdown' | 'rise' | 'dead' | 'windup' | 'recover' | 'ritual';
export interface SkillDefinition {
 id: string; name: string; classId: ClassId; kind: 'active' | 'passive'; effect: string;
 description: string; level: number; maxRank: number; cost: number; branch: string;
 power?: number; stamina?: number; mana?: number; cooldown?: number; range?: number;
 radius?: number; width?: number; waveHeight?: number; duration?: number; delay?: number; interval?: number;
 launch?: number; distance?: number; speed?: number; hits?: number; pierce?: number | boolean;
 channelStride?: number; refreshDodge?: boolean; requiresShield?: boolean;
 returning?: boolean; pull?: number; spread?: number; burn?: number; slow?: number; splash?: number;
 poiseDamage?: number; bonus?: number; regen?: number; invulnerable?: number; superArmor?: number;
 healFraction?: number; wardFraction?: number; airBonus?: number; rankPower?: number; rankCooldown?: number;
 color?: string; element?: Element; icon?: string; artKey?: string; profile?: string; style?: string; pierceFormation?: boolean;
 role?: string; lore?: string; default?: boolean; unlockLevel?: number; requiresBoss?: string | null;
 prerequisites?: string[]; type?: string; ultimate?: boolean; guardBreak?: boolean;
}
export interface PlayerStats {
 maxHp: number; maxStamina: number; maxMana: number; attack: number; defense: number;
 speed: number; staminaRegen: number; manaRegen: number; poise: number;
 critChance?: number; critDamage?: number; cdr?: number; elemDamage?: number;
}
export interface ArtWeave {lead:string;finish:string;style:'breath'|'return'}
export type SignatureFamily='ember_chain'|'executioner_seal'|'titan_grip'|'dawn_draw'|'bell_verdict'|'frost_echo'|'shadow_step';
export interface PlayerLoadout {
 forgeSoul?:import('../data/crossings').CrossingSlug;
 reserveSkills?: Array<string|null>;
 numberPins?: Array<string|null>;
 /** Already reflected in displayed attack; unstack it for the additive combat bucket. */
 gearDamageBonus?:number;
 artWeave?:ArtWeave;
 skillRunes?:readonly string[];
 uniqueEffects?:readonly string[];
 /** Strongest worn catalogue imprint in each shared family (never additive). */
 signatureStrength?:Partial<Record<SignatureFamily,number>>;
 assistJob?:ProfessionId|ClassId;
 mealBuff?:string;
 classId: ClassId; profession?: ProfessionId; level: number; stats: PlayerStats; skills: Record<string, number>;
 equipped: Array<string | null>; skillDefinitions: SkillDefinition[]; maxFlasks: number;
 weaponName: string; passives: Record<string, number>; setCounts?: Partial<Record<string, number>>;
}
export interface EnemyAttackSpec {
 id: string; name: string; kind: 'melee' | 'charge' | 'bolt' | 'slam' | 'ring' | 'beam' | 'summon' | 'combo' | 'ritual';
 windup: number; active: number; recovery: number; cooldown: number; damage: number; windupBounds?:readonly [number,number];
 range: number; depth: number; radius?: number; speed?: number; hits?: number; interval?: number;
 projectiles?: number; spread?: number; summon?: string; count?: number; minPhase?: number;
 targeted?: boolean; mechanic?: string; color?: string; unparryable?:true;
 detonation?:{height:number};
 missRecovery?:number;
 laneRush?:true;
}
export type EnemyTier = 'grunt' | 'ranged' | 'elite';
export type EnemyMaterial = 'flesh' | 'bone' | 'wood' | 'metal' | 'spirit';
export type EnemyRole = 'melee' | 'shield' | 'ranged' | 'caster' | 'charger' | 'flier' | 'boss';
export type EnemyAffix = 'plated' | 'rabid' | 'swift' | 'echo' | 'aegis_aura' | 'snare_chain' | 'rebound_shell' | 'cinder_martyr' | 'tether_twin';
export interface EnemyDefinition {
 /** Departure-versioned crowd locomotion; not persisted on individual actors. */
 individualFootwork?:true;
 huntsFooting?:true;
 watchOrder?:import('../data/watchOrders').WatchOrder;
 forgeOrder?:'first'|'last';
 drilled?:boolean;
 command?:'ashes'|'bond'|'iron';
 formationRole?:'vanguard'|'outrider'|'skirmisher'|'hunter'|'interceptor';
 windupCue?:'powder'|'lantern'|'shield'|'rush'|'boss';
 affixes?:readonly [EnemyAffix,EnemyAffix];
 turnDelay?:number;
 guard?:{frontalArc:number;quickPoiseMultiplier:number};
 reinforcement?:{definition:EnemyDefinition;limit:number;fieldLimit:number;lifetime:number};
 tactics?:{standOff:number;withdrawInside?:number;laneOffset?:number;summonPriority?:number};
 id: string; name: string; kind: EnemyRole; visualId: string; hp: number; damage: number; speed: number;
 range: number; poise: number; xp: number; reward: number; scale: number; color: string;
 material?: EnemyMaterial; tier?:EnemyTier; elite?: boolean; boss?: boolean; block?: number; altitude?: number; description?: string;
 reprisal?:boolean; phaseAt?: number; phaseTwoPoise?:number; phaseGate?:true; phaseName?: string; intro?: string; defeat?: string; lore?: string;
 moves: EnemyAttackSpec[]; signature?: string;
}
export type RoutRole = 'core' | 'reserve';
export interface EnemySpawn { routRole?:RoutRole; id: string; definition: EnemyDefinition; x: number; y: number; pack: number; chief?: boolean; wave?: true; authoredMoves?: true }
export interface ActionView {
 /** Swept, held-weapon presentation only. Not a hitbox or a substitute spell effect. */
 weaponSmear?:'heavy'|'launcher'|'finisher';
 parryable?:boolean;
 /** Cinematic timeline in fixed ticks, independent of the slowed action clock. */
 awakeningTick?: number;
 id: string; name: string; kind: string; phase: ActionPhase; landsFromAir?: true; unparryable?:true; variant?:'compact'|'ember-trap'|'cinder-confirm'|'cinder-side-settle'|'ash-step-depth'|'rime-fence'|'storm-lance-down'|'lamp-pursuit'|'lamp-pursuit-turn'; elapsed: number; duration: number;
 startup: number; active: number; recovery: number; dir: Direction; hit: boolean; progress: number; graphPose?:string; repeatInterval?:number;
 /** A live cast's authored gesture; never persisted as a replacement skill ID. */
 style?:string;
 shieldStroke?:ShieldStroke;
}
export interface ActorViewState extends Vec3 {
 forgeOrder?:EnemyDefinition['forgeOrder'];
 routRole?:RoutRole;
 /** Ground sprint input actually selected by locomotion; the walk and sprint share their painted pose. */
 sprinting?:boolean;
 /** Swing cues on the caster's animation clock. Cleared by the next opening. */
 marshalBeat?:{move:string;index:number;due:number;last:number};
 enemyRole?:EnemyRole;
 windupCue?:EnemyDefinition['windupCue'];
 command?:EnemyDefinition['command'];
 affixes?:EnemyDefinition['affixes'];
 phaseName?:string;
 uid: string; definitionId: string; visualId: string; team: 'player' | 'enemy'; classId?: ClassId; profession?: ProfessionId;
 name: string; previous: Vec3; dir: Direction; pose: ActorPose; poseTime: number; action: ActionView | null;
 hp: number; maxHp: number; poise: number; maxPoise: number; stamina: number; maxStamina: number;
 mana: number; maxMana: number; flasks: number; vx: number; vy: number; vz: number;
 dead: boolean; invulnerable: number; hitFlash: number; stagger: number; boss: boolean; elite: boolean; tier?:EnemyTier;
 phase: number; scale: number; color: string; cooldowns: Record<string, number>; statuses: Record<string, number>;
 companyCue?:CompanyPose;
 aiState?: string; target?: {x: number; y: number}; charge?: number;
}
export interface ProjectileViewState extends Vec3 {
 id: number; owner: string; team: 'player' | 'enemy'; kind: string; element: Element;
 sourceMove?: string;
 /** Live trajectory and guardability, not a guess from the projectile colour. */
 warningVelocityZ?:number; warningContact?:'guard'|'danger';
 vx: number; vy: number; radius: number; life: number; duration: number; dir: Direction; color: string;
 targetId?: string; returning?: boolean; width?: number; rotation?: number;
 /** First contact leaves a tether on the victim while the weight continues. */
 detachedWeight?: true;
 /** Explicit depth branch encoded only for the actual live shot. */
 manualLane?: true;
 /** Art identity of the actual live starter fire bolt, independent of its palette or target. */
 starterFire?: 'spark' | 'cinder';
 /** Only the released physical Rime Needle, never a ground fence or generic frost fragment. */
 starterRimeNeedle?: true;
 /** True only on the live Jade starter wave, not another imitation projectile. */
 starterReedWave?: true;
 /** Live outward/return projectile whose return lane can still be steered. */
 steerableReturn?: true;
 /** Outbound safe; this specific blade can strike only while returning. */
 committedReturn?: true;
}
export type ProfessionZonePaint='paladin-banner'|'priest-banner'|'assassin-echo'|'guardian-shell';
export interface ZoneViewState {
 id: number; owner: string; team: 'player' | 'enemy'; kind: string; element: Element;
 sourceMove?: string;
 /** Hostile contact captured by the simulation, independent of how a zone is dyed. */
 warningContact?: 'danger'|'guard'|'none';
 /** For a projectile, the contact window starts at impact, not at launch. */
 warningFlight?: {vx:number;vy:number;vz:number;seconds:number;radius:number};
 warningLineProjected?:true; warningNovaLife?:number;
 /** The collision source, not room art, grants these safe islands and travelling contact rules. */
 warningRefuges?:{x:number;y:number;radius:number;depth:number;rect:boolean}[];
 warningRush?:import('../game/ai/charges').LaneRush;
 warningCharge?:{toX:number;toY:number;seconds:number;depth:number};
 /** Inclusive start, exclusive end of a melee contact beat; top is a world height or the moving caster’s actual hull. */
 warningMelee?:{top:number|'caster';sweep:number};
 warningBeat?:{count:number;interval:number};
 nextWarning?:{due:number;interval:number};
 /** Stars left in a live mage's mirror, including an empty one ready for a spell. */
 mirrorLights?:number;
 /** Fixed spell source, measured at the committed release (not the caster's later location). */
 ignitionFrom?: Vec3;
 x: number; y: number; radius: number; width: number; depth: number; dir: Direction;
 life: number; duration: number; delay: number; progress: number; active: boolean; color: string;
 safe?: boolean; targetX?: number; targetY?: number; painting?:ProfessionZonePaint;
 /** Contact on the moving target of an actual hook pull, in world coordinates. */
 tetherEnd?: Vec3;
 /** Presentation order of one Tidal Widow rite; combat geometry and due times stay authoritative. */
 tideCue?: 'lead'|'eye'|'surge';
 /** Both the safe flag and its harmful ranks share this exact pulse index. */
 ranksCue?: 0|1;
 /** Still-earnable read position for this Bell sequence, not a hit volume. */
 bellRead?: {x:number;y:number;radius:number;depth:number;eligible:boolean};
 /** Set on the actual damage pulse, not when its visual tail expires. */
 bellSounded?: true;
 /** Length of the silent beat before this note's final approach. */
 bellRestBefore?: number;
 /** Exact ground axes when the hit uses a padded radial contact, not the authored circle. */
 groundContactAxes?: {x:number;y:number};
 /** Grounded receiver extents used by the actual swept projectile check. An
  * explicitly empty floor leg is a flight that never reaches this slab. */
 boltFootprint?: {x:number;y:number;floorLeg?:[Pick<Vec3,'x'|'y'>,Pick<Vec3,'x'|'y'>]|null};
 crownGapHeading?:number;
 /** How far a grounded body can overlap the committed beam source from behind. */
 beamRear?: number;
  /** Fixed world height of a released beam; shared by collision and presentation. */
  originZ?: number;
 detonation?:true;
}
export interface BladeSegment {hand:Vec3;tip:Vec3}
export interface BladeContactSweep {from:BladeSegment;contact:BladeSegment;to:BladeSegment}
export interface CombatEvent extends Partial<Vec3> {
 /** Originating hero, including their delayed projectiles and reaction damage. */
 actorClass?: ClassId|ProfessionId;
 type: 'action' | 'hit' | 'kill' | 'player-death' | 'projectile' | 'zone' | 'phase' | 'sound' | 'shake' | 'heal' | 'message' | 'parry' | 'land' | 'combo' | 'clear';
 id: number; time: number; actorId?: string; targetId?: string; moveId?: string; phase?: string;
 kind?: string; amount?: number; dir?: Direction; element?: Element; color?: string; heavy?: boolean;
 text?: string; duration?: number; radius?: number; width?: number; targetX?: number; targetY?: number;
 bladeSweep?: BladeContactSweep;
 shieldStroke?:ShieldStroke;
 data?: Record<string, number | string | boolean>;
}
export interface EncounterArrival {
 id: string; x: number; y: number; tier?: EnemyTier; elite: boolean;
}
export interface EncounterSnapshot {
 wave: number; total: number; remaining: number;
 /** Null while the current wave is alive or the encounter is finished. */
 nextIn: number | null;
 arrivals: readonly EncounterArrival[];
}
export interface BossPhaseView {
 /** Unscaled, unpaused seconds since the live threshold crossing, separate from the fight clock. */
 actorId:string;bossId:string;elapsed:number;stage:'draw'|'break'|'return';scale:number;zoom:number;focus:number;
 /** Combat-clock time remaining until damage resumes, not the remaining display seconds. */
 remainingProtectedWorld:number;
}
export interface CombatSnapshot {
 forgeSoul?:{
  id:import('../data/crossings').CrossingSlug;
  cooldown:number;
  ready:number;
  pulse?:Vec3 & {dir:Direction;progress:number};
 };
 bossTransition?:BossPhaseView;
 ashenTimer?: { elapsed: number; threshold: number; active: boolean; inset: number };
 bossRemixTitle?: string;
 trueAetherEcho?: { id: string; oathbearer: string; callout: string };
 styleScore?:number;styleRank?:'D'|'C'|'B'|'A'|'S'|'SS'|'SSS';peakStyleScore?:number;styleTimeSPlus?:number;
 /** Seconds an actual guard started this tick can cover, or zero when the action is unavailable. */
 guardLead?:number;
 /** Remaining fixed substeps in already-applied slow motion; freezes do not age a cue. */
 guardSlow?:{scale:number;steps:number};
 /** Same footprints drive the floor painter and collision; no second HUD timer. */
 field?:import('../game/combat/EncounterField').FieldSnapshot;
 /** Available only after a real evade. Never resets the underlying cooldown. */
 reprise?:{id:string;remaining:number};
 /** Only executable class links, not attack suggestions. Times are remaining combat milliseconds. */
 activeFollowSkillIds?:string[];
 activeFollowRemainingMs?:Readonly<Record<string,number>>;
 followDirections?:Readonly<Record<string,'left'|'right'|'neutral'>>;
 followConfirmation?:{id:number;name:string;until:number};
 followUp?:{name:string;skill?:string;control?:'jump'|'light'|'dodge';direction?:'left'|'right';remaining:number;free?:boolean};
 roomPressure?:import('../data/midroomTactics').MidroomView;
 biomeTell?:import('../game/combat/ArenaMechanics').BiomeTell;
 crossTarget?:string;
 time: number; width: number; player: ActorViewState; enemies: ActorViewState[];
 encounter?: EncounterSnapshot;
 /** Actual basic-magic elements and the paid cast that consumed a full set. */
 mageMarks?: readonly Element[];
 mageInfusion?:{moveId:string;name:string;marks:readonly Element[]};
 awakening?:{id:string;name:string;age:number;profession?:ProfessionId;classId?:ClassId;focusX?:number;focusY?:number;zoom?:number};
 bloodMoon?:{remaining:number;finisherReady:boolean;cooldown?:number;threshold?:number};
 projectiles: ProjectileViewState[]; zones: ZoneViewState[]; combo: number; comboDamage: number; comboTime?: number; comboWindow?: number;
 /** Read-only offer from the live, paid Frost Mirror cast, not a second action. */
 mirrorCounter?: 'prepare'|'ready';
 /** This actual Mirror started and remains on ground: a depth-only Needle may plant a fence. */
 mirrorFenceChoice?: true;
 /** Actual grounded attack outcome/available follow-up, never a combat rule. */
 groundLesson?: 'link'|'miss'|'chase';
 /** Exact last samples of ordinary hostile waves on this simulation tick. Read by the warning renderer only, never included in live zones. */
 terminalEnemyRings?: readonly ZoneViewState[];
 hitstop: number; complete: boolean; training: boolean; objects: number;
 chainWindow?: {skillId: string; remaining: number; segmentsLeft: number};
 assistCooldown?: number;
 trainingReport?: import('../game/combat/TrainingMeter').TrainingReport;
}
export type CombatInputKind = 'execute'|'light'|'heavy'|'heavy-release'|'heavy-cancel'|'jump'|'dodge'|'parry'|'heal'|'skill';
/** Per-device edges retain arrival order and the chord at keydown, separate from held state. */
export interface CombatInputEdge {kind:CombatInputKind; x:number; y:number; slot:number|null; depth?:number; padEpoch?:number; padLightId?:number; running?:boolean; manualDirections?:readonly CommandDirection[]}
/** A retired pad loses only its own buffered edges; held Heavy can have another source. */
export interface PadInputLoss {epoch:number; heavy:'none'|'continued'|'lost'; continuedLight?:number}
export interface InputFrame {
 heldSlots?:number;execute?:boolean;dodgeHeld?:boolean;
 events?: readonly CombatInputEdge[];
 manualSkill?: string;
 padLost?: readonly PadInputLoss[];
 x: number; y: number; running?:boolean; lightCancelled?:boolean; lightEnd?:'release'|'cancel'; light: boolean; lightPressed: boolean; heavy: boolean; heavyPressed: boolean;
 heavyReleased: boolean; jump: boolean; dodge: boolean; parry: boolean; heal: boolean; skill: number | null;
}
export interface CombatConfig {
  crossingSlug?:import('../data/crossings').CrossingSlug;
 autoExecute?:boolean;
 roomTactic?:import('../data/midroomTactics').MidroomTactic;
 boons?:readonly import('../data/vaultBoons').VaultBoon[];
 boonTiers?:Partial<Record<import('../data/vaultBoons').VaultBoon, number>>;
 ashenVows?:import('../data/v7Endgame').AshenVowSelection;
 vowHeat?:number;
 bossRemix?:boolean;
 trueAether?:boolean;
 skillUnlockStage?:import('../domain/skillUnlock').SkillUnlockStage;
 player: PlayerLoadout; enemies: EnemySpawn[]; width: number; difficulty: Difficulty;
 spawn?: {x: number; y: number}; training?: boolean; seed?: number; waves?:boolean;
 /** All native leaders before subtracting resolved actors; an old room never elects a replacement. */
 routCoreIds?:readonly string[];
 routSpentSource?:string;
 /** Full room chart, including packs already settled in the campaign ledger. */
 wavePacks?:readonly number[];
 /** No living member saved for the next pack. Start with its warning, not a jump cut. */
 announceOpeningPack?:boolean;
}
export interface CombatCheckpoint {
 resonance?:import('./setResonance').SetResonanceSave;
 /** Only the unspent portion of the single formation break follows this room through a cold reload. */
 rout?:{source:string;remaining:number};
 critState?:number;
 rhythm?:{combo:number;damage:number;remaining:number;styleScore:number;peakStyleScore:number;styleTimeSPlus:number};
 roomPressure?:import('../data/midroomTactics').MidroomSave;
 time: number; player: {x: number; y: number; hp: number; stamina: number; mana: number; flasks: number; cooldowns: Record<string, number>};
 /** Already released personal shell; only its remaining pool/time follow this expedition. */
 ward?: {amount: number; remaining: number};
 /** Spent shield capacity and uncompensated guard fatigue of the current combat. Absent in v2 legacy saves. */
 guardLedger?:{issuer?:'skill'|'support'|'trigger';face:number;window:number;chain:number;pressure:number;broken:number;regen:number};
 bloodMoon?: {remaining: number; cooldown: number; finisherUsed: boolean};
 enemies: Array<{uid: string; hp: number; x: number; y: number; phase: number; dead: boolean}>;
}
 export interface CombatPort {
 readonly snapshot: CombatSnapshot;
 readonly auxiliaryArts?: readonly SkillDefinition[];
 readonly freeArt?: SkillDefinition;
 clearInput?(): void;
 setDirectionalCommands?(enabled:boolean):void;
 useConsumable?(effect: string, power: number): boolean;
 useQuickConsumable?(effect: 'heal' | 'stamina', power: number): boolean;
 trainingCommand?(cmd: 'reset-meter' | 'clear-cd' | 'fill-moon' | 'heal'): void;
 triggerAssist?(): boolean;
 update(dt: number, input: InputFrame): void;
 drainEvents(): CombatEvent[];
 applyLoadout(loadout: PlayerLoadout,stage?: CombatConfig['skillUnlockStage']): void;
 checkpoint(): CombatCheckpoint;
 restore(checkpoint: CombatCheckpoint): void;
 dispose(): void;
}
export interface AIObservation {
 canSummon?:boolean;
 time: number; dt: number; self: ActorViewState; player: ActorViewState; allies: readonly ActorViewState[];
 width: number; difficulty: Difficulty; threats: readonly ZoneViewState[];
}
export type CompanyBeat='cover'|'yield'|'bow-loose'|'bow-wing';
export interface CompanyTell {beat:CompanyBeat;owner?:string;key:number;}
export interface CompanyPose extends CompanyTell {start:number;age:number;duration:number;stepX:number;stepY:number;}
export interface AIIntent {
 company?:CompanyTell;
 x: number; y: number; face?: Direction; state: string; attack?: EnemyAttackSpec;
 target?: {x: number; y: number};
}
export interface VisualSettings { directionCommands?:boolean; commandWindowMs?:number; softenBattlefield?:boolean; musicVolume?:number; effectsVolume?:number; autoExecute?:boolean; autoPot?:boolean; reducedShake: boolean; reducedFlash: boolean; effects: boolean; muted: boolean; damageNumbers?: boolean; dangerAssist?:boolean }
export const EMPTY_INPUT: InputFrame = {x:0,y:0,light:false,lightPressed:false,heavy:false,heavyPressed:false,heavyReleased:false,jump:false,dodge:false,parry:false,heal:false,skill:null};
