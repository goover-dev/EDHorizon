import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActionIcon,
  AppShell,
  Avatar,
  Badge,
  Box,
  Button,
  Card,
  Code,
  CopyButton,
  Divider,
  Drawer,
  Group,
  MantineProvider,
  Modal,
  ScrollArea,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import { Notifications, notifications } from "@mantine/notifications";
import { Spotlight, spotlight, type SpotlightActionData } from "@mantine/spotlight";
import {
  BarChart3,
  Briefcase,
  Check,
  Compass,
  Copy,
  Globe,
  History,
  Layers,
  Palette,
  Radar,
  Radio,
  RefreshCw,
  Rocket,
  Search,
  Settings,
  Sliders,
  Wrench,
} from "lucide-react";
import {
  getBootstrapState,
  isTauriRuntime,
  rescanJournals,
  saveAppSetting,
  setJournalDir,
  subscribeLiveUpdates,
  synthesizeGeminiTts,
} from "./lib/tauri";
import { HudOverlayView } from "./components/HudOverlayView";
import { CockpitPage } from "./pages/CockpitPage";
import { CraftingPage } from "./pages/CraftingPage";
import { ExplorationPage } from "./pages/ExplorationPage";
import { FleetPage } from "./pages/FleetPage";
import { GalaxyPage } from "./pages/GalaxyPage";
import { HistoryPage } from "./pages/HistoryPage";
import { IntelPage } from "./pages/IntelPage";
import { OperationsPage } from "./pages/OperationsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { StatsPage } from "./pages/StatsPage";
import { SyncPage } from "./pages/SyncPage";
import { ToolsPage } from "./pages/ToolsPage";
import {
  applyCockpitTheme,
  buildMantineTheme,
  COCKPIT_PRESETS,
  loadLocalCockpitTheme,
  saveLocalCockpitTheme,
  type CockpitThemeConfig,
} from "./theme/themes";
import {
  CATEGORY_META,
  formatCredits,
  formatTimestamp,
  type BootstrapState,
  type JournalEventRecord,
  type NavSection,
} from "./types";

const EMPTY_BOOTSTRAP: BootstrapState = {
  journalDir: "",
  journalDirExists: false,
  commanders: [],
  activeCommanderId: null,
  dashboard: {
    totalEvents: 0,
    totalJumps: 0,
    uniqueSystems: 0,
    totalScans: 0,
    totalOrganicScans: 0,
    recentJumps: [],
    recentEvents: [],
  },
  liveStatus: {
    available: false,
    timestamp: "",
    flags: 0,
    flags2: 0,
    docked: false,
    landed: false,
    landingGearDown: false,
    shieldsUp: false,
    supercruise: false,
    flightAssistOff: false,
    hardpointsDeployed: false,
    inWing: false,
    lightsOn: false,
    cargoScoopDeployed: false,
    silentRunning: false,
    scoopingFuel: false,
    fsdMassLocked: false,
    fsdCharging: false,
    fsdCooldown: false,
    lowFuel: false,
    overheating: false,
    isInDanger: false,
    beingInterdicted: false,
    inMainShip: false,
    inFighter: false,
    inSrv: false,
    analysisMode: false,
    nightVision: false,
    onFoot: false,
    pips: [0, 0, 0],
    fuelMain: 0,
    fuelReservoir: 0,
    cargo: 0,
    legalState: "Clean",
    balance: null,
    destinationName: null,
    latitude: null,
    longitude: null,
    altitude: null,
  },
  navRoute: { timestamp: "", hops: [] },
  categories: [],
  settings: {},
};

