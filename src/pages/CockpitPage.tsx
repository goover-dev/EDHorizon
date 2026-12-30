import {
  ActionIcon,
  Badge,
  Box,
  Card,
  CopyButton,
  Divider,
  Grid,
  Group,
  Progress,
  ScrollArea,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Title,
  Tooltip,
} from "@mantine/core";
import {
  Activity,
  Check,
  Compass,
  Copy,
  Database,
  Flame,
  Fuel,
  MapPin,
  Navigation,
  Package,
  Radio,
  Rocket,
  Shield,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  CATEGORY_META,
  formatCredits,
  formatRank,
  formatTimestamp,
  type CommanderRecord,
  type DashboardStats,
  type JournalEventRecord,
  type LiveStatus,
  type NavRouteData,
} from "../types";

interface CockpitPageProps {
  commander: CommanderRecord | null;
  dashboard: DashboardStats;
  liveStatus: LiveStatus;
  navRoute: NavRouteData;
  onSelectEvent: (ev: JournalEventRecord) => void;
  onOpenHistory: () => void;
}

const SCOOPABLE_CLASSES = new Set(["O", "B", "A", "F", "G", "K", "M"]);

export function CockpitPage({
  commander,
  dashboard,
  liveStatus,
  navRoute,
  onSelectEvent,
  onOpenHistory,
}: CockpitPageProps) {
  const credits = liveStatus.balance ?? commander?.credits ?? 0;
  const coords =
    commander &&
    commander.starPosX !== null &&
    commander.starPosY !== null &&
    commander.starPosZ !== null
      ? `${commander.starPosX.toFixed(1)}, ${commander.starPosY.toFixed(1)}, ${commander.starPosZ.toFixed(1)}`
      : null;

  const flightStateBadge = (() => {
    if (!liveStatus.available) return { label: "Offline / Idle", color: "gray" };
    if (liveStatus.beingInterdicted) return { label: "INTERDICTED", color: "red" };
    if (liveStatus.isInDanger) return { label: "IN DANGER", color: "red" };
    if (liveStatus.onFoot) return { label: "On Foot", color: "teal" };
    if (liveStatus.inSrv) return { label: "In SRV", color: "orange" };
    if (liveStatus.docked) return { label: "Docked", color: "green" };
    if (liveStatus.landed) return { label: "Landed", color: "teal" };
    if (liveStatus.supercruise) return { label: "Supercruise", color: "blue" };
    return { label: "Normal Space", color: "cyan" };
  })();

  return (
    <Stack gap="lg">
      {/* Top Commander & Location Hero */}
      <Card className="gv-card" padding="lg" radius="md">
        <Group justify="space-between" align="flex-start" wrap="wrap" gap="md">
          <Group gap="md" align="center">
            <ThemeIcon size={52} radius="md" variant="light" color="brand">
              <Rocket size={28} />
            </ThemeIcon>
            <div>
              <Group gap="xs" align="center">
                <Title order={2}>
                  {commander ? `CMDR ${commander.name}` : "No Commander Detected"}
                </Title>
                <Badge color={flightStateBadge.color} variant="light" size="md">
                  {flightStateBadge.label}
                </Badge>
                {commander?.gameMode && (
                  <Badge variant="outline" color="gray" size="sm">
                    {commander.gameMode}
                  </Badge>
                )}
              </Group>
              <Group gap="md" mt={4} wrap="wrap">
                <Group gap={6}>
                  <MapPin size={15} />
                  <Text fw={600} size="sm" className="gv-mono">
                    {commander?.lastSystem || "Unknown System"}
                  </Text>
                  {commander?.lastSystem && (
                    <CopyButton value={commander.lastSystem}>
                      {({ copied, copy }) => (
                        <Tooltip label={copied ? "Copied!" : "Copy system name"}>
                          <ActionIcon size="xs" variant="subtle" onClick={copy}>
                            {copied ? <Check size={12} /> : <Copy size={12} />}
                          </ActionIcon>
                        </Tooltip>
                      )}
                    </CopyButton>
                  )}
                </Group>
                {commander?.lastStation && (
                  <Text size="sm" c="dimmed">
                    Station: <Text span fw={500}>{commander.lastStation}</Text>
                  </Text>
                )}
                {coords && (
                  <Text size="xs" c="dimmed" className="gv-mono">
                    [{coords}]
                  </Text>
                )}
              </Group>
            </div>
          </Group>

          <Group gap="xl">
            <div style={{ textAlign: "right" }}>
              <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
                Active Ship
              </Text>
              <Text fw={600} size="sm">
                {commander?.shipName || commander?.shipType || "—"}
                {commander?.shipIdent ? ` [${commander.shipIdent}]` : ""}
              </Text>
              {commander?.shipName && commander?.shipType && (
                <Text size="xs" c="dimmed">
                  {commander.shipType}
                </Text>
              )}
            </div>
            <Divider orientation="vertical" />
            <div style={{ textAlign: "right" }}>
              <Group gap={4} justify="flex-end">
                <Wallet size={14} />
                <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
                  Credits
                </Text>
              </Group>
              <Text fw={700} size="lg" className="gv-mono">
                {formatCredits(credits)}
              </Text>
            </div>
          </Group>
        </Group>
      </Card>

      {/* KPI Summary Cards */}
      <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing="md">
        <KpiCard
          icon={<Navigation size={18} />}
          label="Total Jumps"
          value={dashboard.totalJumps.toLocaleString()}
          color="blue"
        />
        <KpiCard
          icon={<Compass size={18} />}
          label="Unique Systems"
          value={dashboard.uniqueSystems.toLocaleString()}
          color="cyan"
        />
        <KpiCard
          icon={<Radio size={18} />}
          label="Body Scans"
          value={dashboard.totalScans.toLocaleString()}
          color="teal"
        />
        <KpiCard
          icon={<Sparkles size={18} />}
          label="Exobiology Scans"
          value={dashboard.totalOrganicScans.toLocaleString()}
          color="green"
        />
        <KpiCard
          icon={<Database size={18} />}
          label="Indexed Events"
          value={dashboard.totalEvents.toLocaleString()}
          color="brand"
        />
      </SimpleGrid>

      {/* Main 2-Column Workspace */}
      <Grid gap="lg">
        {/* Left: Live Telemetry + Ranks + NavRoute */}
        <Grid.Col span={{ base: 12, lg: 5 }}>
          <Stack gap="lg">
            {/* Live Ship Telemetry (Status.json) */}
            <Card className="gv-card" padding="md" radius="md">
              <Group justify="space-between" mb="sm">
                <Group gap="xs">
                  <Activity size={18} />
                  <Title order={4}>Live Telemetry</Title>
                </Group>
                <Badge
                  size="sm"
                  variant="dot"
                  color={liveStatus.available ? "green" : "gray"}
                >
                  {liveStatus.available ? "Status.json Live" : "Waiting for Elite"}
                </Badge>
              </Group>

              {liveStatus.available ? (
                <Stack gap="sm">
                  {/* Pips */}
                  <SimpleGrid cols={3} spacing="xs">
                    <PipBar label="SYS" value={liveStatus.pips[0]} color="blue" />
                    <PipBar label="ENG" value={liveStatus.pips[1]} color="yellow" />
                    <PipBar label="WEP" value={liveStatus.pips[2]} color="red" />
                  </SimpleGrid>

                  <SimpleGrid cols={2} spacing="xs">
                    <Box
                      p="xs"
                      style={{
                        borderRadius: 8,
                        border: "1px solid var(--gv-border)",
                      }}
                    >
                      <Group gap={6} mb={2}>
                        <Fuel size={14} />
                        <Text size="xs" c="dimmed" fw={600}>
                          Fuel Tank
                        </Text>
                      </Group>
                      <Text size="sm" fw={600} className="gv-mono">
                        {liveStatus.fuelMain.toFixed(2)} t{" "}
                        <Text span size="xs" c="dimmed">
                          (+{liveStatus.fuelReservoir.toFixed(2)} t)
                        </Text>
                      </Text>
                    </Box>

                    <Box
                      p="xs"
                      style={{
                        borderRadius: 8,
                        border: "1px solid var(--gv-border)",
                      }}
                    >
                      <Group gap={6} mb={2}>
                        <Package size={14} />
                        <Text size="xs" c="dimmed" fw={600}>
                          Cargo & Legal
                        </Text>
                      </Group>
                      <Text size="sm" fw={600} className="gv-mono">
                        {liveStatus.cargo} t · {liveStatus.legalState}
                      </Text>
                    </Box>
                  </SimpleGrid>

                  {/* Active Ship Flags */}
                  <Group gap={6} wrap="wrap">
                    <StatusFlag active={liveStatus.shieldsUp} label="Shields" color="blue" />
                    <StatusFlag active={liveStatus.hardpointsDeployed} label="Hardpoints" color="red" />
                    <StatusFlag active={liveStatus.landingGearDown} label="Gear" color="teal" />
                    <StatusFlag active={liveStatus.cargoScoopDeployed} label="Scoop" color="yellow" />
                    <StatusFlag active={liveStatus.analysisMode} label="Analysis" color="cyan" />
                    <StatusFlag active={liveStatus.nightVision} label="Night Vision" color="green" />
                    <StatusFlag active={liveStatus.flightAssistOff} label="FA Off" color="orange" />
                    <StatusFlag active={liveStatus.scoopingFuel} label="Fuel Scooping" color="yellow" />
                    {liveStatus.overheating && (
                      <Badge color="red" leftSection={<Flame size={12} />}>
                        Overheating
                      </Badge>
                    )}
                    {liveStatus.lowFuel && <Badge color="red">Low Fuel</Badge>}
                  </Group>

                  {liveStatus.destinationName && (
                    <Text size="xs" c="dimmed">
                      Target: <Text span fw={600}>{liveStatus.destinationName}</Text>
                    </Text>
                  )}
                </Stack>
              ) : (
                <Text size="sm" c="dimmed">
                  Start Elite Dangerous to stream real-time ship telemetry, pips, fuel and flight
                  status from <code className="gv-mono">Status.json</code>.
                </Text>
              )}
            </Card>

            {/* Commander Ranks */}
            {commander && (
              <Card className="gv-card" padding="md" radius="md">
                <Group gap="xs" mb="sm">
                  <Shield size={18} />
                  <Title order={4}>Commander Ranks</Title>
                </Group>
                <SimpleGrid cols={2} spacing="xs">
                  <RankTile label="Combat" value={formatRank("combat", commander.rankCombat)} />
                  <RankTile label="Trade" value={formatRank("trade", commander.rankTrade)} />
                  <RankTile label="Exploration" value={formatRank("explore", commander.rankExplore)} />
                  <RankTile label="Exobiology" value={formatRank("exobio", commander.rankExobiologist)} />
                </SimpleGrid>
              </Card>
            )}

            {/* Plotted NavRoute */}
            <Card className="gv-card" padding="md" radius="md">
              <Group justify="space-between" mb="sm">
                <Group gap="xs">
                  <Navigation size={18} />
                  <Title order={4}>Active Route</Title>
                </Group>
                <Badge variant="light" color="brand">
                  {navRoute.hops.length > 0 ? `${navRoute.hops.length} hops` : "No route"}
                </Badge>
              </Group>

              {navRoute.hops.length > 0 ? (
                <ScrollArea.Autosize mah={210}>
                  <Stack gap={6}>
                    {navRoute.hops.slice(0, 12).map((hop, idx) => {
                      const scoopable = SCOOPABLE_CLASSES.has(hop.starClass);
                      return (
                        <Group
                          key={`${hop.starSystem}-${idx}`}
                          justify="space-between"
                          px="xs"
                          py={4}
                          style={{
                            borderRadius: 6,
                            border: "1px solid var(--gv-border)",
                          }}
                        >
                          <Group gap="xs">
                            <Text size="xs" c="dimmed" className="gv-mono" w={22}>
                              #{idx + 1}
                            </Text>
                            <Text size="sm" fw={500} className="gv-mono">
                              {hop.starSystem}
                            </Text>
                          </Group>
                          <Badge
                            size="xs"
                            color={scoopable ? "yellow" : "gray"}
                            variant={scoopable ? "light" : "outline"}
                          >
                            {hop.starClass || "?"} {scoopable ? "· Scoop" : ""}
                          </Badge>
                        </Group>
                      );
                    })}
                  </Stack>
                </ScrollArea.Autosize>
              ) : (
                <Text size="sm" c="dimmed">
                  Plot a route in the Galaxy Map to track remaining jumps and fuel-scoopable
                  (KGBFOAM) stars here.
                </Text>
              )}
            </Card>
          </Stack>
        </Grid.Col>

        {/* Right: Live Journal Stream */}
        <Grid.Col span={{ base: 12, lg: 7 }}>
          <Card className="gv-card" padding="md" radius="md" h="100%">
            <Group justify="space-between" mb="sm">
              <div>
                <Title order={4}>Recent Journal Stream</Title>
                <Text size="xs" c="dimmed">
                  Click any event to inspect structured details & raw JSON
                </Text>
              </div>
              <Badge
                variant="light"
                color="brand"
                style={{ cursor: "pointer" }}
                onClick={onOpenHistory}
              >
                Open Full History →
              </Badge>
            </Group>

            {dashboard.recentEvents.length === 0 ? (
              <Text size="sm" c="dimmed" py="xl" ta="center">
                No journal events indexed yet. Check your Elite Dangerous journal folder in
                Settings.
              </Text>
            ) : (
              <ScrollArea.Autosize mah={540}>
                <Stack gap={0}>
                  {dashboard.recentEvents.map((ev) => {
                    const meta = CATEGORY_META[ev.category] ?? {
                      label: ev.category,
                      color: "gray",
                    };
                    return (
                      <Box
                        key={ev.id}
                        className="gv-history-row"
                        px="xs"
                        py={8}
                        onClick={() => onSelectEvent(ev)}
                      >
                        <Group justify="space-between" wrap="nowrap" gap="sm">
                          <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
                            <Badge size="xs" color={meta.color} variant="light" style={{ flexShrink: 0 }}>
                              {ev.eventType}
                            </Badge>
                            <Text size="sm" truncate>
                              {ev.summary}
                            </Text>
                          </Group>
                          <Text size="xs" c="dimmed" className="gv-mono" style={{ flexShrink: 0 }}>
                            {formatTimestamp(ev.timestamp)}
                          </Text>
                        </Group>
                      </Box>
                    );
                  })}
                </Stack>
              </ScrollArea.Autosize>
            )}
          </Card>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}

function KpiCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <Card className="gv-card" padding="md" radius="md">
      <Group justify="space-between" mb={6}>
        <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
          {label}
        </Text>
        <ThemeIcon size="sm" variant="light" color={color}>
          {icon}
        </ThemeIcon>
      </Group>
      <Text size="xl" fw={700} className="gv-mono">
        {value}
      </Text>
    </Card>
  );
}

function PipBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <Group justify="space-between" mb={2}>
        <Text size="xs" fw={600}>
          {label}
        </Text>
        <Text size="xs" c="dimmed" className="gv-mono">
          {(value / 2).toFixed(1)}
        </Text>
      </Group>
      <Progress value={(value / 8) * 100} color={color} size="sm" radius="sm" />
    </div>
  );
}

function StatusFlag({
  active,
  label,
  color,
}: {
  active: boolean;
  label: string;
  color: string;
}) {
  return (
    <Badge
      size="xs"
      color={active ? color : "gray"}
      variant={active ? "light" : "outline"}
      style={{ opacity: active ? 1 : 0.45 }}
    >
      {label}
    </Badge>
  );
}

function RankTile({ label, value }: { label: string; value: string }) {
  return (
    <Box
      p="xs"
      style={{
        borderRadius: 8,
        border: "1px solid var(--gv-border)",
      }}
    >
      <Text size="xs" c="dimmed" fw={600}>
        {label}
      </Text>
      <Text size="sm" fw={600}>
        {value}
      </Text>
    </Box>
  );
}
