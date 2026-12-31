import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Divider,
  Grid,
  Group,
  PasswordInput,
  SegmentedControl,
  Select,
  SimpleGrid,
  Slider,
  Stack,
  Switch,
  Tabs,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  Check,
  ExternalLink,
  FolderOpen,
  Heart,
  KeyRound,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  User,
  Volume2,
} from "lucide-react";
import {
  hasGeminiKey,
  isTauriRuntime,
  openExternalUrl,
  pickJournalDirectory,
  setGeminiKey,
} from "../lib/tauri";
import {
  COCKPIT_PRESETS,
  DEFAULT_COCKPIT_THEME,
  type CockpitThemeConfig,
} from "../theme/themes";
import { formatCredits, type CommanderRecord } from "../types";

interface SettingsPageProps {
  cockpitTheme: CockpitThemeConfig;
  uiScale: number;
  journalDir: string;
  journalDirExists: boolean;
  commanders: CommanderRecord[];
  activeCommanderId: number | null;
  rescanning: boolean;
  voiceEnabled: boolean;
  voiceProvider: "edge-natural" | "gemini";
  edgeVoiceName: string;
  geminiVoice: string;
  geminiModel: string;
  voiceRate: number;
  voiceVolume: number;
  voiceTriggers: { jump: boolean; docking: boolean; exploration: boolean; warning: boolean };
  onChangeCockpitTheme: (cfg: CockpitThemeConfig) => void;
  onChangeUiScale: (scale: number) => void;
  onChangeJournalDir: (dir: string) => void;
  onRescan: (fullReset: boolean) => void;
  onSelectCommander: (id: number) => void;
  onChangeVoiceEnabled: (v: boolean) => void;
  onChangeVoiceProvider: (v: "edge-natural" | "gemini") => void;
  onChangeEdgeVoiceName: (v: string) => void;
  onChangeGeminiVoice: (v: string) => void;
  onChangeGeminiModel: (v: string) => void;
  onChangeVoiceRate: (v: number) => void;
  onChangeVoiceVolume: (v: number) => void;
  onChangeVoiceTriggers: (t: { jump: boolean; docking: boolean; exploration: boolean; warning: boolean }) => void;
  onSpeakTest: (text: string) => void;
}