export function App() {
  const isOverlayWindow =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("overlay") === "1";

  const [cockpitTheme, setCockpitTheme] = useState<CockpitThemeConfig>(() =>
    loadLocalCockpitTheme()
  );
  const [uiScale, setUiScale] = useState<number>(100);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(false);
  const [voiceProvider, setVoiceProvider] = useState<"edge-natural" | "gemini">("edge-natural");
  const [edgeVoiceName, setEdgeVoiceName] = useState<string>("");
  const [geminiVoice, setGeminiVoice] = useState<string>("Kore");
  const [geminiModel, setGeminiModel] = useState<string>("gemini-2.5-flash-preview-tts");
  const [voiceRate, setVoiceRate] = useState<number>(1.0);
  const [voiceVolume, setVoiceVolume] = useState<number>(0.85);
  const [voiceTriggers, setVoiceTriggers] = useState({
    jump: true,
    docking: true,
    exploration: true,
    warning: true,
  });
  const [autoCopyNextHop, setAutoCopyNextHop] = useState<boolean>(false);
  const [section, setSection] = useState<NavSection>("cockpit");
  const [bootstrap, setBootstrap] = useState<BootstrapState>(EMPTY_BOOTSTRAP);
  const [activeCommanderId, setActiveCommanderId] = useState<number | null>(null);
  const [rescanning, setRescanning] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const [selectedEvent, setSelectedEvent] = useState<JournalEventRecord | null>(null);
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("elitestarlog-onboarded-v1") !== "true";
  });

  const dismissWelcome = () => {
    setWelcomeOpen(false);
    try {
      window.localStorage.setItem("elitestarlog-onboarded-v1", "true");
    } catch {
      // ignore
    }
  };

  const mantineTheme = useMemo(() => buildMantineTheme(cockpitTheme), [cockpitTheme]);

  useEffect(() => {
    applyCockpitTheme(cockpitTheme, uiScale);
  }, [cockpitTheme, uiScale]);

  const loadBootstrap = useCallback(async (cmdrId?: number | null) => {
    if (!isTauriRuntime()) return;
    try {
      const data = await getBootstrapState(cmdrId);
      setBootstrap(data);
      setActiveCommanderId(data.activeCommanderId);

      if (data.settings.cockpitTheme && typeof data.settings.cockpitTheme === "object") {
        const saved = data.settings.cockpitTheme as Partial<CockpitThemeConfig>;
        setCockpitTheme((prev) => ({ ...prev, ...saved }));
      }
      if (typeof data.settings.uiScale === "number") setUiScale(data.settings.uiScale);
      if (typeof data.settings.voiceEnabled === "boolean") setVoiceEnabled(data.settings.voiceEnabled);
      if (data.settings.voiceProvider === "edge-natural" || data.settings.voiceProvider === "gemini") {
        setVoiceProvider(data.settings.voiceProvider);
      }
      if (typeof data.settings.edgeVoiceName === "string") setEdgeVoiceName(data.settings.edgeVoiceName);
      if (typeof data.settings.geminiVoice === "string") setGeminiVoice(data.settings.geminiVoice);
      if (typeof data.settings.geminiModel === "string") setGeminiModel(data.settings.geminiModel);
      if (typeof data.settings.voiceRate === "number") setVoiceRate(data.settings.voiceRate);
      if (typeof data.settings.voiceVolume === "number") setVoiceVolume(data.settings.voiceVolume);
      if (data.settings.voiceTriggers && typeof data.settings.voiceTriggers === "object") {
        setVoiceTriggers((prev) => ({
          ...prev,
          ...(data.settings.voiceTriggers as Partial<typeof prev>),
        }));
      }
      if (typeof data.settings.autoCopyNextHop === "boolean") {
        setAutoCopyNextHop(data.settings.autoCopyNextHop);
      }
    } catch (err) {
      notifications.show({
        color: "red",
        title: "Failed to load journal state",
        message: String(err),
      });
    }
  }, []);

  useEffect(() => {
    loadBootstrap(null);
  }, [loadBootstrap]);

  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | undefined;
    subscribeLiveUpdates({
      onStatus: (status) => {
        setBootstrap((prev) => ({ ...prev, liveStatus: status }));
      },
      onRoute: (route) => {
        setBootstrap((prev) => ({ ...prev, navRoute: route }));
        if (autoCopyNextHop && route.hops.length > 1 && navigator.clipboard) {
          const nextSys = route.hops[1].starSystem;
          navigator.clipboard.writeText(nextSys).catch(() => {});
        }
      },
      onJournal: () => {
        // Silently refresh state on live journal writes — no toast spam
        setRefreshToken((t) => t + 1);
        loadBootstrap(activeCommanderId);
      },
      onVoiceAlert: (alert) => {
        if (!voiceEnabled) return;
        if (!voiceTriggers[alert.category]) return;
        speakCallout(alert.text, false);
      },
    }).then((fn) => {
      if (cancelled) {
        fn();
      } else {
        unsub = fn;
      }
    });

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [activeCommanderId, loadBootstrap, autoCopyNextHop, voiceEnabled, voiceTriggers]);

  const handleChangeCockpitTheme = (cfg: CockpitThemeConfig) => {
    setCockpitTheme(cfg);
    saveLocalCockpitTheme(cfg);
    if (isTauriRuntime()) saveAppSetting("cockpitTheme", cfg).catch(() => {});
  };

  const speakLocalEdgeNatural = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices();
        const chosen =
          voices.find((v) => v.name === edgeVoiceName) ??
          voices.find((v) => /natural|online|neural/i.test(v.name) && /en|de/i.test(v.lang)) ??
          voices[0];
        if (chosen) utt.voice = chosen;
        utt.rate = voiceRate;
        utt.volume = voiceVolume;
        window.speechSynthesis.speak(utt);
      } catch {
        // ignore
      }
    },
    [edgeVoiceName, voiceRate, voiceVolume]
  );

  const speakCallout = useCallback(
    async (text: string, force = false) => {
      if (!voiceEnabled && !force) return;
      if (voiceProvider === "gemini" && isTauriRuntime()) {
        try {
          const audio = await synthesizeGeminiTts({
            text,
            voice: geminiVoice,
            model: geminiModel,
          });
          const el = new Audio(`data:${audio.mimeType};base64,${audio.audioBase64}`);
          el.volume = voiceVolume;
          await el.play();
          return;
        } catch (err) {
          notifications.show({
            color: "yellow",
            title: "Gemini TTS Fallback",
            message: `${String(err)} — using Edge Natural voice instead.`,
          });
        }
      }
      speakLocalEdgeNatural(text);
    },
    [voiceEnabled, voiceProvider, geminiVoice, geminiModel, voiceVolume, speakLocalEdgeNatural]
  );

  const handleChangeVoiceProvider = (v: "edge-natural" | "gemini") => {
    setVoiceProvider(v);
    if (isTauriRuntime()) saveAppSetting("voiceProvider", v).catch(() => {});
  };

  const handleChangeEdgeVoiceName = (v: string) => {
    setEdgeVoiceName(v);
    if (isTauriRuntime()) saveAppSetting("edgeVoiceName", v).catch(() => {});
  };

  const handleChangeGeminiVoice = (v: string) => {
    setGeminiVoice(v);
    if (isTauriRuntime()) saveAppSetting("geminiVoice", v).catch(() => {});
  };

  const handleChangeGeminiModel = (v: string) => {
    setGeminiModel(v);
    if (isTauriRuntime()) saveAppSetting("geminiModel", v).catch(() => {});
  };

  const handleChangeUiScale = (scale: number) => {
    setUiScale(scale);
    if (isTauriRuntime()) saveAppSetting("uiScale", scale).catch(() => {});
  };

  const handleChangeVoiceEnabled = (v: boolean) => {
    setVoiceEnabled(v);
    if (isTauriRuntime()) saveAppSetting("voiceEnabled", v).catch(() => {});
  };

  const handleChangeVoiceRate = (v: number) => {
    setVoiceRate(v);
    if (isTauriRuntime()) saveAppSetting("voiceRate", v).catch(() => {});
  };

  const handleChangeVoiceVolume = (v: number) => {
    setVoiceVolume(v);
    if (isTauriRuntime()) saveAppSetting("voiceVolume", v).catch(() => {});
  };

  const handleChangeVoiceTriggers = (t: {
    jump: boolean;
    docking: boolean;
    exploration: boolean;
    warning: boolean;
  }) => {
    setVoiceTriggers(t);
    if (isTauriRuntime()) saveAppSetting("voiceTriggers", t).catch(() => {});
  };

  const handleChangeAutoCopyNextHop = (v: boolean) => {
    setAutoCopyNextHop(v);
    if (isTauriRuntime()) saveAppSetting("autoCopyNextHop", v).catch(() => {});
  };

  const handleRescan = async (fullReset = false) => {
    if (!isTauriRuntime()) return;
    setRescanning(true);
    try {
      const report = await rescanJournals(fullReset);
      await loadBootstrap(activeCommanderId);
      setRefreshToken((t) => t + 1);
      notifications.show({
        color: "green",
        title: fullReset ? "Index Rebuilt" : "Journals Synced",
        message: `${report.eventsAdded.toLocaleString()} events from ${report.filesScanned} file(s) in ${report.durationMs} ms`,
      });
    } catch (err) {
      notifications.show({
        color: "red",
        title: "Sync Failed",
        message: String(err),
      });
    } finally {
      setRescanning(false);
    }
  };

  const handleChangeJournalDir = async (dir: string) => {
    if (!isTauriRuntime()) return;
    setRescanning(true);
    try {
      const report = await setJournalDir(dir);
      await loadBootstrap(null);
      setRefreshToken((t) => t + 1);
      notifications.show({
        color: "green",
        title: "Journal Folder Updated",
        message: `Indexed ${report.eventsAdded.toLocaleString()} events in ${report.durationMs} ms`,
      });
    } catch (err) {
      notifications.show({
        color: "red",
        title: "Could not switch journal folder",
        message: String(err),
      });
    } finally {
      setRescanning(false);
    }
  };

  const handleSelectCommander = (id: number) => {
    setActiveCommanderId(id);
    if (isTauriRuntime()) {
      saveAppSetting("activeCommanderId", id).catch(() => {});
    }
    loadBootstrap(id);
  };

  const activeCommander = useMemo(
    () => bootstrap.commanders.find((c) => c.id === activeCommanderId) ?? bootstrap.commanders[0] ?? null,
    [bootstrap.commanders, activeCommanderId]
  );

  const spotlightActions: SpotlightActionData[] = useMemo(
    () => [
      {
        id: "nav-cockpit",
        label: "Cockpit Dashboard",
        description: "Live commander status, telemetry, active route & recent events",
        leftSection: <Rocket size={18} />,
        onClick: () => setSection("cockpit"),
      },
      {
        id: "nav-history",
        label: "Travel History & Journal",
        description: "Search and filter all indexed Elite Dangerous journal events",
        leftSection: <History size={18} />,
        onClick: () => setSection("history"),
      },
      {
        id: "nav-exploration",
        label: "Exploration & Exobiology",
        description: "System bodies, DSS mapping progress, payouts & organic samples",
        leftSection: <Compass size={18} />,
        onClick: () => setSection("exploration"),
      },
      {
        id: "nav-galaxy",
        label: "Galaxy Map, Expeditions & Log",
        description: "Interactive 3D/2D star map, expeditions, bookmarks, captain's log & screenshots",
        leftSection: <Globe size={18} />,
        onClick: () => setSection("galaxy"),
      },
      {
        id: "nav-fleet",
        label: "Fleet, Materials & Engineering",
        description: "Ship hangar, installed loadouts, materials, engineers & shopping list",
        leftSection: <Layers size={18} />,
        onClick: () => setSection("fleet"),
      },
      {
        id: "nav-crafting",
        label: "Blueprints, Synthesis, Market & Mining",
        description: "Engineering recipes, synthesis, Material Trader, station market & prospector log",
        leftSection: <Wrench size={18} />,
        onClick: () => setSection("crafting"),
      },
      {
        id: "nav-operations",
        label: "Operations & Command",
        description: "Missions, financial ledger, fleet carrier, colonisation, Powerplay, Combat Log & CGs",
        leftSection: <Briefcase size={18} />,
        onClick: () => setSection("operations"),
      },
      {
        id: "nav-stats",
        label: "Statistics & Charts",
        description: "Lifetime Frontier statistics, daily jumps/scans, credit flow & income breakdown",
        leftSection: <BarChart3 size={18} />,
        onClick: () => setSection("stats"),
      },
      {
        id: "nav-intel",
        label: "Intel, Route Scout, BGS & EDData",
        description: "Unexplored route scout, BGS tick tally, surface bio spacing, GalNet & Discord RPC",
        leftSection: <Radar size={18} />,
        onClick: () => setSection("intel"),
      },
      {
        id: "nav-integrations",
        label: "Sync & Community APIs",
        description: "EDDN live upload, EDSM system lookup, Inara sync & Spansh neutron router",
        leftSection: <Radio size={18} />,
        onClick: () => setSection("integrations"),
      },
      {
        id: "nav-tools",
        label: "Overlays, Voice, Web & Export",
        description: "Transparent HUD overlay, TTS callouts, tablet web companion, keybindings & CSV/JSON export",
        leftSection: <Sliders size={18} />,
        onClick: () => setSection("tools"),
      },
      {
        id: "nav-settings",
        label: "Settings & Theme Studio",
        description: "Switch themes, UI scale, journal folder and commander profiles",
        leftSection: <Settings size={18} />,
        onClick: () => setSection("settings"),
      },
      {
        id: "act-sync",
        label: "Sync Elite Journals Now",
        description: "Scan journal directory for newly written entries",
        leftSection: <RefreshCw size={18} />,
        onClick: () => handleRescan(false),
      },
      ...COCKPIT_PRESETS.map((t) => ({
        id: `theme-${t.id}`,
        label: `HUD Theme: ${t.name}`,
        description: t.tagline,
        leftSection: <Palette size={18} />,
        onClick: () =>
          handleChangeCockpitTheme({
            ...cockpitTheme,
            presetId: t.id,
            surfaceMode: t.surfaceMode,
            primaryHex: t.primaryHex,
            primaryDarkModifier: t.primaryDarkModifier,
            secondaryHex: t.secondaryHex,
            secondaryDarkModifier: t.secondaryDarkModifier,
            crtScanlines: t.crtScanlines,
            crtTextGlow: t.crtTextGlow,
          }),
      })),
    ],
    [cockpitTheme]
  );

  const formattedDrawerJson = useMemo(() => {
    if (!selectedEvent) return "";
    try {
      return JSON.stringify(JSON.parse(selectedEvent.rawJson), null, 2);
    } catch {
      return selectedEvent.rawJson;
    }
  }, [selectedEvent]);

  if (isOverlayWindow) {
    return (
      <MantineProvider theme={mantineTheme} forceColorScheme="dark">
        <HudOverlayView />
      </MantineProvider>
    );
  }

  return (
    <MantineProvider theme={mantineTheme} forceColorScheme="dark">
      <Notifications position="bottom-right" />
      <Spotlight
        actions={spotlightActions}
        shortcut={["mod + K"]}
        nothingFound="No matching commands..."
        highlightQuery
        searchProps={{
          leftSection: <Search size={18} />,
          placeholder: "Jump to workspace, switch theme, sync journals...",
        }}
      />

      <AppShell
        header={{ height: 52 }}
        navbar={{ width: 224, breakpoint: "sm" }}
        padding="md"
      >
        {/* Crisp Minimal Top Status Bar */}
        <AppShell.Header className="gv-shell-header" px="md">
          <Group h="100%" justify="space-between" wrap="nowrap">
            <Group gap="sm" wrap="nowrap">
              <Text fw={700} size="sm" c="#f3f4f6">
                {section === "cockpit"
                  ? "Dashboard"
                  : section === "history"
                    ? "Logbook"
                    : section === "exploration"
                      ? "Exploration"
                      : section === "galaxy"
                        ? "Galaxy Map"
                        : section === "fleet"
                          ? "Fleet & Engineering"
                          : section === "crafting"
                            ? "Market & Crafting"
                            : section === "operations"
                              ? "Operations"
                              : section === "intel"
                                ? "Intel & BGS"
                                : section === "integrations"
                                ? "Accounts & Sync"
                                : section === "tools"
                                  ? "HUD & Tools"
                                  : "Settings"}
              </Text>
              {activeCommander?.lastSystem && (
                <Text size="xs" c="dimmed" className="gv-mono">
                  {activeCommander.lastStation
                    ? activeCommander.lastStation
                    : `Near ${activeCommander.lastBody || activeCommander.lastSystem}`}
                </Text>
              )}
            </Group>

            <Group gap="xs" wrap="nowrap">
              <span className="gv-pill gv-mono" style={{ color: "var(--color-primary)" }}>
                {formatCredits(bootstrap.liveStatus.balance ?? activeCommander?.credits ?? 0)}
              </span>

              <span className="gv-pill">
                <Box
                  w={7}
                  h={7}
                  style={{
                    borderRadius: "50%",
                    background: bootstrap.liveStatus.available ? "#22c55e" : "#6b7280",
                  }}
                />
                <Text size="xs" c={bootstrap.liveStatus.available ? "#e5e7eb" : "dimmed"}>
                  {bootstrap.liveStatus.available ? "Live" : "Offline"}
                </Text>
              </span>

              {bootstrap.commanders.length > 1 && (
                <Select
                  size="xs"
                  w={170}
                  value={activeCommander ? String(activeCommander.id) : null}
                  onChange={(v) => v && handleSelectCommander(Number(v))}
                  data={bootstrap.commanders.map((c) => ({
                    value: String(c.id),
                    label: `CMDR ${c.name}`,
                  }))}
                  allowDeselect={false}
                />
              )}

              <Tooltip label="Quick Jump (Ctrl+K)">
                <ActionIcon variant="subtle" color="gray" size="md" onClick={() => spotlight.open()}>
                  <Search size={15} />
                </ActionIcon>
              </Tooltip>

              <Tooltip label="Sync journals">
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="md"
                  loading={rescanning}
                  onClick={() => handleRescan(false)}
                >
                  <RefreshCw size={15} />
                </ActionIcon>
              </Tooltip>
            </Group>
          </Group>
        </AppShell.Header>

        {/* Clean Carbon Sidebar */}
        <AppShell.Navbar className="gv-shell-navbar" p="xs">
          <Stack justify="space-between" h="100%">
            <ScrollArea style={{ flex: 1 }}>
              <Stack gap={2}>
                <Group gap="xs" px="xs" py={6} mb={4}>
                  <img
                    src="/logo-icon.png"
                    alt="ELITESTARLOG"
                    width={28}
                    height={28}
                    style={{ borderRadius: 6 }}
                  />
                  <div>
                    <Text size="sm" fw={700} lh={1.1} c="#f3f4f6">
                      ELITESTARLOG
                    </Text>
                    <Text size="xs" c="dimmed" lh={1.1} className="gv-mono">
                      0.1.0
                    </Text>
                  </div>
                </Group>

                <div className="gv-nav-section-label">Cockpit</div>
                <button
                  className="gv-nav-btn"
                  data-active={section === "cockpit"}
                  onClick={() => setSection("cockpit")}
                >
                  <Rocket size={16} />
                  <span>Dashboard</span>
                </button>
                <button
                  className="gv-nav-btn"
                  data-active={section === "history"}
                  onClick={() => setSection("history")}
                >
                  <History size={16} />
                  <span>Logbook</span>
                </button>

                <div className="gv-nav-section-label">Exploration</div>
                <button
                  className="gv-nav-btn"
                  data-active={section === "exploration"}
                  onClick={() => setSection("exploration")}
                >
                  <Compass size={16} />
                  <span>Exploration</span>
                </button>
                <button
                  className="gv-nav-btn"
                  data-active={section === "galaxy"}
                  onClick={() => setSection("galaxy")}
                >
                  <Globe size={16} />
                  <span>Galaxy map</span>
                </button>

                <div className="gv-nav-section-label">Economy &amp; Commander</div>
                <button
                  className="gv-nav-btn"
                  data-active={section === "crafting"}
                  onClick={() => setSection("crafting")}
                >
                  <Wrench size={16} />
                  <span>Market &amp; Crafting</span>
                </button>
                <button
                  className="gv-nav-btn"
                  data-active={section === "fleet"}
                  onClick={() => setSection("fleet")}
                >
                  <Layers size={16} />
                  <span>Fleet &amp; Eng.</span>
                </button>
                <button
                  className="gv-nav-btn"
                  data-active={section === "operations"}
                  onClick={() => setSection("operations")}
                >
                  <Briefcase size={16} />
                  <span>Operations</span>
                </button>
                <button
                  className="gv-nav-btn"
                  data-active={section === "intel"}
                  onClick={() => setSection("intel")}
                >
                  <Radar size={16} />
                  <span>Intel &amp; BGS</span>
                </button>
                <button
                  className="gv-nav-btn"
                  data-active={section === "stats"}
                  onClick={() => setSection("stats")}
                >
                  <BarChart3 size={16} />
                  <span>Statistics</span>
                </button>

                <div className="gv-nav-section-label">System</div>
                <button
                  className="gv-nav-btn"
                  data-active={section === "tools"}
                  onClick={() => setSection("tools")}
                >
                  <Sliders size={16} />
                  <span>HUD &amp; Tools</span>
                </button>
                <button
                  className="gv-nav-btn"
                  data-active={section === "integrations"}
                  onClick={() => setSection("integrations")}
                >
                  <Radio size={16} />
                  <span>Accounts &amp; Sync</span>
                </button>
                <button
                  className="gv-nav-btn"
                  data-active={section === "settings"}
                  onClick={() => setSection("settings")}
                >
                  <Settings size={16} />
                  <span>Settings</span>
                </button>
              </Stack>
            </ScrollArea>

            {/* Sidebar Footer Commander Pill */}
            <Box
              p="xs"
              style={{
                borderTop: "1px solid var(--gv-border)",
                paddingTop: 10,
              }}
            >
              <Group gap="xs" wrap="nowrap">
                <Avatar size={30} radius="xl" color="brand" variant="light">
                  {(activeCommander?.name || "C").slice(0, 1).toUpperCase()}
                </Avatar>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <Text size="xs" fw={700} c="#f3f4f6" truncate>
                    {activeCommander ? `CMDR ${activeCommander.name}` : "No CMDR"}
                  </Text>
                  <Text size="xs" c="dimmed" truncate className="gv-mono">
                    {bootstrap.liveStatus.available ? "Live" : "Offline"} ·{" "}
                    {activeCommander?.lastSystem || "—"}
                  </Text>
                </div>
              </Group>
            </Box>
          </Stack>
        </AppShell.Navbar>

        {/* Main Content Canvas */}
        <AppShell.Main className="gv-shell-main">
          {section === "cockpit" && (
            <CockpitPage
              commander={activeCommander}
              dashboard={bootstrap.dashboard}
              liveStatus={bootstrap.liveStatus}
              navRoute={bootstrap.navRoute}
              onSelectEvent={setSelectedEvent}
              onOpenHistory={() => setSection("history")}
              onNavigate={(target) => setSection(target)}
            />
          )}
          {section === "history" && (
            <HistoryPage
              commanderId={activeCommander?.id ?? null}
              categories={bootstrap.categories}
              refreshToken={refreshToken}
              onRescan={() => handleRescan(false)}
              rescanning={rescanning}
              onSelectEvent={setSelectedEvent}
            />
          )}
          {section === "exploration" && (
            <ExplorationPage
              commanderId={activeCommander?.id ?? null}
              refreshToken={refreshToken}
              onRescan={handleRescan}
              rescanning={rescanning}
            />
          )}
          {section === "galaxy" && (
            <GalaxyPage
              commander={activeCommander}
              refreshToken={refreshToken}
              onRescan={handleRescan}
              rescanning={rescanning}
            />
          )}
          {section === "fleet" && (
            <FleetPage
              commanderId={activeCommander?.id ?? null}
              refreshToken={refreshToken}
              onRescan={handleRescan}
              rescanning={rescanning}
            />
          )}
          {section === "crafting" && (
            <CraftingPage
              commanderId={activeCommander?.id ?? null}
              refreshToken={refreshToken}
            />
          )}
          {section === "operations" && (
            <OperationsPage
              commanderId={activeCommander?.id ?? null}
              refreshToken={refreshToken}
              onRescan={handleRescan}
              rescanning={rescanning}
            />
          )}
          {section === "stats" && (
            <StatsPage
              commanderId={activeCommander?.id ?? null}
              refreshToken={refreshToken}
            />
          )}
          {section === "intel" && (
            <IntelPage
              commander={activeCommander}
              liveStatus={bootstrap.liveStatus}
              refreshToken={refreshToken}
              autoCopyNextHop={autoCopyNextHop}
              onChangeAutoCopyNextHop={handleChangeAutoCopyNextHop}
            />
          )}
          {section === "integrations" && (
            <SyncPage commander={activeCommander} refreshToken={refreshToken} />
          )}
          {section === "tools" && <ToolsPage commanderId={activeCommander?.id ?? null} />}
          {section === "settings" && (
            <SettingsPage
              cockpitTheme={cockpitTheme}
              uiScale={uiScale}
              journalDir={bootstrap.journalDir}
              journalDirExists={bootstrap.journalDirExists}
              commanders={bootstrap.commanders}
              activeCommanderId={activeCommander?.id ?? null}
              rescanning={rescanning}
              voiceEnabled={voiceEnabled}
              voiceProvider={voiceProvider}
              edgeVoiceName={edgeVoiceName}
              geminiVoice={geminiVoice}
              geminiModel={geminiModel}
              voiceRate={voiceRate}
              voiceVolume={voiceVolume}
              voiceTriggers={voiceTriggers}
              onChangeCockpitTheme={handleChangeCockpitTheme}
              onChangeUiScale={handleChangeUiScale}
              onChangeJournalDir={handleChangeJournalDir}
              onRescan={handleRescan}
              onSelectCommander={handleSelectCommander}
              onChangeVoiceEnabled={handleChangeVoiceEnabled}
              onChangeVoiceProvider={handleChangeVoiceProvider}
              onChangeEdgeVoiceName={handleChangeEdgeVoiceName}
              onChangeGeminiVoice={handleChangeGeminiVoice}
              onChangeGeminiModel={handleChangeGeminiModel}
              onChangeVoiceRate={handleChangeVoiceRate}
              onChangeVoiceVolume={handleChangeVoiceVolume}
              onChangeVoiceTriggers={handleChangeVoiceTriggers}
              onSpeakTest={(txt) => speakCallout(txt, true)}
            />
          )}
        </AppShell.Main>
      </AppShell>

      {/* First-Run Welcome Onboarding Modal */}
      <Modal
        opened={welcomeOpen}
        onClose={dismissWelcome}
        centered
        size="md"
        withCloseButton={false}
        radius="md"
        styles={{
          content: {
            backgroundColor: "#1a1c22",
            border: "1px solid rgba(255,255,255,0.1)",
          },
        }}
      >
        <Stack gap="md" p="xs">
          <Group gap="sm">
            <img src="/logo-icon.png" alt="ELITESTARLOG" width={42} height={42} style={{ borderRadius: 10 }} />
            <div>
              <Title order={3} c="#f3f4f6">
                Welcome to ELITESTARLOG
              </Title>
              <Text size="xs" c="dimmed">
                o7 {activeCommander ? `CMDR ${activeCommander.name}` : "Commander"}. Here&apos;s what ELITESTARLOG indexed.
              </Text>
            </div>
          </Group>

          <SimpleGrid cols={4} spacing="xs">
            <div>
              <Text size="lg" fw={700} className="gv-mono" c="#f3f4f6">
                {bootstrap.dashboard.totalEvents.toLocaleString()}
              </Text>
              <Text size="xs" c="dimmed">Events</Text>
            </div>
            <div>
              <Text size="lg" fw={700} className="gv-mono" c="#f3f4f6">
                {bootstrap.dashboard.totalJumps.toLocaleString()}
              </Text>
              <Text size="xs" c="dimmed">Jumps</Text>
            </div>
            <div>
              <Text size="lg" fw={700} className="gv-mono" c="#f3f4f6">
                {bootstrap.dashboard.uniqueSystems.toLocaleString()}
              </Text>
              <Text size="xs" c="dimmed">Systems</Text>
            </div>
            <div>
              <Text size="lg" fw={700} className="gv-mono" c="#f3f4f6">
                {bootstrap.dashboard.totalScans.toLocaleString()}
              </Text>
              <Text size="xs" c="dimmed">Scans</Text>
            </div>
          </SimpleGrid>

          <Divider color="var(--gv-border)" />

          <Stack gap="sm">
            <Group justify="space-between" wrap="nowrap">
              <div>
                <Text size="sm" fw={600} c="#f3f4f6">Speak important alerts</Text>
                <Text size="xs" c="dimmed">Local TTS callouts for fuel, scans &amp; events</Text>
              </div>
              <Switch
                color="green"
                checked={voiceEnabled}
                onChange={(e) => handleChangeVoiceEnabled(e.currentTarget.checked)}
              />
            </Group>

            <Group justify="space-between" wrap="nowrap">
              <div>
                <Text size="sm" fw={600} c="#f3f4f6">Copy next system after each jump</Text>
                <Text size="xs" c="dimmed">Paste straight into the Galaxy Map with Ctrl+V</Text>
              </div>
              <Switch
                color="green"
                checked={autoCopyNextHop}
                onChange={(e) => handleChangeAutoCopyNextHop(e.currentTarget.checked)}
              />
            </Group>

            <Group justify="space-between" wrap="nowrap">
              <div>
                <Text size="sm" fw={600} c="#f3f4f6">Retro Cockpit Terminal FX</Text>
                <Text size="xs" c="dimmed">Optional Jura font, RGB contrast tint &amp; scanlines</Text>
              </div>
              <Switch
                color="green"
                checked={cockpitTheme.surfaceMode === "terminal"}
                onChange={(e) =>
                  handleChangeCockpitTheme({
                    ...cockpitTheme,
                    surfaceMode: e.currentTarget.checked ? "terminal" : "obsidian",
                    crtScanlines: e.currentTarget.checked,
                    crtTextGlow: e.currentTarget.checked,
                  })
                }
              />
            </Group>
          </Stack>

          <Text size="xs" c="dimmed">
            You can change any of this later in Settings and Accounts &amp; Sync.
          </Text>

          <Group justify="space-between" pt="xs">
            <Button
              variant="default"
              size="xs"
              onClick={() => {
                dismissWelcome();
                setSection("integrations");
              }}
            >
              Connect EDSM or Inara
            </Button>
            <Button
              color="brand"
              c="#0b0c0f"
              fw={700}
              size="sm"
              onClick={dismissWelcome}
            >
              Let&apos;s fly
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* Slide-Over Event Detail Drawer */}
      <Drawer
        opened={selectedEvent !== null}
        onClose={() => setSelectedEvent(null)}
        position="right"
        size="lg"
        title={
          selectedEvent ? (
            <Group gap="xs">
              <Badge
                color={(CATEGORY_META[selectedEvent.category] ?? { color: "gray" }).color}
                variant="light"
              >
                {selectedEvent.eventType}
              </Badge>
              <Text fw={600} size="sm">
                Event Details
              </Text>
            </Group>
          ) : null
        }
      >
        {selectedEvent && (
          <Stack gap="md">
            <Card className="gv-card" padding="sm" radius="md">
              <Stack gap={6}>
                <Group justify="space-between">
                  <Text size="xs" c="dimmed">
                    Timestamp
                  </Text>
                  <Text size="xs" className="gv-mono">
                    {formatTimestamp(selectedEvent.timestamp)}
                  </Text>
                </Group>
                <Group justify="space-between">
                  <Text size="xs" c="dimmed">
                    Star System
                  </Text>
                  <Text size="xs" fw={600} className="gv-mono">
                    {selectedEvent.starSystem || "—"}
                  </Text>
                </Group>
                {selectedEvent.stationName && (
                  <Group justify="space-between">
                    <Text size="xs" c="dimmed">
                      Station
                    </Text>
                    <Text size="xs" fw={600}>
                      {selectedEvent.stationName}
                    </Text>
                  </Group>
                )}
                <Text size="sm" mt={4}>
                  {selectedEvent.summary}
                </Text>
              </Stack>
            </Card>

            <Group justify="space-between">
              <Text size="xs" fw={600} tt="uppercase" c="dimmed">
                Raw Journal JSON
              </Text>
              <CopyButton value={formattedDrawerJson}>
                {({ copied, copy }) => (
                  <Button
                    size="xs"
                    variant="subtle"
                    leftSection={copied ? <Check size={13} /> : <Copy size={13} />}
                    onClick={copy}
                  >
                    {copied ? "Copied" : "Copy JSON"}
                  </Button>
                )}
              </CopyButton>
            </Group>

            <ScrollArea.Autosize mah="calc(100vh - 290px)">
              <Code block className="gv-mono" style={{ fontSize: "0.78rem" }}>
                {formattedDrawerJson}
              </Code>
            </ScrollArea.Autosize>
          </Stack>
        )}
      </Drawer>
    </MantineProvider>
  );
}
