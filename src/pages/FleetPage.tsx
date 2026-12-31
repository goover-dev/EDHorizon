import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  Chip,
  Drawer,
  Group,
  NumberInput,
  Progress,
  ScrollArea,
  Select,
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
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Trash2,
  Wallet,
  Wrench,
} from "lucide-react";
import {
  deleteShoppingItem,
  getFleetOverview,
  isTauriRuntime,
  upsertShoppingItem,
} from "../lib/tauri";
import {
  formatCredits,
  type FleetOverview,
  type MaterialRecord,
  type ShipRecord,
} from "../types";

interface FleetPageProps {
  commanderId: number | null;
  refreshToken: number;
  onRescan: (fullReset: boolean) => void;
  rescanning: boolean;
}

const EMPTY_FLEET: FleetOverview = {
  ships: [],
  materials: [],
  engineers: [],
  shoppingList: [],
  totalFleetValue: 0,
  unlockedEngineers: 0,
};

const MATERIAL_CATEGORIES = [
  "All",
  "Raw",
  "Manufactured",
  "Encoded",
  "Odyssey Item",
  "Odyssey Component",
  "Odyssey Data",
];

interface ShipModuleJson {
  Slot?: string;
  Item?: string;
  Health?: number;
  Engineering?: {
    BlueprintName?: string;
    Level?: number;
    ExperimentalEffect_Localised?: string;
    ExperimentalEffect?: string;
  };
}

