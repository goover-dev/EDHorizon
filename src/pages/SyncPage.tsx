import { useCallback, useEffect, useState } from "react";
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Chip,
  CopyButton,
  Group,
  NumberInput,
  PasswordInput,
  ScrollArea,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Switch,
  Table,
  Tabs,
  Text,
  TextInput,
  Title,
  Tooltip,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  Activity,
  Check,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  Navigation,
  Radio,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  clearSyncLogs,
  getSyncOverview,
  isTauriRuntime,
  lookupEdsmSystem,
  openExternalUrl,
  planSpanshCarrierRoute,
  planSpanshRoute,
  planSpanshValueRoute,
  saveSyncConfig,
  syncInaraNow,
  testSyncProvider,
} from "../lib/tauri";
import {
  formatCredits,
  formatTimestamp,
  type CommanderRecord,
  type EdsmSystemInfo,
  type SpanshCarrierRouteResult,
  type SpanshRouteResult,
  type SpanshValueRouteResult,
  type SyncConfigView,
  type SyncLogRecord,
} from "../types";

interface SyncPageProps {
  commander: CommanderRecord | null;
  refreshToken: number;
}

const DEFAULT_CONFIG: SyncConfigView = {
  eddnEnabled: false,
  eddnTestSchema: false,
  eddnAnonymizeUploader: true,
  edsmEnabled: false,
  edsmCommanderName: "",
  hasEdsmApiKey: false,
  inaraEnabled: false,
  inaraCommanderName: "",
  inaraFrontierId: "",
  hasInaraApiKey: false,
  spanshEnabled: true,
  eddataEnabled: true,
  hasEddataApiKey: false,
};

const PROVIDER_COLORS: Record<string, string> = {
  eddn: "teal",
  edsm: "blue",
  inara: "orange",
  spansh: "violet",
  eddata: "cyan",
};

