import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Code,
  CopyButton,
  Group,
  NumberInput,
  ScrollArea,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Table,
  Tabs,
  Text,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  Check,
  Compass,
  Copy,
  ExternalLink,
  MessageSquare,
  Navigation,
  Newspaper,
  Radar,
  RefreshCw,
  Scale,
  TrendingUp,
} from "lucide-react";
import {
  checkUpdates,
  getBgsOverview,
  getDiscordRpcStatus,
  getEddataNews,
  getEddataTradeLoops,
  isTauriRuntime,
  openExternalUrl,
  scoutActiveRoute,
  setDiscordRpc,
} from "../lib/tauri";
import {
  formatCredits,
  type BgsOverview,
  type CommanderRecord,
  type DiscordRpcStatus,
  type GalnetArticle,
  type LiveStatus,
  type RouteScoutHop,
  type TradeLoopItem,
  type UpdateCheckResult,
} from "../types";

interface IntelPageProps {
  commander: CommanderRecord | null;
  liveStatus: LiveStatus;
  refreshToken: number;
  autoCopyNextHop: boolean;
  onChangeAutoCopyNextHop: (v: boolean) => void;
}

const GENUS_COLONY_METERS: Record<string, number> = {
  Aleoida: 150,
  Bacterium: 500,
  Cactoida: 300,
  Clypeus: 150,
  Concha: 150,
  Electricae: 1000,
  Fonticulua: 500,
  Frutexa: 150,
  Fumerola: 100,
  Fungoida: 300,
  Osseus: 800,
  Recepta: 150,
  Stratum: 500,
  Tubus: 800,
  Tussock: 200,
};

function calcSurfaceNav(lat1: number, lon1: number, lat2: number, lon2: number, radiusKm: number) {
  const r = (radiusKm > 10 ? radiusKm : 1500) * 1000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const p1 = toRad(lat1);
  const p2 = toRad(lat2);
  const dp = toRad(lat2 - lat1);
  const dl = toRad(lon2 - lon1);
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  const distM = r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  const bearing = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return { distM, bearing };
}

