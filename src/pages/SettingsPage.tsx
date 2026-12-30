import {
  Badge,
  Box,
  Button,
  Card,
  Divider,
  Grid,
  Group,
  SegmentedControl,
  SimpleGrid,
  Slider,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import {
  Check,
  ExternalLink,
  FolderOpen,
  Heart,
  Palette,
  RefreshCw,
  RotateCcw,
  Sparkles,
  User,
} from "lucide-react";
import { openExternalUrl, pickJournalDirectory } from "../lib/tauri";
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
  onChangeCockpitTheme: (cfg: CockpitThemeConfig) => void;
  onChangeUiScale: (scale: number) => void;
  onChangeJournalDir: (dir: string) => void;
  onRescan: (fullReset: boolean) => void;
  onSelectCommander: (id: number) => void;
}

export function SettingsPage({
  cockpitTheme,
  uiScale,
  journalDir,
  journalDirExists,
  commanders,
  activeCommanderId,
  rescanning,
  onChangeCockpitTheme,
  onChangeUiScale,
  onChangeJournalDir,
  onRescan,
  onSelectCommander,
}: SettingsPageProps) {
  const handleBrowse = async () => {
    const picked = await pickJournalDirectory();
    if (picked) {
      onChangeJournalDir(picked);
    }
  };

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>Settings &amp; Cockpit Theme Engine</Title>
        <Text size="sm" c="dimmed">
          Dynamic RGB primary/secondary cockpit terminal theming, contrast modifiers, CRT/hologram FX &amp; journal settings.
        </Text>
      </div>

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
                EDHorizon watches this folder in real time and indexes new events incrementally into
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
                <img src="/logo-icon.png" alt="EDHorizon" width={36} height={36} style={{ borderRadius: 4 }} />
                <div>
                  <Title order={4}>EDHorizon</Title>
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
                  onClick={() => openExternalUrl("https://github.com/goover-dev/EDHorizon")}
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
    </Stack>
  );
}