export function SettingsPage({
  cockpitTheme,
  uiScale,
  journalDir,
  journalDirExists,
  commanders,
  activeCommanderId,
  rescanning,
  voiceEnabled,
  voiceProvider,
  edgeVoiceName,
  geminiVoice,
  geminiModel,
  voiceRate,
  voiceVolume,
  voiceTriggers,
  onChangeCockpitTheme,
  onChangeUiScale,
  onChangeJournalDir,
  onRescan,
  onSelectCommander,
  onChangeVoiceEnabled,
  onChangeVoiceProvider,
  onChangeEdgeVoiceName,
  onChangeGeminiVoice,
  onChangeGeminiModel,
  onChangeVoiceRate,
  onChangeVoiceVolume,
  onChangeVoiceTriggers,
  onSpeakTest,
}: SettingsPageProps) {
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [geminiKeyStored, setGeminiKeyStored] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [savingGeminiKey, setSavingGeminiKey] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const load = () => setAvailableVoices(window.speechSynthesis.getVoices());
      load();
      window.speechSynthesis.onvoiceschanged = load;
    }
    if (isTauriRuntime()) {
      hasGeminiKey().then(setGeminiKeyStored).catch(() => {});
    }
  }, []);

  const sortedVoiceOptions = useMemo(() => {
    const sorted = [...availableVoices].sort((a, b) => {
      const aNat = /natural|online|neural/i.test(a.name) ? 0 : 1;
      const bNat = /natural|online|neural/i.test(b.name) ? 0 : 1;
      if (aNat !== bNat) return aNat - bNat;
      return a.name.localeCompare(b.name);
    });
    return sorted.map((v) => ({
      value: v.name,
      label: `${/natural|online|neural/i.test(v.name) ? "★ " : ""}${v.name} (${v.lang})`,
    }));
  }, [availableVoices]);

  const handleSaveGeminiKey = async (clear = false) => {
    if (!isTauriRuntime()) return;
    setSavingGeminiKey(true);
    try {
      const ok = await setGeminiKey(clear ? "" : geminiKeyInput.trim());
      setGeminiKeyStored(ok);
      setGeminiKeyInput("");
      notifications.show({
        color: ok ? "green" : "gray",
        title: clear ? "Gemini Key Removed" : "Gemini API Key Saved",
        message: clear
          ? "Removed from Windows Credential Manager."
          : "Stored securely in Windows Credential Manager.",
      });
    } catch (err) {
      notifications.show({ color: "red", title: "Key Save Failed", message: String(err) });
    } finally {
      setSavingGeminiKey(false);
    }
  };

  const handleBrowse = async () => {
    const picked = await pickJournalDirectory();
    if (picked) {
      onChangeJournalDir(picked);
    }
  };

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>Settings</Title>
        <Text size="sm" c="dimmed">
          All ELITESTARLOG configuration in one place: Appearance &amp; Themes, Voice &amp; TTS, Journals &amp; Commander Profiles.
        </Text>
      </div>

      <Tabs defaultValue="appearance" variant="outline" radius="md">
        <Tabs.List mb="md">
          <Tabs.Tab value="appearance" leftSection={<Palette size={15} />}>
            Appearance &amp; Journals
          </Tabs.Tab>
          <Tabs.Tab value="voice" leftSection={<Volume2 size={15} />}>
            Voice &amp; TTS
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="appearance">
      <Grid gap="lg">
        {/* Left Column: Cockpit Theme Engine + Journal Storage */}
        <Grid.Col span={{ base: 12, lg: 7 }}>
          <Stack gap="lg">
            {/* Cockpit Theme Engine Card */}
            <Card className="gv-card" padding="lg" radius="sm">
              <Group justify="space-between" mb="md" wrap="wrap" gap="sm">
                <Group gap="xs">
                  <Palette size={20} color="var(--color-primary)" />
                  <div>
                    <Title order={4}>Cockpit Terminal Theme</Title>
                    <Text size="xs" c="dimmed">
                      Live primary &amp; secondary HUD colors with contrast modifiers
                    </Text>
                  </div>
                </Group>
                <Group gap="xs">
                  <SegmentedControl
                    size="xs"
                    value={cockpitTheme.surfaceMode}
                    onChange={(v) =>
                      onChangeCockpitTheme({
                        ...cockpitTheme,
                        surfaceMode: v as "obsidian" | "terminal",
                        crtScanlines: v === "terminal",
                        crtTextGlow: v === "terminal",
                      })
                    }
                    data={[
                      { label: "Clean Obsidian", value: "obsidian" },
                      { label: "Retro Terminal", value: "terminal" },
                    ]}
                  />
                  <Button
                    size="xs"
                    variant="subtle"
                    leftSection={<RotateCcw size={14} />}
                    onClick={() => onChangeCockpitTheme(DEFAULT_COCKPIT_THEME)}
                  >
                    Reset
                  </Button>
                </Group>
              </Group>

              {/* Primary & Secondary Live Color Pickers + Contrast Sliders */}
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md" mb="md">
                {/* Primary Color */}
                <Box
                  p="sm"
                  style={{
                    border: "1px solid var(--gv-border)",
                    borderRadius: 4,
                    background: "rgba(0,0,0,0.35)",
                  }}
                >
                  <Group justify="space-between" mb="xs">
                    <Text size="xs" fw={700} tt="uppercase" c="var(--color-primary)">
                      Primary HUD Color
                    </Text>
                    <Badge size="xs" variant="outline" className="gv-mono">
                      {cockpitTheme.primaryHex.toUpperCase()}
                    </Badge>
                  </Group>

                  <Group align="center" gap="md" mb="sm">
                    <input
                      type="color"
                      aria-label="Primary HUD Color"
                      value={cockpitTheme.primaryHex}
                      style={{
                        width: 54,
                        height: 54,
                        padding: 0,
                        border: "1px solid var(--color-primary)",
                        background: "transparent",
                        cursor: "pointer",
                      }}
                      onChange={(e) =>
                        onChangeCockpitTheme({
                          ...cockpitTheme,
                          presetId: "custom",
                          primaryHex: e.target.value,
                        })
                      }
                    />
                    <Stack gap={6}>
                      <span className="gv-preview-btn gv-preview-btn--active">Active</span>
                      <span className="gv-preview-btn">Default</span>
                    </Stack>
                  </Group>

                  <Group justify="space-between" mb={2}>
                    <Text size="xs" c="dimmed">
                      Dark Contrast Modifier
                    </Text>
                    <Text size="xs" className="gv-mono">
                      {cockpitTheme.primaryDarkModifier}
                    </Text>
                  </Group>
                  <Slider
                    min={1}
                    max={255}
                    value={cockpitTheme.primaryDarkModifier}
                    onChange={(v) =>
                      onChangeCockpitTheme({
                        ...cockpitTheme,
                        presetId: "custom",
                        primaryDarkModifier: v,
                      })
                    }
                  />
                </Box>

                {/* Secondary Color */}
                <Box
                  p="sm"
                  style={{
                    border: "1px solid rgba(var(--color-secondary-r), var(--color-secondary-g), var(--color-secondary-b), 0.45)",
                    borderRadius: 4,
                    background: "rgba(0,0,0,0.35)",
                  }}
                >
                  <Group justify="space-between" mb="xs">
                    <Text size="xs" fw={700} tt="uppercase" c="var(--color-secondary)">
                      Secondary Accent Color
                    </Text>
                    <Badge size="xs" variant="outline" color="cyan" className="gv-mono">
                      {cockpitTheme.secondaryHex.toUpperCase()}
                    </Badge>
                  </Group>

                  <Group align="center" gap="md" mb="sm">
                    <input
                      type="color"
                      aria-label="Secondary HUD Color"
                      value={cockpitTheme.secondaryHex}
                      style={{
                        width: 54,
                        height: 54,
                        padding: 0,
                        border: "1px solid var(--color-secondary)",
                        background: "transparent",
                        cursor: "pointer",
                      }}
                      onChange={(e) =>
                        onChangeCockpitTheme({
                          ...cockpitTheme,
                          presetId: "custom",
                          secondaryHex: e.target.value,
                        })
                      }
                    />
                    <Stack gap={6}>
                      <span className="gv-preview-btn gv-preview-btn--secondary-active">Active</span>
                      <span className="gv-preview-btn gv-preview-btn--secondary">Default</span>
                    </Stack>
                  </Group>

                  <Group justify="space-between" mb={2}>
                    <Text size="xs" c="dimmed">
                      Dark Contrast Modifier
                    </Text>
                    <Text size="xs" className="gv-mono">
                      {cockpitTheme.secondaryDarkModifier}
                    </Text>
                  </Group>
                  <Slider
                    min={1}
                    max={255}
                    color="cyan"
                    value={cockpitTheme.secondaryDarkModifier}
                    onChange={(v) =>
                      onChangeCockpitTheme({
                        ...cockpitTheme,
                        presetId: "custom",
                        secondaryDarkModifier: v,
                      })
                    }
                  />
                </Box>
              </SimpleGrid>

              {/* Quick Presets */}
              <Text size="xs" fw={700} tt="uppercase" c="dimmed" mb="xs">
                Quick Cockpit Presets
              </Text>
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs" mb="md">
                {COCKPIT_PRESETS.map((preset) => {
                  const active = cockpitTheme.presetId === preset.id;
                  return (
                    <Box
                      key={preset.id}
                      p="xs"
                      onClick={() =>
                        onChangeCockpitTheme({
                          ...cockpitTheme,
                          presetId: preset.id,
                          surfaceMode: preset.surfaceMode,
                          primaryHex: preset.primaryHex,
                          primaryDarkModifier: preset.primaryDarkModifier,
                          secondaryHex: preset.secondaryHex,
                          secondaryDarkModifier: preset.secondaryDarkModifier,
                          crtScanlines: preset.crtScanlines,
                          crtTextGlow: preset.crtTextGlow,
                        })
                      }
                      style={{
                        borderRadius: 4,
                        cursor: "pointer",
                        border: active
                          ? "1.5px solid var(--color-primary)"
                          : "1px solid var(--gv-border)",
                        background: active ? "var(--gv-sidebar-active)" : "rgba(0,0,0,0.25)",
                      }}
                    >
                      <Group justify="space-between" mb={4}>
                        <Group gap={6}>
                          <Box w={14} h={14} style={{ background: preset.primaryHex, borderRadius: 2 }} />
                          <Box w={14} h={14} style={{ background: preset.secondaryHex, borderRadius: 2 }} />
                          <Text fw={700} size="xs" tt="uppercase">
                            {preset.name}
                          </Text>
                        </Group>
                        {active && (
                          <Badge size="xs" leftSection={<Check size={10} />}>
                            Active
                          </Badge>
                        )}
                      </Group>
                      <Text size="xs" c="dimmed" lineClamp={1}>
                        {preset.tagline}
                      </Text>
                    </Box>
                  );
                })}
              </SimpleGrid>

              <Divider mb="md" />

              {/* Holographic FX Switches */}
              <Group gap="xs" mb="xs">
                <Sparkles size={15} color="var(--color-secondary)" />
                <Text size="xs" fw={700} tt="uppercase">
                  Terminal Hologram FX
                </Text>
              </Group>
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm" mb="md">
                <Switch
                  label="CRT Scanlines & Vignette"
                  description="Subtle cockpit terminal scanlines and edge vignette"
                  checked={cockpitTheme.crtScanlines}
                  onChange={(e) =>
                    onChangeCockpitTheme({
                      ...cockpitTheme,
                      crtScanlines: e.currentTarget.checked,
                    })
                  }
                />
                <Switch
                  label="Chromatic Text Glow"
                  description="Holographic RGB edge refraction on headings"
                  checked={cockpitTheme.crtTextGlow}
                  onChange={(e) =>
                    onChangeCockpitTheme({
                      ...cockpitTheme,
                      crtTextGlow: e.currentTarget.checked,
                    })
                  }
                />
              </SimpleGrid>

              <Divider mb="md" />

              {/* Real UI Scaling */}
              <Group justify="space-between" mb={6}>
                <div>
                  <Text size="sm" fw={600}>
                    UI Scale
                  </Text>
                  <Text size="xs" c="dimmed">
                    Smooth vector scaling for 1080p, 1440p &amp; 4K monitors
                  </Text>
                </div>
                <Badge variant="light" color="brand" className="gv-mono">
                  {uiScale}%
                </Badge>
              </Group>
              <Slider
                value={uiScale}
                onChange={onChangeUiScale}
                min={85}
                max={130}
                step={5}
                marks={[
                  { value: 85, label: "85%" },
                  { value: 100, label: "100%" },
                  { value: 115, label: "115%" },
                  { value: 130, label: "130%" },
                ]}
                mb="sm"
              />
            </Card>

            {/* Journal Directory & SQLite Index */}
            <Card className="gv-card" padding="lg" radius="sm">
              <Group justify="space-between" mb="sm">
                <Title order={4}>Elite Dangerous Journal Source</Title>
                <Badge color={journalDirExists ? "green" : "red"} variant="light">
                  {journalDirExists ? "Folder Connected" : "Folder Not Found"}
                </Badge>
              </Group>
              <Text size="xs" c="dimmed" mb="sm">
                ELITESTARLOG watches this folder in real time and indexes new events incrementally into
                a local SQLite (WAL) database.
              </Text>

              <Group gap="xs" mb="md" align="flex-end">
                <TextInput
                  style={{ flex: 1 }}
                  label="Journal Directory"
                  value={journalDir}
                  readOnly
                  classNames={{ input: "gv-mono" }}
                />
                <Button
                  variant="light"
                  leftSection={<FolderOpen size={16} />}
                  onClick={handleBrowse}
                >
                  Browse
                </Button>
              </Group>

              <Group gap="sm">
                <Button
                  variant="light"
                  leftSection={<RefreshCw size={15} />}
                  loading={rescanning}
                  onClick={() => onRescan(false)}
                >
                  Incremental Sync
                </Button>
                <Button
                  variant="subtle"
                  color="orange"
                  leftSection={<RotateCcw size={15} />}
                  loading={rescanning}
                  onClick={() => onRescan(true)}
                >
                  Full Index Rebuild
                </Button>
              </Group>
            </Card>
          </Stack>
        </Grid.Col>

        {/* Right Column: Commander Profiles + About */}
        <Grid.Col span={{ base: 12, lg: 5 }}>
          <Stack gap="lg">
            {/* Detected Commanders */}
            <Card className="gv-card" padding="lg" radius="sm">
              <Group gap="xs" mb="sm">
                <User size={18} />
                <Title order={4}>Detected Commanders</Title>
              </Group>
              {commanders.length === 0 ? (
                <Text size="sm" c="dimmed">
                  No commanders indexed yet.
                </Text>
              ) : (
                <Stack gap="xs">
                  {commanders.map((cmdr) => {
                    const isActive = cmdr.id === activeCommanderId;
                    return (
                      <Box
                        key={cmdr.id}
                        p="sm"
                        onClick={() => onSelectCommander(cmdr.id)}
                        style={{
                          borderRadius: 4,
                          cursor: "pointer",
                          border: isActive
                            ? "1.5px solid var(--color-primary)"
                            : "1px solid var(--gv-border)",
                          background: isActive ? "var(--gv-sidebar-active)" : "transparent",
                        }}
                      >
                        <Group justify="space-between">
                          <div>
                            <Text fw={600} size="sm">
                              CMDR {cmdr.name}
                            </Text>
                            <Text size="xs" c="dimmed" className="gv-mono">
                              {cmdr.lastSystem || "Unknown"} · {cmdr.shipType || "Ship"}
                            </Text>
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <Text size="xs" fw={600} className="gv-mono">
                              {formatCredits(cmdr.credits)}
                            </Text>
                            {isActive && (
                              <Badge size="xs" color="brand" variant="light">
                                Active
                              </Badge>
                            )}
                          </div>
                        </Group>
                      </Box>
                    );
                  })}
                </Stack>
              )}
            </Card>

            {/* About Card */}
            <Card className="gv-card" padding="lg" radius="sm">
              <Group gap="sm" mb="sm">
                <img src="/logo-icon.png" alt="ELITESTARLOG" width={36} height={36} style={{ borderRadius: 4 }} />
                <div>
                  <Title order={4}>ELITESTARLOG</Title>
                  <Text size="xs" c="dimmed">
                    v0.1.0 · Built by gOOvER · Apache-2.0 License
                  </Text>
                </div>
              </Group>
              <Text size="sm" c="dimmed" mb="md">
                Modern, high-contrast Elite Dangerous cockpit companion powered by Tauri v2, Rust,
                SQLite (WAL), Three.js, and Jura terminal theming.
              </Text>
              <Group gap="xs" wrap="wrap">
                <Button
                  size="xs"
                  variant="light"
                  rightSection={<ExternalLink size={13} />}
                  onClick={() => openExternalUrl("https://github.com/goover-dev/ELITESTARLOG")}
                >
                  GitHub
                </Button>
                <Button
                  size="xs"
                  variant="light"
                  color="pink"
                  leftSection={<Heart size={13} />}
                  onClick={() => openExternalUrl("https://donate.goover.dev")}
                >
                  Donate
                </Button>
                <Button
                  size="xs"
                  variant="subtle"
                  rightSection={<ExternalLink size={13} />}
                  onClick={() => openExternalUrl("https://ko-fi.com/goover")}
                >
                  Ko-fi
                </Button>
              </Group>
            </Card>
          </Stack>
        </Grid.Col>
      </Grid>
        </Tabs.Panel>

        <Tabs.Panel value="voice">
          <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
            {/* Voice Engine & Edge Natural Card */}
            <Card className="gv-card" padding="lg" radius="md">
              <Stack gap="md">
                <Group justify="space-between">
                  <Group gap="xs">
                    <Volume2 size={18} />
                    <Title order={4}>Voice Assistant &amp; TTS</Title>
                  </Group>
                  <Badge color={voiceEnabled ? "teal" : "gray"} variant="light">
                    {voiceEnabled ? "Active" : "Muted"}
                  </Badge>
                </Group>

                <Switch
                  label="Enable spoken cockpit callouts"
                  description="Speaks alerts for jumps, high-value scans, low fuel & events."
                  checked={voiceEnabled}
                  onChange={(e) => onChangeVoiceEnabled(e.currentTarget.checked)}
                />

                <Select
                  label="Voice Engine"
                  value={voiceProvider}
                  onChange={(v) =>
                    onChangeVoiceProvider((v as "edge-natural" | "gemini") || "edge-natural")
                  }
                  data={[
                    {
                      value: "edge-natural",
                      label: "Microsoft Edge Neural / Natural Voices (Free, Unlimited)",
                    },
                    {
                      value: "gemini",
                      label: "Google Gemini TTS API (BYOK — Natural Neural Voices)",
                    },
                  ]}
                />

                {voiceProvider === "edge-natural" && (
                  <Select
                    label="Edge Natural / Windows Voice (★ = Neural Quality)"
                    searchable
                    placeholder="Auto-select best Natural voice"
                    value={edgeVoiceName || null}
                    onChange={(v) => onChangeEdgeVoiceName(v || "")}
                    data={sortedVoiceOptions}
                  />
                )}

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

                <Divider />
                <Text size="xs" fw={700} tt="uppercase" c="dimmed">
                  Proactive Live Event Callouts
                </Text>
                <SimpleGrid cols={2} spacing="xs">
                  <Switch
                    size="xs"
                    label="FSD Jump Arrivals"
                    checked={voiceTriggers.jump}
                    onChange={(e) =>
                      onChangeVoiceTriggers({ ...voiceTriggers, jump: e.currentTarget.checked })
                    }
                  />
                  <Switch
                    size="xs"
                    label="Station Docking"
                    checked={voiceTriggers.docking}
                    onChange={(e) =>
                      onChangeVoiceTriggers({ ...voiceTriggers, docking: e.currentTarget.checked })
                    }
                  />
                  <Switch
                    size="xs"
                    label="High-Value Body Scans"
                    checked={voiceTriggers.exploration}
                    onChange={(e) =>
                      onChangeVoiceTriggers({ ...voiceTriggers, exploration: e.currentTarget.checked })
                    }
                  />
                  <Switch
                    size="xs"
                    label="Fuel / Heat / Interdiction"
                    checked={voiceTriggers.warning}
                    onChange={(e) =>
                      onChangeVoiceTriggers({ ...voiceTriggers, warning: e.currentTarget.checked })
                    }
                  />
                </SimpleGrid>

                <Group justify="flex-end">
                  <Button
                    variant="light"
                    leftSection={<Volume2 size={15} />}
                    onClick={() =>
                      onSpeakTest(
                        "ELITESTARLOG telemetry online. Frame shift drive charging. Fly safe, Commander."
                      )
                    }
                  >
                    Test Voice Callout
                  </Button>
                </Group>
              </Stack>
            </Card>

            {/* Gemini TTS API (BYOK) Card */}
            <Card className="gv-card" padding="lg" radius="md">
              <Stack gap="md">
                <Group justify="space-between">
                  <Group gap="xs">
                    <Sparkles size={18} />
                    <Title order={4}>Gemini TTS API (Optional BYOK)</Title>
                  </Group>
                  {geminiKeyStored && (
                    <Badge color="green" variant="outline" leftSection={<KeyRound size={11} />}>
                      Key in OS Vault
                    </Badge>
                  )}
                </Group>

                <Alert color="blue" variant="light" radius="sm">
                  Use your Google AI Studio API key for expressive Gemini neural voices. Automatically falls back to Edge Natural if rate-limited.
                </Alert>

                <SimpleGrid cols={2} spacing="xs">
                  <Select
                    label="Gemini Voice"
                    value={geminiVoice}
                    onChange={(v) => onChangeGeminiVoice(v || "Kore")}
                    data={[
                      { value: "Kore", label: "Kore (Crisp COVAS)" },
                      { value: "Fenrir", label: "Fenrir (Deep Male)" },
                      { value: "Charon", label: "Charon (Calm Tactical)" },
                      { value: "Zephyr", label: "Zephyr (Bright Female)" },
                      { value: "Puck", label: "Puck (Upbeat)" },
                      { value: "Aoede", label: "Aoede (Warm)" },
                      { value: "Orus", label: "Orus (Authoritative)" },
                    ]}
                  />
                  <Select
                    label="Gemini TTS Model"
                    value={geminiModel}
                    onChange={(v) => onChangeGeminiModel(v || "gemini-2.5-flash-preview-tts")}
                    data={[
                      { value: "gemini-2.5-flash-preview-tts", label: "gemini-2.5-flash-preview-tts" },
                      { value: "gemini-3.8-flash-tts", label: "gemini-3.8-flash-tts" },
                      { value: "gemini-3.8-flash-lite-tts", label: "gemini-3.8-flash-lite-tts" },
                    ]}
                  />
                </SimpleGrid>

                <PasswordInput
                  label="Google AI Studio API Key"
                  placeholder={
                    geminiKeyStored
                      ? "•••••••••••••••• (stored in Windows Credential Manager)"
                      : "Paste your Gemini API key (AIza...)"
                  }
                  autoComplete="new-password"
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.currentTarget.value)}
                />

                <Group justify="space-between">
                  {geminiKeyStored ? (
                    <Button
                      size="xs"
                      variant="subtle"
                      color="red"
                      onClick={() => handleSaveGeminiKey(true)}
                    >
                      Remove Key
                    </Button>
                  ) : (
                    <Button
                      size="xs"
                      variant="subtle"
                      rightSection={<ExternalLink size={12} />}
                      onClick={() => openExternalUrl("https://aistudio.google.com/apikey")}
                    >
                      Get Free API Key
                    </Button>
                  )}
                  <Button
                    size="xs"
                    leftSection={<Save size={13} />}
                    loading={savingGeminiKey}
                    disabled={!geminiKeyInput.trim()}
                    onClick={() => handleSaveGeminiKey(false)}
                  >
                    Save Gemini Key
                  </Button>
                </Group>
              </Stack>
            </Card>
          </SimpleGrid>
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
