import { Badge, Card, Group, List, Stack, Text, ThemeIcon, Title } from "@mantine/core";
import { Compass, Layers, Radio } from "lucide-react";

interface RoadmapPlaceholderPageProps {
  section: "exploration" | "fleet" | "integrations";
}

const ROADMAP_CONTENT = {
  exploration: {
    phase: "Phase 2",
    title: "Exploration, Scans & Exobiology",
    subtitle: "Planned next — replacing 12 fragmented scan/star panels with one cohesive workspace",
    icon: <Compass size={26} />,
    color: "teal",
    items: [
      "Interactive system body hierarchy (Stars, Planets, Rings, Bio/Geo signals)",
      "FSS & DSS mapping progress with estimated payout calculator",
      "Exobiology 3-sample tracker with minimum clonal distance alerts",
      "One-click high-value planet highlights (ELW, WW, AW, Terraformables)",
    ],
  },
  fleet: {
    phase: "Phase 3",
    title: "Fleet, Materials & Engineering",
    subtitle: "Ships, loadouts, engineering blueprints and unified shopping list",
    icon: <Layers size={26} />,
    color: "orange",
    items: [
      "Ship hangar & live module loadout viewer (Coriolis / EDSY export)",
      "Raw, Manufactured, Encoded & Odyssey MicroResource inventory bars",
      "Engineering & Synthesis planner with missing-material shopping list",
      "Fleet Carrier, Colonisation & Powerplay 2.0 cycle tracking",
    ],
  },
  integrations: {
    phase: "Phase 4",
    title: "Community Sync & External Services",
    subtitle: "Visually separated provider cards with encrypted Windows Credential storage",
    icon: <Radio size={26} />,
    color: "blue",
    items: [
      "EDDN real-time relay with schema validation & queue monitor",
      "EDSM, Inara & Spansh profile/system sync with live connection test",
      "Frontier Companion API (CAPI) OAuth integration",
      "Optional token-authenticated LAN 2nd-screen mode",
    ],
  },
};

export function RoadmapPlaceholderPage({ section }: RoadmapPlaceholderPageProps) {
  const cfg = ROADMAP_CONTENT[section];
  return (
    <Card className="gv-card" padding="xl" radius="md" maw={760}>
      <Stack gap="md">
        <Group gap="md">
          <ThemeIcon size={48} radius="md" variant="light" color={cfg.color}>
            {cfg.icon}
          </ThemeIcon>
          <div>
            <Group gap="xs">
              <Title order={3}>{cfg.title}</Title>
              <Badge color={cfg.color} variant="light">
                {cfg.phase}
              </Badge>
            </Group>
            <Text size="sm" c="dimmed">
              {cfg.subtitle}
            </Text>
          </div>
        </Group>

        <List spacing="xs" size="sm" mt="xs">
          {cfg.items.map((item) => (
            <List.Item key={item}>{item}</List.Item>
          ))}
        </List>
      </Stack>
    </Card>
  );
}
