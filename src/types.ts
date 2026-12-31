export interface CommanderRecord {
  id: number;
  fid: string;
  name: string;
  credits: number;
  loan: number;
  shipName: string;
  shipIdent: string;
  shipType: string;
  gameMode: string;
  lastSystem: string;
  lastStation: string;
  lastBody: string;
  starPosX: number | null;
  starPosY: number | null;
  starPosZ: number | null;
  rankCombat: number;
  rankTrade: number;
  rankExplore: number;
  rankExobiologist: number;
  rankMercenary: number;
  updatedAt: string;
}

export interface JournalEventRecord {
  id: number;
  commanderId: number;
  timestamp: string;
  eventType: string;
  category: string;
  starSystem: string;
  stationName: string;
  summary: string;
  rawJson: string;
}

export interface LiveStatus {
  available: boolean;
  timestamp: string;
  flags: number;
  flags2: number;
  docked: boolean;
  landed: boolean;
  landingGearDown: boolean;
  shieldsUp: boolean;
  supercruise: boolean;
  flightAssistOff: boolean;
  hardpointsDeployed: boolean;
  inWing: boolean;
  lightsOn: boolean;
  cargoScoopDeployed: boolean;
  silentRunning: boolean;
  scoopingFuel: boolean;
  fsdMassLocked: boolean;
  fsdCharging: boolean;
  fsdCooldown: boolean;
  lowFuel: boolean;
  overheating: boolean;
  isInDanger: boolean;
  beingInterdicted: boolean;
  inMainShip: boolean;
  inFighter: boolean;
  inSrv: boolean;
  analysisMode: boolean;
  nightVision: boolean;
  onFoot: boolean;
  pips: [number, number, number];
  fuelMain: number;
  fuelReservoir: number;
  cargo: number;
  legalState: string;
  balance: number | null;
  destinationName: string | null;
  latitude: number | null;
  longitude: number | null;
  altitude: number | null;
}

export interface NavRouteHop {
  starSystem: string;
  starClass: string;
  starPos: [number, number, number];
}

export interface NavRouteData {
  timestamp: string;
  hops: NavRouteHop[];
}

export interface CategoryCount {
  category: string;
  count: number;
}

export interface DashboardStats {
  totalEvents: number;
  totalJumps: number;
  uniqueSystems: number;
  totalScans: number;
  totalOrganicScans: number;
  recentJumps: JournalEventRecord[];
  recentEvents: JournalEventRecord[];
}

export interface BootstrapState {
  journalDir: string;
  journalDirExists: boolean;
  commanders: CommanderRecord[];
  activeCommanderId: number | null;
  dashboard: DashboardStats;
  liveStatus: LiveStatus;
  navRoute: NavRouteData;
  categories: CategoryCount[];
  settings: Record<string, unknown>;
}

export interface EventQuery {
  commanderId: number | null;
  search: string | null;
  category: string | null;
  eventType: string | null;
  limit: number;
  offset: number;
}

export interface EventQueryResult {
  items: JournalEventRecord[];
  total: number;
}

export interface SyncReport {
  filesScanned: number;
  eventsAdded: number;
  durationMs: number;
}

export interface SystemBodyRecord {
  id: number;
  starSystem: string;
  bodyId: number;
  bodyName: string;
  bodyKind: string;
  subType: string;
  distanceLs: number;
  massEm: number;
  radiusKm: number;
  terraformState: string;
  landable: boolean;
  atmosphere: string;
  volcanism: string;
  wasDiscovered: boolean;
  wasMapped: boolean;
  isMapped: boolean;
  bioSignals: number;
  geoSignals: number;
  estimatedValue: number;
  scannedAt: string;
}

export interface OrganicScanRecord {
  id: number;
  starSystem: string;
  bodyName: string;
  genus: string;
  species: string;
  variant: string;
  scanType: string;
  samplesCount: number;
  estimatedValue: number;
  sold: boolean;
  scannedAt: string;
}

export interface ExplorationOverview {
  starSystem: string;
  totalBodiesKnown: number;
  bodies: SystemBodyRecord[];
  totalSystemValue: number;
  mappedCount: number;
  highValueCount: number;
  recentSystems: string[];
  organics: OrganicScanRecord[];
  totalUnsoldOrganicValue: number;
}

export interface ShipRecord {
  id: number;
  shipId: number;
  shipType: string;
  shipName: string;
  shipIdent: string;
  hullValue: number;
  modulesValue: number;
  rebuy: number;
  unladenMass: number;
  cargoCapacity: number;
  maxJumpRange: number;
  locationSystem: string;
  locationStation: string;
  modulesJson: string;
  isCurrent: boolean;
  updatedAt: string;
}

