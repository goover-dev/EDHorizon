import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  Chip,
  Group,
  Progress,
  ScrollArea,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  Anchor,
  Briefcase,
  Building2,
  Coins,
  Crosshair,
  Flag,
  RefreshCw,
  Search,
  Shield,
  TrendingUp,
} from "lucide-react";
import { getAnalyticsOverview, getOperationsOverview, isTauriRuntime } from "../lib/tauri";
import {
  formatCredits,
  formatTimestamp,
  type AnalyticsOverview,
  type OperationsOverview,
} from "../types";

interface OperationsPageProps {
  commanderId: number | null;
  refreshToken: number;
  onRescan: (fullReset: boolean) => void;
  rescanning: boolean;
}

const EMPTY_OPS: OperationsOverview = {
  missions: [],
  ledger: [],
  totalIncome: 0,
  totalExpense: 0,
  netProfit: 0,
  carrier: null,
  colonisationSites: [],
  factions: [],
  powerplay: null,
  suitsWeapons: [],
};

interface ColonisationResource {
  Name?: string;
  Name_Localised?: string;
  RequiredAmount?: number;
  ProvidedAmount?: number;
  Payment?: number;
}

export function OperationsPage({
  commanderId,
  refreshToken,
  onRescan,
  rescanning,
}: OperationsPageProps) {
  const [ops, setOps] = useState<OperationsOverview>(EMPTY_OPS);
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [missionFilter, setMissionFilter] = useState<string>("Active");
  const [ledgerCategory, setLedgerCategory] = useState<string>("All");
  const [factionSearch, setFactionSearch] = useState("");

  const loadOps = useCallback(async () => {
    if (!isTauriRuntime()) return;
    try {
      const [data, an] = await Promise.all([
        getOperationsOverview(commanderId),
        getAnalyticsOverview(commanderId),
      ]);
      setOps(data);
      setAnalytics(an);
    } catch (err) {
      notifications.show({
        color: "red",
        title: "Failed to load operations data",
        message: String(err),
      });
    }
  }, [commanderId]);

  useEffect(() => {
    loadOps();
  }, [loadOps, refreshToken]);

  const activeMissions = useMemo(
    () => ops.missions.filter((m) => m.status === "Active"),
    [ops.missions]
  );

  const activeMissionReward = useMemo(
    () => activeMissions.reduce((sum, m) => sum + m.reward, 0),
    [activeMissions]
  );

  // Massacre stack calculator: group active kill missions by targetFaction
  const massacreStacks = useMemo(() => {
    const byTarget = new Map<string, { missions: number; totalKills: number; totalReward: number }>();
    for (const m of activeMissions) {
      if (m.killCount <= 0) continue;
      const key = m.targetFaction || "Unknown Target";
      const prev = byTarget.get(key) ?? { missions: 0, totalKills: 0, totalReward: 0 };
      byTarget.set(key, {
        missions: prev.missions + 1,
        totalKills: prev.totalKills + m.killCount,
        totalReward: prev.totalReward + m.reward,
      });
    }
    return Array.from(byTarget.entries());
  }, [activeMissions]);

  const filteredMissions = useMemo(() => {
    if (missionFilter === "All") return ops.missions;
    return ops.missions.filter((m) => m.status === missionFilter);
  }, [ops.missions, missionFilter]);

  const filteredLedger = useMemo(() => {
    if (ledgerCategory === "All") return ops.ledger;
    return ops.ledger.filter((e) => e.category === ledgerCategory);
  }, [ops.ledger, ledgerCategory]);

  const filteredFactions = useMemo(() => {
    const q = factionSearch.trim().toLowerCase();
    if (!q) return ops.factions;
    return ops.factions.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.starSystem.toLowerCase().includes(q) ||
        f.allegiance.toLowerCase().includes(q)
    );
  }, [ops.factions, factionSearch]);

  const parseResources = (json: string): ColonisationResource[] => {
    try {
      const arr = JSON.parse(json);
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  };

  const parseMods = (json: string): string[] => {
    try {
      const arr = JSON.parse(json);
      return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  };

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Title order={2}>Operations &amp; Command</Title>
          <Text size="sm" c="dimmed">
            Missions, financial ledger, fleet carrier telemetry, colonisation depots, Powerplay 2.0 &amp; Odyssey gear.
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
          <Button
            size="xs"
            variant="subtle"
            loading={rescanning}
            onClick={() => onRescan(true)}
          >
            Full Rebuild
          </Button>
        </Group>
      </Group>

      {/* Top KPI Strip */}
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="md">
        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" fw={600} tt="uppercase">
              Active Missions
            </Text>
            <Briefcase size={15} />
          </Group>
          <Text size="xl" fw={700} className="gv-mono">
            {activeMissions.length}
          </Text>
          <Text size="xs" c="dimmed" className="gv-mono">
            Pending: {formatCredits(activeMissionReward)}
          </Text>
        </Card>

        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" fw={600} tt="uppercase">
              Ledger Net Flow
            </Text>
            <TrendingUp size={15} />
          </Group>
          <Text
            size="xl"
            fw={700}
            className="gv-mono"
            c={ops.netProfit >= 0 ? "teal" : "red"}
          >
            {ops.netProfit >= 0 ? "+" : ""}
            {formatCredits(ops.netProfit)}
          </Text>
          <Text size="xs" c="dimmed" className="gv-mono">
            In: {formatCredits(ops.totalIncome)}
          </Text>
        </Card>

        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" fw={600} tt="uppercase">
              Fleet Carrier
            </Text>
            <Anchor size={15} />
          </Group>
          <Text size="xl" fw={700} className="gv-mono">
            {ops.carrier ? ops.carrier.callsign || ops.carrier.name || "Owned" : "None"}
          </Text>
          <Text size="xs" c="dimmed" className="gv-mono">
            {ops.carrier
              ? `${ops.carrier.fuelLevel} t Tritium • ${ops.carrier.currentSystem || "—"}`
              : "No CarrierStats logged yet"}
          </Text>
        </Card>

        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" fw={600} tt="uppercase">
              Powerplay 2.0
            </Text>
            <Flag size={15} />
          </Group>
          <Text size="xl" fw={700}>
            {ops.powerplay ? `Rank ${ops.powerplay.rank}` : "Unpledged"}
          </Text>
          <Text size="xs" c="dimmed" className="gv-mono">
            {ops.powerplay
              ? `${ops.powerplay.power} • ${ops.powerplay.merits.toLocaleString()} merits`
              : "No active power pledge"}
          </Text>
        </Card>
      </SimpleGrid>

      <Tabs defaultValue="missions" variant="outline" radius="md">
        <Tabs.List mb="md">
          <Tabs.Tab value="missions" leftSection={<Briefcase size={15} />}>
            Missions ({activeMissions.length})
          </Tabs.Tab>
          <Tabs.Tab value="ledger" leftSection={<Coins size={15} />}>
            Ledger ({ops.ledger.length})
          </Tabs.Tab>
          <Tabs.Tab value="carrier" leftSection={<Anchor size={15} />}>
            Fleet Carrier
          </Tabs.Tab>
          <Tabs.Tab value="colonisation" leftSection={<Building2 size={15} />}>
            Colonisation ({ops.colonisationSites.length})
          </Tabs.Tab>
          <Tabs.Tab value="factions" leftSection={<Flag size={15} />}>
            Powerplay &amp; Factions
          </Tabs.Tab>
          <Tabs.Tab value="suits" leftSection={<Shield size={15} />}>
            Suits &amp; Weapons ({ops.suitsWeapons.length})
          </Tabs.Tab>
          <Tabs.Tab value="combat" leftSection={<Crosshair size={15} />}>
            Combat Log ({analytics?.totalKills ?? 0})
          </Tabs.Tab>
          <Tabs.Tab value="cg" leftSection={<TrendingUp size={15} />}>
            Community Goals ({analytics?.communityGoals.length ?? 0})
          </Tabs.Tab>
        </Tabs.List>

        {/* TAB 1: MISSIONS */}
        <Tabs.Panel value="missions">
          <Stack gap="md">
            {massacreStacks.length > 0 && (
              <Card className="gv-card" padding="md" radius="md">
                <Group gap="xs" mb="xs">
                  <Crosshair size={16} />
                  <Title order={5}>Active Massacre Stack Summary</Title>
                </Group>
                <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="sm">
                  {massacreStacks.map(([target, info]) => (
                    <Card key={target} withBorder padding="sm" radius="sm">
                      <Text size="sm" fw={600}>
                        {target}
                      </Text>
                      <Group justify="space-between" mt={4}>
                        <Badge size="xs" color="red" variant="light">
                          {info.missions} mission(s) • {info.totalKills} kills
                        </Badge>
                        <Text size="xs" fw={600} className="gv-mono">
                          {formatCredits(info.totalReward)}
                        </Text>
                      </Group>
                    </Card>
                  ))}
                </SimpleGrid>
              </Card>
            )}

            <Card className="gv-card" padding="md" radius="md">
              <Group justify="space-between" mb="md" wrap="wrap">
                <Chip.Group
                  value={missionFilter}
                  onChange={(v) => setMissionFilter(typeof v === "string" ? v : "Active")}
                >
                  <Group gap={6}>
                    {["Active", "Completed", "Failed", "Abandoned", "All"].map((st) => (
                      <Chip key={st} value={st} size="xs">
                        {st}
                      </Chip>
                    ))}
                  </Group>
                </Chip.Group>
                <Text size="xs" c="dimmed">
                  Showing {filteredMissions.length} mission(s)
                </Text>
              </Group>

              {filteredMissions.length === 0 ? (
                <Text size="sm" c="dimmed" ta="center" py="xl">
                  No missions matching filter &quot;{missionFilter}&quot;.
                </Text>
              ) : (
                <ScrollArea.Autosize mah={480}>
                  <Table striped highlightOnHover withTableBorder>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>Mission</Table.Th>
                        <Table.Th>Faction</Table.Th>
                        <Table.Th>Destination</Table.Th>
                        <Table.Th>Kills</Table.Th>
                        <Table.Th>Reward</Table.Th>
                        <Table.Th>Status</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {filteredMissions.map((m) => (
                        <Table.Tr key={m.id}>
                          <Table.Td fw={600}>{m.name}</Table.Td>
                          <Table.Td>{m.faction || "—"}</Table.Td>
                          <Table.Td className="gv-mono">
                            {m.destinationSystem || "—"}
                            {m.destinationStation ? ` (${m.destinationStation})` : ""}
                          </Table.Td>
                          <Table.Td className="gv-mono">{m.killCount || "—"}</Table.Td>
                          <Table.Td className="gv-mono">{formatCredits(m.reward)}</Table.Td>
                          <Table.Td>
                            <Badge
                              size="xs"
                              variant="light"
                              color={
                                m.status === "Active"
                                  ? "blue"
                                  : m.status === "Completed"
                                    ? "green"
                                    : "red"
                              }
                            >
                              {m.status}
                            </Badge>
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

        {/* TAB 2: FINANCIAL LEDGER */}
        <Tabs.Panel value="ledger">
          <Card className="gv-card" padding="md" radius="md">
            <Group justify="space-between" mb="md" wrap="wrap">
              <Chip.Group
                value={ledgerCategory}
                onChange={(v) => setLedgerCategory(typeof v === "string" ? v : "All")}
              >
                <Group gap={6}>
                  {[
                    "All",
                    "Missions",
                    "Trade",
                    "Combat",
                    "Exploration",
                    "Exobiology",
                    "Ship & Maintenance",
                  ].map((cat) => (
                    <Chip key={cat} value={cat} size="xs">
                      {cat}
                    </Chip>
                  ))}
                </Group>
              </Chip.Group>

              <Group gap="md">
                <Text size="xs" c="teal" fw={600} className="gv-mono">
                  +{formatCredits(ops.totalIncome)}
                </Text>
                <Text size="xs" c="red" fw={600} className="gv-mono">
                  -{formatCredits(ops.totalExpense)}
                </Text>
              </Group>
            </Group>

            {filteredLedger.length === 0 ? (
              <Text size="sm" c="dimmed" ta="center" py="xl">
                No financial transactions recorded yet. Run a Full Rebuild in Settings if you have older journals.
              </Text>
            ) : (
              <ScrollArea.Autosize mah={500}>
                <Table striped highlightOnHover withTableBorder>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Time</Table.Th>
                      <Table.Th>Category</Table.Th>
                      <Table.Th>Description</Table.Th>
                      <Table.Th>System</Table.Th>
                      <Table.Th style={{ textAlign: "right" }}>Amount</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {filteredLedger.map((entry) => (
                      <Table.Tr key={entry.id}>
                        <Table.Td className="gv-mono" style={{ whiteSpace: "nowrap" }}>
                          {formatTimestamp(entry.timestamp)}
                        </Table.Td>
                        <Table.Td>
                          <Badge size="xs" variant="light">
                            {entry.category}
                          </Badge>
                        </Table.Td>
                        <Table.Td>{entry.description}</Table.Td>
                        <Table.Td className="gv-mono">{entry.starSystem || "—"}</Table.Td>
                        <Table.Td
                          className="gv-mono"
                          fw={600}
                          style={{
                            textAlign: "right",
                            color: entry.amount >= 0 ? "var(--mantine-color-teal-5)" : "var(--mantine-color-red-5)",
                          }}
                        >
                          {entry.amount >= 0 ? "+" : ""}
                          {formatCredits(entry.amount)}
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea.Autosize>
            )}
          </Card>
        </Tabs.Panel>

        {/* TAB 3: FLEET CARRIER */}
        <Tabs.Panel value="carrier">
          {!ops.carrier ? (
            <Card className="gv-card" padding="xl" radius="md">
              <Text size="sm" c="dimmed" ta="center">
                No Fleet Carrier data found in your indexed journals yet. Open the Carrier Management screen in-game to trigger a <code>CarrierStats</code> event.
              </Text>
            </Card>
          ) : (
            <Card className="gv-card" padding="lg" radius="md">
              <Stack gap="md">
                <Group justify="space-between" wrap="wrap">
                  <div>
                    <Group gap="xs">
                      <Title order={3}>{ops.carrier.name || "Fleet Carrier"}</Title>
                      <Badge color="cyan" variant="light" className="gv-mono">
                        {ops.carrier.callsign}
                      </Badge>
                      <Badge variant="outline">Access: {ops.carrier.dockingAccess}</Badge>
                    </Group>
                    <Text size="xs" c="dimmed" className="gv-mono">
                      Current System: {ops.carrier.currentSystem || "Unknown"} • Updated{" "}
                      {formatTimestamp(ops.carrier.updatedAt)}
                    </Text>
                  </div>
                </Group>

                <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
                  <Card withBorder padding="sm" radius="sm">
                    <Text size="xs" c="dimmed">
                      Carrier Balance
                    </Text>
                    <Text size="lg" fw={700} className="gv-mono">
                      {formatCredits(ops.carrier.balance)}
                    </Text>
                    <Text size="xs" c="dimmed" className="gv-mono">
                      Available: {formatCredits(ops.carrier.availableBalance)}
                    </Text>
                  </Card>

                  <Card withBorder padding="sm" radius="sm">
                    <Group justify="space-between" mb={4}>
                      <Text size="xs" c="dimmed">
                        Tritium Depot
                      </Text>
                      <Text size="xs" fw={600} className="gv-mono">
                        {ops.carrier.fuelLevel} / 1000 t
                      </Text>
                    </Group>
                    <Progress
                      value={Math.min(100, (ops.carrier.fuelLevel / 1000) * 100)}
                      color="teal"
                      size="md"
                      radius="xl"
                    />
                    <Text size="xs" c="dimmed" mt={4} className="gv-mono">
                      Jump Range: {ops.carrier.jumpRangeCurr.toFixed(1)} / {ops.carrier.jumpRangeMax.toFixed(1)} LY
                    </Text>
                  </Card>

                  <Card withBorder padding="sm" radius="sm">
                    <Group justify="space-between" mb={4}>
                      <Text size="xs" c="dimmed">
                        Deck Space Used
                      </Text>
                      <Text size="xs" fw={600} className="gv-mono">
                        {ops.carrier.spaceUsed.toLocaleString()} t used
                      </Text>
                    </Group>
                    <Progress
                      value={
                        ops.carrier.spaceUsed + ops.carrier.spaceFree > 0
                          ? (ops.carrier.spaceUsed / (ops.carrier.spaceUsed + ops.carrier.spaceFree)) * 100
                          : 0
                      }
                      color="blue"
                      size="md"
                      radius="xl"
                    />
                    <Text size="xs" c="dimmed" mt={4} className="gv-mono">
                      Free: {ops.carrier.spaceFree.toLocaleString()} t
                    </Text>
                  </Card>
                </SimpleGrid>
              </Stack>
            </Card>
          )}
        </Tabs.Panel>

        {/* TAB 4: COLONISATION */}
        <Tabs.Panel value="colonisation">
          {ops.colonisationSites.length === 0 ? (
            <Card className="gv-card" padding="xl" radius="md">
              <Text size="sm" c="dimmed" ta="center">
                No System Colonisation construction depots logged yet. Dock at a Colonisation Ship or Orbital Construction Site to automatically track required commodities.
              </Text>
            </Card>
          ) : (
            <Stack gap="md">
              {ops.colonisationSites.map((site) => {
                const resources = parseResources(site.resourcesJson);
                const pct = Math.round(site.progress * 100);
                return (
                  <Card key={site.id} className="gv-card" padding="lg" radius="md">
                    <Group justify="space-between" mb="xs" wrap="wrap">
                      <div>
                        <Group gap="xs">
                          <Title order={4}>{site.stationName || `Depot #${site.marketId}`}</Title>
                          <Badge
                            color={site.complete ? "green" : site.failed ? "red" : "blue"}
                            variant="light"
                          >
                            {site.complete ? "Complete" : site.failed ? "Failed" : `${pct}% Built`}
                          </Badge>
                        </Group>
                        <Text size="xs" c="dimmed" className="gv-mono">
                          {site.starSystem} • Updated {formatTimestamp(site.updatedAt)}
                        </Text>
                      </div>
                    </Group>

                    <Progress value={pct} color={site.complete ? "green" : "brand"} size="md" mb="md" />

                    {resources.length > 0 && (
                      <ScrollArea.Autosize mah={320}>
                        <Table striped withTableBorder>
                          <Table.Thead>
                            <Table.Tr>
                              <Table.Th>Commodity</Table.Th>
                              <Table.Th>Delivered</Table.Th>
                              <Table.Th>Required</Table.Th>
                              <Table.Th>Remaining</Table.Th>
                            </Table.Tr>
                          </Table.Thead>
                          <Table.Tbody>
                            {resources.map((r, i) => {
                              const req = r.RequiredAmount ?? 0;
                              const prov = r.ProvidedAmount ?? 0;
                              const rem = Math.max(0, req - prov);
                              return (
                                <Table.Tr key={`${r.Name ?? i}-${i}`}>
                                  <Table.Td fw={600}>
                                    {r.Name_Localised || r.Name || "Resource"}
                                  </Table.Td>
                                  <Table.Td className="gv-mono">{prov.toLocaleString()}</Table.Td>
                                  <Table.Td className="gv-mono">{req.toLocaleString()}</Table.Td>
                                  <Table.Td className="gv-mono" fw={600}>
                                    {rem === 0 ? (
                                      <Badge size="xs" color="green" variant="light">
                                        Done
                                      </Badge>
                                    ) : (
                                      `${rem.toLocaleString()} t`
                                    )}
                                  </Table.Td>
                                </Table.Tr>
                              );
                            })}
                          </Table.Tbody>
                        </Table>
                      </ScrollArea.Autosize>
                    )}
                  </Card>
                );
              })}
            </Stack>
          )}
        </Tabs.Panel>

        {/* TAB 5: POWERPLAY & FACTIONS */}
        <Tabs.Panel value="factions">
          <Stack gap="md">
            {ops.powerplay && (
              <Card className="gv-card" padding="md" radius="md">
                <Group justify="space-between" wrap="wrap">
                  <div>
                    <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
                      Pledged Power (Powerplay 2.0)
                    </Text>
                    <Title order={3}>{ops.powerplay.power}</Title>
                  </div>
                  <Group gap="md">
                    <Badge size="lg" variant="light" color="violet">
                      Rank {ops.powerplay.rank}
                    </Badge>
                    <Badge size="lg" variant="outline" className="gv-mono">
                      {ops.powerplay.merits.toLocaleString()} Merits
                    </Badge>
                  </Group>
                </Group>
              </Card>
            )}

            <Card className="gv-card" padding="md" radius="md">
              <Group justify="space-between" mb="md" wrap="wrap">
                <TextInput
                  w={280}
                  size="xs"
                  placeholder="Filter factions, systems, allegiance..."
                  leftSection={<Search size={14} />}
                  value={factionSearch}
                  onChange={(e) => setFactionSearch(e.currentTarget.value)}
                />
                <Text size="xs" c="dimmed">
                  {filteredFactions.length} known faction(s)
                </Text>
              </Group>

              {filteredFactions.length === 0 ? (
                <Text size="sm" c="dimmed" ta="center" py="xl">
                  No faction data indexed yet.
                </Text>
              ) : (
                <ScrollArea.Autosize mah={460}>
                  <Table striped highlightOnHover withTableBorder>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>Faction</Table.Th>
                        <Table.Th>System</Table.Th>
                        <Table.Th>Allegiance</Table.Th>
                        <Table.Th>State</Table.Th>
                        <Table.Th>Influence</Table.Th>
                        <Table.Th>Reputation</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {filteredFactions.map((f) => (
                        <Table.Tr key={f.id}>
                          <Table.Td fw={600}>{f.name}</Table.Td>
                          <Table.Td className="gv-mono">{f.starSystem}</Table.Td>
                          <Table.Td>{f.allegiance || "Independent"}</Table.Td>
                          <Table.Td>
                            <Badge size="xs" variant="light">
                              {f.state || "None"}
                            </Badge>
                          </Table.Td>
                          <Table.Td className="gv-mono">{(f.influence * 100).toFixed(1)}%</Table.Td>
                          <Table.Td className="gv-mono">{f.reputation.toFixed(0)}%</Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </ScrollArea.Autosize>
              )}
            </Card>
          </Stack>
        </Tabs.Panel>

        {/* TAB 6: ODYSSEY SUITS & WEAPONS */}
        <Tabs.Panel value="suits">
          {ops.suitsWeapons.length === 0 ? (
            <Card className="gv-card" padding="xl" radius="md">
              <Text size="sm" c="dimmed" ta="center">
                No Odyssey Suits or Weapons logged yet. Disembark or switch loadouts in-game to record your gear.
              </Text>
            </Card>
          ) : (
            <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
              {ops.suitsWeapons.map((item) => {
                const mods = parseMods(item.modsJson);
                return (
                  <Card key={item.id} className="gv-card" padding="md" radius="md">
                    <Group justify="space-between" mb={6}>
                      <Badge
                        size="xs"
                        variant="light"
                        color={item.itemKind === "suit" ? "cyan" : "orange"}
                      >
                        {item.itemKind === "suit" ? "Suit" : "Weapon"}
                      </Badge>
                      <Badge size="xs" color="yellow" variant="outline" className="gv-mono">
                        Grade {item.classGrade}
                      </Badge>
                    </Group>
                    <Title order={5} mb={6}>
                      {item.name}
                    </Title>
                    {mods.length > 0 ? (
                      <Group gap={4}>
                        {mods.map((mod) => (
                          <Badge key={mod} size="xs" variant="dot" color="teal">
                            {mod}
                          </Badge>
                        ))}
                      </Group>
                    ) : (
                      <Text size="xs" c="dimmed">
                        No engineering mods installed
                      </Text>
                    )}
                  </Card>
                );
              })}
            </SimpleGrid>
          )}
        </Tabs.Panel>

        {/* TAB 7: COMBAT LOG */}
        <Tabs.Panel value="combat">
          <Stack gap="md">
            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
              <Card className="gv-card" padding="md" radius="md">
                <Text size="xs" c="dimmed" tt="uppercase" fw={600}>Total Kills Logged</Text>
                <Text size="xl" fw={700} className="gv-mono">{(analytics?.totalKills ?? 0).toLocaleString()}</Text>
              </Card>
              <Card className="gv-card" padding="md" radius="md">
                <Text size="xs" c="dimmed" tt="uppercase" fw={600}>Bounties Earned</Text>
                <Text size="xl" fw={700} className="gv-mono" c="teal">
                  {formatCredits(analytics?.totalBountiesEarned ?? 0)}
                </Text>
              </Card>
              <Card className="gv-card" padding="md" radius="md">
                <Text size="xs" c="dimmed" tt="uppercase" fw={600}>Distinct Ship Targets</Text>
                <Text size="xl" fw={700} className="gv-mono">{analytics?.killsByShip.length ?? 0}</Text>
              </Card>
            </SimpleGrid>

            {analytics && analytics.killsByShip.length > 0 && (
              <Card className="gv-card" padding="md" radius="md">
                <Title order={5} mb="xs">Top Destroyed Ship Classes</Title>
                <SimpleGrid cols={{ base: 2, sm: 3, lg: 4 }} spacing="xs">
                  {analytics.killsByShip.slice(0, 12).map((s) => (
                    <Card key={s.targetShip} withBorder padding="xs" radius="sm">
                      <Text size="sm" fw={600} truncate>{s.targetShip}</Text>
                      <Group justify="space-between" mt={2}>
                        <Badge size="xs" color="red" variant="light">{s.kills} kills</Badge>
                        <Text size="xs" c="dimmed" className="gv-mono">{formatCredits(s.totalBounty)}</Text>
                      </Group>
                    </Card>
                  ))}
                </SimpleGrid>
              </Card>
            )}

            <Card className="gv-card" padding="md" radius="md">
              <Title order={5} mb="xs">Recent Bounty Kills</Title>
              {!analytics || analytics.recentKills.length === 0 ? (
                <Text size="sm" c="dimmed">No bounty kills logged yet.</Text>
              ) : (
                <ScrollArea.Autosize mah={420}>
                  <Table striped highlightOnHover withTableBorder>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>Time</Table.Th>
                        <Table.Th>Target Ship</Table.Th>
                        <Table.Th>Faction</Table.Th>
                        <Table.Th>System</Table.Th>
                        <Table.Th ta="right">Bounty</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {analytics.recentKills.map((k) => (
                        <Table.Tr key={k.id}>
                          <Table.Td className="gv-mono" style={{ fontSize: 12 }}>{formatTimestamp(k.timestamp)}</Table.Td>
                          <Table.Td fw={600}>{k.targetShip}</Table.Td>
                          <Table.Td>{k.victimFaction || "—"}</Table.Td>
                          <Table.Td className="gv-mono">{k.starSystem || "—"}</Table.Td>
                          <Table.Td ta="right" className="gv-mono" c="teal">{formatCredits(k.reward)}</Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </ScrollArea.Autosize>
              )}
            </Card>
          </Stack>
        </Tabs.Panel>

        {/* TAB 8: COMMUNITY GOALS */}
        <Tabs.Panel value="cg">
          {!analytics || analytics.communityGoals.length === 0 ? (
            <Card className="gv-card" padding="lg" radius="md">
              <Text size="sm" c="dimmed">
                No Community Goals logged yet. Open the Mission Board in Elite Dangerous while a CG is active to populate this tracker.
              </Text>
            </Card>
          ) : (
            <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
              {analytics.communityGoals.map((cg) => (
                <Card key={cg.cgid} className="gv-card" padding="lg" radius="md">
                  <Group justify="space-between" mb={6}>
                    <Title order={4}>{cg.title}</Title>
                    <Badge color={cg.isComplete ? "gray" : "teal"} variant="light">
                      {cg.isComplete ? "Completed" : cg.tierReached || "Active"}
                    </Badge>
                  </Group>
                  <Text size="xs" c="dimmed" className="gv-mono" mb="sm">
                    {cg.starSystem} · {cg.stationName}
                  </Text>
                  <SimpleGrid cols={3} spacing="xs">
                    <div>
                      <Text size="xs" c="dimmed">Your Contribution</Text>
                      <Text size="md" fw={700} className="gv-mono">{cg.playerContribution.toLocaleString()}</Text>
                    </div>
                    <div>
                      <Text size="xs" c="dimmed">Percentile Band</Text>
                      <Text size="md" fw={700} className="gv-mono">
                        {cg.playerPercentileBand > 0 ? `Top ${cg.playerPercentileBand}%` : "—"}
                      </Text>
                    </div>
                    <div>
                      <Text size="xs" c="dimmed">Contributors</Text>
                      <Text size="md" fw={700} className="gv-mono">{cg.numContributors.toLocaleString()}</Text>
                    </div>
                  </SimpleGrid>
                </Card>
              ))}
            </SimpleGrid>
          )}
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
