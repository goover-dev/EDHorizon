import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import type {
  AnalyticsOverview,
  BgsOverview,
  BindingsOverview,
  BootstrapState,
  CraftingOverview,
  DiscordRpcStatus,
  EdsmSystemInfo,
  EventQuery,
  EventQueryResult,
  ExplorationOverview,
  FleetOverview,
  GalaxyOverview,
  GalnetArticle,
  LiveStatus,
  NavRouteData,
  OperationsOverview,
  RouteScoutHop,
  SpanshCarrierRouteResult,
  SpanshRouteResult,
  SpanshValueRouteResult,
  SyncActionResult,
  SyncConfigView,
  SyncOverview,
  SyncReport,
  TradeLoopItem,
  UpdateCheckResult,
  VoiceAlertEvent,
  WebCompanionStatus,
} from "../types";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function getBootstrapState(commanderId?: number | null): Promise<BootstrapState> {
  return invoke<BootstrapState>("get_bootstrap_state", {
    commanderId: commanderId ?? null,
  });
}

export async function rescanJournals(fullReset = false): Promise<SyncReport> {
  return invoke<SyncReport>("rescan_journals", { fullReset });
}

export async function getExplorationOverview(
  commanderId?: number | null,
  starSystem?: string | null
): Promise<ExplorationOverview> {
  return invoke<ExplorationOverview>("get_exploration_overview", {
    commanderId: commanderId ?? null,
    starSystem: starSystem ?? null,
  });
}

export async function getFleetOverview(commanderId?: number | null): Promise<FleetOverview> {
  return invoke<FleetOverview>("get_fleet_overview", {
    commanderId: commanderId ?? null,
  });
}

export async function getOperationsOverview(
  commanderId?: number | null
): Promise<OperationsOverview> {
  return invoke<OperationsOverview>("get_operations_overview", {
    commanderId: commanderId ?? null,
  });
}

export async function getGalaxyOverview(
  commanderId?: number | null
): Promise<GalaxyOverview> {
  return invoke<GalaxyOverview>("get_galaxy_overview", {
    commanderId: commanderId ?? null,
  });
}

export async function getCraftingOverview(
  commanderId?: number | null
): Promise<CraftingOverview> {
  return invoke<CraftingOverview>("get_crafting_overview", {
    commanderId: commanderId ?? null,
  });
}

export async function toggleHudOverlay(
  mode: "cockpit" | "exploration" | "compact",
  clickThrough: boolean
): Promise<boolean> {
  return invoke<boolean>("toggle_hud_overlay_cmd", { mode, clickThrough });
}

export async function setHudClickThrough(clickThrough: boolean): Promise<void> {
  return invoke<void>("set_hud_click_through_cmd", { clickThrough });
}

export async function getEliteBindings(): Promise<BindingsOverview> {
  return invoke<BindingsOverview>("get_elite_bindings_cmd");
}

export async function exportCommanderData(params: {
  commanderId: number | null;
  kind: "history" | "exploration" | "ledger" | "fleet";
  format: "csv" | "json";
}): Promise<string> {
  return invoke<string>("export_commander_data_cmd", params);
}

export async function getWebCompanionStatus(): Promise<WebCompanionStatus> {
  return invoke<WebCompanionStatus>("get_web_companion_status_cmd");
}

export async function startWebCompanion(bindLan: boolean): Promise<WebCompanionStatus> {
  return invoke<WebCompanionStatus>("start_web_companion_cmd", { bindLan });
}

export async function stopWebCompanion(): Promise<WebCompanionStatus> {
  return invoke<WebCompanionStatus>("stop_web_companion_cmd");
}

export async function scoutActiveRoute(): Promise<RouteScoutHop[]> {
  return invoke<RouteScoutHop[]>("scout_active_route_cmd");
}

export async function getBgsOverview(
  commanderId?: number | null,
  tickDate?: string | null
): Promise<BgsOverview> {
  return invoke<BgsOverview>("get_bgs_overview_cmd", {
    commanderId: commanderId ?? null,
    tickDate: tickDate ?? null,
  });
}

