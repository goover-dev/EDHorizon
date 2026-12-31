import { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  Group,
  Progress,
  ScrollArea,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Table,
  Tabs,
  Text,
  ThemeIcon,
  Title,
} from "@mantine/core";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  Compass,
  Globe,
  Leaf,
  Mountain,
  RefreshCw,
  Sparkles,
  Sun,
  Wallet,
} from "lucide-react";
import { getExplorationOverview, isTauriRuntime } from "../lib/tauri";
import { SystemMap2D } from "../components/SystemMap2D";
import {
  formatCredits,
  formatTimestamp,
  type ExplorationOverview,
  type SystemBodyRecord,
} from "../types";

interface ExplorationPageProps {
  commanderId: number | null;
  refreshToken: number;
  onRescan: (fullReset: boolean) => void;
  rescanning: boolean;
}

const EMPTY_OVERVIEW: ExplorationOverview = {
  starSystem: "",
  totalBodiesKnown: 0,
  bodies: [],
  totalSystemValue: 0,
  mappedCount: 0,
  highValueCount: 0,
  recentSystems: [],
  organics: [],
  totalUnsoldOrganicValue: 0,
};

function isHighValue(b: SystemBodyRecord): boolean {
  return (
    b.subType === "Earthlike body" ||
    b.subType === "Water world" ||
    b.subType === "Ammonia world" ||
    b.subType === "Metal rich body" ||
    b.subType === "N" ||
    b.subType === "H" ||
    Boolean(b.terraformState)
  );
}

