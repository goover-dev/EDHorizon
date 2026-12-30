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
  User,
} from "lucide-react";
import { openExternalUrl, pickJournalDirectory } from "../lib/tauri";
import { HORIZON_THEMES } from "../theme/themes";
import { formatCredits, type CommanderRecord } from "../types";

interface SettingsPageProps {
  themeId: string;
  colorScheme: "light" | "dark";
  uiScale: number;
  journalDir: string;
  journalDirExists: boolean;
  commanders: CommanderRecord[];
  activeCommanderId: number | null;
  rescanning: boolean;
  onChangeTheme: (id: string) => void;
  onChangeColorScheme: (scheme: "light" | "dark") => void;
  onChangeUiScale: (scale: number) => void;
  onChangeJournalDir: (dir: string) => void;
  onRescan: (fullReset: boolean) => void;
  onSelectCommander: (id: number) => void;
}

export function SettingsPage({
  themeId,
  colorScheme,
  uiScale,
  journalDir,
  journalDirExists,
  commanders,
  activeCommanderId,
  rescanning,
  onChangeTheme,
  onChangeColorScheme,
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
        <Title order={2}>Settings & Theme Studio</Title>
        <Text size="sm" c="dimmed">
          Clean semantic theming, real UI scaling, and local Elite Dangerous journal configuration
        </Text>
      </div>

      <Grid gap="lg">
        {/* Left Column: Theme Studio + Journal Storage */}
        <Grid.Col span={{ base: 12, lg: 7 }}>
          <Stack gap="lg">
            {/* Theme Studio Card */}
            <Card className="gv-card" padding="lg" radius="md">
              <Group justify="space-between" mb="md" wrap="wrap" gap="sm">
                <Group gap="xs">
                  <Palette size={20} />
                  <div>
                    <Title order={4}>Theme Studio</Title>
                    <Text size="xs" c="dimmed">
                      Curated semantic themes — zero WinForms color clutter
                    </Text>
                  </div>
                </Group>
                <SegmentedControl
                  size="xs"
                  value={colorScheme}
                  onChange={(v) => onChangeColorScheme(v as "light" | "dark")}
                  data={[
                    { label: "Dark", value: "dark" },
                    { label: "Light", value: "light" },
                  ]}
                />
              </Group>

              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm" mb="lg">
                {HORIZON_THEMES.map((preset) => {
                  const active = preset.id === themeId;
                  return (
                    <Box
                      key={preset.id}
                      p="sm"
                      onClick={() => onChangeTheme(preset.id)}
                      style={{
                        borderRadius: 10,
                        cursor: "pointer",
                        border: active
                          ? "2px solid var(--gv-brand)"
                          : "1px solid var(--gv-border)",
                        background: active ? "var(--gv-sidebar-active)" : "transparent",
                        transition: "border-color 140ms ease, background-color 140ms ease",
                      }}
                    >
                      <Group justify="space-between" mb={6}>
                        <Text fw={600} size="sm">
                          {preset.name}
                        </Text>
                        {active && (
                          <Badge size="xs" color="brand" leftSection={<Check size={10} />}>
                            Active
                          </Badge>
                        )}
                      </Group>
                      <Text size="xs" c="dimmed" mb="xs" lineClamp={2}>
                        {preset.tagline}
                      </Text>
                      <Group gap={6}>
                        {preset.swatches.map((hex, i) => (
                          <Box
                            key={`${preset.id}-sw-${i}`}
                            w={24}
                            h={12}
                            style={{
                              borderRadius: 4,
                              backgroundColor: hex,
                              border: "1px solid rgba(255,255,255,0.2)",
                            }}
                          />
                        ))}
                      </Group>
                    </Box>
                  );
                })}
              </SimpleGrid>

              <Divider mb="md" />

              {/* Real UI Scaling */}
              <Group justify="space-between" mb={6}>
                <div>
                  <Text size="sm" fw={600}>
                    UI Scale
                  </Text>
                  <Text size="xs" c="dimmed">
                    Smooth vector scaling for 1080p, 1440p & 4K monitors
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
            <Card className="gv-card" padding="lg" radius="md">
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
            <Card className="gv-card" padding="lg" radius="md">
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
                          borderRadius: 8,
                          cursor: "pointer",
                          border: isActive
                            ? "1.5px solid var(--gv-brand)"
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
            <Card className="gv-card" padding="lg" radius="md">
              <Group gap="sm" mb="sm">
                <img src="/logo-icon.png" alt="gOOvER.dev" width={36} height={36} style={{ borderRadius: 8 }} />
                <div>
                  <Title order={4}>EDHorizon</Title>
                  <Text size="xs" c="dimmed">
                    v0.1.0 · Built by gOOvER · Apache-2.0 License
                  </Text>
                </div>
              </Group>
              <Text size="sm" c="dimmed" mb="md">
                Modern, clarity-first Elite Dangerous desktop companion powered by Tauri v2, Rust,
                SQLite (WAL), and Mantine UI.
              </Text>
              <Group gap="xs" wrap="wrap">
                <Button
                  size="xs"
                  variant="light"
                  rightSection={<ExternalLink size={13} />}
                  onClick={() => openExternalUrl("https://github.com/gOOvER")}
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