export interface MaterialRecord {
  id: number;
  category: string;
  name: string;
  localisedName: string;
  count: number;
  updatedAt: string;
}

export interface EngineerRecord {
  id: number;
  engineerId: number;
  name: string;
  progress: string;
  rank: number;
  rankProgress: number;
  updatedAt: string;
}

export interface ShoppingItemRecord {
  id: number;
  materialName: string;
  category: string;
  targetCount: number;
  note: string;
}

export interface FleetOverview {
  ships: ShipRecord[];
  materials: MaterialRecord[];
  engineers: EngineerRecord[];
  shoppingList: ShoppingItemRecord[];
  totalFleetValue: number;
  unlockedEngineers: number;
}

export interface SyncConfigView {
  eddnEnabled: boolean;
  eddnTestSchema: boolean;
  eddnAnonymizeUploader: boolean;
  edsmEnabled: boolean;
  edsmCommanderName: string;
  hasEdsmApiKey: boolean;
  inaraEnabled: boolean;
  inaraCommanderName: string;
  inaraFrontierId: string;
  hasInaraApiKey: boolean;
  spanshEnabled: boolean;
  eddataEnabled: boolean;
  hasEddataApiKey: boolean;
}

export interface SyncLogRecord {
  id: number;
  provider: string;
  direction: string;
  eventType: string;
  status: string;
  message: string;
  createdAt: string;
}

export interface SyncOverview {
  config: SyncConfigView;
  logs: SyncLogRecord[];
}

export interface SyncActionResult {
  ok: boolean;
  provider: string;
  message: string;
  timestamp: string;
}

export interface EdsmSystemInfo {
  found: boolean;
  name: string;
  edsmId: number | null;
  coords: [number, number, number] | null;
  allegiance: string;
  government: string;
  economy: string;
  security: string;
  population: number;
  faction: string;
  primaryStarType: string;
  primaryStarScoopable: boolean;
  bodiesCount: number;
  stationsCount: number;
  edsmUrl: string;
}

export interface SpanshRouteJump {
  system: string;
  distanceJumped: number;
  distanceLeft: number;
  jumps: number;
  isNeutron: boolean;
}

export interface SpanshRouteResult {
  fromSystem: string;
  toSystem: string;
  jumpRange: number;
  efficiency: number;
  totalJumps: number;
  totalDistanceLy: number;
  hops: SpanshRouteJump[];
}

export interface MissionRecord {
  id: number;
  missionId: number;
  name: string;
  faction: string;
  destinationSystem: string;
  destinationStation: string;
  targetFaction: string;
  killCount: number;
  reward: number;
  expiry: string;
  status: string;
  updatedAt: string;
}

export interface LedgerEntryRecord {
  id: number;
  timestamp: string;
  eventType: string;
  category: string;
  amount: number;
  starSystem: string;
  description: string;
}

export interface CarrierRecord {
  carrierId: number;
  callsign: string;
  name: string;
  currentSystem: string;
  fuelLevel: number;
  jumpRangeCurr: number;
  jumpRangeMax: number;
  balance: number;
  reserveBalance: number;
  availableBalance: number;
  dockingAccess: string;
  spaceUsed: number;
  spaceFree: number;
  updatedAt: string;
}

export interface ColonisationSiteRecord {
  id: number;
  marketId: number;
  starSystem: string;
  stationName: string;
  progress: number;
  complete: boolean;
  failed: boolean;
  resourcesJson: string;
  updatedAt: string;
}

export interface FactionRecord {
  id: number;
  name: string;
  allegiance: string;
  government: string;
  state: string;
  influence: number;
  reputation: number;
  starSystem: string;
  updatedAt: string;
}

export interface PowerplayRecord {
  power: string;
  rank: number;
  merits: number;
  timePledged: number;
  updatedAt: string;
}

export interface SuitWeaponRecord {
  id: number;
  itemKind: string;
  itemId: string;
  name: string;
  classGrade: number;
  modsJson: string;
  updatedAt: string;
}

export interface OperationsOverview {
  missions: MissionRecord[];
  ledger: LedgerEntryRecord[];
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  carrier: CarrierRecord | null;
  colonisationSites: ColonisationSiteRecord[];
  factions: FactionRecord[];
  powerplay: PowerplayRecord | null;
  suitsWeapons: SuitWeaponRecord[];
}

export interface VisitedSystemRecord {
  starSystem: string;
  x: number;
  y: number;
  z: number;
  starClass: string;
  visitCount: number;
  lastVisited: string;
}