export function IntelPage({
  commander,
  liveStatus,
  refreshToken,
  autoCopyNextHop,
  onChangeAutoCopyNextHop,
}: IntelPageProps) {
  // Route Scout
  const [scoutHops, setScoutHops] = useState<RouteScoutHop[]>([]);
  const [scouting, setScouting] = useState(false);

  // BGS Tally
  const [bgs, setBgs] = useState<BgsOverview | null>(null);
  const [loadingBgs, setLoadingBgs] = useState(false);

  // Surface Compass & Bio Spacing
  const [targetLat, setTargetLat] = useState<number>(0);
  const [targetLon, setTargetLon] = useState<number>(0);
  const [bodyRadiusKm, setBodyRadiusKm] = useState<number>(1500);
  const [selectedGenus, setSelectedGenus] = useState<string>("Stratum");

  // EDData API (GalNet & Trade Loops)
  const [news, setNews] = useState<GalnetArticle[]>([]);
  const [tradeLoops, setTradeLoops] = useState<TradeLoopItem[]>([]);
  const [loadingEddata, setLoadingEddata] = useState(false);

  // Discord RPC & Updates
  const [rpc, setRpc] = useState<DiscordRpcStatus>({
    enabled: false,
    connected: false,
    lastStatus: "Disabled",
  });
  const [rpcBusy, setRpcBusy] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const loadBgsAndRpc = useCallback(async () => {
    if (!isTauriRuntime()) return;
    setLoadingBgs(true);
    try {
      const [b, r] = await Promise.all([
        getBgsOverview(commander?.id ?? null, null),
        getDiscordRpcStatus(),
      ]);
      setBgs(b);
      setRpc(r);
    } catch {
      // ignore initial errors
    } finally {
      setLoadingBgs(false);
    }
  }, [commander?.id]);

  useEffect(() => {
    loadBgsAndRpc();
  }, [loadBgsAndRpc, refreshToken]);

  const handleScoutRoute = async () => {
    if (!isTauriRuntime()) return;
    setScouting(true);
    try {
      const res = await scoutActiveRoute();
      setScoutHops(res);
      const unexplored = res.filter((h) => !h.knownOnEdsm).length;
      notifications.show({
        color: unexplored > 0 ? "teal" : "blue",
        title: "Route Scout Complete",
        message: `${res.length} hop(s) checked — ${unexplored} unexplored candidate(s) found.`,
      });
    } catch (err) {
      notifications.show({ color: "red", title: "Route Scout Failed", message: String(err) });
    } finally {
      setScouting(false);
    }
  };

  const handleLoadEddata = async () => {
    if (!isTauriRuntime()) return;
    setLoadingEddata(true);
    try {
      const [nRes, tRes] = await Promise.allSettled([
        getEddataNews(),
        getEddataTradeLoops(commander?.lastSystem ?? null),
      ]);
      if (nRes.status === "fulfilled") setNews(nRes.value);
      if (tRes.status === "fulfilled") setTradeLoops(tRes.value);
      notifications.show({
        color: "teal",
        title: "EDData Synced",
        message: "Fetched live GalNet news & trade loops from api.eddata.app.",
      });
    } catch (err) {
      notifications.show({ color: "red", title: "EDData Error", message: String(err) });
    } finally {
      setLoadingEddata(false);
    }
  };

  const handleToggleDiscordRpc = async (enabled: boolean) => {
    if (!isTauriRuntime()) return;
    setRpcBusy(true);
    try {
      const st = await setDiscordRpc(enabled, commander?.id ?? null);
      setRpc(st);
      notifications.show({
        color: st.connected ? "teal" : enabled ? "yellow" : "gray",
        title: "Discord Rich Presence",
        message: st.lastStatus,
      });
    } catch (err) {
      notifications.show({ color: "red", title: "Discord RPC Error", message: String(err) });
    } finally {
      setRpcBusy(false);
    }
  };

  const handleCheckUpdates = async () => {
    if (!isTauriRuntime()) return;
    setCheckingUpdate(true);
    try {
      const res = await checkUpdates();
      setUpdateInfo(res);
      notifications.show({
        color: res.updateAvailable ? "orange" : "teal",
        title: res.updateAvailable ? `Update v${res.latestVersion} Available` : "Up to Date",
        message: `Installed: v${res.currentVersion}`,
      });
    } catch (err) {
      notifications.show({ color: "red", title: "Update Check Failed", message: String(err) });
    } finally {
      setCheckingUpdate(false);
    }
  };

  const surfaceNav = useMemo(() => {
    if (liveStatus.latitude == null || liveStatus.longitude == null) return null;
    return calcSurfaceNav(
      liveStatus.latitude,
      liveStatus.longitude,
      targetLat,
      targetLon,
      bodyRadiusKm
    );
  }, [liveStatus.latitude, liveStatus.longitude, targetLat, targetLon, bodyRadiusKm]);

  const requiredBioMeters = GENUS_COLONY_METERS[selectedGenus] ?? 500;

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>Intel, Route Scout, BGS &amp; EDData</Title>
        <Text size="sm" c="dimmed">
          Unexplored route scouting, daily BGS tick tally, surface compass &amp; exobiology sample spacing, live EDData API &amp; Discord Rich Presence.
        </Text>
      </div>

      <Tabs defaultValue="scout" variant="outline" radius="md">
        <Tabs.List mb="md">
          <Tabs.Tab value="scout" leftSection={<Radar size={15} />}>
            Route Scout
          </Tabs.Tab>
          <Tabs.Tab value="bgs" leftSection={<Scale size={15} />}>
            BGS Tick Tally
          </Tabs.Tab>
          <Tabs.Tab value="surface" leftSection={<Compass size={15} />}>
            Surface &amp; Bio Spacing
          </Tabs.Tab>
          <Tabs.Tab value="eddata" leftSection={<Newspaper size={15} />}>
            EDData &amp; GalNet
          </Tabs.Tab>
          <Tabs.Tab value="discord" leftSection={<MessageSquare size={15} />}>
            Discord RPC &amp; Updates
          </Tabs.Tab>
        </Tabs.List>

        {/* TAB 1: ROUTE SCOUT */}
        <Tabs.Panel value="scout">
          <Card className="gv-card" padding="lg" radius="md">
            <Group justify="space-between" mb="md" wrap="wrap">
              <div>
                <Title order={4}>Live NavRoute Scout (EDSM First-Discovery Check)</Title>
                <Text size="xs" c="dimmed">
                  Scans up to 25 upcoming jumps in your plotted <code>NavRoute.json</code> to flag uncharted systems before you jump.
                </Text>
              </div>
              <Group gap="sm">
                <Switch
                  size="xs"
                  label="Auto-copy next system on jump"
                  checked={autoCopyNextHop}
                  onChange={(e) => onChangeAutoCopyNextHop(e.currentTarget.checked)}
                />
                <Button
                  size="xs"
                  leftSection={<Radar size={14} />}
                  loading={scouting}
                  onClick={handleScoutRoute}
                >
                  Scout Active Route
                </Button>
              </Group>
            </Group>

            {scoutHops.length === 0 ? (
              <Text size="sm" c="dimmed" ta="center" py="lg">
                Plot a route in Elite Dangerous and click <strong>Scout Active Route</strong> to inspect upcoming stars.
              </Text>
            ) : (
              <ScrollArea.Autosize mah={440}>
                <Table striped highlightOnHover withTableBorder>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>#</Table.Th>
                      <Table.Th>System</Table.Th>
                      <Table.Th>Star</Table.Th>
                      <Table.Th>EDSM Status</Table.Th>
                      <Table.Th>Intel</Table.Th>
                      <Table.Th>Copy</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {scoutHops.map((h) => (
                      <Table.Tr key={`${h.starSystem}-${h.index}`}>
                        <Table.Td className="gv-mono">{h.index}</Table.Td>
                        <Table.Td fw={600} className="gv-mono">{h.starSystem}</Table.Td>
                        <Table.Td>
                          <Badge size="xs" color={h.scoopable ? "teal" : "orange"} variant="light">
                            {h.starClass || "?"} {h.scoopable ? "• Scoop" : ""}
                          </Badge>
                        </Table.Td>
                        <Table.Td>
                          <Badge size="xs" color={h.knownOnEdsm ? "gray" : "green"} variant="light">
                            {h.knownOnEdsm ? "Known" : "UNEXPLORED"}
                          </Badge>
                        </Table.Td>
                        <Table.Td>{h.note}</Table.Td>
                        <Table.Td>
                          <CopyButton value={h.starSystem}>
                            {({ copied, copy }) => (
                              <ActionIcon size="xs" variant="subtle" onClick={copy}>
                                {copied ? <Check size={13} /> : <Copy size={13} />}
                              </ActionIcon>
                            )}
                          </CopyButton>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea.Autosize>
            )}
          </Card>
        </Tabs.Panel>

        {/* TAB 2: DAILY BGS TICK TALLY */}
        <Tabs.Panel value="bgs">
          <Stack gap="md">
            <Card className="gv-card" padding="md" radius="md">
              <Group justify="space-between" mb="sm" wrap="wrap">
                <div>
                  <Group gap="xs">
                    <Title order={4}>Daily BGS Tick Tally ({bgs?.tickDate || "Today"})</Title>
                    {bgs?.lastGalaxyTick && (
                      <Badge size="xs" variant="light" color="cyan" className="gv-mono">
                        Last Tick: {bgs.lastGalaxyTick}
                      </Badge>
                    )}
                  </Group>
                  <Text size="xs" c="dimmed">
                    Tracks Missions, Bounties, Combat Bonds, Trade Profit, Cartographics &amp; Colonisation per system and faction.
                  </Text>
                </div>
                <Group gap="xs">
                  <Button
                    size="xs"
                    variant="light"
                    leftSection={<RefreshCw size={14} />}
                    loading={loadingBgs}
                    onClick={loadBgsAndRpc}
                  >
                    Refresh
                  </Button>
                  {bgs?.discordReport && (
                    <CopyButton value={bgs.discordReport}>
                      {({ copied, copy }) => (
                        <Button
                          size="xs"
                          color={copied ? "green" : "brand"}
                          leftSection={copied ? <Check size={14} /> : <Copy size={14} />}
                          onClick={copy}
                        >
                          {copied ? "Copied!" : "Copy Discord Report"}
                        </Button>
                      )}
                    </CopyButton>
                  )}
                </Group>
              </Group>

              {!bgs || bgs.rows.length === 0 ? (
                <Text size="sm" c="dimmed" ta="center" py="lg">
                  No BGS activity logged for this tick date yet.
                </Text>
              ) : (
                <ScrollArea.Autosize mah={380}>
                  <Table striped highlightOnHover withTableBorder>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>System</Table.Th>
                        <Table.Th>Faction</Table.Th>
                        <Table.Th>Missions</Table.Th>
                        <Table.Th>Bounties</Table.Th>
                        <Table.Th>CBs</Table.Th>
                        <Table.Th>Trade</Table.Th>
                        <Table.Th>Carto</Table.Th>
                        <Table.Th>Colonisation</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {bgs.rows.map((r, i) => (
                        <Table.Tr key={`${r.starSystem}-${r.faction}-${i}`}>
                          <Table.Td fw={600} className="gv-mono">{r.starSystem}</Table.Td>
                          <Table.Td>{r.faction}</Table.Td>
                          <Table.Td className="gv-mono">{r.missions}</Table.Td>
                          <Table.Td className="gv-mono">{formatCredits(r.bounties)}</Table.Td>
                          <Table.Td className="gv-mono">{formatCredits(r.combatBonds)}</Table.Td>
                          <Table.Td className="gv-mono">{formatCredits(r.tradeProfit)}</Table.Td>
                          <Table.Td className="gv-mono">{formatCredits(r.cartographics)}</Table.Td>
                          <Table.Td className="gv-mono">{r.colonisationTons} t</Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </ScrollArea.Autosize>
              )}
            </Card>
          </Stack>
        </Tabs.Panel>

        {/* TAB 3: SURFACE COMPASS & EXOBIOLOGY SAMPLE SPACING */}
        <Tabs.Panel value="surface">
          <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
            <Card className="gv-card" padding="lg" radius="md">
              <Stack gap="sm">
                <Group justify="space-between">
                  <Group gap="xs">
                    <Navigation size={16} />
                    <Title order={4}>Surface Bearing &amp; Sample Distance</Title>
                  </Group>
                  {liveStatus.latitude != null && liveStatus.longitude != null && (
                    <Button
                      size="xs"
                      variant="light"
                      onClick={() => {
                        setTargetLat(liveStatus.latitude ?? 0);
                        setTargetLon(liveStatus.longitude ?? 0);
                      }}
                    >
                      Pin Current Pos (Sample #1)
                    </Button>
                  )}
                </Group>

                <Text size="xs" c="dimmed">
                  Live Position:{" "}
                  <strong className="gv-mono">
                    {liveStatus.latitude != null && liveStatus.longitude != null
                      ? `${liveStatus.latitude.toFixed(4)}°, ${liveStatus.longitude.toFixed(4)}° (Alt ${liveStatus.altitude ?? 0} m)`
                      : "Not near planetary surface"}
                  </strong>
                </Text>

                <SimpleGrid cols={3} spacing="xs">
                  <NumberInput
                    label="Target / Sample Lat"
                    min={-90}
                    max={90}
                    decimalScale={4}
                    value={targetLat}
                    onChange={(v) => setTargetLat(Number(v) || 0)}
                  />
                  <NumberInput
                    label="Target / Sample Lon"
                    min={-180}
                    max={180}
                    decimalScale={4}
                    value={targetLon}
                    onChange={(v) => setTargetLon(Number(v) || 0)}
                  />
                  <NumberInput
                    label="Body Radius (km)"
                    min={100}
                    max={30000}
                    value={bodyRadiusKm}
                    onChange={(v) => setBodyRadiusKm(Number(v) || 1500)}
                  />
                </SimpleGrid>

                <Select
                  label="Exobiology Genus (Minimum Clonal Colony Spacing)"
                  value={selectedGenus}
                  onChange={(v) => setSelectedGenus(v || "Stratum")}
                  data={Object.entries(GENUS_COLONY_METERS).map(([g, m]) => ({
                    value: g,
                    label: `${g} — ${m} m minimum`,
                  }))}
                />

                {surfaceNav ? (
                  <SimpleGrid cols={2} spacing="sm" mt="xs">
                    <Card withBorder padding="sm" radius="sm">
                      <Text size="xs" c="dimmed">Distance from Pin</Text>
                      <Text
                        size="xl"
                        fw={700}
                        className="gv-mono"
                        c={surfaceNav.distM >= requiredBioMeters ? "green" : "orange"}
                      >
                        {surfaceNav.distM >= 1000
                          ? `${(surfaceNav.distM / 1000).toFixed(2)} km`
                          : `${surfaceNav.distM.toFixed(0)} m`}
                      </Text>
                      <Badge
                        size="xs"
                        color={surfaceNav.distM >= requiredBioMeters ? "green" : "orange"}
                        variant="light"
                      >
                        {surfaceNav.distM >= requiredBioMeters
                          ? `READY (≥ ${requiredBioMeters} m)`
                          : `Need ${(requiredBioMeters - surfaceNav.distM).toFixed(0)} m more`}
                      </Badge>
                    </Card>
                    <Card withBorder padding="sm" radius="sm">
                      <Text size="xs" c="dimmed">Compass Bearing</Text>
                      <Text size="xl" fw={700} className="gv-mono">
                        {surfaceNav.bearing.toFixed(0)}°
                      </Text>
                      <Text size="xs" c="dimmed">Fly heading to target</Text>
                    </Card>
                  </SimpleGrid>
                ) : (
                  <Text size="xs" c="dimmed">
                    Approach a landable planet in-game so <code>Status.json</code> streams live Latitude &amp; Longitude.
                  </Text>
                )}
              </Stack>
            </Card>

            <Card className="gv-card" padding="lg" radius="md">
              <Title order={5} mb="sm">Exobiology Clonal Colony Reference</Title>
              <SimpleGrid cols={3} spacing="xs">
                {Object.entries(GENUS_COLONY_METERS).map(([genus, meters]) => (
                  <Card key={genus} withBorder padding="xs" radius="sm">
                    <Text size="xs" fw={600}>{genus}</Text>
                    <Text size="xs" c="brand" className="gv-mono">{meters} m</Text>
                  </Card>
                ))}
              </SimpleGrid>
            </Card>
          </SimpleGrid>
        </Tabs.Panel>

        {/* TAB 4: EDDATA API (GALNET + TRADE LOOPS) */}
        <Tabs.Panel value="eddata">
          <Stack gap="md">
            <Group justify="space-between">
              <Text size="xs" c="dimmed">
                Direct integration with <strong>api.eddata.app</strong> for live GalNet News &amp; Trade Loops.
              </Text>
              <Button
                size="xs"
                leftSection={<TrendingUp size={14} />}
                loading={loadingEddata}
                onClick={handleLoadEddata}
              >
                Load Live EDData Feed
              </Button>
            </Group>

            <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
              <Card className="gv-card" padding="md" radius="md">
                <Title order={5} mb="sm">EDData Trade Loops</Title>
                {tradeLoops.length === 0 ? (
                  <Text size="xs" c="dimmed">Click &quot;Load Live EDData Feed&quot; to fetch current profitable trade loops.</Text>
                ) : (
                  <ScrollArea.Autosize mah={360}>
                    <Table striped withTableBorder>
                      <Table.Thead>
                        <Table.Tr>
                          <Table.Th>Commodity</Table.Th>
                          <Table.Th>Buy → Sell</Table.Th>
                          <Table.Th>Profit/t</Table.Th>
                        </Table.Tr>
                      </Table.Thead>
                      <Table.Tbody>
                        {tradeLoops.map((t, i) => (
                          <Table.Tr key={`${t.commodity}-${i}`}>
                            <Table.Td fw={600}>{t.commodity}</Table.Td>
                            <Table.Td className="gv-mono">
                              {t.buySystem} → {t.sellSystem}
                            </Table.Td>
                            <Table.Td className="gv-mono" c="teal">
                              {formatCredits(t.profitPerTon)}
                            </Table.Td>
                          </Table.Tr>
                        ))}
                      </Table.Tbody>
                    </Table>
                  </ScrollArea.Autosize>
                )}
              </Card>

              <Card className="gv-card" padding="md" radius="md">
                <Title order={5} mb="sm">GalNet News</Title>
                {news.length === 0 ? (
                  <Text size="xs" c="dimmed">Click &quot;Load Live EDData Feed&quot; to read the latest GalNet dispatches.</Text>
                ) : (
                  <ScrollArea.Autosize mah={360}>
                    <Stack gap="xs">
                      {news.map((a, idx) => (
                        <Card key={`${a.title}-${idx}`} withBorder padding="sm" radius="sm">
                          <Text size="sm" fw={600}>{a.title}</Text>
                          {a.date && <Text size="xs" c="dimmed" className="gv-mono">{a.date}</Text>}
                          {a.summary && <Text size="xs" c="dimmed" mt={4}>{a.summary}</Text>}
                        </Card>
                      ))}
                    </Stack>
                  </ScrollArea.Autosize>
                )}
              </Card>
            </SimpleGrid>
          </Stack>
        </Tabs.Panel>

        {/* TAB 5: DISCORD RPC & UPDATES */}
        <Tabs.Panel value="discord">
          <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
            <Card className="gv-card" padding="lg" radius="md">
              <Stack gap="sm">
                <Group justify="space-between">
                  <Title order={4}>Native Discord Rich Presence</Title>
                  <Badge color={rpc.connected ? "green" : "gray"} variant="light">
                    {rpc.connected ? "Connected" : rpc.enabled ? "Waiting for Discord" : "Off"}
                  </Badge>
                </Group>
                <Text size="xs" c="dimmed">
                  Opt-in native Rust Discord IPC — displays your current Commander, Ship &amp; Star System in Discord without external plugins.
                </Text>
                <Switch
                  label="Enable Discord Rich Presence"
                  checked={rpc.enabled}
                  disabled={rpcBusy}
                  onChange={(e) => handleToggleDiscordRpc(e.currentTarget.checked)}
                />
                <Code>{rpc.lastStatus}</Code>
              </Stack>
            </Card>

            <Card className="gv-card" padding="lg" radius="md">
              <Stack gap="sm">
                <Title order={4}>ELITESTARLOG Updates (GitHub Releases)</Title>
                <Text size="xs" c="dimmed">
                  Check <strong>goover-dev/ELITESTARLOG</strong> for newer standalone releases.
                </Text>
                <Group gap="xs">
                  <Button size="xs" loading={checkingUpdate} onClick={handleCheckUpdates}>
                    Check for Updates
                  </Button>
                  <Button
                    size="xs"
                    variant="subtle"
                    rightSection={<ExternalLink size={13} />}
                    onClick={() =>
                      openExternalUrl(
                        updateInfo?.releaseUrl || "https://github.com/goover-dev/ELITESTARLOG/releases"
                      )
                    }
                  >
                    Open Releases
                  </Button>
                </Group>
                {updateInfo && (
                  <Text size="xs" c={updateInfo.updateAvailable ? "orange" : "teal"}>
                    {updateInfo.updateAvailable
                      ? `New version available: v${updateInfo.latestVersion} (installed: v${updateInfo.currentVersion})`
                      : `You are running the latest version (v${updateInfo.currentVersion}).`}
                  </Text>
                )}
              </Stack>
            </Card>
          </SimpleGrid>
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
