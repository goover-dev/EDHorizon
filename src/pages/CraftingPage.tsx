import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  Chip,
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
  TextInput,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  ArrowLeftRight,
  FlaskConical,
  Hammer,
  Pickaxe,
  Plus,
  RefreshCw,
  Search,
  Store,
  Wrench,
} from "lucide-react";
import {
  getCraftingOverview,
  isTauriRuntime,
  upsertShoppingItem,
} from "../lib/tauri";
import {
  formatCredits,
  formatTimestamp,
  type BlueprintStatus,
  type CraftingOverview,
} from "../types";

interface CraftingPageProps {
  commanderId: number | null;
  refreshToken: number;
}

const EMPTY_CRAFTING: CraftingOverview = {
  blueprints: [],
  synthesis: [],
  market: null,
  outfitting: null,
  shipyard: null,
  prospectorLogs: [],
  refinedTotals: [],
};

export function CraftingPage({ commanderId, refreshToken }: CraftingPageProps) {
  const [data, setData] = useState<CraftingOverview>(EMPTY_CRAFTING);
  const [bpGroup, setBpGroup] = useState<string>("All");
  const [bpSearch, setBpSearch] = useState("");
  const [marketSearch, setMarketSearch] = useState("");

  // Material Trader Calculator state
  const [srcGrade, setSrcGrade] = useState<string>("5");
  const [dstGrade, setDstGrade] = useState<string>("4");
  const [crossCategory, setCrossCategory] = useState(false);
  const [desiredUnits, setDesiredUnits] = useState<number>(12);

  const loadData = useCallback(async () => {
    if (!isTauriRuntime()) return;
    try {
      const ov = await getCraftingOverview(commanderId);
      setData(ov);
    } catch (err) {
      notifications.show({
        color: "red",
        title: "Failed to load crafting & station data",
        message: String(err),
      });
    }
  }, [commanderId]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshToken]);

  const filteredBlueprints = useMemo(() => {
    const q = bpSearch.trim().toLowerCase();
    return data.blueprints.filter((b) => {
      if (bpGroup !== "All" && b.group !== bpGroup) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.module.toLowerCase().includes(q) ||
        b.engineerHint.toLowerCase().includes(q) ||
        b.ingredients.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [data.blueprints, bpGroup, bpSearch]);

  const filteredMarket = useMemo(() => {
    const items = data.market?.items ?? [];
    const q = marketSearch.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q)
    );
  }, [data.market, marketSearch]);

  // Official Elite Dangerous Material Trader ratios
  // Same row: down-trading gives 3^(src - dst) per 1 source; up-trading costs 6^(dst - src) per 1 target.
  // Cross-row: adds 1 extra 6:1 penalty (equivalent to +1 up-trade step).
  const traderCalc = useMemo(() => {
    const s = Number(srcGrade) || 5;
    const d = Number(dstGrade) || 4;
    const diff = d - s; // positive = up-trading, negative = down-trading
    let srcPerTarget = 1;
    let targetPerSrc = 1;

    if (!crossCategory) {
      if (diff === 0) {
        srcPerTarget = 1;
        targetPerSrc = 1;
      } else if (diff < 0) {
        // Down-trade: 1 source -> 3^|diff| targets
        targetPerSrc = Math.pow(3, Math.abs(diff));
        srcPerTarget = 1 / targetPerSrc;
      } else {
        // Up-trade: 6^diff source -> 1 target
        srcPerTarget = Math.pow(6, diff);
        targetPerSrc = 1 / srcPerTarget;
      }
    } else {
      // Cross-category penalty: 6:1 at same grade
      if (diff === 0) {
        srcPerTarget = 6;
        targetPerSrc = 1 / 6;
      } else if (diff < 0) {
        // Down-trade cross-category: 6 source -> 3^|diff| targets
        const ratio = Math.pow(3, Math.abs(diff)) / 6;
        if (ratio >= 1) {
          targetPerSrc = ratio;
          srcPerTarget = 1 / ratio;
        } else {
          srcPerTarget = Math.ceil(6 / Math.pow(3, Math.abs(diff)));
          targetPerSrc = 1 / srcPerTarget;
        }
      } else {
        // Up-trade cross-category: 6^(diff + 1) source -> 1 target
        srcPerTarget = Math.pow(6, diff + 1);
        targetPerSrc = 1 / srcPerTarget;
      }
    }

    const requiredSource = Math.max(1, Math.ceil(desiredUnits * srcPerTarget));
    const receivedTarget = Math.floor(requiredSource * targetPerSrc);
    return { srcPerTarget, targetPerSrc, requiredSource, receivedTarget };
  }, [srcGrade, dstGrade, crossCategory, desiredUnits]);

  const handlePinMissing = async (bp: BlueprintStatus) => {
    if (!commanderId) return;
    const missing = bp.ingredients.filter((i) => i.owned < i.required);
    const list = missing.length > 0 ? missing : bp.ingredients;
    try {
      for (const ing of list) {
        await upsertShoppingItem({
          commanderId,
          materialName: ing.name,
          category: ing.category,
          targetCount: Math.max(ing.required * 5, ing.owned + ing.required),
          note: `${bp.module} — ${bp.name}`,
        });
      }
      notifications.show({
        color: "green",
        title: "Added to Shopping List",
        message: `${list.length} material(s) for ${bp.name} pinned in Fleet & Eng.`,
      });
    } catch (err) {
      notifications.show({ color: "red", title: "Pin Failed", message: String(err) });
    }
  };

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Title order={2}>Engineering, Synthesis, Station &amp; Mining</Title>
          <Text size="sm" c="dimmed">
            Live-checked blueprint recipes, synthesis craft counts, Material Trader ratios, docked station markets &amp; prospector logs.
          </Text>
        </div>
        <Button
          size="xs"
          variant="light"
          leftSection={<RefreshCw size={14} />}
          onClick={loadData}
        >
          Refresh Station &amp; Stock
        </Button>
      </Group>

      <Tabs defaultValue="blueprints" variant="outline" radius="md">
        <Tabs.List mb="md">
          <Tabs.Tab value="blueprints" leftSection={<Wrench size={15} />}>
            Blueprints ({data.blueprints.length})
          </Tabs.Tab>
          <Tabs.Tab value="synthesis" leftSection={<FlaskConical size={15} />}>
            Synthesis ({data.synthesis.length})
          </Tabs.Tab>
          <Tabs.Tab value="trader" leftSection={<ArrowLeftRight size={15} />}>
            Material Trader
          </Tabs.Tab>
          <Tabs.Tab value="station" leftSection={<Store size={15} />}>
            Station Intel
          </Tabs.Tab>
          <Tabs.Tab value="mining" leftSection={<Pickaxe size={15} />}>
            Mining Log ({data.prospectorLogs.length})
          </Tabs.Tab>
        </Tabs.List>

        {/* TAB 1: ENGINEERING BLUEPRINTS */}
        <Tabs.Panel value="blueprints">
          <Stack gap="md">
            <Group justify="space-between" wrap="wrap">
              <Chip.Group
                value={bpGroup}
                onChange={(v) => setBpGroup(typeof v === "string" ? v : "All")}
              >
                <Group gap={6}>
                  {["All", "FSD", "Thrusters", "Power", "Shields & Hull", "Exploration", "Weapons", "Odyssey"].map(
                    (g) => (
                      <Chip key={g} value={g} size="xs">
                        {g}
                      </Chip>
                    )
                  )}
                </Group>
              </Chip.Group>

              <TextInput
                size="xs"
                w={240}
                placeholder="Search blueprint or material..."
                leftSection={<Search size={14} />}
                value={bpSearch}
                onChange={(e) => setBpSearch(e.currentTarget.value)}
              />
            </Group>

            <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }} spacing="md">
              {filteredBlueprints.map((bp) => (
                <Card key={bp.id} className="gv-card" padding="md" radius="md">
                  <Stack gap="xs" justify="space-between" h="100%">
                    <div>
                      <Group justify="space-between" mb={4}>
                        <Badge size="xs" variant="light">
                          {bp.module}
                        </Badge>
                        <Badge
                          size="xs"
                          color={bp.craftableCount > 0 ? "teal" : "red"}
                          variant="light"
                          className="gv-mono"
                        >
                          {bp.craftableCount > 0 ? `Craftable ×${bp.craftableCount}` : "Missing Mats"}
                        </Badge>
                      </Group>
                      <Title order={5}>{bp.name}</Title>
                      <Text size="xs" c="dimmed" mb="xs">
                        {bp.engineerHint}
                      </Text>

                      <Stack gap={4}>
                        {bp.ingredients.map((ing) => {
                          const ok = ing.owned >= ing.required;
                          return (
                            <Group key={ing.name} justify="space-between">
                              <Text size="xs">{ing.name}</Text>
                              <Badge
                                size="xs"
                                variant="outline"
                                color={ok ? "teal" : "red"}
                                className="gv-mono"
                              >
                                {ing.owned} / {ing.required}
                              </Badge>
                            </Group>
                          );
                        })}
                      </Stack>
                    </div>

                    <Button
                      size="xs"
                      variant="light"
                      leftSection={<Plus size={13} />}
                      disabled={!commanderId}
                      onClick={() => handlePinMissing(bp)}
                    >
                      Pin to Shopping List
                    </Button>
                  </Stack>
                </Card>
              ))}
            </SimpleGrid>
          </Stack>
        </Tabs.Panel>

        {/* TAB 2: SYNTHESIS */}
        <Tabs.Panel value="synthesis">
          <SimpleGrid cols={{ base: 1, md: 2, xl: 3 }} spacing="md">
            {data.synthesis.map((syn) => (
              <Card key={syn.id} className="gv-card" padding="md" radius="md">
                <Group justify="space-between" mb={4}>
                  <Badge size="xs" variant="light" color="cyan">
                    {syn.tier}
                  </Badge>
                  <Badge
                    size="xs"
                    color={syn.craftableCount > 0 ? "green" : "gray"}
                    variant="light"
                    className="gv-mono"
                  >
                    Can Craft ×{syn.craftableCount}
                  </Badge>
                </Group>
                <Title order={5}>{syn.name}</Title>
                <Text size="xs" c="dimmed" mb="sm">
                  {syn.effect}
                </Text>
                <Stack gap={4}>
                  {syn.ingredients.map((ing) => (
                    <Group key={ing.name} justify="space-between">
                      <Text size="xs">{ing.name}</Text>
                      <Badge
                        size="xs"
                        variant="outline"
                        color={ing.owned >= ing.required ? "teal" : "red"}
                        className="gv-mono"
                      >
                        {ing.owned} / {ing.required}
                      </Badge>
                    </Group>
                  ))}
                </Stack>
              </Card>
            ))}
          </SimpleGrid>
        </Tabs.Panel>

        {/* TAB 3: MATERIAL TRADER CALCULATOR */}
        <Tabs.Panel value="trader">
          <Card className="gv-card" padding="lg" radius="md" maw={760}>
            <Stack gap="md">
              <Group gap="xs">
                <Hammer size={18} />
                <Title order={4}>Material Trader Exchange Calculator</Title>
              </Group>
              <Text size="xs" c="dimmed">
                Uses official Elite Dangerous Material Trader ratios (3:1 down-trade within row, 6:1 up-trade &amp; cross-category penalty).
              </Text>

              <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
                <Select
                  label="Source Material Grade"
                  value={srcGrade}
                  onChange={(v) => setSrcGrade(v || "5")}
                  data={[
                    { value: "1", label: "Grade 1 (Very Common)" },
                    { value: "2", label: "Grade 2 (Common)" },
                    { value: "3", label: "Grade 3 (Standard)" },
                    { value: "4", label: "Grade 4 (Rare)" },
                    { value: "5", label: "Grade 5 (Very Rare)" },
                  ]}
                />
                <Select
                  label="Target Material Grade"
                  value={dstGrade}
                  onChange={(v) => setDstGrade(v || "4")}
                  data={[
                    { value: "1", label: "Grade 1 (Very Common)" },
                    { value: "2", label: "Grade 2 (Common)" },
                    { value: "3", label: "Grade 3 (Standard)" },
                    { value: "4", label: "Grade 4 (Rare)" },
                    { value: "5", label: "Grade 5 (Very Rare)" },
                  ]}
                />
                <NumberInput
                  label="Target Units Needed"
                  min={1}
                  max={300}
                  value={desiredUnits}
                  onChange={(v) => setDesiredUnits(Number(v) || 1)}
                />
              </SimpleGrid>

              <Switch
                label="Cross-category trade (different material row — 6:1 penalty)"
                checked={crossCategory}
                onChange={(e) => setCrossCategory(e.currentTarget.checked)}
              />

              <SimpleGrid cols={2} spacing="md">
                <Card withBorder padding="md" radius="md">
                  <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
                    Source Units Required
                  </Text>
                  <Text size="xl" fw={700} className="gv-mono" c="orange">
                    {traderCalc.requiredSource.toLocaleString()} × Grade {srcGrade}
                  </Text>
                </Card>
                <Card withBorder padding="md" radius="md">
                  <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
                    Target Units Received
                  </Text>
                  <Text size="xl" fw={700} className="gv-mono" c="teal">
                    {traderCalc.receivedTarget.toLocaleString()} × Grade {dstGrade}
                  </Text>
                </Card>
              </SimpleGrid>
            </Stack>
          </Card>
        </Tabs.Panel>

        {/* TAB 4: STATION INTEL */}
        <Tabs.Panel value="station">
          <Stack gap="md">
            {/* Market */}
            <Card className="gv-card" padding="md" radius="md">
              <Group justify="space-between" mb="sm" wrap="wrap">
                <div>
                  <Title order={4}>
                    Station Commodity Market
                    {data.market ? ` — ${data.market.stationName} (${data.market.starSystem})` : ""}
                  </Title>
                  <Text size="xs" c="dimmed">
                    Reads live <code>Market.json</code> whenever you open Commodities Market while docked.
                  </Text>
                </div>
                <TextInput
                  size="xs"
                  w={220}
                  placeholder="Filter commodity..."
                  leftSection={<Search size={14} />}
                  value={marketSearch}
                  onChange={(e) => setMarketSearch(e.currentTarget.value)}
                />
              </Group>

              {!data.market || filteredMarket.length === 0 ? (
                <Text size="sm" c="dimmed" ta="center" py="md">
                  No active <code>Market.json</code> data available. Open a station&apos;s Commodities Market in-game.
                </Text>
              ) : (
                <ScrollArea.Autosize mah={360}>
                  <Table striped highlightOnHover withTableBorder>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>Commodity</Table.Th>
                        <Table.Th>Category</Table.Th>
                        <Table.Th>Buy</Table.Th>
                        <Table.Th>Sell</Table.Th>
                        <Table.Th>Stock</Table.Th>
                        <Table.Th>Demand</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {filteredMarket.map((item) => (
                        <Table.Tr key={item.name}>
                          <Table.Td fw={600}>{item.name}</Table.Td>
                          <Table.Td>{item.category}</Table.Td>
                          <Table.Td className="gv-mono">
                            {item.buyPrice > 0 ? formatCredits(item.buyPrice) : "—"}
                          </Table.Td>
                          <Table.Td className="gv-mono">
                            {item.sellPrice > 0 ? formatCredits(item.sellPrice) : "—"}
                          </Table.Td>
                          <Table.Td className="gv-mono">{item.stock.toLocaleString()}</Table.Td>
                          <Table.Td className="gv-mono">{item.demand.toLocaleString()}</Table.Td>
                        </Table.Tr>
                      ))}
                    </Table.Tbody>
                  </Table>
                </ScrollArea.Autosize>
              )}
            </Card>

            <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
              {/* Shipyard */}
              <Card className="gv-card" padding="md" radius="md">
                <Title order={5} mb="xs">
                  Shipyard {data.shipyard ? `— ${data.shipyard.stationName}` : ""}
                </Title>
                {!data.shipyard || data.shipyard.ships.length === 0 ? (
                  <Text size="xs" c="dimmed">
                    Open a station Shipyard in-game to populate <code>Shipyard.json</code>.
                  </Text>
                ) : (
                  <ScrollArea.Autosize mah={260}>
                    <Table striped withTableBorder>
                      <Table.Thead>
                        <Table.Tr>
                          <Table.Th>Ship</Table.Th>
                          <Table.Th style={{ textAlign: "right" }}>Price</Table.Th>
                        </Table.Tr>
                      </Table.Thead>
                      <Table.Tbody>
                        {data.shipyard.ships.map((s) => (
                          <Table.Tr key={s.shipType}>
                            <Table.Td fw={600}>{s.shipType}</Table.Td>
                            <Table.Td className="gv-mono" style={{ textAlign: "right" }}>
                              {formatCredits(s.shipPrice)}
                            </Table.Td>
                          </Table.Tr>
                        ))}
                      </Table.Tbody>
                    </Table>
                  </ScrollArea.Autosize>
                )}
              </Card>

              {/* Outfitting */}
              <Card className="gv-card" padding="md" radius="md">
                <Title order={5} mb="xs">
                  Outfitting {data.outfitting ? `— ${data.outfitting.stationName}` : ""}
                </Title>
                {!data.outfitting || data.outfitting.items.length === 0 ? (
                  <Text size="xs" c="dimmed">
                    Open station Outfitting in-game to populate <code>Outfitting.json</code>.
                  </Text>
                ) : (
                  <ScrollArea.Autosize mah={260}>
                    <Table striped withTableBorder>
                      <Table.Thead>
                        <Table.Tr>
                          <Table.Th>Module</Table.Th>
                          <Table.Th style={{ textAlign: "right" }}>Price</Table.Th>
                        </Table.Tr>
                      </Table.Thead>
                      <Table.Tbody>
                        {data.outfitting.items.slice(0, 120).map((m, idx) => (
                          <Table.Tr key={`${m.name}-${idx}`}>
                            <Table.Td className="gv-mono">{m.name}</Table.Td>
                            <Table.Td className="gv-mono" style={{ textAlign: "right" }}>
                              {formatCredits(m.buyPrice)}
                            </Table.Td>
                          </Table.Tr>
                        ))}
                      </Table.Tbody>
                    </Table>
                  </ScrollArea.Autosize>
                )}
              </Card>
            </SimpleGrid>
          </Stack>
        </Tabs.Panel>

        {/* TAB 5: MINING TELEMETRY */}
        <Tabs.Panel value="mining">
          <Stack gap="md">
            {data.refinedTotals.length > 0 && (
              <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
                {data.refinedTotals.slice(0, 8).map((r) => (
                  <Card key={r.commodity} className="gv-card" padding="sm" radius="md">
                    <Text size="xs" c="dimmed">
                      Refined Total
                    </Text>
                    <Text size="sm" fw={600}>
                      {r.commodity}
                    </Text>
                    <Text size="lg" fw={700} className="gv-mono" c="teal">
                      {r.tons.toLocaleString()} t
                    </Text>
                  </Card>
                ))}
              </SimpleGrid>
            )}

            <Card className="gv-card" padding="md" radius="md">
              <Title order={5} mb="sm">
                Prospected Asteroid Log
              </Title>
              {data.prospectorLogs.length === 0 ? (
                <Text size="sm" c="dimmed" ta="center" py="lg">
                  No prospected asteroids recorded yet. Fire a Prospector Limpet in-game to log asteroid composition &amp; core motherlodes.
                </Text>
              ) : (
                <ScrollArea.Autosize mah={420}>
                  <Table striped highlightOnHover withTableBorder>
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>Time</Table.Th>
                        <Table.Th>System</Table.Th>
                        <Table.Th>Content</Table.Th>
                        <Table.Th>Core Motherlode</Table.Th>
                        <Table.Th>Composition</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {data.prospectorLogs.map((p) => (
                        <Table.Tr key={p.id}>
                          <Table.Td className="gv-mono" style={{ whiteSpace: "nowrap" }}>
                            {formatTimestamp(p.timestamp)}
                          </Table.Td>
                          <Table.Td className="gv-mono">{p.starSystem || "—"}</Table.Td>
                          <Table.Td>
                            <Badge
                              size="xs"
                              color={p.content.toLowerCase().includes("high") ? "teal" : "gray"}
                              variant="light"
                            >
                              {p.content}
                            </Badge>
                          </Table.Td>
                          <Table.Td>
                            {p.motherlode ? (
                              <Badge size="xs" color="yellow" variant="light">
                                {p.motherlode}
                              </Badge>
                            ) : (
                              "—"
                            )}
                          </Table.Td>
                          <Table.Td>{p.materialsSummary || "—"}</Table.Td>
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