export interface BookmarkRecord {
  id: number;
  starSystem: string;
  bodyName: string;
  latitude: number | null;
  longitude: number | null;
  x: number | null;
  y: number | null;
  z: number | null;
  category: string;
  notes: string;
  createdAt: string;
}

export interface CaptainsLogRecord {
  id: number;
  starSystem: string;
  bodyName: string;
  title: string;
  entry: string;
  tags: string;
  createdAt: string;
}

export interface ExpeditionRecord {
  id: number;
  name: string;
  description: string;
  waypoints: string[];
  currentIndex: number;
  updatedAt: string;
}

export interface RareBodyAlert {
  starSystem: string;
  bodyName: string;
  subType: string;
  reason: string;
  estimatedValue: number;
  scannedAt: string;
}

export interface ScreenshotItem {
  filename: string;
  path: string;
  ext: string;
  sizeBytes: number;
  modifiedAt: number;
}

export interface GalaxyOverview {
  visitedSystems: VisitedSystemRecord[];
  bookmarks: BookmarkRecord[];
  captainsLog: CaptainsLogRecord[];
  expeditions: ExpeditionRecord[];
  rareAlerts: RareBodyAlert[];
  screenshotDir: string;
  screenshots: ScreenshotItem[];
}

export interface IngredientStatus {
  name: string;
  category: string;
  required: number;
  owned: number;
}

export interface BlueprintStatus {
  id: string;
  module: string;
  name: string;
  group: string;
  grade: number;
  engineerHint: string;
  ingredients: IngredientStatus[];
  craftableCount: number;
}

export interface SynthesisStatus {
  id: string;
  name: string;
  tier: string;
  effect: string;
  ingredients: IngredientStatus[];
  craftableCount: number;
}

export interface MarketItem {
  name: string;
  category: string;
  buyPrice: number;
  sellPrice: number;
  meanPrice: number;
  stock: number;
  demand: number;
}

export interface StationMarketData {
  stationName: string;
  starSystem: string;
  timestamp: string;
  items: MarketItem[];
}

export interface OutfittingItem {
  name: string;
  buyPrice: number;
}

export interface StationOutfittingData {
  stationName: string;
  starSystem: string;
  timestamp: string;
  items: OutfittingItem[];
}

export interface ShipyardItem {
  shipType: string;
  shipPrice: number;
}

export interface StationShipyardData {
  stationName: string;
  starSystem: string;
  timestamp: string;
  ships: ShipyardItem[];
}

export interface ProspectorRecord {
  id: number;
  timestamp: string;
  starSystem: string;
  content: string;
  motherlode: string;
  materialsSummary: string;
}

export interface RefinedTotal {
  commodity: string;
  tons: number;
}

export interface CraftingOverview {
  blueprints: BlueprintStatus[];
  synthesis: SynthesisStatus[];
  market: StationMarketData | null;
  outfitting: StationOutfittingData | null;
  shipyard: StationShipyardData | null;
  prospectorLogs: ProspectorRecord[];
  refinedTotals: RefinedTotal[];
}

export interface BindingEntry {
  action: string;
  primaryDevice: string;
  primaryKey: string;
  secondaryDevice: string;
  secondaryKey: string;
}

export interface BindingsOverview {
  sourceFile: string;
  bindings: BindingEntry[];
}

export interface WebCompanionStatus {
  running: boolean;
  bindLan: boolean;
  port: number;
  token: string;
  url: string;
}

export interface RouteScoutHop {
  index: number;
  starSystem: string;
  starClass: string;
  scoopable: boolean;
  knownOnEdsm: boolean;
  allegiance: string;
  population: number;
  note: string;
}

export interface BgsTallyRow {
  starSystem: string;
  faction: string;
  missions: number;
  bounties: number;
  combatBonds: number;
  tradeProfit: number;
  cartographics: number;
  colonisationTons: number;
}

export interface BgsOverview {
  tickDate: string;
  lastGalaxyTick: string;
  rows: BgsTallyRow[];
  discordReport: string;
}

export interface GalnetArticle {
  title: string;
  date: string;
  summary: string;
}

export interface TradeLoopItem {
  commodity: string;
  buySystem: string;
  buyStation: string;
  sellSystem: string;
  sellStation: string;
  profitPerTon: number;
  distanceLy: number;
}

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseUrl: string;
}

export interface DiscordRpcStatus {
  enabled: boolean;
  connected: boolean;
  lastStatus: string;
}

export interface DailyActivityPoint {
  date: string;
  jumps: number;
  scans: number;
  income: number;
  expense: number;
}

