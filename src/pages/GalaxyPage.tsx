import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  CopyButton,
  Group,
  NumberInput,
  ScrollArea,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
  Textarea,
  TextInput,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  Bookmark,
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Globe,
  Map as MapIcon,
  Plus,
  RefreshCw,
  Route,
  Sparkles,
  Trash2,
} from "lucide-react";
import { GalaxyMap3D } from "../components/GalaxyMap3D";
import {
  addBookmark,
  addCaptainsLog,
  convertScreenshotToPng,
  deleteBookmark,
  deleteCaptainsLog,
  deleteExpedition,
  getGalaxyOverview,
  isTauriRuntime,
  saveExpedition,
} from "../lib/tauri";
import {
  formatCredits,
  formatTimestamp,
  type CommanderRecord,
  type GalaxyOverview,
} from "../types";

interface GalaxyPageProps {
  commander: CommanderRecord | null;
  refreshToken: number;
  onRescan: (fullReset: boolean) => void;
  rescanning: boolean;
}

const EMPTY_GALAXY: GalaxyOverview = {
  visitedSystems: [],
  bookmarks: [],
  captainsLog: [],
  expeditions: [],
  rareAlerts: [],
  screenshotDir: "",
  screenshots: [],
};

export function GalaxyPage({
  commander,
  refreshToken,
  onRescan,
  rescanning,
}: GalaxyPageProps) {
  const [data, setData] = useState<GalaxyOverview>(EMPTY_GALAXY);
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);

  // Bookmark form
  const [bmSystem, setBmSystem] = useState("");
  const [bmBody, setBmBody] = useState("");
  const [bmLat, setBmLat] = useState<string | number>("");
  const [bmLon, setBmLon] = useState<string | number>("");
  const [bmCategory, setBmCategory] = useState("Exploration");
  const [bmNotes, setBmNotes] = useState("");

  // Captain's Log form
  const [logTitle, setLogTitle] = useState("");
  const [logSystem, setLogSystem] = useState("");
  const [logTags, setLogTags] = useState("");
  const [logEntry, setLogEntry] = useState("");

  // Expedition form
  const [expName, setExpName] = useState("");
  const [expDesc, setExpDesc] = useState("");
  const [expWaypointsRaw, setExpWaypointsRaw] = useState("");

  const [convertingFile, setConvertingFile] = useState<string | null>(null);

  useEffect(() => {
    if (commander?.lastSystem) {
      setBmSystem((p) => p || commander.lastSystem);
      setLogSystem((p) => p || commander.lastSystem);
    }
  }, [commander?.lastSystem]);

  const loadGalaxy = useCallback(async () => {
    if (!isTauriRuntime()) return;
    try {
      const ov = await getGalaxyOverview(commander?.id ?? null);
      setData(ov);
    } catch (err) {
      notifications.show({
        color: "red",
        title: "Failed to load galaxy data",
        message: String(err),
      });
    }
  }, [commander?.id]);

  useEffect(() => {
    loadGalaxy();
  }, [loadGalaxy, refreshToken]);

  // Draw crisp 2D Galactic X/Z projection map
  useEffect(() => {
    const canvas = canvas2dRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#060b14";
    ctx.fillRect(0, 0, w, h);

    // Galactic bounds (X: -45k..45k, Z: -10k..70k)
    const toX = (gx: number) => ((gx + 45000) / 90000) * w;
    const toY = (gz: number) => h - ((gz + 10000) / 80000) * h;

    // Grid lines every 10k LY
    ctx.strokeStyle = "rgba(56, 189, 248, 0.10)";
    ctx.lineWidth = 1;
    for (let x = -40000; x <= 40000; x += 10000) {
      ctx.beginPath();
      ctx.moveTo(toX(x), 0);
      ctx.lineTo(toX(x), h);
      ctx.stroke();
    }
    for (let z = 0; z <= 60000; z += 10000) {
      ctx.beginPath();
      ctx.moveTo(0, toY(z));
      ctx.lineTo(w, toY(z));
      ctx.stroke();
    }

    // Travel path
    if (data.visitedSystems.length > 1) {
      ctx.strokeStyle = "rgba(14, 165, 233, 0.65)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      data.visitedSystems.forEach((s, i) => {
        const px = toX(s.x);
        const py = toY(s.z);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // Visited dots
    ctx.fillStyle = "#38bdf8";
    for (const s of data.visitedSystems) {
      ctx.beginPath();
      ctx.arc(toX(s.x), toY(s.z), 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Landmarks
    const landmarks = [
      { name: "Sol", x: 0, z: 0, color: "#38bdf8" },
      { name: "Sagittarius A*", x: 25.2, z: 25900, color: "#f59e0b" },
      { name: "Colonia", x: -9530.5, z: 19808.1, color: "#10b981" },
      { name: "Beagle Point", x: -1111.6, z: 65269.8, color: "#a855f7" },
    ];
    ctx.font = "11px monospace";
    for (const lm of landmarks) {
      const lx = toX(lm.x);
      const ly = toY(lm.z);
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(lm.name, lx + 8, ly + 4);
    }
  }, [data.visitedSystems]);

  const handleAddBookmark = async () => {
    if (!commander || !bmSystem.trim()) return;
    try {
      await addBookmark({
        commanderId: commander.id,
        starSystem: bmSystem.trim(),
        bodyName: bmBody.trim(),
        latitude: bmLat === "" ? null : Number(bmLat),
        longitude: bmLon === "" ? null : Number(bmLon),
        category: bmCategory,
        notes: bmNotes.trim(),
      });
      setBmBody("");
      setBmLat("");
      setBmLon("");
      setBmNotes("");
      await loadGalaxy();
      notifications.show({ color: "green", title: "Bookmark Saved", message: bmSystem.trim() });
    } catch (err) {
      notifications.show({ color: "red", title: "Bookmark Error", message: String(err) });
    }
  };

  const handleAddLog = async () => {
    if (!commander || !logTitle.trim() || !logEntry.trim()) return;
    try {
      await addCaptainsLog({
        commanderId: commander.id,
        starSystem: logSystem.trim(),
        bodyName: "",
        title: logTitle.trim(),
        entry: logEntry.trim(),
        tags: logTags.trim(),
      });
      setLogTitle("");
      setLogEntry("");
      setLogTags("");
      await loadGalaxy();
      notifications.show({ color: "green", title: "Captain's Log Saved", message: logTitle.trim() });
    } catch (err) {
      notifications.show({ color: "red", title: "Log Error", message: String(err) });
    }
  };

  const handleCreateExpedition = async () => {
    if (!commander || !expName.trim()) return;
    const waypoints = expWaypointsRaw
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (waypoints.length === 0) {
      notifications.show({
        color: "yellow",
        title: "No Waypoints",
        message: "Enter at least one star system (one per line or comma-separated).",
      });
      return;
    }
    try {
      await saveExpedition({
        id: null,
        commanderId: commander.id,
        name: expName.trim(),
        description: expDesc.trim(),
        waypoints,
        currentIndex: 0,
      });
      setExpName("");
      setExpDesc("");
      setExpWaypointsRaw("");
      await loadGalaxy();
      notifications.show({ color: "green", title: "Expedition Created", message: `${waypoints.length} waypoints saved` });
    } catch (err) {
      notifications.show({ color: "red", title: "Expedition Error", message: String(err) });
    }
  };

  const handleStepExpedition = async (exp: GalaxyOverview["expeditions"][number], delta: number) => {
    if (!commander) return;
    const nextIdx = Math.max(0, Math.min(exp.waypoints.length - 1, exp.currentIndex + delta));
    try {
      await saveExpedition({
        id: exp.id,
        commanderId: commander.id,
        name: exp.name,
        description: exp.description,
        waypoints: exp.waypoints,
        currentIndex: nextIdx,
      });
      await loadGalaxy();
    } catch (err) {
      notifications.show({ color: "red", title: "Update Failed", message: String(err) });
    }
  };

  const handleConvertScreenshot = async (filename: string) => {
    setConvertingFile(filename);
    try {
      const outPath = await convertScreenshotToPng(filename, commander?.lastSystem ?? null);
      await loadGalaxy();
      notifications.show({
        color: "green",
        title: "Converted to PNG",
        message: outPath,
      });
    } catch (err) {
      notifications.show({ color: "red", title: "Conversion Failed", message: String(err) });
    } finally {
      setConvertingFile(null);
    }
  };

  const bmpCount = useMemo(
    () => data.screenshots.filter((s) => s.ext === "bmp").length,
    [data.screenshots]
  );

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Title order={2}>Galaxy, Expeditions &amp; Captain&apos;s Log</Title>
          <Text size="sm" c="dimmed">
            Hardware-accelerated 3D/2D star maps, custom expeditions, personal diary, bookmarks, rare discoveries &amp; screenshot converter.
          </Text>
        </div>
        <Group gap="xs">
          <Button
            size="xs"
            variant="light"
            leftSection={<RefreshCw size={14} />}
            loading={rescanning}
            onClick={() => onRescan(false)}
          >
            Sync Journals
          </Button>
        </Group>
      </Group>

      <Tabs defaultValue="map3d" variant="outline" radius="md">
        <Tabs.List mb="md">
          <Tabs.Tab value="map3d" leftSection={<Globe size={15} />}>
            3D Galaxy Map
          </Tabs.Tab>
          <Tabs.Tab value="map2d" leftSection={<MapIcon size={15} />}>
            2D Sector Map
          </Tabs.Tab>
          <Tabs.Tab value="expeditions" leftSection={<Route size={15} />}>
            Expeditions ({data.expeditions.length})
          </Tabs.Tab>
          <Tabs.Tab value="log-bookmarks" leftSection={<BookOpen size={15} />}>
            Captain&apos;s Log &amp; Bookmarks
          </Tabs.Tab>
          <Tabs.Tab value="rare-shots" leftSection={<Sparkles size={15} />}>
            Rare Finds ({data.rareAlerts.length}) &amp; Screenshots
          </Tabs.Tab>
        </Tabs.List>

        {/* TAB 1: 3D GALAXY MAP */}
        <Tabs.Panel value="map3d">
          <Card className="gv-card" padding="md" radius="md">
            <GalaxyMap3D
              systems={data.visitedSystems}
              bookmarks={data.bookmarks}
              currentSystem={commander?.lastSystem}
            />
          </Card>
        </Tabs.Panel>

        {/* TAB 2: 2D SECTOR MAP */}
        <Tabs.Panel value="map2d">
          <Card className="gv-card" padding="md" radius="md">
            <Group justify="space-between" mb="xs">
              <Title order={5}>Top-Down Galactic X/Z Projection</Title>
              <Badge variant="light">{data.visitedSystems.length} Systems Plotted</Badge>
            </Group>
            <Box style={{ width: "100%", overflowX: "auto" }}>
              <canvas
                ref={canvas2dRef}
                width={960}
                height={520}
                style={{
                  width: "100%",
                  height: "auto",
                  borderRadius: 10,
                  border: "1px solid var(--gv-border)",
                }}
              />
            </Box>
          </Card>
        </Tabs.Panel>

        {/* TAB 3: EXPEDITIONS */}
        <Tabs.Panel value="expeditions">
          <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
            <Card className="gv-card" padding="lg" radius="md">
              <Stack gap="sm">
                <Title order={4}>New Expedition Route</Title>
                <TextInput
                  label="Expedition Name"
                  placeholder="e.g. Colonia Highway"
                  value={expName}
                  onChange={(e) => setExpName(e.currentTarget.value)}
                />
                <TextInput
                  label="Description"
                  placeholder="Optional goal or ship notes"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.currentTarget.value)}
                />
                <Textarea
                  label="Waypoints (one star system per line or comma-separated)"
                  placeholder={"Sol\nJackson's Lighthouse\nColonia\nSagittarius A*"}
                  minRows={5}
                  value={expWaypointsRaw}
                  onChange={(e) => setExpWaypointsRaw(e.currentTarget.value)}
                />
                <Group justify="flex-end">
                  <Button
                    leftSection={<Plus size={15} />}
                    disabled={!commander}
                    onClick={handleCreateExpedition}
                  >
                    Save Expedition
                  </Button>
                </Group>
              </Stack>
            </Card>

            <Stack gap="md">
              {data.expeditions.length === 0 ? (
                <Card className="gv-card" padding="xl" radius="md">
                  <Text size="sm" c="dimmed" ta="center">
                    No expeditions created yet. Add a waypoint list on the left to track your next journey.
                  </Text>
                </Card>
              ) : (
                data.expeditions.map((exp) => {
                  const activeWp = exp.waypoints[exp.currentIndex] ?? "—";
                  return (
                    <Card key={exp.id} className="gv-card" padding="md" radius="md">
                      <Group justify="space-between" mb={4}>
                        <div>
                          <Title order={5}>{exp.name}</Title>
                          {exp.description && (
                            <Text size="xs" c="dimmed">
                              {exp.description}
                            </Text>
                          )}
                        </div>
                        <Group gap={6}>
                          <Badge size="xs" variant="light">
                            Waypoint {exp.currentIndex + 1} / {exp.waypoints.length}
                          </Badge>
                          <ActionIcon
                            size="sm"
                            variant="subtle"
                            color="red"
                            onClick={async () => {
                              await deleteExpedition(exp.id);
                              await loadGalaxy();
                            }}
                          >
                            <Trash2 size={14} />
                          </ActionIcon>
                        </Group>
                      </Group>

                      <Group justify="space-between" mt="sm" p="xs" style={{ borderRadius: 8, background: "rgba(255,255,255,0.03)" }}>
                        <Group gap="xs">
                          <ActionIcon
                            size="sm"
                            variant="light"
                            disabled={exp.currentIndex <= 0}
                            onClick={() => handleStepExpedition(exp, -1)}
                          >
                            <ChevronLeft size={14} />
                          </ActionIcon>
                          <Text fw={700} className="gv-mono">
                            {activeWp}
                          </Text>
                          <ActionIcon
                            size="sm"
                            variant="light"
                            disabled={exp.currentIndex >= exp.waypoints.length - 1}
                            onClick={() => handleStepExpedition(exp, 1)}
                          >
                            <ChevronRight size={14} />
                          </ActionIcon>
                        </Group>

                        <CopyButton value={activeWp}>
                          {({ copied, copy }) => (
                            <Button
                              size="xs"
                              variant="light"
                              color={copied ? "green" : "brand"}
                              leftSection={copied ? <Check size={13} /> : <Copy size={13} />}
                              onClick={copy}
                            >
                              {copied ? "Copied" : "Copy System"}
                            </Button>
                          )}
                        </CopyButton>
                      </Group>
                    </Card>
                  );
                })
              )}
            </Stack>
          </SimpleGrid>
        </Tabs.Panel>

        {/* TAB 4: CAPTAIN'S LOG & BOOKMARKS */}
        <Tabs.Panel value="log-bookmarks">
          <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
            {/* Captain's Log */}
            <Stack gap="md">
              <Card className="gv-card" padding="lg" radius="md">
                <Stack gap="xs">
                  <Group gap="xs">
                    <BookOpen size={16} />
                    <Title order={4}>New Captain&apos;s Log Entry</Title>
                  </Group>
                  <TextInput
                    label="Title"
                    placeholder="e.g. First Earth-Like World Discovery"
                    value={logTitle}
                    onChange={(e) => setLogTitle(e.currentTarget.value)}
                  />
                  <SimpleGrid cols={2} spacing="xs">
                    <TextInput
                      label="Star System"
                      value={logSystem}
                      onChange={(e) => setLogSystem(e.currentTarget.value)}
                    />
                    <TextInput
                      label="Tags"
                      placeholder="exploration, elw"
                      value={logTags}
                      onChange={(e) => setLogTags(e.currentTarget.value)}
                    />
                  </SimpleGrid>
                  <Textarea
                    label="Journal Note"
                    minRows={3}
                    value={logEntry}
                    onChange={(e) => setLogEntry(e.currentTarget.value)}
                  />
                  <Group justify="flex-end">
                    <Button size="xs" disabled={!commander} onClick={handleAddLog}>
                      Add Entry
                    </Button>
                  </Group>
                </Stack>
              </Card>

              <Stack gap="xs">
                {data.captainsLog.map((l) => (
                  <Card key={l.id} className="gv-card" padding="sm" radius="md">
                    <Group justify="space-between" mb={2}>
                      <Text fw={600} size="sm">
                        {l.title}
                      </Text>
                      <ActionIcon
                        size="xs"
                        variant="subtle"
                        color="red"
                        onClick={async () => {
                          await deleteCaptainsLog(l.id);
                          await loadGalaxy();
                        }}
                      >
                        <Trash2 size={13} />
                      </ActionIcon>
                    </Group>
                    <Text size="xs" c="dimmed" className="gv-mono" mb={4}>
                      {l.starSystem || "Deep Space"} • {formatTimestamp(l.createdAt)}
                    </Text>
                    <Text size="sm">{l.entry}</Text>
                  </Card>
                ))}
              </Stack>
            </Stack>

            {/* Bookmarks */}
            <Stack gap="md">
              <Card className="gv-card" padding="lg" radius="md">
                <Stack gap="xs">
                  <Group gap="xs">
                    <Bookmark size={16} />
                    <Title order={4}>New System / Surface Bookmark</Title>
                  </Group>
                  <SimpleGrid cols={2} spacing="xs">
                    <TextInput
                      label="Star System"
                      value={bmSystem}
                      onChange={(e) => setBmSystem(e.currentTarget.value)}
                    />
                    <Select
                      label="Category"
                      data={["Exploration", "Mining", "Engineering", "Surface POI", "Landmark", "General"]}
                      value={bmCategory}
                      onChange={(v) => setBmCategory(v || "General")}
                    />
                  </SimpleGrid>
                  <SimpleGrid cols={3} spacing="xs">
                    <TextInput
                      label="Body (optional)"
                      placeholder="A 2 a"
                      value={bmBody}
                      onChange={(e) => setBmBody(e.currentTarget.value)}
                    />
                    <NumberInput
                      label="Lat (°)"
                      min={-90}
                      max={90}
                      decimalScale={4}
                      value={bmLat}
                      onChange={setBmLat}
                    />
                    <NumberInput
                      label="Lon (°)"
                      min={-180}
                      max={180}
                      decimalScale={4}
                      value={bmLon}
                      onChange={setBmLon}
                    />
                  </SimpleGrid>
                  <TextInput
                    label="Notes"
                    placeholder="Guardian ruins, tritium hotspot, high-G vista..."
                    value={bmNotes}
                    onChange={(e) => setBmNotes(e.currentTarget.value)}
                  />
                  <Group justify="flex-end">
                    <Button size="xs" disabled={!commander} onClick={handleAddBookmark}>
                      Save Bookmark
                    </Button>
                  </Group>
                </Stack>
              </Card>

              <Stack gap="xs">
                {data.bookmarks.map((bm) => (
                  <Card key={bm.id} className="gv-card" padding="sm" radius="md">
                    <Group justify="space-between">
                      <Group gap="xs">
                        <Text fw={600} size="sm" className="gv-mono">
                          {bm.starSystem}
                          {bm.bodyName ? ` • ${bm.bodyName}` : ""}
                        </Text>
                        <Badge size="xs" variant="light">
                          {bm.category}
                        </Badge>
                      </Group>
                      <Group gap={4}>
                        <CopyButton value={bm.starSystem}>
                          {({ copied, copy }) => (
                            <ActionIcon size="xs" variant="subtle" onClick={copy}>
                              {copied ? <Check size={12} /> : <Copy size={12} />}
                            </ActionIcon>
                          )}
                        </CopyButton>
                        <ActionIcon
                          size="xs"
                          variant="subtle"
                          color="red"
                          onClick={async () => {
                            await deleteBookmark(bm.id);
                            await loadGalaxy();
                          }}
                        >
                          <Trash2 size={13} />
                        </ActionIcon>
                      </Group>
                    </Group>
                    {bm.latitude != null && bm.longitude != null && (
                      <Text size="xs" c="teal" className="gv-mono">
                        Surface: {bm.latitude.toFixed(4)}°, {bm.longitude.toFixed(4)}°
                      </Text>
                    )}
                    {bm.notes && (
                      <Text size="xs" c="dimmed" mt={2}>
                        {bm.notes}
                      </Text>
                    )}
                  </Card>
                ))}
              </Stack>
            </Stack>
          </SimpleGrid>
        </Tabs.Panel>

        {/* TAB 5: RARE FINDS & SCREENSHOTS */}
        <Tabs.Panel value="rare-shots">
          <Stack gap="md">
            <Card className="gv-card" padding="md" radius="md">
              <Group justify="space-between" mb="sm">
                <Group gap="xs">
                  <Sparkles size={16} />
                  <Title order={4}>Notable &amp; Rare Body Discoveries</Title>
                </Group>
                <Badge color="yellow" variant="light">
                  {data.rareAlerts.length} Highlights
                </Badge>
              </Group>

              {data.rareAlerts.length === 0 ? (
                <Text size="sm" c="dimmed" ta="center" py="md">
                  No rare discoveries indexed yet (Earth-Like Worlds, Ammonia Worlds, 4+ Bio Signals, Close-Orbit Landables).
                </Text>
              ) : (
                <ScrollArea.Autosize mah={320}>
                  <Table striped highlightOnHover withTableBorder>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>Body</Table.Th>
                        <Table.Th>Highlight</Table.Th>
                        <Table.Th>Est. Value</Table.Th>
                        <Table.Th>Scanned</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {data.rareAlerts.map((a, idx) => (
                        <Table.Tr key={`${a.bodyName}-${idx}`}>
                          <Table.Td fw={600} className="gv-mono">
                            {a.bodyName}
                          </Table.Td>
                          <Table.Td>
                            <Badge size="xs" color="teal" variant="light">
                              {a.reason}
                            </Badge>
                          </Table.Td>
                          <Table.Td className="gv-mono">{formatCredits(a.estimatedValue)}</Table.Td>
                          <Table.Td className="gv-mono">{formatTimestamp(a.scannedAt)}</Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </ScrollArea.Autosize>
              )}
            </Card>

            <Card className="gv-card" padding="md" radius="md">
              <Group justify="space-between" mb="sm" wrap="wrap">
                <div>
                  <Group gap="xs">
                    <Camera size={16} />
                    <Title order={4}>Screenshot Manager (BMP → PNG)</Title>
                    {bmpCount > 0 && (
                      <Badge color="orange" variant="light">
                        {bmpCount} BMP to convert
                      </Badge>
                    )}
                  </Group>
                  <Text size="xs" c="dimmed" className="gv-mono">
                    {data.screenshotDir}
                  </Text>
                </div>
                <Button size="xs" variant="light" onClick={loadGalaxy}>
                  Refresh Folder
                </Button>
              </Group>

              {data.screenshots.length === 0 ? (
                <Text size="sm" c="dimmed" ta="center" py="md">
                  No Elite Dangerous screenshots found in your Pictures folder.
                </Text>
              ) : (
                <ScrollArea.Autosize mah={300}>
                  <Table striped highlightOnHover withTableBorder>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>Filename</Table.Th>
                        <Table.Th>Format</Table.Th>
                        <Table.Th>Size</Table.Th>
                        <Table.Th>Action</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {data.screenshots.map((s) => (
                        <Table.Tr key={s.path}>
                          <Table.Td className="gv-mono">{s.filename}</Table.Td>
                          <Table.Td>
                            <Badge size="xs" color={s.ext === "bmp" ? "orange" : "green"} variant="light">
                              {s.ext.toUpperCase()}
                            </Badge>
                          </Table.Td>
                          <Table.Td className="gv-mono">
                            {(s.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                          </Table.Td>
                          <Table.Td>
                            {s.ext === "bmp" ? (
                              <Button
                                size="xs"
                                variant="light"
                                loading={convertingFile === s.filename}
                                onClick={() => handleConvertScreenshot(s.filename)}
                              >
                                Convert to PNG
                              </Button>
                            ) : (
                              <Text size="xs" c="dimmed">
                                Ready
                              </Text>
                            )}
                          </Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </ScrollArea.Autosize>
              )}
            </Card>
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