export function SyncPage({ commander, refreshToken }: SyncPageProps) {
  const [config, setConfig] = useState<SyncConfigView>(DEFAULT_CONFIG);
  const [logs, setLogs] = useState<SyncLogRecord[]>([]);
  const [logFilter, setLogFilter] = useState<string>("all");

  // Transient secret inputs (never prefilled from backend)
  const [edsmKeyInput, setEdsmKeyInput] = useState("");
  const [inaraKeyInput, setInaraKeyInput] = useState("");
  const [eddataKeyInput, setEddataKeyInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [testingProvider, setTestingProvider] = useState<string | null>(null);
  const [syncingInara, setSyncingInara] = useState(false);

  // Spansh Suite state
  const [spanshMode, setSpanshMode] = useState<"neutron" | "riches" | "exobiology" | "carrier">("neutron");
  const [fromSystem, setFromSystem] = useState("");
  const [toSystem, setToSystem] = useState("Colonia");
  const [jumpRange, setJumpRange] = useState<number>(60);
  const [efficiency, setEfficiency] = useState<number>(60);
  const [radiusLy, setRadiusLy] = useState<number>(50);
  const [maxResults, setMaxResults] = useState<number>(25);
  const [minValue, setMinValue] = useState<number>(1_000_000);
  const [carrierCap, setCarrierCap] = useState<number>(2000);
  const [carrierTritium, setCarrierTritium] = useState<number>(1000);
  const [planningRoute, setPlanningRoute] = useState(false);
  const [routeResult, setRouteResult] = useState<SpanshRouteResult | null>(null);
  const [valueResult, setValueResult] = useState<SpanshValueRouteResult | null>(null);
  const [carrierResult, setCarrierResult] = useState<SpanshCarrierRouteResult | null>(null);

  // EDSM System Lookup state
  const [lookupQuery, setLookupQuery] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [edsmInfo, setEdsmInfo] = useState<EdsmSystemInfo | null>(null);

  useEffect(() => {
    if (commander?.lastSystem) {
      setFromSystem((prev) => prev || commander.lastSystem);
      setLookupQuery((prev) => prev || commander.lastSystem);
    }
  }, [commander?.lastSystem]);

  const loadOverview = useCallback(async (filter = logFilter) => {
    if (!isTauriRuntime()) return;
    try {
      const data = await getSyncOverview(filter);
      setConfig((prev) => ({
        ...data.config,
        edsmCommanderName: data.config.edsmCommanderName || prev.edsmCommanderName || commander?.name || "",
        inaraCommanderName: data.config.inaraCommanderName || prev.inaraCommanderName || commander?.name || "",
        inaraFrontierId: data.config.inaraFrontierId || prev.inaraFrontierId || commander?.fid || "",
      }));
      setLogs(data.logs);
    } catch (err) {
      notifications.show({
        color: "red",
        title: "Failed to load sync configuration",
        message: String(err),
      });
    }
  }, [logFilter, commander?.name, commander?.fid]);

  useEffect(() => {
    loadOverview(logFilter);
  }, [loadOverview, logFilter, refreshToken]);

  const handleSave = async (opts?: {
    clearEdsmKey?: boolean;
    clearInaraKey?: boolean;
    clearEddataKey?: boolean;
    overrideConfig?: SyncConfigView;
    silent?: boolean;
  }): Promise<boolean> => {
    if (!isTauriRuntime()) return false;
    const cfg = opts?.overrideConfig ?? config;
    setSaving(true);
    try {
      const updated = await saveSyncConfig({
        config: {
          eddnEnabled: cfg.eddnEnabled,
          eddnTestSchema: cfg.eddnTestSchema,
          eddnAnonymizeUploader: cfg.eddnAnonymizeUploader,
          edsmEnabled: cfg.edsmEnabled,
          edsmCommanderName: cfg.edsmCommanderName.trim(),
          inaraEnabled: cfg.inaraEnabled,
          inaraCommanderName: cfg.inaraCommanderName.trim(),
          inaraFrontierId: cfg.inaraFrontierId.trim(),
          spanshEnabled: cfg.spanshEnabled,
          eddataEnabled: cfg.eddataEnabled,
        },
        edsmApiKey: opts?.clearEdsmKey ? "" : edsmKeyInput.trim() ? edsmKeyInput.trim() : null,
        inaraApiKey: opts?.clearInaraKey ? "" : inaraKeyInput.trim() ? inaraKeyInput.trim() : null,
        eddataApiKey: opts?.clearEddataKey ? "" : eddataKeyInput.trim() ? eddataKeyInput.trim() : null,
      });
      setConfig(updated);
      setEdsmKeyInput("");
      setInaraKeyInput("");
      setEddataKeyInput("");
      if (!opts?.silent) {
        notifications.show({
          color: "green",
          title: "Sync Settings Saved",
          message: "Provider configuration saved; API keys are stored in Windows Credential Manager.",
        });
      }
      return true;
    } catch (err) {
      notifications.show({
        color: "red",
        title: "Save Failed",
        message: String(err),
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (provider: "eddn" | "edsm" | "inara" | "eddata") => {
    if (!isTauriRuntime()) return;
    setTestingProvider(provider);
    try {
      // Auto-save any unsaved fields or newly typed API keys before testing
      const saved = await handleSave({ silent: true });
      if (!saved) return;
      const res = await testSyncProvider(provider, commander?.id ?? null);
      notifications.show({
        color: res.ok ? "green" : "red",
        title: `${provider.toUpperCase()} Connection Test`,
        message: res.message,
      });
      await loadOverview(logFilter);
    } catch (err) {
      notifications.show({
        color: "red",
        title: `${provider.toUpperCase()} Test Failed`,
        message: String(err),
      });
    } finally {
      setTestingProvider(null);
    }
  };

  const handleInaraSync = async () => {
    if (!isTauriRuntime()) return;
    setSyncingInara(true);
    try {
      // Auto-save any unsaved fields or newly typed API key before syncing
      const saved = await handleSave({ silent: true });
      if (!saved) return;
      const res = await syncInaraNow(commander?.id ?? null);
      notifications.show({
        color: res.ok ? "green" : "red",
        title: "Inara Commander Sync",
        message: res.message,
      });
      await loadOverview(logFilter);
    } catch (err) {
      notifications.show({
        color: "red",
        title: "Inara Sync Failed",
        message: String(err),
      });
    } finally {
      setSyncingInara(false);
    }
  };

  const handlePlanRoute = async () => {
    if (!isTauriRuntime()) return;
    if (!fromSystem.trim() || ((spanshMode === "neutron" || spanshMode === "carrier") && !toSystem.trim())) {
      notifications.show({
        color: "yellow",
        title: "Missing Systems",
        message: "Please enter the required star system(s).",
      });
      return;
    }
    setPlanningRoute(true);
    try {
      if (spanshMode === "neutron") {
        const route = await planSpanshRoute({
          fromSystem: fromSystem.trim(),
          toSystem: toSystem.trim(),
          jumpRange,
          efficiency,
        });
        setRouteResult(route);
        notifications.show({
          color: "green",
          title: "Neutron Route Calculated",
          message: `${route.totalJumps} jumps across ${route.totalDistanceLy.toFixed(1)} LY`,
        });
      } else if (spanshMode === "riches" || spanshMode === "exobiology") {
        const res = await planSpanshValueRoute({
          mode: spanshMode,
          fromSystem: fromSystem.trim(),
          toSystem: toSystem.trim(),
          jumpRange,
          radiusLy,
          maxResults,
          minValue,
        });
        setValueResult(res);
        notifications.show({
          color: "green",
          title: spanshMode === "exobiology" ? "Exobiology Route Ready" : "Road to Riches Ready",
          message: `${res.stops.length} systems · Est. ${formatCredits(res.totalValue)}`,
        });
      } else {
        const res = await planSpanshCarrierRoute({
          fromSystem: fromSystem.trim(),
          toSystem: toSystem.trim(),
          capacityUsed: carrierCap,
          tritiumInTank: carrierTritium,
        });
        setCarrierResult(res);
        notifications.show({
          color: "green",
          title: "Fleet Carrier Route Ready",
          message: `${res.totalJumps} jumps · ${res.totalFuelUsed.toLocaleString()} t Tritium`,
        });
      }
      await loadOverview(logFilter);
    } catch (err) {
      notifications.show({
        color: "red",
        title: "Spansh Route Error",
        message: String(err),
      });
    } finally {
      setPlanningRoute(false);
    }
  };

  const handleEdsmLookup = async () => {
    if (!isTauriRuntime()) return;
    if (!lookupQuery.trim()) return;
    setLookingUp(true);
    try {
      const info = await lookupEdsmSystem(lookupQuery.trim());
      setEdsmInfo(info);
      await loadOverview(logFilter);
      if (!info.found) {
        notifications.show({
          color: "yellow",
          title: "System Not Found",
          message: `EDSM has no record for '${lookupQuery.trim()}'.`,
        });
      }
    } catch (err) {
      notifications.show({
        color: "red",
        title: "EDSM Lookup Failed",
        message: String(err),
      });
    } finally {
      setLookingUp(false);
    }
  };

  const handleClearLogs = async () => {
    if (!isTauriRuntime()) return;
    try {
      await clearSyncLogs();
      setLogs([]);
      notifications.show({
        color: "gray",
        title: "Sync Log Cleared",
        message: "All sync activity entries have been removed.",
      });
    } catch (err) {
      notifications.show({
        color: "red",
        title: "Could not clear logs",
        message: String(err),
      });
    }
  };

  const activeProviderCount = [
    config.eddnEnabled,
    config.edsmEnabled,
    config.inaraEnabled,
    config.spanshEnabled,
    config.eddataEnabled,
  ].filter(Boolean).length;

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Group gap="xs">
            <Title order={2}>Sync &amp; Community APIs</Title>
            <Badge variant="light" color="brand">
              {activeProviderCount}/5 Active
            </Badge>
          </Group>
          <Text size="sm" c="dimmed">
            Connect ELITESTARLOG to EDDN, EDSM, Inara, and Spansh with OS-vaulted credentials and live activity logs.
          </Text>
        </div>

        <Group gap="xs">
          <Button
            variant="light"
            leftSection={<RefreshCw size={15} />}
            onClick={() => loadOverview(logFilter)}
          >
            Refresh
          </Button>
          <Button
            leftSection={<Save size={15} />}
            loading={saving}
            onClick={() => handleSave()}
          >
            Save All Settings
          </Button>
        </Group>
      </Group>

      <Tabs defaultValue="providers" variant="outline" radius="md">
        <Tabs.List mb="md">
          <Tabs.Tab value="providers" leftSection={<Radio size={15} />}>
            Providers &amp; Credentials
          </Tabs.Tab>
          <Tabs.Tab value="spansh" leftSection={<Navigation size={15} />}>
            Spansh Route Suite
          </Tabs.Tab>
          <Tabs.Tab value="edsm-lookup" leftSection={<Globe size={15} />}>
            EDSM System Lookup
          </Tabs.Tab>
          <Tabs.Tab
            value="logs"
            leftSection={<Activity size={15} />}
            rightSection={
              logs.length > 0 ? (
                <Badge size="xs" variant="light" color="gray">
                  {logs.length}
                </Badge>
              ) : null
            }
          >
            Activity Log
          </Tabs.Tab>
        </Tabs.List>

        {/* TAB 1: PROVIDERS & CREDENTIALS */}
        <Tabs.Panel value="providers">
          <Stack gap="md">
            <Alert
              icon={<ShieldCheck size={16} />}
              color="teal"
              variant="light"
              radius="md"
              title="Zero-Plaintext Credential Storage"
            >
              EDSM and Inara API keys are stored natively in Windows Credential Manager (never in plaintext SQLite) and are never sent back to the UI once saved.
            </Alert>

            <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
              {/* EDDN CARD */}
              <Card className="gv-card" padding="lg" radius="md">
                <Stack gap="md" justify="space-between" h="100%">
                  <Stack gap="sm">
                    <Group justify="space-between" align="flex-start">
                      <div>
                        <Group gap="xs">
                          <Title order={4}>EDDN</Title>
                          <Badge color={config.eddnEnabled ? "teal" : "gray"} variant="light">
                            {config.eddnEnabled ? "Live Upload On" : "Disabled"}
                          </Badge>
                        </Group>
                        <Text size="xs" c="dimmed">
                          Elite Dangerous Data Network — feeds EDSM, Inara, Spansh &amp; market tools in real time.
                        </Text>
                      </div>
                      <Tooltip label="Open EDDN Docs">
                        <ActionIcon
                          variant="subtle"
                          onClick={() => openExternalUrl("https://github.com/EDCD/EDDN")}
                        >
                          <ExternalLink size={15} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>

                    <Switch
                      label="Enable live EDDN journal uploads"
                      description="Automatically dispatches sanitized FSDJump, Docked, Location, Scan & FSS events as you play."
                      checked={config.eddnEnabled}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, eddnEnabled: e.currentTarget.checked }))
                      }
                    />
                    <Switch
                      label="Anonymize Uploader ID (SHA-256)"
                      description="Recommended: sends a salted 32-char SHA-256 hash instead of your Commander name."
                      checked={config.eddnAnonymizeUploader}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          eddnAnonymizeUploader: e.currentTarget.checked,
                        }))
                      }
                    />
                    <Switch
                      label="Use EDDN /test schema"
                      description="Dry-run mode: routes events to the EDDN test schema so production databases ignore them."
                      checked={config.eddnTestSchema}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, eddnTestSchema: e.currentTarget.checked }))
                      }
                    />
                  </Stack>

                  <Group justify="flex-end" pt="xs">
                    <Button
                      size="xs"
                      variant="light"
                      color="teal"
                      leftSection={<Send size={14} />}
                      loading={testingProvider === "eddn"}
                      onClick={() => handleTest("eddn")}
                    >
                      Send Test Ping
                    </Button>
                  </Group>
                </Stack>
              </Card>

              {/* EDSM CARD */}
              <Card className="gv-card" padding="lg" radius="md">
                <Stack gap="md" justify="space-between" h="100%">
                  <Stack gap="sm">
                    <Group justify="space-between" align="flex-start">
                      <div>
                        <Group gap="xs">
                          <Title order={4}>EDSM</Title>
                          <Badge color={config.edsmEnabled ? "blue" : "gray"} variant="light">
                            {config.edsmEnabled ? "Enabled" : "Disabled"}
                          </Badge>
                          {config.hasEdsmApiKey && (
                            <Badge color="green" variant="outline" leftSection={<KeyRound size={11} />}>
                              Key Stored
                            </Badge>
                          )}
                        </Group>
                        <Text size="xs" c="dimmed">
                          Elite Dangerous Star Map — commander rank verification &amp; galaxy system database.
                        </Text>
                      </div>
                      <Tooltip label="Open EDSM API Key Page">
                        <ActionIcon
                          variant="subtle"
                          onClick={() => openExternalUrl("https://www.edsm.net/en/settings/api")}
                        >
                          <ExternalLink size={15} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>

                    <Switch
                      label="Enable EDSM integration"
                      checked={config.edsmEnabled}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, edsmEnabled: e.currentTarget.checked }))
                      }
                    />

                    <TextInput
                      label="EDSM Commander Name"
                      placeholder={commander?.name || "CMDR Name"}
                      value={config.edsmCommanderName}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, edsmCommanderName: e.currentTarget.value }))
                      }
                    />

                    <PasswordInput
                      label="EDSM API Key"
                      placeholder={
                        config.hasEdsmApiKey
                          ? "•••••••••••••••• (stored in OS Vault — enter new key to replace)"
                          : "Paste your EDSM API key"
                      }
                      autoComplete="new-password"
                      value={edsmKeyInput}
                      onChange={(e) => setEdsmKeyInput(e.currentTarget.value)}
                    />
                  </Stack>

                  <Group justify="space-between" pt="xs">
                    {config.hasEdsmApiKey ? (
                      <Button
                        size="xs"
                        variant="subtle"
                        color="red"
                        onClick={() => handleSave({ clearEdsmKey: true })}
                      >
                        Remove Key
                      </Button>
                    ) : (
                      <div />
                    )}
                    <Group gap="xs">
                      <Button
                        size="xs"
                        variant="default"
                        leftSection={<Save size={13} />}
                        loading={saving}
                        onClick={() => handleSave()}
                      >
                        Save
                      </Button>
                      <Button
                        size="xs"
                        variant="light"
                        color="blue"
                        leftSection={<Radio size={14} />}
                        loading={testingProvider === "edsm"}
                        onClick={() => handleTest("edsm")}
                      >
                        Test EDSM Connection
                      </Button>
                    </Group>
                  </Group>
                </Stack>
              </Card>

              {/* INARA CARD */}
              <Card className="gv-card" padding="lg" radius="md">
                <Stack gap="md" justify="space-between" h="100%">
                  <Stack gap="sm">
                    <Group justify="space-between" align="flex-start">
                      <div>
                        <Group gap="xs">
                          <Title order={4}>Inara</Title>
                          <Badge color={config.inaraEnabled ? "orange" : "gray"} variant="light">
                            {config.inaraEnabled ? "Enabled" : "Disabled"}
                          </Badge>
                          {config.hasInaraApiKey && (
                            <Badge color="green" variant="outline" leftSection={<KeyRound size={11} />}>
                              Key Stored
                            </Badge>
                          )}
                        </Group>
                        <Text size="xs" c="dimmed">
                          Sync commander credits, loan &amp; current star system via official Inara API v1.
                        </Text>
                      </div>
                      <Tooltip label="Open Inara API Settings">
                        <ActionIcon
                          variant="subtle"
                          onClick={() => openExternalUrl("https://inara.cz/elite/cmdr-settings-api/")}
                        >
                          <ExternalLink size={15} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>

                    <Switch
                      label="Enable Inara integration"
                      checked={config.inaraEnabled}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, inaraEnabled: e.currentTarget.checked }))
                      }
                    />

                    <SimpleGrid cols={2} spacing="xs">
                      <TextInput
                        label="Inara Commander Name"
                        placeholder={commander?.name || "CMDR Name"}
                        value={config.inaraCommanderName}
                        onChange={(e) =>
                          setConfig((c) => ({ ...c, inaraCommanderName: e.currentTarget.value }))
                        }
                      />
                      <TextInput
                        label="Frontier ID (optional)"
                        placeholder={commander?.fid || "F1234567"}
                        value={config.inaraFrontierId}
                        onChange={(e) =>
                          setConfig((c) => ({ ...c, inaraFrontierId: e.currentTarget.value }))
                        }
                      />
                    </SimpleGrid>

                    <PasswordInput
                      label="Inara API Key"
                      placeholder={
                        config.hasInaraApiKey
                          ? "•••••••••••••••• (stored in OS Vault — enter new key to replace)"
                          : "Paste your Inara API key"
                      }
                      autoComplete="new-password"
                      value={inaraKeyInput}
                      onChange={(e) => setInaraKeyInput(e.currentTarget.value)}
                    />
                  </Stack>

                  <Group justify="space-between" pt="xs">
                    {config.hasInaraApiKey ? (
                      <Button
                        size="xs"
                        variant="subtle"
                        color="red"
                        onClick={() => handleSave({ clearInaraKey: true })}
                      >
                        Remove Key
                      </Button>
                    ) : (
                      <div />
                    )}
                    <Group gap="xs">
                      <Button
                        size="xs"
                        variant="default"
                        leftSection={<Save size={13} />}
                        loading={saving}
                        onClick={() => handleSave()}
                      >
                        Save
                      </Button>
                      <Button
                        size="xs"
                        variant="light"
                        color="orange"
                        loading={testingProvider === "inara"}
                        onClick={() => handleTest("inara")}
                      >
                        Test Key
                      </Button>
                      <Button
                        size="xs"
                        color="orange"
                        leftSection={<Send size={14} />}
                        loading={syncingInara}
                        onClick={handleInaraSync}
                      >
                        Sync Commander Now
                      </Button>
                    </Group>
                  </Group>
                </Stack>
              </Card>

              {/* SPANSH CARD */}
              <Card className="gv-card" padding="lg" radius="md">
                <Stack gap="md" justify="space-between" h="100%">
                  <Stack gap="sm">
                    <Group justify="space-between" align="flex-start">
                      <div>
                        <Group gap="xs">
                          <Title order={4}>Spansh</Title>
                          <Badge color={config.spanshEnabled ? "violet" : "gray"} variant="light">
                            {config.spanshEnabled ? "Ready (No Key Needed)" : "Disabled"}
                          </Badge>
                        </Group>
                        <Text size="xs" c="dimmed">
                          Public Neutron Highway route planner &amp; deep-space navigation API.
                        </Text>
                      </div>
                      <Tooltip label="Open Spansh.co.uk">
                        <ActionIcon
                          variant="subtle"
                          onClick={() => openExternalUrl("https://spansh.co.uk/plotter")}
                        >
                          <ExternalLink size={15} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>

                    <Switch
                      label="Enable Spansh Neutron Router"
                      description="Calculates high-efficiency supercharged neutron star routes directly inside ELITESTARLOG."
                      checked={config.spanshEnabled}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, spanshEnabled: e.currentTarget.checked }))
                      }
                    />
                  </Stack>

                  <Text size="xs" c="dimmed">
                    Tip: Open the <strong>Spansh Neutron Router</strong> tab above to plot routes with one-click system copy for Elite&apos;s Galaxy Map.
                  </Text>
                </Stack>
              </Card>

              {/* EDDATA CARD */}
              <Card className="gv-card" padding="lg" radius="md">
                <Stack gap="md" justify="space-between" h="100%">
                  <Stack gap="sm">
                    <Group justify="space-between" align="flex-start">
                      <div>
                        <Group gap="xs">
                          <Title order={4}>EDData</Title>
                          <Badge color={config.eddataEnabled ? "cyan" : "gray"} variant="light">
                            {config.eddataEnabled ? "Connected (api.eddata.app)" : "Disabled"}
                          </Badge>
                          {config.hasEddataApiKey && (
                            <Badge color="green" variant="outline" leftSection={<KeyRound size={11} />}>
                              Token Stored
                            </Badge>
                          )}
                        </Group>
                        <Text size="xs" c="dimmed">
                          Live EDData v2 API — Trade Loops, GalNet News, Markets &amp; System Intelligence.
                        </Text>
                      </div>
                      <Tooltip label="Open EDData.app">
                        <ActionIcon
                          variant="subtle"
                          onClick={() => openExternalUrl("https://eddata.app")}
                        >
                          <ExternalLink size={15} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>

                    <Switch
                      label="Enable EDData API v2 integration"
                      checked={config.eddataEnabled}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, eddataEnabled: e.currentTarget.checked }))
                      }
                    />

                    <PasswordInput
                      label="EDData API Token (optional)"
                      placeholder={
                        config.hasEddataApiKey
                          ? "•••••••••••••••• (stored in OS Vault — enter new token to replace)"
                          : "Optional bearer token (public v2 endpoints work without a key)"
                      }
                      autoComplete="new-password"
                      value={eddataKeyInput}
                      onChange={(e) => setEddataKeyInput(e.currentTarget.value)}
                    />
                  </Stack>

                  <Group justify="space-between" pt="xs">
                    {config.hasEddataApiKey ? (
                      <Button
                        size="xs"
                        variant="subtle"
                        color="red"
                        onClick={() => handleSave({ clearEddataKey: true })}
                      >
                        Remove Token
                      </Button>
                    ) : (
                      <div />
                    )}
                    <Group gap="xs">
                      <Button
                        size="xs"
                        variant="default"
                        leftSection={<Save size={13} />}
                        loading={saving}
                        onClick={() => handleSave()}
                      >
                        Save
                      </Button>
                      <Button
                        size="xs"
                        variant="light"
                        color="cyan"
                        leftSection={<Radio size={14} />}
                        loading={testingProvider === "eddata"}
                        onClick={() => handleTest("eddata")}
                      >
                        Test EDData API
                      </Button>
                    </Group>
                  </Group>
                </Stack>
              </Card>
            </SimpleGrid>
          </Stack>
        </Tabs.Panel>

        {/* TAB 2: FULL SPANSH ROUTE SUITE */}
        <Tabs.Panel value="spansh">
          <Stack gap="md">
            <Card className="gv-card" padding="lg" radius="md">
              <Stack gap="md">
                <Group justify="space-between" wrap="wrap">
                  <div>
                    <Title order={4}>Spansh Route Suite</Title>
                    <Text size="xs" c="dimmed">
                      Neutron Highway, Road to Riches, Exobiology Mastery &amp; Fleet Carrier Tritium Planner.
                    </Text>
                  </div>
                  {commander?.lastSystem && (
                    <Button
                      size="xs"
                      variant="subtle"
                      onClick={() => setFromSystem(commander.lastSystem)}
                    >
                      Use Current: {commander.lastSystem}
                    </Button>
                  )}
                </Group>

                <SegmentedControl
                  value={spanshMode}
                  onChange={(v) => setSpanshMode(v as "neutron" | "riches" | "exobiology" | "carrier")}
                  data={[
                    { value: "neutron", label: "Neutron Highway" },
                    { value: "riches", label: "Road to Riches" },
                    { value: "exobiology", label: "Exobiology Mastery" },
                    { value: "carrier", label: "Fleet Carrier" },
                  ]}
                />

                <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="sm">
                  <TextInput
                    label="Origin System"
                    placeholder="Sol"
                    value={fromSystem}
                    onChange={(e) => setFromSystem(e.currentTarget.value)}
                  />
                  <TextInput
                    label={spanshMode === "riches" || spanshMode === "exobiology" ? "Destination (Optional Loop)" : "Destination System"}
                    placeholder="Colonia"
                    value={toSystem}
                    onChange={(e) => setToSystem(e.currentTarget.value)}
                  />
                  {spanshMode === "carrier" ? (
                    <>
                      <NumberInput
                        label="Used Capacity (t)"
                        min={0}
                        max={25000}
                        value={carrierCap}
                        onChange={(v) => setCarrierCap(Number(v) || 0)}
                      />
                      <NumberInput
                        label="Tritium in Tank (t)"
                        min={50}
                        max={1000}
                        value={carrierTritium}
                        onChange={(v) => setCarrierTritium(Number(v) || 1000)}
                      />
                    </>
                  ) : (
                    <>
                      <NumberInput
                        label="Jump Range (LY)"
                        min={5}
                        max={500}
                        decimalScale={2}
                        value={jumpRange}
                        onChange={(v) => setJumpRange(Number(v) || 50)}
                      />
                      {spanshMode === "neutron" ? (
                        <NumberInput
                          label="Efficiency (%)"
                          min={1}
                          max={100}
                          value={efficiency}
                          onChange={(v) => setEfficiency(Number(v) || 60)}
                        />
                      ) : (
                        <NumberInput
                          label="Search Radius (LY)"
                          min={10}
                          max={200}
                          value={radiusLy}
                          onChange={(v) => setRadiusLy(Number(v) || 50)}
                        />
                      )}
                    </>
                  )}
                </SimpleGrid>

                {(spanshMode === "riches" || spanshMode === "exobiology") && (
                  <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                    <NumberInput
                      label="Max Systems"
                      min={5}
                      max={100}
                      value={maxResults}
                      onChange={(v) => setMaxResults(Number(v) || 25)}
                    />
                    <NumberInput
                      label="Minimum Body Value (CR)"
                      min={100000}
                      step={500000}
                      value={minValue}
                      onChange={(v) => setMinValue(Number(v) || 1000000)}
                    />
                  </SimpleGrid>
                )}

                <Group justify="flex-end">
                  <Button
                    leftSection={<Sparkles size={15} />}
                    loading={planningRoute}
                    disabled={!config.spanshEnabled}
                    onClick={handlePlanRoute}
                  >
                    {spanshMode === "neutron"
                      ? "Calculate Neutron Route"
                      : spanshMode === "riches"
                        ? "Plot Road to Riches"
                        : spanshMode === "exobiology"
                          ? "Plot Exobiology Route"
                          : "Plot Fleet Carrier Route"}
                  </Button>
                </Group>
              </Stack>
            </Card>

            {spanshMode === "neutron" && routeResult && (
              <Card className="gv-card" padding="md" radius="md">
                <Group justify="space-between" mb="sm" wrap="wrap">
                  <Group gap="xs">
                    <Title order={5}>
                      {routeResult.fromSystem} → {routeResult.toSystem}
                    </Title>
                    <Badge color="violet" variant="light">
                      {routeResult.totalJumps} jumps
                    </Badge>
                    <Badge color="blue" variant="light">
                      {routeResult.totalDistanceLy.toFixed(1)} LY
                    </Badge>
                    <Badge color="gray" variant="outline">
                      {routeResult.hops.length} waypoints
                    </Badge>
                  </Group>
                </Group>

                <ScrollArea.Autosize mah={460}>
                  <Table striped highlightOnHover withTableBorder>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>#</Table.Th>
                        <Table.Th>Star System</Table.Th>
                        <Table.Th>Type</Table.Th>
                        <Table.Th>Jumps</Table.Th>
                        <Table.Th>Segment (LY)</Table.Th>
                        <Table.Th>Remaining (LY)</Table.Th>
                        <Table.Th>Copy</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {routeResult.hops.map((hop, idx) => (
                        <Table.Tr key={`${hop.system}-${idx}`}>
                          <Table.Td className="gv-mono">{idx + 1}</Table.Td>
                          <Table.Td fw={600} className="gv-mono">
                            {hop.system}
                          </Table.Td>
                          <Table.Td>
                            {hop.isNeutron ? (
                              <Badge size="xs" color="violet" variant="light">
                                Neutron
                              </Badge>
                            ) : (
                              <Badge size="xs" color="gray" variant="outline">
                                Waypoint
                              </Badge>
                            )}
                          </Table.Td>
                          <Table.Td className="gv-mono">{hop.jumps}</Table.Td>
                          <Table.Td className="gv-mono">{hop.distanceJumped.toFixed(2)}</Table.Td>
                          <Table.Td className="gv-mono">{hop.distanceLeft.toFixed(1)}</Table.Td>
                          <Table.Td>
                            <CopyButton value={hop.system}>
                              {({ copied, copy }) => (
                                <ActionIcon
                                  size="sm"
                                  variant="subtle"
                                  color={copied ? "green" : "gray"}
                                  onClick={copy}
                                >
                                  {copied ? <Check size={14} /> : <Copy size={14} />}
                                </ActionIcon>
                              )}
                            </CopyButton>
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </ScrollArea.Autosize>
              </Card>
            )}

            {(spanshMode === "riches" || spanshMode === "exobiology") && valueResult && (
              <Card className="gv-card" padding="md" radius="md">
                <Group justify="space-between" mb="sm">
                  <Title order={5}>
                    {valueResult.mode === "exobiology" ? "Exobiology Route" : "Road to Riches"} ({valueResult.stops.length} systems)
                  </Title>
                  <Badge color="teal" variant="light" className="gv-mono">
                    Est. Total: {formatCredits(valueResult.totalValue)}
                  </Badge>
                </Group>
                <ScrollArea.Autosize mah={460}>
                  <Table striped highlightOnHover withTableBorder>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>#</Table.Th>
                        <Table.Th>System</Table.Th>
                        <Table.Th>Jumps</Table.Th>
                        <Table.Th>Target Bodies</Table.Th>
                        <Table.Th ta="right">Est. Value</Table.Th>
                        <Table.Th>Copy</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {valueResult.stops.map((stop, idx) => (
                        <Table.Tr key={`${stop.system}-${idx}`}>
                          <Table.Td className="gv-mono">{idx + 1}</Table.Td>
                          <Table.Td fw={600} className="gv-mono">{stop.system}</Table.Td>
                          <Table.Td className="gv-mono">{stop.jumps}</Table.Td>
                          <Table.Td>
                            <Stack gap={2}>
                              {stop.bodies.map((b, bi) => (
                                <Text key={`${b.name}-${bi}`} size="xs">
                                  <span className="gv-mono">{b.name}</span> — {b.subtype} ({Math.round(b.distanceLs)} ls)
                                </Text>
                              ))}
                            </Stack>
                          </Table.Td>
                          <Table.Td ta="right" className="gv-mono" c="teal">
                            {formatCredits(stop.totalValue)}
                          </Table.Td>
                          <Table.Td>
                            <CopyButton value={stop.system}>
                              {({ copied, copy }) => (
                                <ActionIcon size="sm" variant="subtle" color={copied ? "green" : "gray"} onClick={copy}>
                                  {copied ? <Check size={14} /> : <Copy size={14} />}
                                </ActionIcon>
                              )}
                            </CopyButton>
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </ScrollArea.Autosize>
              </Card>
            )}

            {spanshMode === "carrier" && carrierResult && (
              <Card className="gv-card" padding="md" radius="md">
                <Group justify="space-between" mb="sm">
                  <Title order={5}>
                    {carrierResult.fromSystem} → {carrierResult.toSystem}
                  </Title>
                  <Group gap="xs">
                    <Badge color="violet" variant="light">{carrierResult.totalJumps} Carrier Jumps</Badge>
                    <Badge color="orange" variant="light">{carrierResult.totalFuelUsed.toLocaleString()} t Tritium</Badge>
                  </Group>
                </Group>
                <ScrollArea.Autosize mah={460}>
                  <Table striped highlightOnHover withTableBorder>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>#</Table.Th>
                        <Table.Th>System</Table.Th>
                        <Table.Th>Jump (LY)</Table.Th>
                        <Table.Th>Remaining (LY)</Table.Th>
                        <Table.Th>Tritium (t)</Table.Th>
                        <Table.Th>Notes</Table.Th>
                        <Table.Th>Copy</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {carrierResult.hops.map((hop, idx) => (
                        <Table.Tr key={`${hop.system}-${idx}`}>
                          <Table.Td className="gv-mono">{idx + 1}</Table.Td>
                          <Table.Td fw={600} className="gv-mono">{hop.system}</Table.Td>
                          <Table.Td className="gv-mono">{hop.distanceLy.toFixed(1)}</Table.Td>
                          <Table.Td className="gv-mono">{hop.distanceToDestination.toFixed(1)}</Table.Td>
                          <Table.Td className="gv-mono">{hop.fuelUsed}</Table.Td>
                          <Table.Td>
                            <Group gap={4}>
                              {hop.isIcyRing && <Badge size="xs" color="cyan" variant="light">Icy Ring</Badge>}
                              {hop.restockTritium && <Badge size="xs" color="orange" variant="filled">Refuel Tritium</Badge>}
                            </Group>
                          </Table.Td>
                          <Table.Td>
                            <CopyButton value={hop.system}>
                              {({ copied, copy }) => (
                                <ActionIcon size="sm" variant="subtle" color={copied ? "green" : "gray"} onClick={copy}>
                                  {copied ? <Check size={14} /> : <Copy size={14} />}
                                </ActionIcon>
                              )}
                            </CopyButton>
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </ScrollArea.Autosize>
              </Card>
            )}
          </Stack>
        </Tabs.Panel>

        {/* TAB 3: EDSM SYSTEM LOOKUP */}
        <Tabs.Panel value="edsm-lookup">
          <Stack gap="md">
            <Card className="gv-card" padding="lg" radius="md">
              <Group align="flex-end" wrap="nowrap">
                <TextInput
                  style={{ flex: 1 }}
                  label="Star System Name"
                  placeholder="e.g. Sol, Shinrarta Dezhra, Sagittarius A*"
                  leftSection={<Search size={15} />}
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleEdsmLookup();
                  }}
                />
                <Button
                  leftSection={<Globe size={15} />}
                  loading={lookingUp}
                  onClick={handleEdsmLookup}
                >
                  Lookup on EDSM
                </Button>
              </Group>
            </Card>

            {edsmInfo && edsmInfo.found && (
              <Card className="gv-card" padding="lg" radius="md">
                <Stack gap="md">
                  <Group justify="space-between" wrap="wrap">
                    <div>
                      <Group gap="xs">
                        <Title order={3} className="gv-mono">
                          {edsmInfo.name}
                        </Title>
                        <Badge
                          color={edsmInfo.primaryStarScoopable ? "teal" : "orange"}
                          variant="light"
                        >
                          {edsmInfo.primaryStarType}
                          {edsmInfo.primaryStarScoopable ? " • Scoopable" : ""}
                        </Badge>
                      </Group>
                      {edsmInfo.coords && (
                        <Text size="xs" c="dimmed" className="gv-mono">
                          Coords: X {edsmInfo.coords[0].toFixed(2)} / Y {edsmInfo.coords[1].toFixed(2)} / Z{" "}
                          {edsmInfo.coords[2].toFixed(2)}
                        </Text>
                      )}
                    </div>

                    {edsmInfo.edsmUrl && (
                      <Button
                        size="xs"
                        variant="light"
                        rightSection={<ExternalLink size={14} />}
                        onClick={() => openExternalUrl(edsmInfo.edsmUrl)}
                      >
                        Open on EDSM
                      </Button>
                    )}
                  </Group>

                  <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
                    <Card withBorder padding="sm" radius="sm">
                      <Text size="xs" c="dimmed">
                        Allegiance / Gov
                      </Text>
                      <Text size="sm" fw={600}>
                        {edsmInfo.allegiance} / {edsmInfo.government}
                      </Text>
                    </Card>
                    <Card withBorder padding="sm" radius="sm">
                      <Text size="xs" c="dimmed">
                        Economy / Security
                      </Text>
                      <Text size="sm" fw={600}>
                        {edsmInfo.economy} • {edsmInfo.security}
                      </Text>
                    </Card>
                    <Card withBorder padding="sm" radius="sm">
                      <Text size="xs" c="dimmed">
                        Population
                      </Text>
                      <Text size="sm" fw={600} className="gv-mono">
                        {new Intl.NumberFormat("en-US").format(edsmInfo.population)}
                      </Text>
                    </Card>
                    <Card withBorder padding="sm" radius="sm">
                      <Text size="xs" c="dimmed">
                        Known Bodies / Stations
                      </Text>
                      <Text size="sm" fw={600} className="gv-mono">
                        {edsmInfo.bodiesCount} bodies • {edsmInfo.stationsCount} stations
                      </Text>
                    </Card>
                  </SimpleGrid>

                  {edsmInfo.faction && (
                    <Text size="xs" c="dimmed">
                      Controlling Faction: <strong>{edsmInfo.faction}</strong>
                    </Text>
                  )}
                </Stack>
              </Card>
            )}
          </Stack>
        </Tabs.Panel>

        {/* TAB 4: ACTIVITY LOG */}
        <Tabs.Panel value="logs">
          <Card className="gv-card" padding="md" radius="md">
            <Group justify="space-between" mb="md" wrap="wrap">
              <Chip.Group
                value={logFilter}
                onChange={(val) => setLogFilter(typeof val === "string" ? val : "all")}
              >
                <Group gap={6}>
                  <Chip value="all" size="xs">
                    All
                  </Chip>
                  <Chip value="eddn" size="xs" color="teal">
                    EDDN
                  </Chip>
                  <Chip value="edsm" size="xs" color="blue">
                    EDSM
                  </Chip>
                  <Chip value="inara" size="xs" color="orange">
                    Inara
                  </Chip>
                  <Chip value="spansh" size="xs" color="violet">
                    Spansh
                  </Chip>
                  <Chip value="eddata" size="xs" color="cyan">
                    EDData
                  </Chip>
                </Group>
              </Chip.Group>

              <Button
                size="xs"
                variant="subtle"
                color="red"
                leftSection={<Trash2 size={14} />}
                disabled={logs.length === 0}
                onClick={handleClearLogs}
              >
                Clear Log
              </Button>
            </Group>

            {logs.length === 0 ? (
              <Text size="sm" c="dimmed" ta="center" py="xl">
                No sync activity recorded yet. Test a provider or run a lookup to see live logs here.
              </Text>
            ) : (
              <ScrollArea.Autosize mah={480}>
                <Table striped highlightOnHover withTableBorder>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Time</Table.Th>
                      <Table.Th>Provider</Table.Th>
                      <Table.Th>Event</Table.Th>
                      <Table.Th>Status</Table.Th>
                      <Table.Th>Message</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {logs.map((entry) => (
                      <Table.Tr key={entry.id}>
                        <Table.Td className="gv-mono" style={{ whiteSpace: "nowrap" }}>
                          {formatTimestamp(entry.createdAt)}
                        </Table.Td>
                        <Table.Td>
                          <Badge
                            size="xs"
                            variant="light"
                            color={PROVIDER_COLORS[entry.provider] ?? "gray"}
                          >
                            {entry.provider.toUpperCase()}
                          </Badge>
                        </Table.Td>
                        <Table.Td className="gv-mono">{entry.eventType}</Table.Td>
                        <Table.Td>
                          <Badge
                            size="xs"
                            color={entry.status === "ok" ? "green" : "red"}
                            variant="light"
                          >
                            {entry.status.toUpperCase()}
                          </Badge>
                        </Table.Td>
                        <Table.Td>{entry.message}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea.Autosize>
            )}
          </Card>
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