export interface CategoryIncomePoint {
  category: string;
  total: number;
}

export interface CombatKillRecord {
  id: number;
  timestamp: string;
  starSystem: string;
  targetShip: string;
  victimFaction: string;
  reward: number;
}

export interface CombatShipSummary {
  targetShip: string;
  kills: number;
  totalBounty: number;
}

export interface CommunityGoalRecord {
  cgid: number;
  title: string;
  starSystem: string;
  stationName: string;
  expiry: string;
  isComplete: boolean;
  currentTotal: number;
  playerContribution: number;
  numContributors: number;
  topRankSize: number;
  playerPercentileBand: number;
  tierReached: string;
  updatedAt: string;
}

export interface AnalyticsOverview {
  statisticsJson: string;
  statisticsUpdatedAt: string;
  dailyActivity: DailyActivityPoint[];
  incomeByCategory: CategoryIncomePoint[];
  recentKills: CombatKillRecord[];
  killsByShip: CombatShipSummary[];
  totalBountiesEarned: number;
  totalKills: number;
  communityGoals: CommunityGoalRecord[];
}

export interface SpanshValueBody {
  name: string;
  subtype: string;
  distanceLs: number;
  estimatedValue: number;
}

export interface SpanshValueStop {
  system: string;
  jumps: number;
  bodies: SpanshValueBody[];
  totalValue: number;
}

export interface SpanshValueRouteResult {
  mode: string;
  fromSystem: string;
  toSystem: string;
  totalValue: number;
  stops: SpanshValueStop[];
}

export interface SpanshCarrierHop {
  system: string;
  distanceLy: number;
  distanceToDestination: number;
  fuelUsed: number;
  isIcyRing: boolean;
  restockTritium: boolean;
}

export interface SpanshCarrierRouteResult {
  fromSystem: string;
  toSystem: string;
  totalJumps: number;
  totalFuelUsed: number;
  hops: SpanshCarrierHop[];
}

export interface VoiceAlertEvent {
  category: "jump" | "docking" | "exploration" | "warning";
  text: string;
}

export type NavSection =
  | "cockpit"
  | "history"
  | "exploration"
  | "galaxy"
  | "fleet"
  | "crafting"
  | "operations"
  | "stats"
  | "intel"
  | "integrations"
  | "tools"
  | "settings";

export const CATEGORY_META: Record<
  string,
  { label: string; color: string }
> = {
  navigation: { label: "Navigation", color: "blue" },
  scan: { label: "Exploration & Scans", color: "teal" },
  combat: { label: "Combat", color: "red" },
  trade: { label: "Trade & Mining", color: "yellow" },
  missions: { label: "Missions", color: "grape" },
  ship: { label: "Ship & Engineering", color: "orange" },
  fleet: { label: "Carrier & Powerplay", color: "cyan" },
  system: { label: "System", color: "gray" },
};

const COMBAT_RANKS = [
  "Harmless", "Mostly Harmless", "Novice", "Competent", "Expert",
  "Master", "Dangerous", "Deadly", "Elite", "Elite I", "Elite II",
  "Elite III", "Elite IV", "Elite V",
];
const TRADE_RANKS = [
  "Penniless", "Mostly Penniless", "Peddler", "Dealer", "Merchant",
  "Broker", "Entrepreneur", "Tycoon", "Elite", "Elite I", "Elite II",
  "Elite III", "Elite IV", "Elite V",
];
const EXPLORE_RANKS = [
  "Aimless", "Mostly Aimless", "Scout", "Surveyor", "Trailblazer",
  "Pathfinder", "Ranger", "Pioneer", "Elite", "Elite I", "Elite II",
  "Elite III", "Elite IV", "Elite V",
];
const EXOBIO_RANKS = [
  "Directionless", "Mostly Directionless", "Compiler", "Collector",
  "Cataloguer", "Taxonomist", "Ecologist", "Geneticist", "Elite",
  "Elite I", "Elite II", "Elite III", "Elite IV", "Elite V",
];

export function formatRank(kind: "combat" | "trade" | "explore" | "exobio", level: number): string {
  const list =
    kind === "combat"
      ? COMBAT_RANKS
      : kind === "trade"
        ? TRADE_RANKS
        : kind === "explore"
          ? EXPLORE_RANKS
          : EXOBIO_RANKS;
  return list[Math.max(0, Math.min(level, list.length - 1))] ?? `Rank ${level}`;
}

export function formatCredits(cr: number): string {
  return new Intl.NumberFormat("en-US").format(cr) + " CR";
}

export function formatTimestamp(ts: string): string {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
