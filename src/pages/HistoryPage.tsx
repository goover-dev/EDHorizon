import { useEffect, useRef, useState } from "react";
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  Chip,
  Group,
  Pagination,
  Stack,
  Text,
  TextInput,
  Title,
  Tooltip,
} from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { useVirtualizer } from "@tanstack/react-virtual";
import { RefreshCw, Search, X } from "lucide-react";
import { queryJournalEvents } from "../lib/tauri";
import {
  CATEGORY_META,
  formatTimestamp,
  type CategoryCount,
  type JournalEventRecord,
} from "../types";

interface HistoryPageProps {
  commanderId: number | null;
  categories: CategoryCount[];
  refreshToken: number;
  onRescan: () => void;
  rescanning: boolean;
  onSelectEvent: (ev: JournalEventRecord) => void;
}

const PAGE_SIZE = 200;

export function HistoryPage({
  commanderId,
  categories,
  refreshToken,
  onRescan,
  rescanning,
  onSelectEvent,
}: HistoryPageProps) {
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebouncedValue(search, 220);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<JournalEventRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const parentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPage(1);
  }, [commanderId, debouncedSearch, selectedCategory]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    queryJournalEvents({
      commanderId,
      search: debouncedSearch || null,
      category: selectedCategory === "all" ? null : selectedCategory,
      eventType: null,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    })
      .then((res) => {
        if (!cancelled) {
          setItems(res.items);
          setTotal(res.total);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setItems([]);
          setTotal(0);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [commanderId, debouncedSearch, selectedCategory, page, refreshToken]);

  const rowVirtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 44,
    overscan: 12,
  });

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <Stack gap="md" h="calc(100vh - 104px)">
      {/* Header & Search Controls */}
      <Card className="gv-card" padding="md" radius="md">
        <Stack gap="sm">
          <Group justify="space-between" wrap="wrap" gap="sm">
            <div>
              <Title order={3}>Travel History & Journal Stream</Title>
              <Text size="xs" c="dimmed">
                {total.toLocaleString()} matching events indexed in local SQLite (WAL)
              </Text>
            </div>
            <Group gap="xs">
              <TextInput
                w={300}
                placeholder="Search system, station, event, summary..."
                leftSection={<Search size={15} />}
                rightSection={
                  search ? (
                    <ActionIcon size="xs" variant="subtle" onClick={() => setSearch("")}>
                      <X size={13} />
                    </ActionIcon>
                  ) : null
                }
                value={search}
                onChange={(e) => setSearch(e.currentTarget.value)}
              />
              <Tooltip label="Scan for new journal entries">
                <Button
                  variant="light"
                  leftSection={<RefreshCw size={15} />}
                  loading={rescanning}
                  onClick={onRescan}
                >
                  Sync
                </Button>
              </Tooltip>
            </Group>
          </Group>

          {/* Category Filter Chips */}
          <Chip.Group
            value={selectedCategory}
            onChange={(val) => setSelectedCategory(typeof val === "string" ? val : "all")}
          >
            <Group gap={6} wrap="wrap">
              <Chip value="all" size="xs" variant="light">
                All
              </Chip>
              {categories.map((cat) => {
                const meta = CATEGORY_META[cat.category] ?? {
                  label: cat.category,
                  color: "gray",
                };
                return (
                  <Chip key={cat.category} value={cat.category} size="xs" variant="light" color={meta.color}>
                    {meta.label} ({cat.count.toLocaleString()})
                  </Chip>
                );
              })}
            </Group>
          </Chip.Group>
        </Stack>
      </Card>

      {/* Virtualized Event Table */}
      <Card
        className="gv-card"
        padding={0}
        radius="md"
        style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}
      >
        {/* Sticky Table Header */}
        <Box
          px="md"
          py={10}
          style={{
            borderBottom: "1px solid var(--gv-border)",
            display: "grid",
            gridTemplateColumns: "165px 150px 180px 1fr",
            gap: "12px",
            fontSize: "0.75rem",
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            opacity: 0.75,
          }}
        >
          <span>Timestamp</span>
          <span>Event</span>
          <span>Star System</span>
          <span>Summary</span>
        </Box>

        {/* Scrollable Virtual Container */}
        <Box ref={parentRef} style={{ flex: 1, overflow: "auto" }}>
          {items.length === 0 ? (
            <Text size="sm" c="dimmed" ta="center" py="xl">
              {loading ? "Loading journal events..." : "No events match your current filters."}
            </Text>
          ) : (
            <Box
              style={{
                height: `${rowVirtualizer.getTotalSize()}px`,
                width: "100%",
                position: "relative",
              }}
            >
              {rowVirtualizer.getVirtualItems().map((vRow) => {
                const ev = items[vRow.index];
                const meta = CATEGORY_META[ev.category] ?? {
                  label: ev.category,
                  color: "gray",
                };
                return (
                  <Box
                    key={ev.id}
                    className="gv-history-row"
                    px="md"
                    onClick={() => onSelectEvent(ev)}
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      height: `${vRow.size}px`,
                      transform: `translateY(${vRow.start}px)`,
                      display: "grid",
                      gridTemplateColumns: "165px 150px 180px 1fr",
                      gap: "12px",
                      alignItems: "center",
                    }}
                  >
                    <Text size="xs" c="dimmed" className="gv-mono" truncate>
                      {formatTimestamp(ev.timestamp)}
                    </Text>
                    <div>
                      <Badge size="xs" color={meta.color} variant="light">
                        {ev.eventType}
                      </Badge>
                    </div>
                    <Text size="xs" fw={500} className="gv-mono" truncate>
                      {ev.starSystem || "—"}
                    </Text>
                    <Text size="sm" truncate>
                      {ev.summary}
                    </Text>
                  </Box>
                );
              })}
            </Box>
          )}
        </Box>

        {/* Footer Pagination */}
        <Group
          justify="space-between"
          px="md"
          py="xs"
          style={{ borderTop: "1px solid var(--gv-border)" }}
        >
          <Text size="xs" c="dimmed">
            Showing {items.length > 0 ? (page - 1) * PAGE_SIZE + 1 : 0}–
            {(page - 1) * PAGE_SIZE + items.length} of {total.toLocaleString()}
          </Text>
          <Pagination value={page} onChange={setPage} total={totalPages} size="sm" />
        </Group>
      </Card>
    </Stack>
  );
}