export async function getEddataNews(): Promise<GalnetArticle[]> {
  return invoke<GalnetArticle[]>("get_eddata_news_cmd");
}

export async function getEddataTradeLoops(fromSystem?: string | null): Promise<TradeLoopItem[]> {
  return invoke<TradeLoopItem[]>("get_eddata_trade_loops_cmd", {
    fromSystem: fromSystem ?? null,
  });
}

export async function checkUpdates(): Promise<UpdateCheckResult> {
  return invoke<UpdateCheckResult>("check_updates_cmd");
}

export async function getDiscordRpcStatus(): Promise<DiscordRpcStatus> {
  return invoke<DiscordRpcStatus>("get_discord_rpc_status_cmd");
}

export async function setDiscordRpc(
  enabled: boolean,
  commanderId?: number | null
): Promise<DiscordRpcStatus> {
  return invoke<DiscordRpcStatus>("set_discord_rpc_cmd", {
    enabled,
    commanderId: commanderId ?? null,
  });
}

export async function hasGeminiKey(): Promise<boolean> {
  return invoke<boolean>("has_gemini_key_cmd");
}

export async function setGeminiKey(apiKey: string): Promise<boolean> {
  return invoke<boolean>("set_gemini_key_cmd", { apiKey });
}

export async function synthesizeGeminiTts(params: {
  text: string;
  voice: string;
  model: string;
}): Promise<{ mimeType: string; audioBase64: string }> {
  return invoke<{ mimeType: string; audioBase64: string }>("synthesize_gemini_tts_cmd", params);
}

export async function addBookmark(params: {
  commanderId: number;
  starSystem: string;
  bodyName: string;
  latitude: number | null;
  longitude: number | null;
  category: string;
  notes: string;
}): Promise<void> {
  return invoke<void>("add_bookmark_cmd", params);
}

export async function deleteBookmark(id: number): Promise<void> {
  return invoke<void>("delete_bookmark_cmd", { id });
}

export async function addCaptainsLog(params: {
  commanderId: number;
  starSystem: string;
  bodyName: string;
  title: string;
  entry: string;
  tags: string;
}): Promise<void> {
  return invoke<void>("add_captains_log_cmd", params);
}

export async function deleteCaptainsLog(id: number): Promise<void> {
  return invoke<void>("delete_captains_log_cmd", { id });
}

export async function saveExpedition(params: {
  id: number | null;
  commanderId: number;
  name: string;
  description: string;
  waypoints: string[];
  currentIndex: number;
}): Promise<void> {
  return invoke<void>("save_expedition_cmd", params);
}

export async function deleteExpedition(id: number): Promise<void> {
  return invoke<void>("delete_expedition_cmd", { id });
}

export async function convertScreenshotToPng(
  filename: string,
  starSystem?: string | null
): Promise<string> {
  return invoke<string>("convert_screenshot_cmd", {
    filename,
    starSystem: starSystem ?? null,
  });
}

export async function upsertShoppingItem(params: {
  commanderId: number;
  materialName: string;
  category: string;
  targetCount: number;
  note: string;
}): Promise<void> {
  return invoke<void>("upsert_shopping_item", params);
}

export async function deleteShoppingItem(itemId: number): Promise<void> {
  return invoke<void>("delete_shopping_item", { itemId });
}

export async function getSyncOverview(providerFilter?: string | null): Promise<SyncOverview> {
  return invoke<SyncOverview>("get_sync_overview", {
    providerFilter: providerFilter ?? null,
  });
}

export async function saveSyncConfig(params: {
  config: Omit<SyncConfigView, "hasEdsmApiKey" | "hasInaraApiKey" | "hasEddataApiKey">;
  edsmApiKey?: string | null;
  inaraApiKey?: string | null;
  eddataApiKey?: string | null;
}): Promise<SyncConfigView> {
  return invoke<SyncConfigView>("save_sync_config", {
    config: params.config,
    edsmApiKey: params.edsmApiKey ?? null,
    inaraApiKey: params.inaraApiKey ?? null,
    eddataApiKey: params.eddataApiKey ?? null,
  });
}