export function FleetPage({
  commanderId,
  refreshToken,
  onRescan,
  rescanning,
}: FleetPageProps) {
  const [overview, setOverview] = useState<FleetOverview>(EMPTY_FLEET);
  const [matCategory, setMatCategory] = useState<string>("All");
  const [matSearch, setMatSearch] = useState("");
  const [sorting, setSorting] = useState<SortingState>([{ id: "count", desc: true }]);
  const [selectedShip, setSelectedShip] = useState<ShipRecord | null>(null);

  // Shopping list form
  const [newMatName, setNewMatName] = useState("");
  const [newMatCat, setNewMatCat] = useState<string>("Raw");
  const [newMatTarget, setNewMatTarget] = useState<number>(25);
  const [newMatNote, setNewMatNote] = useState("");

  const loadFleet = useCallback(() => {
    if (!isTauriRuntime()) return;
    getFleetOverview(commanderId)
      .then(setOverview)
      .catch(() => setOverview(EMPTY_FLEET));
  }, [commanderId]);

  useEffect(() => {
    loadFleet();
  }, [loadFleet, refreshToken]);

  const filteredMaterials = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    return overview.materials.filter((m) => {
      if (matCategory !== "All" && m.category !== matCategory) return false;
      if (
        q &&
        !m.name.toLowerCase().includes(q) &&
        !m.localisedName.toLowerCase().includes(q) &&
        !m.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [overview.materials, matCategory, matSearch]);

  const materialStockLookup = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of overview.materials) {
      map.set(m.name.toLowerCase(), m.count);
      if (m.localisedName) map.set(m.localisedName.toLowerCase(), m.count);
    }
    return map;
  }, [overview.materials]);

  const handleAddShoppingItem = async () => {
    if (!commanderId || !newMatName.trim()) return;
    try {
      await upsertShoppingItem({
        commanderId,
        materialName: newMatName.trim(),
        category: newMatCat,
        targetCount: newMatTarget || 10,
        note: newMatNote.trim(),
      });
      setNewMatName("");
      setNewMatNote("");
      loadFleet();
      notifications.show({
        color: "green",
        title: "Shopping List Updated",
        message: `Added ${newMatName.trim()} (target ${newMatTarget})`,
      });
    } catch (err) {
      notifications.show({ color: "red", title: "Error", message: String(err) });
    }
  };

  const handleQuickPinMaterial = async (m: MaterialRecord) => {
    if (!commanderId) return;
    const label = m.localisedName || m.name;
    try {
      await upsertShoppingItem({
        commanderId,
        materialName: label,
        category: m.category,
        targetCount: Math.max(m.count + 20, 50),
        note: "Pinned from inventory",
      });
      loadFleet();
      notifications.show({
        color: "brand",
        title: "Pinned to Shopping List",
        message: label,
        autoClose: 2000,
      });
    } catch (err) {
      notifications.show({ color: "red", title: "Error", message: String(err) });
    }
  };

  const handleDeleteShoppingItem = async (id: number) => {
    try {
      await deleteShoppingItem(id);
      loadFleet();
    } catch (err) {
      notifications.show({ color: "red", title: "Error", message: String(err) });
    }
  };

  const matColumns = useMemo<ColumnDef<MaterialRecord>[]>(
    () => [
      {
        accessorKey: "localisedName",
        header: "Material",
        cell: ({ row }) => (
          <div>
            <Text size="sm" fw={600}>
              {row.original.localisedName || row.original.name}
            </Text>
            {row.original.localisedName && (
              <Text size="xs" c="dimmed" className="gv-mono">
                {row.original.name}
              </Text>
            )}
          </div>
        ),
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: ({ getValue }) => {
          const cat = String(getValue());
          const color =
            cat === "Raw"
              ? "orange"
              : cat === "Manufactured"
                ? "blue"
                : cat === "Encoded"
                  ? "cyan"
                  : "teal";
          return (
            <Badge size="xs" variant="light" color={color}>
              {cat}
            </Badge>
          );
        },
      },
      {
        accessorKey: "count",
        header: "In Stock",
        cell: ({ getValue }) => {
          const count = Number(getValue());
          const pct = Math.min(100, Math.round((count / 150) * 100));
          return (
            <Group gap="xs" w={170}>
              <Progress
                value={pct}
                color={count >= 100 ? "green" : count >= 30 ? "brand" : "yellow"}
                size="sm"
                style={{ flex: 1 }}
              />
              <Text size="sm" fw={600} className="gv-mono" w={36} ta="right">
                {count}
              </Text>
            </Group>
          );
        },
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            size="xs"
            variant="subtle"
            leftSection={<Plus size={12} />}
            onClick={() => handleQuickPinMaterial(row.original)}
          >
            Pin
          </Button>
        ),
      },
    ],
    [commanderId]
  );

  const matTable = useReactTable({
    data: filteredMaterials,
    columns: matColumns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const selectedShipModules = useMemo<ShipModuleJson[]>(() => {
    if (!selectedShip) return [];
    try {
      const parsed = JSON.parse(selectedShip.modulesJson);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [selectedShip]);

  return (
    <Stack gap="lg">
      {/* Header */}
      <Group justify="space-between" align="flex-end" wrap="wrap" gap="md">
        <div>
          <Title order={2}>Fleet, Materials & Engineering</Title>
          <Text size="sm" c="dimmed">
            Ship hangar, installed loadouts, engineering materials, engineers & shopping list
          </Text>
        </div>
        <Button
          variant="light"
          leftSection={<RefreshCw size={15} />}
          loading={rescanning}
          onClick={() => onRescan(false)}
        >
          Sync Journals
        </Button>
      </Group>

      {/* KPI Row */}
      <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="md">
        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
              Ships Indexed
            </Text>
            <Rocket size={16} />
          </Group>
          <Text size="xl" fw={700} className="gv-mono">
            {overview.ships.length}
          </Text>
        </Card>

        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
              Est. Fleet Value
            </Text>
            <Wallet size={16} />
          </Group>
          <Text size="xl" fw={700} className="gv-mono">
            {formatCredits(overview.totalFleetValue)}
          </Text>
        </Card>

        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
              Material Types
            </Text>
            <Boxes size={16} />
          </Group>
          <Text size="xl" fw={700} className="gv-mono">
            {overview.materials.length}
          </Text>
        </Card>

        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
              Engineers Unlocked
            </Text>
            <Wrench size={16} />
          </Group>
          <Text size="xl" fw={700} className="gv-mono">
            {overview.unlockedEngineers} / {overview.engineers.length}
          </Text>
        </Card>
      </SimpleGrid>

      {/* Main Tabs */}
      <Tabs defaultValue="ships" keepMounted={false}>
        <Tabs.List mb="md">
          <Tabs.Tab value="ships" leftSection={<Rocket size={15} />}>
            Ship Hangar ({overview.ships.length})
          </Tabs.Tab>
          <Tabs.Tab value="materials" leftSection={<Boxes size={15} />}>
            Materials & Locker ({overview.materials.length})
          </Tabs.Tab>
          <Tabs.Tab value="engineers" leftSection={<Wrench size={15} />}>
            Engineers ({overview.engineers.length})
          </Tabs.Tab>
          <Tabs.Tab value="shopping" leftSection={<ClipboardList size={15} />}>
            Shopping List ({overview.shoppingList.length})
          </Tabs.Tab>
        </Tabs.List>

        {/* Ships Tab */}
        <Tabs.Panel value="ships">
          {overview.ships.length === 0 ? (
            <Card className="gv-card" padding="xl" radius="md">
              <Text size="sm" c="dimmed" ta="center">
                No ships indexed yet. Run a Full Index Rebuild in Settings or open Elite Dangerous
                to sync your active Loadout and StoredShips.
              </Text>
            </Card>
          ) : (
            <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
              {overview.ships.map((ship) => (
                <Card
                  key={ship.id}
                  className="gv-card"
                  padding="md"
                  radius="md"
                  style={{ cursor: "pointer" }}
                  onClick={() => setSelectedShip(ship)}
                >
                  <Group justify="space-between" mb={6}>
                    <Group gap="xs">
                      <Text fw={700} size="md">
                        {ship.shipName || ship.shipType}
                      </Text>
                      {ship.shipIdent && (
                        <Badge size="xs" variant="outline" color="gray" className="gv-mono">
                          {ship.shipIdent}
                        </Badge>
                      )}
                    </Group>
                    {ship.isCurrent && (
                      <Badge size="xs" color="brand" variant="light">
                        Active
                      </Badge>
                    )}
                  </Group>
                  <Text size="xs" c="dimmed" mb="sm">
                    {ship.shipType}
                    {ship.locationSystem ? ` · ${ship.locationSystem}` : ""}
                  </Text>
                  <SimpleGrid cols={2} spacing="xs">
                    <Box>
                      <Text size="xs" c="dimmed">
                        Max Jump
                      </Text>
                      <Text size="sm" fw={600} className="gv-mono">
                        {ship.maxJumpRange > 0 ? `${ship.maxJumpRange.toFixed(2)} ly` : "—"}
                      </Text>
                    </Box>
                    <Box>
                      <Text size="xs" c="dimmed">
                        Cargo
                      </Text>
                      <Text size="sm" fw={600} className="gv-mono">
                        {ship.cargoCapacity > 0 ? `${ship.cargoCapacity} t` : "—"}
                      </Text>
                    </Box>
                    <Box>
                      <Text size="xs" c="dimmed">
                        Value
                      </Text>
                      <Text size="xs" fw={600} className="gv-mono">
                        {formatCredits(ship.hullValue + ship.modulesValue)}
                      </Text>
                    </Box>
                    <Box>
                      <Text size="xs" c="dimmed">
                        Rebuy
                      </Text>
                      <Text size="xs" fw={600} className="gv-mono">
                        {ship.rebuy > 0 ? formatCredits(ship.rebuy) : "—"}
                      </Text>
                    </Box>
                  </SimpleGrid>
                </Card>
              ))}
            </SimpleGrid>
          )}
        </Tabs.Panel>

        {/* Materials Tab */}
        <Tabs.Panel value="materials">
          <Card className="gv-card" padding="md" radius="md">
            <Stack gap="sm" mb="md">
              <Group justify="space-between" wrap="wrap" gap="sm">
                <Chip.Group
                  value={matCategory}
                  onChange={(v) => setMatCategory(typeof v === "string" ? v : "All")}
                >
                  <Group gap={6} wrap="wrap">
                    {MATERIAL_CATEGORIES.map((cat) => (
                      <Chip key={cat} value={cat} size="xs" variant="light">
                        {cat}
                      </Chip>
                    ))}
                  </Group>
                </Chip.Group>

                <TextInput
                  w={260}
                  size="xs"
                  placeholder="Filter materials..."
                  leftSection={<Search size={14} />}
                  value={matSearch}
                  onChange={(e) => setMatSearch(e.currentTarget.value)}
                />
              </Group>
            </Stack>

            {filteredMaterials.length === 0 ? (
              <Text size="sm" c="dimmed" ta="center" py="xl">
                No materials match the current filter.
              </Text>
            ) : (
              <ScrollArea.Autosize mah={500}>
                <Table highlightOnHover verticalSpacing="xs">
                  <Table.Thead>
                    {matTable.getHeaderGroups().map((hg) => (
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
                    {matTable.getRowModel().rows.map((row) => (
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

        {/* Engineers Tab */}
        <Tabs.Panel value="engineers">
          <Card className="gv-card" padding="md" radius="md">
            {overview.engineers.length === 0 ? (
              <Text size="sm" c="dimmed" ta="center" py="xl">
                No engineer progress indexed yet.
              </Text>
            ) : (
              <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="sm">
                {overview.engineers.map((eng) => {
                  const unlocked = eng.progress.toLowerCase() === "unlocked";
                  return (
                    <Box
                      key={eng.id}
                      p="sm"
                      style={{
                        borderRadius: 8,
                        border: "1px solid var(--gv-border)",
                      }}
                    >
                      <Group justify="space-between" mb={4}>
                        <Text fw={600} size="sm">
                          {eng.name}
                        </Text>
                        <Badge
                          size="xs"
                          color={unlocked ? "green" : eng.progress === "Invited" ? "yellow" : "gray"}
                          variant="light"
                        >
                          {eng.progress}
                        </Badge>
                      </Group>
                      <Group justify="space-between" mb={4}>
                        <Text size="xs" c="dimmed">
                          Grade {eng.rank} / 5
                        </Text>
                        <Text size="xs" c="dimmed" className="gv-mono">
                          {eng.rankProgress}%
                        </Text>
                      </Group>
                      <Progress
                        value={(eng.rank / 5) * 100}
                        color={eng.rank >= 5 ? "green" : "brand"}
                        size="xs"
                      />
                    </Box>
                  );
                })}
              </SimpleGrid>
            )}
          </Card>
        </Tabs.Panel>

        {/* Shopping List Tab */}
        <Tabs.Panel value="shopping">
          <Stack gap="md">
            <Card className="gv-card" padding="md" radius="md">
              <Title order={5} mb="sm">
                Add Material Goal
              </Title>
              <Group align="flex-end" wrap="wrap" gap="sm">
                <TextInput
                  label="Material Name"
                  placeholder="e.g. Pharmaceutical Isolators"
                  value={newMatName}
                  onChange={(e) => setNewMatName(e.currentTarget.value)}
                  style={{ flex: 2, minWidth: 200 }}
                />
                <Select
                  label="Category"
                  value={newMatCat}
                  onChange={(v) => v && setNewMatCat(v)}
                  data={["Raw", "Manufactured", "Encoded", "Odyssey Item", "Odyssey Component", "Odyssey Data"]}
                  w={165}
                />
                <NumberInput
                  label="Target"
                  value={newMatTarget}
                  onChange={(v) => setNewMatTarget(Number(v) || 1)}
                  min={1}
                  max={500}
                  w={95}
                />
                <TextInput
                  label="Blueprint / Note"
                  placeholder="e.g. G5 Dirty Drives"
                  value={newMatNote}
                  onChange={(e) => setNewMatNote(e.currentTarget.value)}
                  style={{ flex: 1, minWidth: 160 }}
                />
                <Button
                  leftSection={<Plus size={15} />}
                  disabled={!commanderId || !newMatName.trim()}
                  onClick={handleAddShoppingItem}
                >
                  Add
                </Button>
              </Group>
            </Card>

            <Card className="gv-card" padding="md" radius="md">
              {overview.shoppingList.length === 0 ? (
                <Text size="sm" c="dimmed" ta="center" py="lg">
                  Your shopping list is empty. Add goals above or click &ldquo;Pin&rdquo; on any
                  material in your inventory.
                </Text>
              ) : (
                <Table highlightOnHover verticalSpacing="sm">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Material</Table.Th>
                      <Table.Th>Category</Table.Th>
                      <Table.Th>Progress (In Stock / Target)</Table.Th>
                      <Table.Th>Note</Table.Th>
                      <Table.Th />
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {overview.shoppingList.map((item) => {
                      const have = materialStockLookup.get(item.materialName.toLowerCase()) ?? 0;
                      const done = have >= item.targetCount;
                      const pct = Math.min(100, Math.round((have / item.targetCount) * 100));
                      return (
                        <Table.Tr key={item.id}>
                          <Table.Td>
                            <Group gap="xs">
                              {done && <CheckCircle2 size={15} color="var(--mantine-color-green-5)" />}
                              <Text size="sm" fw={600}>
                                {item.materialName}
                              </Text>
                            </Group>
                          </Table.Td>
                          <Table.Td>
                            <Badge size="xs" variant="light">
                              {item.category}
                            </Badge>
                          </Table.Td>
                          <Table.Td w={220}>
                            <Group gap="xs">
                              <Progress
                                value={pct}
                                color={done ? "green" : "brand"}
                                size="sm"
                                style={{ flex: 1 }}
                              />
                              <Text size="xs" className="gv-mono">
                                {have}/{item.targetCount}
                              </Text>
                            </Group>
                          </Table.Td>
                          <Table.Td>
                            <Text size="xs" c="dimmed">
                              {item.note || "—"}
                            </Text>
                          </Table.Td>
                          <Table.Td ta="right">
                            <ActionIcon
                              size="sm"
                              color="red"
                              variant="subtle"
                              onClick={() => handleDeleteShoppingItem(item.id)}
                            >
                              <Trash2 size={14} />
                            </ActionIcon>
                          </Table.Td>
                        </Table.Tr>
                      );
                    })}
                  </Table.Tbody>
                </Table>
              )}
            </Card>
          </Stack>
        </Tabs.Panel>
      </Tabs>

      {/* Ship Loadout Drawer */}
      <Drawer
        opened={selectedShip !== null}
        onClose={() => setSelectedShip(null)}
        position="right"
        size="lg"
        title={
          selectedShip ? (
            <Group gap="xs">
              <Rocket size={18} />
              <Text fw={700}>
                {selectedShip.shipName || selectedShip.shipType}
              </Text>
              <Badge size="xs" variant="light">
                {selectedShip.shipType}
              </Badge>
            </Group>
          ) : null
        }
      >
        {selectedShip && (
          <Stack gap="md">
            <SimpleGrid cols={2} spacing="xs">
              <Card className="gv-card" padding="xs" radius="md">
                <Text size="xs" c="dimmed">
                  Max Jump Range
                </Text>
                <Text size="md" fw={700} className="gv-mono">
                  {selectedShip.maxJumpRange > 0 ? `${selectedShip.maxJumpRange.toFixed(2)} ly` : "—"}
                </Text>
              </Card>
              <Card className="gv-card" padding="xs" radius="md">
                <Text size="xs" c="dimmed">
                  Unladen Mass / Cargo
                </Text>
                <Text size="md" fw={700} className="gv-mono">
                  {selectedShip.unladenMass.toFixed(1)} t · {selectedShip.cargoCapacity} t
                </Text>
              </Card>
            </SimpleGrid>

            <Group justify="space-between" align="center">
              <Title order={5}>Installed Modules ({selectedShipModules.length})</Title>
              {selectedShipModules.length > 0 && (
                <Button
                  size="xs"
                  variant="light"
                  onClick={() => {
                    const exportJson = JSON.stringify(
                      {
                        event: "Loadout",
                        Ship: selectedShip.shipType,
                        ShipID: selectedShip.shipId,
                        ShipName: selectedShip.shipName,
                        ShipIdent: selectedShip.shipIdent,
                        HullValue: selectedShip.hullValue,
                        ModulesValue: selectedShip.modulesValue,
                        UnladenMass: selectedShip.unladenMass,
                        CargoCapacity: selectedShip.cargoCapacity,
                        MaxJumpRange: selectedShip.maxJumpRange,
                        Rebuy: selectedShip.rebuy,
                        Modules: selectedShipModules,
                      },
                      null,
                      2
                    );
                    navigator.clipboard?.writeText(exportJson).then(() => {
                      notifications.show({
                        color: "teal",
                        title: "Loadout JSON Copied",
                        message: "Paste directly into Coriolis or EDSY Import.",
                      });
                    });
                  }}
                >
                  Copy Coriolis / EDSY JSON
                </Button>
              )}
            </Group>
            {selectedShipModules.length === 0 ? (
              <Text size="sm" c="dimmed">
                Detailed module list is available once you board this ship in Elite Dangerous
                (triggers the <code className="gv-mono">Loadout</code> journal event).
              </Text>
            ) : (
              <ScrollArea.Autosize mah="calc(100vh - 240px)">
                <Stack gap={6}>
                  {selectedShipModules
                    .filter((m) => m.Slot && !m.Slot.startsWith("Decal") && !m.Slot.startsWith("PaintJob"))
                    .map((mod, idx) => (
                      <Box
                        key={`${mod.Slot}-${idx}`}
                        p="xs"
                        style={{
                          borderRadius: 6,
                          border: "1px solid var(--gv-border)",
                        }}
                      >
                        <Group justify="space-between" wrap="nowrap">
                          <div>
                            <Text size="xs" c="dimmed" className="gv-mono">
                              {mod.Slot}
                            </Text>
                            <Text size="sm" fw={500} className="gv-mono">
                              {mod.Item}
                            </Text>
                          </div>
                          {mod.Engineering?.BlueprintName && (
                            <Badge size="xs" color="orange" variant="light">
                              G{mod.Engineering.Level ?? "?"} {mod.Engineering.BlueprintName}
                            </Badge>
                          )}
                        </Group>
                        {(mod.Engineering?.ExperimentalEffect_Localised ||
                          mod.Engineering?.ExperimentalEffect) && (
                          <Text size="xs" c="teal" mt={2}>
                            Experimental:{" "}
                            {mod.Engineering.ExperimentalEffect_Localised ||
                              mod.Engineering.ExperimentalEffect}
                          </Text>
                        )}
                      </Box>
                    ))}
                </Stack>
              </ScrollArea.Autosize>
            )}
          </Stack>
        )}
      </Drawer>
    </Stack>
  );
}
