import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActionIcon,
  AppShell,
  Badge,
  Box,
  Button,
  Card,
  Code,
  CopyButton,
  Drawer,
  Group,
  MantineProvider,
  ScrollArea,
  Select,
  Stack,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import { Notifications, notifications } from "@mantine/notifications";
import { Spotlight, spotlight, type SpotlightActionData } from "@mantine/spotlight";
import {
  Briefcase,
  Check,
  Compass,
  Copy,
  Globe,
  History,
  Layers,
  Moon,
  Palette,
  Radio,
  RefreshCw,
  Rocket,
  Search,
  Settings,
  Sliders,
  Sun,
  Wrench,
} from "lucide-react";
import {
  getBootstrapState,
  isTauriRuntime,
  rescanJournals,
  saveAppSetting,
  setJournalDir,
  subscribeLiveUpdates,
} from "./lib/tauri";
import { HudOverlayView } from "./components/HudOverlayView";
import { CockpitPage } from "./pages/CockpitPage";
import { CraftingPage } from "./pages/CraftingPage";
import { ExplorationPage } from "./pages/ExplorationPage";
import { FleetPage } from "./pages/FleetPage";
import { GalaxyPage } from "./pages/GalaxyPage";
import { HistoryPage } from "./pages/HistoryPage";
import { OperationsPage } from "./pages/OperationsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SyncPage } from "./pages/SyncPage";
import { ToolsPage } from "./pages/ToolsPage";
import {
  applyThemeCssVars,
  buildMantineTheme,
  getThemePreset,
  HORIZON_THEMES,
} from "./theme/themes";
import {
  CATEGORY_META,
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

  const [themeId, setThemeId] = useState<string>("aegean-azure");
  const [colorScheme, setColorScheme] = useState<"light" | "dark">("dark");
  const [uiScale, setUiScale] = useState<number>(100);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(false);
  const [voiceRate, setVoiceRate] = useState<number>(1.0);
  const [voiceVolume, setVoiceVolume] = useState<number>(0.85);
  const [section, setSection] = useState<NavSection>("cockpit");
  const [bootstrap, setBootstrap] = useState<BootstrapState>(EMPTY_BOOTSTRAP);
  const [activeCommanderId, setActiveCommanderId] = useState<number | null>(null);
  const [rescanning, setRescanning] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const [selectedEvent, setSelectedEvent] = useState<JournalEventRecord | null>(null);

  const preset = useMemo(() => getThemePreset(themeId), [themeId]);
  const mantineTheme = useMemo(() => buildMantineTheme(preset), [preset]);

  useEffect(() => {
    applyThemeCssVars(preset, colorScheme, uiScale);
  }, [preset, colorScheme, uiScale]);

  const loadBootstrap = useCallback(async (cmdrId?: number | null) => {
    if (!isTauriRuntime()) return;
    try {
      const data = await getBootstrapState(cmdrId);
      setBootstrap(data);
      setActiveCommanderId(data.activeCommanderId);

      if (typeof data.settings.themeId === "string") setThemeId(data.settings.themeId);
      if (data.settings.colorScheme === "light" || data.settings.colorScheme === "dark") {
        setColorScheme(data.settings.colorScheme);
      }
      if (typeof data.settings.uiScale === "number") setUiScale(data.settings.uiScale);
      if (typeof data.settings.voiceEnabled === "boolean") setVoiceEnabled(data.settings.voiceEnabled);
      if (typeof data.settings.voiceRate === "number") setVoiceRate(data.settings.voiceRate);
      if (typeof data.settings.voiceVolume === "number") setVoiceVolume(data.settings.voiceVolume);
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
    let unsub: (() => void) | undefined;
    subscribeLiveUpdates({
      onStatus: (status) => {
        setBootstrap((prev) => ({ ...prev, liveStatus: status }));
      },
      onRoute: (route) => {
        setBootstrap((prev) => ({ ...prev, navRoute: route }));
      },
      onJournal: (added) => {
        setRefreshToken((t) => t + 1);
        loadBootstrap(activeCommanderId);
        notifications.show({
          color: "brand",
          title: "Journal Updated",
          message: `${added} new Elite Dangerous event${added === 1 ? "" : "s"} indexed`,
          autoClose: 2500,
        });
      },
    }).then((fn) => {
      unsub = fn;
    });

    return () => {
      unsub?.();
    };
  }, [activeCommanderId, loadBootstrap]);

  const handleChangeTheme = (id: string) => {
    setThemeId(id);
    if (isTauriRuntime()) saveAppSetting("themeId", id).catch(() => {});
  };

  const handleChangeColorScheme = (scheme: "light" | "dark") => {
    setColorScheme(scheme);
    if (isTauriRuntime()) saveAppSetting("colorScheme", scheme).catch(() => {});
  };

  const speakCallout = useCallback(
    (text: string, force = false) => {
      if ((!voiceEnabled && !force) || typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        utt.rate = voiceRate;
        utt.volume = voiceVolume;
        window.speechSynthesis.speak(utt);
      } catch {
        // ignore speech synthesis errors
      }
    },
    [voiceEnabled, voiceRate, voiceVolume]
  );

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
        description: "Missions, financial ledger, fleet carrier, colonisation, Powerplay & suits",
        leftSection: <Briefcase size={18} />,
        onClick: () => setSection("operations"),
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
      {
        id: "act-scheme",
        label: `Switch to ${colorScheme === "dark" ? "Light" : "Dark"} Mode`,
        description: "Toggle light/dark surface palette",
        leftSection: colorScheme === "dark" ? <Sun size={18} /> : <Moon size={18} />,
        onClick: () => handleChangeColorScheme(colorScheme === "dark" ? "light" : "dark"),
      },
      ...HORIZON_THEMES.map((t) => ({
        id: `theme-${t.id}`,
        label: `Theme: ${t.name}`,
        description: t.tagline,
        leftSection: <Palette size={18} />,
        onClick: () => handleChangeTheme(t.id),
      })),
    ],
    [colorScheme]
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
    <MantineProvider theme={mantineTheme} forceColorScheme={colorScheme}>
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
        header={{ height: 58 }}
        navbar={{ width: 238, breakpoint: "sm" }}
        padding="lg"
      >
        {/* Crisp Top Header */}
        <AppShell.Header className="gv-shell-header" px="md">
          <Group h="100%" justify="space-between" wrap="nowrap">
            <Group gap="sm">
              <img
                src="/logo-icon.png"
                alt="EDHorizon"
                width={30}
                height={30}
                style={{ borderRadius: 7 }}
              />
              <div>
                <Group gap={6}>
                  <Title order={4} lh={1.1}>
                    EDHorizon
                  </Title>
                  <Badge size="xs" variant="light" color="brand">
                    v0.1
                  </Badge>
                </Group>
                <Text size="xs" c="dimmed" lh={1.1}>
                  Elite Dangerous Companion
                </Text>
              </div>
            </Group>

            <Group gap="xs" wrap="nowrap">
              {bootstrap.commanders.length > 0 && (
                <Select
                  size="xs"
                  w={195}
                  value={activeCommander ? String(activeCommander.id) : null}
                  onChange={(v) => v && handleSelectCommander(Number(v))}
                  data={bootstrap.commanders.map((c) => ({
                    value: String(c.id),
                    label: `CMDR ${c.name}`,
                  }))}
                  allowDeselect={false}
                />
              )}

              <Button
                size="xs"
                variant="default"
                leftSection={<Search size={14} />}
                rightSection={
                  <Badge size="xs" variant="light" color="gray">
                    Ctrl+K
                  </Badge>
                }
                onClick={() => spotlight.open()}
              >
                Quick Jump
              </Button>

              <Tooltip label="Sync journals">
                <ActionIcon
                  variant="light"
                  size="md"
                  loading={rescanning}
                  onClick={() => handleRescan(false)}
                >
                  <RefreshCw size={16} />
                </ActionIcon>
              </Tooltip>

              <Tooltip label={`Switch to ${colorScheme === "dark" ? "Light" : "Dark"} mode`}>
                <ActionIcon
                  variant="subtle"
                  size="md"
                  onClick={() => handleChangeColorScheme(colorScheme === "dark" ? "light" : "dark")}
                >
                  {colorScheme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
                </ActionIcon>
              </Tooltip>
            </Group>
          </Group>
        </AppShell.Header>

        {/* Deep Colored Sidebar */}
        <AppShell.Navbar className="gv-shell-navbar" p="sm">
          <Stack justify="space-between" h="100%">
            <Stack gap={4}>
              <div className="gv-nav-section-label">Core</div>
              <button
                className="gv-nav-btn"
                data-active={section === "cockpit"}
                onClick={() => setSection("cockpit")}
              >
                <Rocket size={17} />
                <span>Cockpit</span>
              </button>
              <button
                className="gv-nav-btn"
                data-active={section === "history"}
                onClick={() => setSection("history")}
              >
                <History size={17} />
                <span>Travel History</span>
              </button>

              <div className="gv-nav-section-label" style={{ marginTop: 10 }}>
                Modules
              </div>
              <button
                className="gv-nav-btn"
                data-active={section === "exploration"}
                onClick={() => setSection("exploration")}
              >
                <Compass size={17} />
                <span>Exploration</span>
              </button>
              <button
                className="gv-nav-btn"
                data-active={section === "galaxy"}
                onClick={() => setSection("galaxy")}
              >
                <Globe size={17} />
                <span>Galaxy &amp; Map</span>
              </button>
              <button
                className="gv-nav-btn"
                data-active={section === "fleet"}
                onClick={() => setSection("fleet")}
              >
                <Layers size={17} />
                <span>Fleet & Eng.</span>
              </button>
              <button
                className="gv-nav-btn"
                data-active={section === "crafting"}
                onClick={() => setSection("crafting")}
              >
                <Wrench size={17} />
                <span>Craft &amp; Market</span>
              </button>
              <button
                className="gv-nav-btn"
                data-active={section === "operations"}
                onClick={() => setSection("operations")}
              >
                <Briefcase size={17} />
                <span>Operations</span>
              </button>
              <button
                className="gv-nav-btn"
                data-active={section === "integrations"}
                onClick={() => setSection("integrations")}
              >
                <Radio size={17} />
                <span>Sync & APIs</span>
              </button>
              <button
                className="gv-nav-btn"
                data-active={section === "tools"}
                onClick={() => setSection("tools")}
              >
                <Sliders size={17} />
                <span>Overlays &amp; Tools</span>
              </button>

              <div className="gv-nav-section-label" style={{ marginTop: 10 }}>
                System
              </div>
              <button
                className="gv-nav-btn"
                data-active={section === "settings"}
                onClick={() => setSection("settings")}
              >
                <Settings size={17} />
                <span>Settings & Themes</span>
              </button>
            </Stack>

            {/* Sidebar Footer Status */}
            <Box
              p="xs"
              style={{
                borderRadius: 8,
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.08)",
              }}
            >
              <Group justify="space-between" mb={2}>
                <Text size="xs" fw={600} c="var(--gv-sidebar-text)">
                  {preset.name}
                </Text>
                <Badge
                  size="xs"
                  variant="dot"
                  color={bootstrap.liveStatus.available ? "green" : "gray"}
                >
                  {bootstrap.liveStatus.available ? "Live" : "Idle"}
                </Badge>
              </Group>
              <Text size="xs" c="var(--gv-sidebar-muted)" className="gv-mono">
                {bootstrap.dashboard.totalEvents.toLocaleString()} events
              </Text>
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
          {section === "integrations" && (
            <SyncPage commander={activeCommander} refreshToken={refreshToken} />
          )}
          {section === "tools" && (
            <ToolsPage
              commanderId={activeCommander?.id ?? null}
              voiceEnabled={voiceEnabled}
              voiceRate={voiceRate}
              voiceVolume={voiceVolume}
              onChangeVoiceEnabled={handleChangeVoiceEnabled}
              onChangeVoiceRate={handleChangeVoiceRate}
              onChangeVoiceVolume={handleChangeVoiceVolume}
              onSpeakTest={(txt) => speakCallout(txt, true)}
            />
          )}
          {section === "settings" && (
            <SettingsPage
              themeId={themeId}
              colorScheme={colorScheme}
              uiScale={uiScale}
              journalDir={bootstrap.journalDir}
              journalDirExists={bootstrap.journalDirExists}
              commanders={bootstrap.commanders}
              activeCommanderId={activeCommander?.id ?? null}
              rescanning={rescanning}
              onChangeTheme={handleChangeTheme}
              onChangeColorScheme={handleChangeColorScheme}
              onChangeUiScale={handleChangeUiScale}
              onChangeJournalDir={handleChangeJournalDir}
              onRescan={handleRescan}
              onSelectCommander={handleSelectCommander}
            />
          )}
        </AppShell.Main>
      </AppShell>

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