export async function testSyncProvider(
  provider: "eddn" | "edsm" | "inara" | "eddata",
  commanderId?: number | null
): Promise<SyncActionResult> {
  return invoke<SyncActionResult>("test_sync_provider", {
    provider,
    commanderId: commanderId ?? null,
  });
}

export async function syncInaraNow(commanderId?: number | null): Promise<SyncActionResult> {
  return invoke<SyncActionResult>("sync_inara_now", {
    commanderId: commanderId ?? null,
  });
}

export async function lookupEdsmSystem(systemName: string): Promise<EdsmSystemInfo> {
  return invoke<EdsmSystemInfo>("lookup_edsm_system_cmd", { systemName });
}

export async function planSpanshRoute(params: {
  fromSystem: string;
  toSystem: string;
  jumpRange: number;
  efficiency: number;
}): Promise<SpanshRouteResult> {
  return invoke<SpanshRouteResult>("plan_spansh_route_cmd", params);
}

export async function planSpanshValueRoute(params: {
  mode: "riches" | "exobiology";
  fromSystem: string;
  toSystem: string;
  jumpRange: number;
  radiusLy: number;
  maxResults: number;
  minValue: number;
}): Promise<SpanshValueRouteResult> {
  return invoke<SpanshValueRouteResult>("plan_spansh_value_route_cmd", params);
}

export async function planSpanshCarrierRoute(params: {
  fromSystem: string;
  toSystem: string;
  capacityUsed: number;
  tritiumInTank: number;
}): Promise<SpanshCarrierRouteResult> {
  return invoke<SpanshCarrierRouteResult>("plan_spansh_carrier_route_cmd", params);
}

export async function getAnalyticsOverview(
  commanderId?: number | null
): Promise<AnalyticsOverview> {
  return invoke<AnalyticsOverview>("get_analytics_overview_cmd", {
    commanderId: commanderId ?? null,
  });
}

export async function clearSyncLogs(): Promise<void> {
  return invoke<void>("clear_sync_logs_cmd");
}

export async function queryJournalEvents(query: EventQuery): Promise<EventQueryResult> {
  return invoke<EventQueryResult>("query_journal_events", { query });
}

export async function setJournalDir(path: string): Promise<SyncReport> {
  return invoke<SyncReport>("set_journal_dir", { path });
}

export async function saveAppSetting(key: string, value: unknown): Promise<void> {
  return invoke<void>("save_app_setting", { key, value });
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauriRuntime()) {
    return invoke<void>("open_external_url", { url });
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function pickJournalDirectory(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const selected = await open({
    directory: true,
    multiple: false,
    title: "Select Elite Dangerous Journal Folder",
  });
  return typeof selected === "string" ? selected : null;
}

export async function subscribeLiveUpdates(handlers: {
  onStatus?: (status: LiveStatus) => void;
  onRoute?: (route: NavRouteData) => void;
  onJournal?: (addedCount: number) => void;
  onVoiceAlert?: (alert: VoiceAlertEvent) => void;
}): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  const unlisteners: UnlistenFn[] = [];

  if (handlers.onStatus) {
    unlisteners.push(
      await listen<LiveStatus>("elitestarlog:status-update", (e) => handlers.onStatus?.(e.payload))
    );
  }
  if (handlers.onRoute) {
    unlisteners.push(
      await listen<NavRouteData>("elitestarlog:route-update", (e) => handlers.onRoute?.(e.payload))
    );
  }
  if (handlers.onJournal) {
    unlisteners.push(
      await listen<number>("elitestarlog:journal-update", (e) => handlers.onJournal?.(e.payload))
    );
  }
  if (handlers.onVoiceAlert) {
    unlisteners.push(
      await listen<VoiceAlertEvent>("elitestarlog:voice-alert", (e) =>
        handlers.onVoiceAlert?.(e.payload)
      )
    );
  }

  return () => {
    for (const u of unlisteners) u();
  };
}