export function ExplorationPage({
  commanderId,
  refreshToken,
  onRescan,
  rescanning,
}: ExplorationPageProps) {
  const [selectedSystem, setSelectedSystem] = useState<string | null>(null);
  const [overview, setOverview] = useState<ExplorationOverview>(EMPTY_OVERVIEW);
  const [highValueOnly, setHighValueOnly] = useState(false);
  const [landableOnly, setLandableOnly] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([
    { id: "bodyId", desc: false },
  ]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let cancelled = false;
    getExplorationOverview(commanderId, selectedSystem)
      .then((data) => {
        if (!cancelled) {
          setOverview(data);
        }
      })
      .catch(() => {
        if (!cancelled) setOverview(EMPTY_OVERVIEW);
      });
    return () => {
      cancelled = true;
    };
  }, [commanderId, selectedSystem, refreshToken]);

  const filteredBodies = useMemo(() => {
    return overview.bodies.filter((b) => {
      if (highValueOnly && !isHighValue(b)) return false;
      if (landableOnly && !b.landable) return false;
      return true;
    });
  }, [overview.bodies, highValueOnly, landableOnly]);

  const columns = useMemo<ColumnDef<SystemBodyRecord>[]>(
    () => [
      {
        accessorKey: "bodyId",
        header: "ID",
        cell: ({ getValue }) => (
          <Text size="xs" c="dimmed" className="gv-mono">
            #{String(getValue())}
          </Text>
        ),
      },
      {
        accessorKey: "bodyName",
        header: "Body",
        cell: ({ row }) => {
          const b = row.original;
          const hv = isHighValue(b);
          return (
            <Group gap="xs" wrap="nowrap">
              <ThemeIcon
                size="sm"
                variant="light"
                color={b.bodyKind === "Star" ? "yellow" : hv ? "teal" : "blue"}
              >
                {b.bodyKind === "Star" ? <Sun size={14} /> : <Globe size={14} />}
              </ThemeIcon>
              <div>
                <Text size="sm" fw={600} className="gv-mono">
                  {b.bodyName}
                </Text>
                <Text size="xs" c="dimmed">
                  {b.subType || b.bodyKind}
                  {b.terraformState ? " · Terraformable" : ""}
                </Text>
              </div>
            </Group>
          );
        },
      },
      {
        accessorKey: "distanceLs",
        header: "Distance",
        cell: ({ getValue }) => (
          <Text size="xs" className="gv-mono">
            {Number(getValue()).toLocaleString(undefined, { maximumFractionDigits: 1 })} ls
          </Text>
        ),
      },
      {
        id: "signals",
        header: "Signals & Surface",
        cell: ({ row }) => {
          const b = row.original;
          return (
            <Group gap={6} wrap="wrap">
              {b.landable && (
                <Badge size="xs" variant="light" color="cyan" leftSection={<Mountain size={10} />}>
                  Landable
                </Badge>
              )}
              {b.bioSignals > 0 && (
                <Badge size="xs" variant="light" color="green" leftSection={<Leaf size={10} />}>
                  {b.bioSignals} Bio
                </Badge>
              )}
              {b.geoSignals > 0 && (
                <Badge size="xs" variant="light" color="orange">
                  {b.geoSignals} Geo
                </Badge>
              )}
              {!b.wasDiscovered && (
                <Badge size="xs" variant="outline" color="yellow">
                  First Discovery
                </Badge>
              )}
              {b.isMapped && (
                <Badge size="xs" variant="light" color="teal">
                  DSS Mapped
                </Badge>
              )}
            </Group>
          );
        },
      },
      {
        accessorKey: "estimatedValue",
        header: "Est. Payout",
        cell: ({ row }) => {
          const v = row.original.estimatedValue;
          const hv = isHighValue(row.original);
          return (
            <Text size="sm" fw={hv ? 700 : 500} c={hv ? "teal" : undefined} className="gv-mono">
              {formatCredits(v)}
            </Text>
          );
        },
      },
    ],
    []
  );

  const table = useReactTable({
    data: filteredBodies,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const mappedPercent =
    overview.totalBodiesKnown > 0
      ? Math.round((overview.mappedCount / overview.totalBodiesKnown) * 100)
      : 0;

  return (
    <Stack gap="lg">
      {/* Header & System Selector */}
      <Group justify="space-between" align="flex-end" wrap="wrap" gap="md">
        <div>
          <Group gap="xs">
            <Title order={2}>Exploration & Exobiology</Title>
            {overview.starSystem && (
              <Badge size="md" variant="light" color="teal" className="gv-mono">
                {overview.starSystem}
              </Badge>
            )}
          </Group>
          <Text size="sm" c="dimmed">
            System body scans, DSS mapping progress, estimated cartographics & Odyssey organic samples
          </Text>
        </div>

        <Group gap="sm">
          <Select
            w={260}
            searchable
            placeholder="Select scanned system..."
            value={selectedSystem ?? (overview.starSystem || null)}
            onChange={(v) => setSelectedSystem(v)}
            data={overview.recentSystems.map((s) => ({ value: s, label: s }))}
          />
          <Button
            variant="light"
            leftSection={<RefreshCw size={15} />}
            loading={rescanning}
            onClick={() => onRescan(false)}
          >
            Sync
          </Button>
        </Group>
      </Group>

      {/* Exploration KPI Row */}
      <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="md">
        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
              Bodies Scanned
            </Text>
            <Compass size={16} />
          </Group>
          <Text size="xl" fw={700} className="gv-mono">
            {overview.totalBodiesKnown}
          </Text>
          <Progress value={mappedPercent} size="xs" mt={6} color="teal" />
          <Text size="xs" c="dimmed" mt={4}>
            {overview.mappedCount} DSS mapped ({mappedPercent}%)
          </Text>
        </Card>

        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
              High-Value Targets
            </Text>
            <Sparkles size={16} />
          </Group>
          <Text size="xl" fw={700} className="gv-mono">
            {overview.highValueCount}
          </Text>
          <Text size="xs" c="dimmed" mt={4}>
            ELW, WW, AW, Terraformables
          </Text>
        </Card>

        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
              Est. System Value
            </Text>
            <Wallet size={16} />
          </Group>
          <Text size="xl" fw={700} className="gv-mono">
            {formatCredits(overview.totalSystemValue)}
          </Text>
          <Text size="xs" c="dimmed" mt={4}>
            Current system cartographics
          </Text>
        </Card>

        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
              Unsold Exobiology
            </Text>
            <Leaf size={16} />
          </Group>
          <Text size="xl" fw={700} className="gv-mono">
            {formatCredits(overview.totalUnsoldOrganicValue)}
          </Text>
          <Text size="xs" c="dimmed" mt={4}>
            Base payout (up to 5× First Footfall)
          </Text>
        </Card>
      </SimpleGrid>

      {/* Tabs: System Bodies vs 2D System Map vs Exobiology Tracker */}
      <Tabs defaultValue="bodies" keepMounted={false}>
        <Tabs.List mb="md">
          <Tabs.Tab value="map2d" leftSection={<Compass size={15} />}>
            2D System Map
          </Tabs.Tab>
          <Tabs.Tab value="bodies" leftSection={<Globe size={15} />}>
            System Bodies ({overview.bodies.length})
          </Tabs.Tab>
          <Tabs.Tab value="exobiology" leftSection={<Leaf size={15} />}>
            Exobiology Log ({overview.organics.length})
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="map2d">
          <SystemMap2D starSystem={overview.starSystem} bodies={overview.bodies} />
        </Tabs.Panel>

        <Tabs.Panel value="bodies">
          <Card className="gv-card" padding="md" radius="md">
            <Group justify="space-between" mb="md" wrap="wrap" gap="sm">
              <Group gap="lg">
                <Switch
                  label="High-value bodies only"
                  checked={highValueOnly}
                  onChange={(e) => setHighValueOnly(e.currentTarget.checked)}
                />
                <Switch
                  label="Landable only"
                  checked={landableOnly}
                  onChange={(e) => setLandableOnly(e.currentTarget.checked)}
                />
              </Group>
              <Text size="xs" c="dimmed">
                Click any column header to sort
              </Text>
            </Group>

            {filteredBodies.length === 0 ? (
              <Stack align="center" py="xl" gap="xs">
                <Text size="sm" c="dimmed">
                  No scanned bodies recorded for this system yet.
                </Text>
                <Text size="xs" c="dimmed">
                  If you already have older journals, run a Full Index Rebuild in Settings to
                  backfill body & exobiology tables.
                </Text>
              </Stack>
            ) : (
              <ScrollArea.Autosize mah={500}>
                <Table highlightOnHover verticalSpacing="sm">
                  <Table.Thead>
                    {table.getHeaderGroups().map((hg) => (
                      <Table.Tr key={hg.id}>
                        {hg.headers.map((header) => (
                          <Table.Th
                            key={header.id}
                            style={{ cursor: header.column.getCanSort() ? "pointer" : "default" }}
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            <Group gap={4} wrap="nowrap">
                              {flexRender(header.column.columnDef.header, header.getContext())}
                              {header.column.getCanSort() && <ArrowUpDown size={12} />}
                            </Group>
                          </Table.Th>
                        ))}
                      </Table.Tr>
                    ))}
                  </Table.Thead>
                  <Table.Tbody>
                    {table.getRowModel().rows.map((row) => (
                      <Table.Tr key={row.id}>
                        {row.getVisibleCells().map((cell) => (
                          <Table.Td key={cell.id}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </Table.Td>
                        ))}
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea.Autosize>
            )}
          </Card>
        </Tabs.Panel>

        <Tabs.Panel value="exobiology">
          <Card className="gv-card" padding="md" radius="md">
            {overview.organics.length === 0 ? (
              <Text size="sm" c="dimmed" ta="center" py="xl">
                No Odyssey organic scans recorded yet. Scan biological samples on planet surfaces
                to track 3-sample completion & Vista Genomics payouts here.
              </Text>
            ) : (
              <ScrollArea.Autosize mah={500}>
                <Table highlightOnHover verticalSpacing="sm">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Species</Table.Th>
                      <Table.Th>Location</Table.Th>
                      <Table.Th>Samples (3/3)</Table.Th>
                      <Table.Th>Status</Table.Th>
                      <Table.Th>Base Value</Table.Th>
                      <Table.Th>Scanned</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {overview.organics.map((org) => (
                      <Table.Tr key={org.id}>
                        <Table.Td>
                          <Text size="sm" fw={600}>
                            {org.species}
                          </Text>
                          <Text size="xs" c="dimmed">
                            {org.genus}
                            {org.variant ? ` · ${org.variant}` : ""}
                          </Text>
                        </Table.Td>
                        <Table.Td>
                          <Text size="xs" fw={500} className="gv-mono">
                            {org.starSystem}
                          </Text>
                          <Text size="xs" c="dimmed">
                            {org.bodyName}
                          </Text>
                        </Table.Td>
                        <Table.Td w={150}>
                          <Group gap="xs">
                            <Progress
                              value={(org.samplesCount / 3) * 100}
                              color={org.samplesCount >= 3 ? "green" : "yellow"}
                              size="sm"
                              style={{ flex: 1 }}
                            />
                            <Text size="xs" className="gv-mono">
                              {org.samplesCount}/3
                            </Text>
                          </Group>
                        </Table.Td>
                        <Table.Td>
                          <Badge
                            size="xs"
                            color={org.sold ? "gray" : org.samplesCount >= 3 ? "green" : "yellow"}
                            variant="light"
                          >
                            {org.sold ? "Sold" : org.samplesCount >= 3 ? "Complete" : org.scanType}
                          </Badge>
                        </Table.Td>
                        <Table.Td>
                          <Text size="sm" fw={600} className="gv-mono">
                            {formatCredits(org.estimatedValue)}
                          </Text>
                        </Table.Td>
                        <Table.Td>
                          <Text size="xs" c="dimmed" className="gv-mono">
                            {formatTimestamp(org.scannedAt)}
                          </Text>
                        </Table.Td>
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
