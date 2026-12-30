import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Code,
  CopyButton,
  Group,
  ScrollArea,
  Select,
  SimpleGrid,
  Slider,
  Stack,
  Switch,
  Table,
  Tabs,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Keyboard,
  Layers,
  Monitor,
  Search,
  ShieldCheck,
  Smartphone,
  Volume2,
} from "lucide-react";
import {
  exportCommanderData,
  getEliteBindings,
  getWebCompanionStatus,
  isTauriRuntime,
  openExternalUrl,
  setHudClickThrough,
  startWebCompanion,
  stopWebCompanion,
  toggleHudOverlay,
} from "../lib/tauri";
import type { BindingsOverview, WebCompanionStatus } from "../types";

interface ToolsPageProps {
  commanderId: number | null;
  voiceEnabled: boolean;
  voiceRate: number;
  voiceVolume: number;
  onChangeVoiceEnabled: (v: boolean) => void;
  onChangeVoiceRate: (v: number) => void;
  onChangeVoiceVolume: (v: number) => void;
  onSpeakTest: (text: string) => void;
}

const EMPTY_WEB: WebCompanionStatus = {
  running: false,
  bindLan: false,
  port: 41880,
  token: "",
  url: "",
};

export function ToolsPage({
  commanderId,
  voiceEnabled,
  voiceRate,
  voiceVolume,
  onChangeVoiceEnabled,
  onChangeVoiceRate,
  onChangeVoiceVolume,
  onSpeakTest,
}: ToolsPageProps) {
  // HUD Overlay state
  const [hudOpen, setHudOpen] = useState(false);
  const [hudMode, setHudMode] = useState<"cockpit" | "exploration" | "compact">("cockpit");
  const [clickThrough, setClickThrough] = useState(true);

  // Web Companion state
  const [webStatus, setWebStatus] = useState<WebCompanionStatus>(EMPTY_WEB);
  const [bindLan, setBindLan] = useState(false);
  const [webBusy, setWebBusy] = useState(false);

  // Bindings state
  const [bindings, setBindings] = useState<BindingsOverview>({ sourceFile: "", bindings: [] });
  const [bindSearch, setBindSearch] = useState("");

  // Export state
  const [exporting, setExporting] = useState<string | null>(null);

  const loadTools = useCallback(async () => {
    if (!isTauriRuntime()) return;
    try {
      const [ws, b] = await Promise.all([getWebCompanionStatus(), getEliteBindings()]);
      setWebStatus(ws);
      setBindLan(ws.bindLan);
      setBindings(b);
    } catch {
      // ignore initial load errors
    }
  }, []);

  useEffect(() => {
    loadTools();
  }, [loadTools]);

  const handleToggleHud = async () => {
    if (!isTauriRuntime()) return;
    try {
      const isOpen = await toggleHudOverlay(hudMode, clickThrough);
      setHudOpen(isOpen);
      notifications.show({
        color: isOpen ? "teal" : "gray",
        title: isOpen ? "HUD Overlay Opened" : "HUD Overlay Closed",
        message: isOpen
          ? "Transparent always-on-top HUD is now active."
          : "HUD overlay window closed.",
      });
    } catch (err) {
      notifications.show({ color: "red", title: "HUD Overlay Error", message: String(err) });
    }
  };

  const handleToggleClickThrough = async (checked: boolean) => {
    setClickThrough(checked);
    if (isTauriRuntime() && hudOpen) {
      await setHudClickThrough(checked).catch(() => {});
    }
  };

  const handleToggleWebCompanion = async () => {
    if (!isTauriRuntime()) return;
    setWebBusy(true);
    try {
      const next = webStatus.running
        ? await stopWebCompanion()
        : await startWebCompanion(bindLan);
      setWebStatus(next);
      notifications.show({
        color: next.running ? "teal" : "gray",
        title: next.running ? "Web Companion Started" : "Web Companion Stopped",
        message: next.running ? `Listening on port ${next.port} with pairing token.` : "Port closed.",
      });
    } catch (err) {
      notifications.show({ color: "red", title: "Web Companion Error", message: String(err) });
    } finally {
      setWebBusy(false);
    }
  };

  const handleExport = async (
    kind: "history" | "exploration" | "ledger" | "fleet",
    format: "csv" | "json"
  ) => {
    if (!isTauriRuntime()) return;
    const key = `${kind}-${format}`;
    setExporting(key);
    try {
      const path = await exportCommanderData({ commanderId, kind, format });
      notifications.show({
        color: "green",
        title: `Exported ${kind.toUpperCase()} (${format.toUpperCase()})`,
        message: path,
      });
    } catch (err) {
      notifications.show({ color: "red", title: "Export Failed", message: String(err) });
    } finally {
      setExporting(null);
    }
  };

  const filteredBindings = useMemo(() => {
    const q = bindSearch.trim().toLowerCase();
    if (!q) return bindings.bindings;
    return bindings.bindings.filter(
      (b) =>
        b.action.toLowerCase().includes(q) ||
        b.primaryKey.toLowerCase().includes(q) ||
        b.secondaryKey.toLowerCase().includes(q) ||
        b.primaryDevice.toLowerCase().includes(q)
    );
  }, [bindings.bindings, bindSearch]);

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>Overlays, Voice, Web Companion &amp; Tools</Title>
        <Text size="sm" c="dimmed">
          Transparent in-game HUD overlays, local TTS voice callouts, opt-in tablet web dashboard, keybindings reference &amp; data exports.
        </Text>
      </div>

      <Tabs defaultValue="overlay" variant="outline" radius="md">
        <Tabs.List mb="md">
          <Tabs.Tab value="overlay" leftSection={<Layers size={15} />}>
            HUD Overlay
          </Tabs.Tab>
          <Tabs.Tab value="voice" leftSection={<Volume2 size={15} />}>
            Voice &amp; TTS
          </Tabs.Tab>
          <Tabs.Tab value="web" leftSection={<Smartphone size={15} />}>
            Web Companion
          </Tabs.Tab>
          <Tabs.Tab value="bindings" leftSection={<Keyboard size={15} />}>
            Keybindings ({bindings.bindings.length})
          </Tabs.Tab>
          <Tabs.Tab value="export" leftSection={<Download size={15} />}>
            CSV / JSON Export
          </Tabs.Tab>
        </Tabs.List>

        {/* TAB 1: HUD OVERLAY */}
        <Tabs.Panel value="overlay">
          <Card className="gv-card" padding="lg" radius="md" maw={700}>
            <Stack gap="md">
              <Group justify="space-between">
                <Group gap="xs">
                  <Monitor size={18} />
                  <Title order={4}>Transparent Click-Through HUD Overlay</Title>
                </Group>
                <Badge color={hudOpen ? "teal" : "gray"} variant="light">
                  {hudOpen ? "Active" : "Closed"}
                </Badge>
              </Group>

              <Text size="xs" c="dimmed">
                Opens a frameless, transparent, always-on-top Tauri v2 overlay displaying live system, next route hop, Pips, fuel, cargo, and danger alerts while flying in Borderless Window mode.
              </Text>

              <Select
                label="Overlay Preset"
                value={hudMode}
                onChange={(v) =>
                  setHudMode((v as "cockpit" | "exploration" | "compact") || "cockpit")
                }
                data={[
                  { value: "cockpit", label: "Cockpit Telemetry (System, Route, Pips, Fuel)" },
                  { value: "exploration", label: "Exploration & Next Hop" },
                  { value: "compact", label: "Compact Status Strip" },
                ]}
              />

              <Switch
                label="Click-through mode (ignore mouse events)"
                description="Disable temporarily if you want to drag or resize the overlay window."
                checked={clickThrough}
                onChange={(e) => handleToggleClickThrough(e.currentTarget.checked)}
              />

              <Group justify="flex-end">
                <Button
                  color={hudOpen ? "red" : "brand"}
                  onClick={handleToggleHud}
                >
                  {hudOpen ? "Close HUD Overlay" : "Launch HUD Overlay"}
                </Button>
              </Group>
            </Stack>
          </Card>
        </Tabs.Panel>

        {/* TAB 2: VOICE & TTS */}
        <Tabs.Panel value="voice">
          <Card className="gv-card" padding="lg" radius="md" maw={700}>
            <Stack gap="md">
              <Group justify="space-between">
                <Group gap="xs">
                  <Volume2 size={18} />
                  <Title order={4}>Voice Alerts &amp; Local TTS</Title>
                </Group>
                <Badge color={voiceEnabled ? "teal" : "gray"} variant="light">
                  {voiceEnabled ? "Voice On" : "Muted"}
                </Badge>
              </Group>

              <Switch
                label="Enable spoken voice callouts"
                description="Speaks short cockpit alerts locally via Windows Speech Synthesis (zero cloud traffic)."
                checked={voiceEnabled}
                onChange={(e) => onChangeVoiceEnabled(e.currentTarget.checked)}
              />

              <div>
                <Text size="xs" fw={600} mb={4}>
                  Speech Rate: {voiceRate.toFixed(1)}×
                </Text>
                <Slider
                  min={0.7}
                  max={1.5}
                  step={0.1}
                  value={voiceRate}
                  onChange={onChangeVoiceRate}
                />
              </div>

              <div>
                <Text size="xs" fw={600} mb={4}>
                  Volume: {Math.round(voiceVolume * 100)}%
                </Text>
                <Slider
                  min={0.1}
                  max={1.0}
                  step={0.05}
                  value={voiceVolume}
                  onChange={onChangeVoiceVolume}
                />
              </div>

              <Group justify="flex-end">
                <Button
                  variant="light"
                  leftSection={<Volume2 size={15} />}
                  onClick={() =>
                    onSpeakTest(
                      "EDHorizon telemetry online. Frame shift drive ready. Fly safe, Commander."
                    )
                  }
                >
                  Test Voice Callout
                </Button>
              </Group>
            </Stack>
          </Card>
        </Tabs.Panel>

        {/* TAB 3: WEB COMPANION */}
        <Tabs.Panel value="web">
          <Card className="gv-card" padding="lg" radius="md" maw={720}>
            <Stack gap="md">
              <Group justify="space-between">
                <Group gap="xs">
                  <Smartphone size={18} />
                  <Title order={4}>Local Web &amp; Tablet Companion (Opt-In)</Title>
                </Group>
                <Badge color={webStatus.running ? "teal" : "gray"} variant="light">
                  {webStatus.running ? `Running :${webStatus.port}` : "Stopped"}
                </Badge>
              </Group>

              <Alert
                icon={<ShieldCheck size={16} />}
                color="teal"
                variant="light"
                title="Disabled by Default & Token-Protected"
              >
                Zero network ports are opened unless you start this server. Every request requires the randomly generated session pairing token.
              </Alert>

              <Switch
                label="Allow LAN access (0.0.0.0) for tablets/phones on your home network"
                description="When off, binds strictly to 127.0.0.1 (this PC only)."
                disabled={webStatus.running}
                checked={bindLan}
                onChange={(e) => setBindLan(e.currentTarget.checked)}
              />

              {webStatus.running && (
                <Stack gap="xs">
                  <Text size="xs" fw={600}>
                    Authenticated Companion URL
                  </Text>
                  <Group gap="xs" wrap="nowrap">
                    <Code style={{ flex: 1, padding: "6px 10px" }}>{webStatus.url}</Code>
                    <CopyButton value={webStatus.url}>
                      {({ copied, copy }) => (
                        <Button
                          size="xs"
                          variant="light"
                          leftSection={copied ? <Check size={13} /> : <Copy size={13} />}
                          onClick={copy}
                        >
                          {copied ? "Copied" : "Copy"}
                        </Button>
                      )}
                    </CopyButton>
                    <Button
                      size="xs"
                      variant="subtle"
                      rightSection={<ExternalLink size={13} />}
                      onClick={() => openExternalUrl(webStatus.url.replace("0.0.0.0", "127.0.0.1"))}
                    >
                      Open
                    </Button>
                  </Group>
                </Stack>
              )}

              <Group justify="flex-end">
                <Button
                  color={webStatus.running ? "red" : "brand"}
                  loading={webBusy}
                  onClick={handleToggleWebCompanion}
                >
                  {webStatus.running ? "Stop Web Companion" : "Start Web Companion"}
                </Button>
              </Group>
            </Stack>
          </Card>
        </Tabs.Panel>

        {/* TAB 4: KEYBINDINGS */}
        <Tabs.Panel value="bindings">
          <Card className="gv-card" padding="md" radius="md">
            <Group justify="space-between" mb="md" wrap="wrap">
              <div>
                <Title order={5}>Elite Dangerous Keybindings Reference</Title>
                <Text size="xs" c="dimmed" className="gv-mono">
                  {bindings.sourceFile || "No .binds file found"}
                </Text>
              </div>
              <TextInput
                size="xs"
                w={260}
                placeholder="Search action, key or joystick..."
                leftSection={<Search size={14} />}
                value={bindSearch}
                onChange={(e) => setBindSearch(e.currentTarget.value)}
              />
            </Group>

            {filteredBindings.length === 0 ? (
              <Text size="sm" c="dimmed" ta="center" py="xl">
                No matching keybindings found.
              </Text>
            ) : (
              <ScrollArea.Autosize mah={480}>
                <Table striped highlightOnHover withTableBorder>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Action</Table.Th>
                      <Table.Th>Primary</Table.Th>
                      <Table.Th>Secondary</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {filteredBindings.slice(0, 300).map((b, idx) => (
                      <Table.Tr key={`${b.action}-${idx}`}>
                        <Table.Td fw={600} className="gv-mono">
                          {b.action}
                        </Table.Td>
                        <Table.Td className="gv-mono">
                          {b.primaryKey ? `${b.primaryDevice}: ${b.primaryKey}` : "—"}
                        </Table.Td>
                        <Table.Td className="gv-mono">
                          {b.secondaryKey ? `${b.secondaryDevice}: ${b.secondaryKey}` : "—"}
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea.Autosize>
            )}
          </Card>
        </Tabs.Panel>

        {/* TAB 5: CSV / JSON EXPORT */}
        <Tabs.Panel value="export">
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
            {(
              [
                {
                  kind: "history",
                  title: "Travel History & Events",
                  desc: "Export up to 5,000 indexed journal events with timestamps, systems & summaries.",
                },
                {
                  kind: "exploration",
                  title: "Exploration Body Scans",
                  desc: "Export scanned stars & planets, terraformables, bio signals & estimated values.",
                },
                {
                  kind: "ledger",
                  title: "Financial Ledger",
                  desc: "Export commander credit inflows, expenses & transaction categories.",
                },
                {
                  kind: "fleet",
                  title: "Fleet Ships & Values",
                  desc: "Export all owned ships, jump ranges, cargo capacities, hull & rebuy values.",
                },
              ] as const
            ).map((ds) => (
              <Card key={ds.kind} className="gv-card" padding="lg" radius="md">
                <Title order={5}>{ds.title}</Title>
                <Text size="xs" c="dimmed" mt={4} mb="md">
                  {ds.desc}
                </Text>
                <Group gap="xs">
                  <Button
                    size="xs"
                    variant="light"
                    leftSection={<Download size={14} />}
                    loading={exporting === `${ds.kind}-csv`}
                    onClick={() => handleExport(ds.kind, "csv")}
                  >
                    Export CSV
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    leftSection={<Download size={14} />}
                    loading={exporting === `${ds.kind}-json`}
                    onClick={() => handleExport(ds.kind, "json")}
                  >
                    Export JSON
                  </Button>
                </Group>
              </Card>
            ))}
          </SimpleGrid>
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
