import { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Card,
  Group,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Coins, Compass, Crosshair, TrendingUp } from "lucide-react";
import { getAnalyticsOverview, isTauriRuntime } from "../lib/tauri";
import { formatCredits, type AnalyticsOverview } from "../types";

interface StatsPageProps {
  commanderId: number | null;
  refreshToken: number;
}

const EMPTY: AnalyticsOverview = {
  statisticsJson: "{}",
  statisticsUpdatedAt: "",
  dailyActivity: [],
  incomeByCategory: [],
  recentKills: [],
  killsByShip: [],
  totalBountiesEarned: 0,
  totalKills: 0,
  communityGoals: [],
};

export function StatsPage({ commanderId, refreshToken }: StatsPageProps) {
  const [data, setData] = useState<AnalyticsOverview>(EMPTY);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    getAnalyticsOverview(commanderId)
      .then(setData)
      .catch(() => setData(EMPTY));
  }, [commanderId, refreshToken]);

  const parsedStats = useMemo(() => {
    try {
      return JSON.parse(data.statisticsJson || "{}") as Record<string, Record<string, number>>;
    } catch {
      return {};
    }
  }, [data.statisticsJson]);

  const chartDaily = useMemo(
    () =>
      data.dailyActivity.map((d) => ({
        ...d,
        shortDate: d.date.slice(5),
        net: d.income - d.expense,
        incomeM: Number((d.income / 1_000_000).toFixed(2)),
        expenseM: Number((d.expense / 1_000_000).toFixed(2)),
      })),
    [data.dailyActivity]
  );

  const chartCategories = useMemo(
    () =>
      data.incomeByCategory.map((c) => ({
        category: c.category,
        millions: Number((c.total / 1_000_000).toFixed(2)),
      })),
    [data.incomeByCategory]
  );

  const exp = parsedStats.Exploration ?? {};
  const bank = parsedStats.Bank_Account ?? {};
  const combat = parsedStats.Combat ?? {};
  const trading = parsedStats.Trading ?? {};
  const exobio = parsedStats.Exobiology ?? {};

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Title order={2}>Commander Statistics &amp; Analytics</Title>
          <Text size="sm" c="dimmed">
            Lifetime Frontier telemetry from the Statistics journal event combined with 30-day activity and credit charts.
          </Text>
        </div>
        {data.statisticsUpdatedAt && (
          <Badge variant="light" color="brand" className="gv-mono">
            Snapshot: {data.statisticsUpdatedAt.slice(0, 10)}
          </Badge>
        )}
      </Group>

      {/* Lifetime KPI Strip */}
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="md">
        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" fw={600} tt="uppercase">Current Wealth</Text>
            <Coins size={15} />
          </Group>
          <Text size="xl" fw={700} className="gv-mono">
            {formatCredits(bank.Current_Wealth ?? 0)}
          </Text>
          <Text size="xs" c="dimmed">
            Ships spent: {formatCredits(bank.Spent_On_Ships ?? 0)}
          </Text>
        </Card>

        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" fw={600} tt="uppercase">Hyperspace Distance</Text>
            <Compass size={15} />
          </Group>
          <Text size="xl" fw={700} className="gv-mono">
            {(exp.Total_Hyperspace_Distance ?? 0).toLocaleString()} LY
          </Text>
          <Text size="xs" c="dimmed">
            {(exp.Total_Hyperspace_Jumps ?? 0).toLocaleString()} jumps · {(exp.Systems_Visited ?? 0).toLocaleString()} systems
          </Text>
        </Card>

        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" fw={600} tt="uppercase">Trade &amp; Exobiology</Text>
            <TrendingUp size={15} />
          </Group>
          <Text size="xl" fw={700} className="gv-mono">
            {formatCredits((trading.Market_Profits ?? 0) + (exobio.Organic_Data_Profits ?? 0))}
          </Text>
          <Text size="xs" c="dimmed">
            Trade: {formatCredits(trading.Market_Profits ?? 0)} · Exo: {formatCredits(exobio.Organic_Data_Profits ?? 0)}
          </Text>
        </Card>

        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb={4}>
            <Text size="xs" c="dimmed" fw={600} tt="uppercase">Combat Bounties</Text>
            <Crosshair size={15} />
          </Group>
          <Text size="xl" fw={700} className="gv-mono">
            {formatCredits(combat.Bounty_Hunting_Profit ?? data.totalBountiesEarned)}
          </Text>
          <Text size="xs" c="dimmed">
            {(combat.Bounties_Claimed ?? data.totalKills).toLocaleString()} claims · {(combat.Assassinations ?? 0).toLocaleString()} assassinations
          </Text>
        </Card>
      </SimpleGrid>

      {/* Interactive Charts */}
      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
        <Card className="gv-card" padding="lg" radius="md">
          <Group gap="xs" mb="sm">
            <BarChart3 size={16} />
            <Title order={4}>Daily Jumps &amp; Scans (Last 30 Days)</Title>
          </Group>
          <div style={{ width: "100%", height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={chartDaily}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="shortDate" stroke="#8b92a2" fontSize={11} />
                <YAxis stroke="#8b92a2" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#14171d",
                    border: "1px solid rgba(255,255,255,0.12)",
                    borderRadius: 8,
                  }}
                />
                <Bar dataKey="jumps" name="Jumps" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                <Bar dataKey="scans" name="Scans" fill="#2dd4bf" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="gv-card" padding="lg" radius="md">
          <Group gap="xs" mb="sm">
            <TrendingUp size={16} />
            <Title order={4}>Daily Credits Flow (Millions CR)</Title>
          </Group>
          <div style={{ width: "100%", height: 260 }}>
            <ResponsiveContainer>
              <AreaChart data={chartDaily}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="shortDate" stroke="#8b92a2" fontSize={11} />
                <YAxis stroke="#8b92a2" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#14171d",
                    border: "1px solid rgba(255,255,255,0.12)",
                    borderRadius: 8,
                  }}
                />
                <Area type="monotone" dataKey="incomeM" name="Income (M CR)" stroke="#22c55e" fill="rgba(34,197,94,0.22)" />
                <Area type="monotone" dataKey="expenseM" name="Expense (M CR)" stroke="#ef4444" fill="rgba(239,68,68,0.18)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </SimpleGrid>

      <Card className="gv-card" padding="lg" radius="md">
        <Title order={4} mb="sm">Income by Activity Category (Millions CR)</Title>
        {chartCategories.length === 0 ? (
          <Text size="sm" c="dimmed">
            No credit transactions recorded yet. Trade, explore, or turn in bounties to populate income analytics.
          </Text>
        ) : (
          <div style={{ width: "100%", height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={chartCategories} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis type="number" stroke="#8b92a2" fontSize={11} />
                <YAxis type="category" dataKey="category" stroke="#e2e8f0" fontSize={12} width={110} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#14171d",
                    border: "1px solid rgba(255,255,255,0.12)",
                    borderRadius: 8,
                  }}
                />
                <Bar dataKey="millions" name="Total (M CR)" fill="#f59e0b" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </Stack>
  );
}
