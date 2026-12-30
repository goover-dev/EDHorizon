import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  CopyButton,
  Divider,
  Group,
  Progress,
  ScrollArea,
  SimpleGrid,
  Stack,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import { Check, Copy } from "lucide-react";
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
  onNavigate?: (section: "fleet" | "exploration" | "operations" | "history") => void;
}

const SCOOPABLE_CLASSES = new Set(["O", "B", "A", "F", "G", "K", "M"]);

function formatCompactCredits(cr: number): string {
  if (cr >= 1_000_000_000) return `${(cr / 1_000_000_000).toFixed(2)} B`;
  if (cr >= 1_000_000) return `${(cr / 1_000_000).toFixed(1)} M`;
  if (cr >= 1_000) return `${(cr / 1_000).toFixed(0)} k`;
  return String(cr);
}

export function CockpitPage({
  commander,
  dashboard,
  liveStatus,
  navRoute,
  onSelectEvent,
  onOpenHistory,
  onNavigate,
}: CockpitPageProps) {
  const credits = liveStatus.balance ?? commander?.credits ?? 0;

  const distFromSol =
    commander &&
    commander.starPosX !== null &&
    commander.starPosY !== null &&
    commander.starPosZ !== null
      ? Math.sqrt(
          commander.starPosX ** 2 + commander.starPosY ** 2 + commander.starPosZ ** 2
        )
      : null;

  const nextHop = navRoute.hops[1] ?? navRoute.hops[0] ?? null;

  const ranks = commander
    ? [
        { label: "Combat", name: formatRank("combat", commander.rankCombat), pct: Math.min(100, (commander.rankCombat / 13) * 100) },
        { label: "Trade", name: formatRank("trade", commander.rankTrade), pct: Math.min(100, (commander.rankTrade / 13) * 100) },
        { label: "Exploration", name: formatRank("explore", commander.rankExplore), pct: Math.min(100, (commander.rankExplore / 13) * 100) },
        { label: "Exobiologist", name: formatRank("exobio", commander.rankExobiologist), pct: Math.min(100, (commander.rankExobiologist / 13) * 100) },
      ]
    : [];

  return (
    <Stack gap="md">
      {/* Row 1: Clean 3-Column Bento Grid (Commander | Ship | Location) */}
      <SimpleGrid cols={{ base: 1, lg: 3 }} spacing="md">
        {/* Card 1: Commander */}
        <Card className="gv-card" padding="lg" radius="md">
          <Stack justify="space-between" h="100%" gap="md">
            <div>
              <Group justify="space-between" mb="sm">
                <Text size="xs" c="dimmed" fw={600}>
                  Commander
                </Text>
                {commander?.gameMode && (
                  <Badge size="xs" variant="dot" color="gray" radius="xl">
                    {commander.gameMode}
                  </Badge>
                )}
              </Group>

              <Title order={4} c="#f3f4f6" mb={2}>
                {commander ? `CMDR ${commander.name}` : "No Commander"}
              </Title>

              <Group gap={6} align="baseline">
                <Text size="xl" fw={700} c="var(--color-primary)" className="gv-mono">
                  {formatCompactCredits(credits)}
                </Text>
                <Text size="xs" c="dimmed">
                  Cr
                </Text>
              </Group>
              <Text size="xs" c="dimmed" className="gv-mono" mb="md">
                {formatCredits(credits)}
              </Text>

              <Stack gap={8}>
                {ranks.map((r) => (
                  <Group key={r.label} justify="space-between" wrap="nowrap" gap="xs">
                    <Text size="xs" c="dimmed" w={84}>
                      {r.label}
                    </Text>
                    <Text size="xs" fw={600} c="#e5e7eb" style={{ flex: 1 }}>
                      {r.name}
                    </Text>
                    <Box w={54}>
                      <Progress value={r.pct} size={4} color="brand" radius="xl" />
                    </Box>
                  </Group>
                ))}
              </Stack>
            </div>

            <Group justify="space-between" pt="xs" style={{ borderTop: "1px solid var(--gv-border)" }}>
              <Text size="xs" c="dimmed">
                FID: <span className="gv-mono">{commander?.fid || "—"}</span>
              </Text>
              <Button
                size="compact-xs"
                variant="subtle"
                color="brand"
                onClick={() => onNavigate?.("fleet")}
              >
                Engineering
              </Button>
            </Group>
          </Stack>
        </Card>

        {/* Card 2: Ship */}
        <Card className="gv-card" padding="lg" radius="md">
          <Stack justify="space-between" h="100%" gap="md">
            <div>
              <Group justify="space-between" mb="sm">
                <Text size="xs" c="dimmed" fw={600}>
                  Ship
                </Text>
                {commander?.shipIdent && (
                  <Badge size="xs" variant="outline" color="gray" className="gv-mono">
                    {commander.shipIdent}
                  </Badge>
                )}
              </Group>

              <Title order={4} c="#f3f4f6" mb={2}>
                {commander?.shipName || commander?.shipType || "Unknown Ship"}
              </Title>
              <Text size="xs" c="dimmed" mb="md">
                {commander?.shipType || "Dock or launch to sync active loadout"}
              </Text>

              {/* Live Pips */}
              <SimpleGrid cols={3} spacing="xs" mb="md">
                <div>
                  <Text size="md" fw={700} className="gv-mono" c="#f3f4f6">
                    {liveStatus.pips[0]}
                  </Text>
                  <Text size="xs" c="dimmed">
                    SYS pips
                  </Text>
                </div>
                <div>
                  <Text size="md" fw={700} className="gv-mono" c="#f3f4f6">
                    {liveStatus.pips[1]}
                  </Text>
                  <Text size="xs" c="dimmed">
                    ENG pips
                  </Text>
                </div>
                <div>
                  <Text size="md" fw={700} className="gv-mono" c="#f3f4f6">
                    {liveStatus.pips[2]}
                  </Text>
                  <Text size="xs" c="dimmed">
                    WEP pips
                  </Text>
                </div>
              </SimpleGrid>

              {/* Fuel / Shields / Cargo Bars */}
              <Stack gap="sm">
                <div>
                  <Group justify="space-between" mb={4}>
                    <Text size="xs" c="dimmed">
                      Fuel
                    </Text>
                    <Text size="xs" fw={600} className="gv-mono">
                      {liveStatus.fuelMain.toFixed(1)} t (+{liveStatus.fuelReservoir.toFixed(2)} t)
                    </Text>
                  </Group>
                  <Progress
                    value={liveStatus.available ? Math.min(100, Math.max(8, liveStatus.fuelMain * 1.5)) : 0}
                    color={liveStatus.lowFuel ? "red" : "green"}
                    size={6}
                    radius="xl"
                  />
                </div>

                <div>
                  <Group justify="space-between" mb={4}>
                    <Text size="xs" c="dimmed">
                      Shields &amp; State
                    </Text>
                    <Text size="xs" fw={600} c={liveStatus.shieldsUp ? "green" : "dimmed"}>
                      {liveStatus.shieldsUp ? "100% Online" : liveStatus.available ? "Down" : "Standby"}
                    </Text>
                  </Group>
                  <Progress
                    value={liveStatus.shieldsUp ? 100 : 0}
                    color="green"
                    size={6}
                    radius="xl"
                  />
                </div>

                <div>
                  <Group justify="space-between" mb={4}>
                    <Text size="xs" c="dimmed">
                      Cargo
                    </Text>
                    <Text size="xs" fw={600} className="gv-mono">
                      {liveStatus.cargo} t
                    </Text>
                  </Group>
                  <Progress value={Math.min(100, liveStatus.cargo)} color="brand" size={6} radius="xl" />
                </div>
              </Stack>
            </div>

            <Group justify="space-between" pt="xs" style={{ borderTop: "1px solid var(--gv-border)" }}>
              <Group gap={6}>
                {liveStatus.docked && <Badge size="xs" color="green" variant="light">Docked</Badge>}
                {liveStatus.supercruise && <Badge size="xs" color="blue" variant="light">Supercruise</Badge>}
                {liveStatus.landed && <Badge size="xs" color="teal" variant="light">Landed</Badge>}
                {liveStatus.onFoot && <Badge size="xs" color="cyan" variant="light">On Foot</Badge>}
                {!liveStatus.available && <Text size="xs" c="dimmed">Waiting for Status.json</Text>}
              </Group>
              <Button
                size="compact-xs"
                variant="subtle"
                color="brand"
                onClick={() => onNavigate?.("fleet")}
              >
                Fleet
              </Button>
            </Group>
          </Stack>
        </Card>

        {/* Card 3: Location */}
        <Card className="gv-card" padding="lg" radius="md">
          <Stack justify="space-between" h="100%" gap="md">
            <div>
              <Text size="xs" c="dimmed" fw={600} mb="sm">
                Location
              </Text>

              <Group gap={6} align="center" mb={2}>
                <Title order={4} c="#f3f4f6" className="gv-mono">
                  {commander?.lastSystem || "Unknown System"}
                </Title>
                {commander?.lastSystem && (
                  <CopyButton value={commander.lastSystem}>
                    {({ copied, copy }) => (
                      <Tooltip label={copied ? "Copied" : "Copy system"}>
                        <ActionIcon size="xs" variant="subtle" color={copied ? "green" : "gray"} onClick={copy}>
                          {copied ? <Check size={13} /> : <Copy size={13} />}
                        </ActionIcon>
                      </Tooltip>
                    )}
                  </CopyButton>
                )}
              </Group>

              <Text size="xs" c="dimmed" mb="md">
                {commander?.lastStation
                  ? `Docked at ${commander.lastStation}`
                  : commander?.lastBody
                    ? `Near ${commander.lastBody}`
                    : "In space"}
              </Text>

              <SimpleGrid cols={2} spacing="sm">
                <div>
                  <Text size="xs" c="dimmed">
                    From Sol
                  </Text>
                  <Text size="sm" fw={600} className="gv-mono">
                    {distFromSol !== null ? `${distFromSol.toFixed(1)} ly` : "—"}
                  </Text>
                </div>
                <div>
                  <Text size="xs" c="dimmed">
                    Legal State
                  </Text>
                  <Text size="sm" fw={600}>
                    {liveStatus.legalState || "Clean"}
                  </Text>
                </div>
                <div>
                  <Text size="xs" c="dimmed">
                    Next Route Hop
                  </Text>
                  <Text size="sm" fw={600} className="gv-mono" c={nextHop ? "var(--color-primary)" : "dimmed"}>
                    {nextHop ? nextHop.starSystem : "No route"}
                  </Text>
                </div>
                <div>
                  <Text size="xs" c="dimmed">
                    Route Remaining
                  </Text>
                  <Text size="sm" fw={600} className="gv-mono">
                    {navRoute.hops.length > 0 ? `${Math.max(0, navRoute.hops.length - 1)} jumps` : "—"}
                  </Text>
                </div>
                <div>
                  <Text size="xs" c="dimmed">
                    Coordinates
                  </Text>
                  <Text size="xs" fw={500} className="gv-mono">
                    {commander?.starPosX != null
                      ? `${commander.starPosX.toFixed(0)}, ${commander.starPosY?.toFixed(0)}, ${commander.starPosZ?.toFixed(0)}`
                      : "—"}
                  </Text>
                </div>
                <div>
                  <Text size="xs" c="dimmed">
                    Destination
                  </Text>
                  <Text size="xs" fw={500} truncate>
                    {liveStatus.destinationName || "—"}
                  </Text>
                </div>
              </SimpleGrid>
            </div>

            <Group justify="space-between" pt="xs" style={{ borderTop: "1px solid var(--gv-border)" }}>
              <Text size="xs" c="dimmed">
                {commander?.updatedAt ? formatTimestamp(commander.updatedAt) : "—"}
              </Text>
              <Button
                size="compact-xs"
                variant="subtle"
                color="brand"
                onClick={() => onNavigate?.("exploration")}
              >
                Exploration
              </Button>
            </Group>
          </Stack>
        </Card>
      </SimpleGrid>

      {/* Row 2: 3-Column Bento Grid (Indexed Summary | Active Route | Live Log Stream) */}
      <SimpleGrid cols={{ base: 1, lg: 3 }} spacing="md">
        {/* Card 4: Indexed Summary */}
        <Card className="gv-card" padding="lg" radius="md">
          <Group justify="space-between" mb="sm">
            <Text size="xs" c="dimmed" fw={600}>
              Commander Totals
            </Text>
            <Button size="compact-xs" variant="subtle" color="brand" onClick={() => onNavigate?.("operations")}>
              Operations
            </Button>
          </Group>

          <SimpleGrid cols={3} spacing="xs" mb="md">
            <div>
              <Text size="lg" fw={700} className="gv-mono">
                {dashboard.totalJumps.toLocaleString()}
              </Text>
              <Text size="xs" c="dimmed">
                Jumps
              </Text>
            </div>
            <div>
              <Text size="lg" fw={700} className="gv-mono">
                {dashboard.uniqueSystems.toLocaleString()}
              </Text>
              <Text size="xs" c="dimmed">
                Systems
              </Text>
            </div>
            <div>
              <Text size="lg" fw={700} className="gv-mono">
                {dashboard.totalScans.toLocaleString()}
              </Text>
              <Text size="xs" c="dimmed">
                Scans
              </Text>
            </div>
          </SimpleGrid>

          <Divider my="xs" color="var(--gv-border)" />

          <Stack gap={8} mt="sm">
            <Group justify="space-between">
              <Text size="xs" c="dimmed">
                Indexed journal events
              </Text>
              <Text size="xs" fw={600} className="gv-mono">
                {dashboard.totalEvents.toLocaleString()}
              </Text>
            </Group>
            <Group justify="space-between">
              <Text size="xs" c="dimmed">
                Organics analysed
              </Text>
              <Text size="xs" fw={600} className="gv-mono">
                {dashboard.totalOrganicScans.toLocaleString()}
              </Text>
            </Group>
          </Stack>
        </Card>

        {/* Card 5: Active Route */}
        <Card className="gv-card" padding="lg" radius="md">
          <Group justify="space-between" mb="sm">
            <Text size="xs" c="dimmed" fw={600}>
              Active NavRoute
            </Text>
            <Badge size="xs" variant="light" color="gray" className="gv-mono">
              {navRoute.hops.length} hops
            </Badge>
          </Group>

          {navRoute.hops.length === 0 ? (
            <Text size="xs" c="dimmed" py="md">
              Plot a route in the Galaxy Map in-game to see live scoopable star indicators and next-hop copy buttons here.
            </Text>
          ) : (
            <ScrollArea.Autosize mah={180}>
              <Stack gap={6}>
                {navRoute.hops.slice(0, 12).map((hop, idx) => {
                  const scoop = SCOOPABLE_CLASSES.has(hop.starClass.toUpperCase());
                  return (
                    <Group key={`${hop.starSystem}-${idx}`} justify="space-between" wrap="nowrap">
                      <Group gap={6} wrap="nowrap">
                        <Text size="xs" c="dimmed" className="gv-mono" w={20}>
                          {idx + 1}.
                        </Text>
                        <Text size="xs" fw={600} className="gv-mono" truncate>
                          {hop.starSystem}
                        </Text>
                      </Group>
                      <Badge size="xs" variant="light" color={scoop ? "teal" : "orange"}>
                        {hop.starClass || "?"}
                      </Badge>
                    </Group>
                  );
                })}
              </Stack>
            </ScrollArea.Autosize>
          )}
        </Card>

        {/* Card 6: Recent Events */}
        <Card className="gv-card" padding="lg" radius="md">
          <Group justify="space-between" mb="sm">
            <Text size="xs" c="dimmed" fw={600}>
              Recent Activity
            </Text>
            <Button size="compact-xs" variant="subtle" color="brand" onClick={onOpenHistory}>
              Logbook
            </Button>
          </Group>

          <ScrollArea.Autosize mah={180}>
            <Stack gap={6}>
              {dashboard.recentEvents.slice(0, 8).map((ev) => (
                <Group
                  key={ev.id}
                  justify="space-between"
                  wrap="nowrap"
                  style={{ cursor: "pointer" }}
                  onClick={() => onSelectEvent(ev)}
                >
                  <Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>
                    <Badge
                      size="xs"
                      variant="dot"
                      color={(CATEGORY_META[ev.category] ?? { color: "gray" }).color}
                    >
                      {ev.eventType}
                    </Badge>
                    <Text size="xs" c="dimmed" truncate>
                      {ev.summary}
                    </Text>
                  </Group>
                </Group>
              ))}
              {dashboard.recentEvents.length === 0 && (
                <Text size="xs" c="dimmed">
                  No journal events indexed yet.
                </Text>
              )}
            </Stack>
          </ScrollArea.Autosize>
        </Card>
      </SimpleGrid>
    </Stack>
  );
}
