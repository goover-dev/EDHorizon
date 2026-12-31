import { useMemo, useState } from "react";
import {
  Badge,
  Box,
  Card,
  Group,
  ScrollArea,
  SimpleGrid,
  Stack,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import { Compass, Leaf, Mountain, Sparkles } from "lucide-react";
import { formatCredits, type SystemBodyRecord } from "../types";
import { PlanetBodySvg, StarBodySvg } from "./EliteIcons";

interface SystemMap2DProps {
  starSystem: string;
  bodies: SystemBodyRecord[];
}

interface BodyNode {
  body: SystemBodyRecord;
  moons: SystemBodyRecord[];
}

function isHighValueBody(b: SystemBodyRecord): boolean {
  return (
    b.subType === "Earthlike body" ||
    b.subType === "Water world" ||
    b.subType === "Ammonia world" ||
    Boolean(b.terraformState)
  );
}

export function SystemMap2D({ starSystem, bodies }: SystemMap2DProps) {
  const [selected, setSelected] = useState<SystemBodyRecord | null>(null);

  const { stars, planetGroups } = useMemo(() => {
    const sorted = [...bodies].sort((a, b) => a.bodyId - b.bodyId);
    const starList = sorted.filter((b) => b.bodyKind === "Star");
    const planets = sorted.filter((b) => b.bodyKind !== "Star");

    // Group moons under their parent planet by Elite naming convention (e.g. "Sol 3 a" -> parent "Sol 3")
    const nodes: BodyNode[] = [];
    const byName = new Map<string, BodyNode>();

    for (const p of planets) {
      const stripped = p.bodyName.replace(starSystem, "").trim();
      const parts = stripped.split(" ").filter(Boolean);
      const isMoon = parts.length >= 2 && /^[a-z]+$/.test(parts[parts.length - 1]);
      if (isMoon) {
        const parentName = `${starSystem} ${parts.slice(0, -1).join(" ")}`.trim();
        const parent = byName.get(parentName);
        if (parent) {
          parent.moons.push(p);
          continue;
        }
      }
      const node: BodyNode = { body: p, moons: [] };
      nodes.push(node);
      byName.set(p.bodyName, node);
    }

    return { stars: starList, planetGroups: nodes };
  }, [bodies, starSystem]);

  if (bodies.length === 0) {
    return (
      <Card className="gv-card" padding="xl" radius="md">
        <Text size="sm" c="dimmed" ta="center">
          No scanned bodies in this system yet. Honk with your Discovery Scanner or run FSS in Elite Dangerous to populate the 2D System Map.
        </Text>
      </Card>
    );
  }

  return (
    <Stack gap="md">
      <Card className="gv-card" padding="md" radius="md" style={{ background: "#090b0f" }}>
        <Group justify="space-between" mb="sm" wrap="wrap">
          <Group gap="xs">
            <Compass size={16} color="var(--color-primary)" />
            <Title order={5} className="gv-mono">
              {starSystem || "System Map"}
            </Title>
            <Badge size="xs" variant="light">
              {stars.length} Stars · {bodies.length - stars.length} Planets/Moons
            </Badge>
          </Group>
          <Group gap="xs">
            <Badge size="xs" variant="outline" color="cyan">
              Blue Arc = Landable
            </Badge>
            <Badge size="xs" variant="outline" color="teal">
              Dashed Ring = Terraformable
            </Badge>
            <Badge size="xs" variant="outline" color="green">
              Leaf = Bio Signals
            </Badge>
          </Group>
        </Group>

        <ScrollArea type="auto" offsetScrollbars>
          <Group align="flex-start" gap="lg" wrap="nowrap" py="md" px="sm">
            {/* Stars Column */}
            <Stack gap="md" align="center" style={{ minWidth: 96, borderRight: "1px solid rgba(255,255,255,0.08)", paddingRight: 16 }}>
              {stars.map((star) => {
                const isSel = selected?.id === star.id;
                return (
                  <Tooltip key={star.id} label={`${star.bodyName} (${star.subType})`} withArrow>
                    <Box
                      onClick={() => setSelected(star)}
                      p={6}
                      style={{
                        cursor: "pointer",
                        borderRadius: 8,
                        border: isSel ? "1.5px solid var(--color-primary)" : "1px solid transparent",
                        background: isSel ? "rgba(245,158,11,0.12)" : "transparent",
                        textAlign: "center",
                      }}
                    >
                      <StarBodySvg subType={star.subType} size={46} />
                      <Text size="xs" fw={700} className="gv-mono" mt={2}>
                        {star.bodyName.replace(starSystem, "").trim() || "Primary"}
                      </Text>
                      <Text size="10px" c="dimmed">
                        Class {star.subType}
                      </Text>
                    </Box>
                  </Tooltip>
                );
              })}
            </Stack>

            {/* Planets Row with nested Moons below */}
            <Group align="flex-start" gap="md" wrap="nowrap">
              {planetGroups.map(({ body, moons }) => {
                const isSel = selected?.id === body.id;
                const hv = isHighValueBody(body);
                const shortLabel = body.bodyName.replace(starSystem, "").trim() || body.bodyName;
                return (
                  <Stack key={body.id} gap="xs" align="center" style={{ minWidth: 88 }}>
                    <Box
                      onClick={() => setSelected(body)}
                      p={8}
                      style={{
                        cursor: "pointer",
                        borderRadius: 8,
                        border: isSel
                          ? "1.5px solid var(--color-primary)"
                          : hv
                            ? "1px solid rgba(45,212,191,0.45)"
                            : "1px solid rgba(255,255,255,0.06)",
                        background: isSel
                          ? "rgba(245,158,11,0.14)"
                          : hv
                            ? "rgba(20,184,166,0.08)"
                            : "rgba(255,255,255,0.02)",
                        textAlign: "center",
                        width: 92,
                      }}
                    >
                      <PlanetBodySvg
                        subType={body.subType}
                        landable={body.landable}
                        terraformable={Boolean(body.terraformState)}
                        hasAtmosphere={Boolean(body.atmosphere && body.atmosphere !== "None")}
                        size={40}
                      />
                      <Text size="xs" fw={700} className="gv-mono" mt={2} lineClamp={1}>
                        {shortLabel}
                      </Text>
                      <Text size="10px" c="dimmed" lineClamp={1}>
                        {body.subType.replace(" body", "")}
                      </Text>
                      <Group gap={3} justify="center" mt={4}>
                        {body.bioSignals > 0 && (
                          <Badge size="xs" color="green" variant="light" px={4}>
                            <Leaf size={9} style={{ marginRight: 2 }} />
                            {body.bioSignals}
                          </Badge>
                        )}
                        {body.geoSignals > 0 && (
                          <Badge size="xs" color="orange" variant="light" px={4}>
                            <Mountain size={9} style={{ marginRight: 2 }} />
                            {body.geoSignals}
                          </Badge>
                        )}
                        {body.isMapped && (
                          <Badge size="xs" color="teal" variant="filled" px={4}>
                            DSS
                          </Badge>
                        )}
                      </Group>
                    </Box>

                    {/* Nested Moons */}
                    {moons.length > 0 && (
                      <Stack gap={6} align="center" style={{ borderLeft: "1px dashed rgba(255,255,255,0.18)", paddingLeft: 10 }}>
                        {moons.map((moon) => {
                          const mSel = selected?.id === moon.id;
                          const mLabel = moon.bodyName.replace(starSystem, "").trim();
                          return (
                            <Box
                              key={moon.id}
                              onClick={() => setSelected(moon)}
                              p={5}
                              style={{
                                cursor: "pointer",
                                borderRadius: 6,
                                border: mSel ? "1px solid var(--color-primary)" : "1px solid rgba(255,255,255,0.05)",
                                background: mSel ? "rgba(245,158,11,0.14)" : "rgba(255,255,255,0.015)",
                                textAlign: "center",
                                width: 78,
                              }}
                            >
                              <PlanetBodySvg
                                subType={moon.subType}
                                landable={moon.landable}
                                terraformable={Boolean(moon.terraformState)}
                                hasAtmosphere={Boolean(moon.atmosphere && moon.atmosphere !== "None")}
                                size={26}
                              />
                              <Text size="10px" fw={600} className="gv-mono">
                                {mLabel}
                              </Text>
                              {moon.bioSignals > 0 && (
                                <Badge size="xs" color="green" variant="light" px={3}>
                                  Bio {moon.bioSignals}
                                </Badge>
                              )}
                            </Box>
                          );
                        })}
                      </Stack>
                    )}
                  </Stack>
                );
              })}
            </Group>
          </Group>
        </ScrollArea>
      </Card>

      {/* Clicked Body Inspector */}
      {selected && (
        <Card className="gv-card" padding="md" radius="md">
          <Group justify="space-between" mb="xs" wrap="wrap">
            <Group gap="xs">
              <Sparkles size={16} color="var(--color-primary)" />
              <Title order={4} className="gv-mono">
                {selected.bodyName}
              </Title>
              <Badge variant="light">{selected.subType || selected.bodyKind}</Badge>
              {selected.terraformState && <Badge color="teal">Terraformable</Badge>}
              {selected.landable && <Badge color="cyan">Landable</Badge>}
              {!selected.wasDiscovered && <Badge color="yellow">First Discovery!</Badge>}
            </Group>
            <Badge size="lg" color="green" variant="light" className="gv-mono">
              Est. {formatCredits(selected.estimatedValue)}
            </Badge>
          </Group>

          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs">
            <div>
              <Text size="xs" c="dimmed">Distance to Arrival</Text>
              <Text size="sm" fw={600} className="gv-mono">{selected.distanceLs.toLocaleString(undefined, { maximumFractionDigits: 1 })} ls</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">Radius / Mass</Text>
              <Text size="sm" fw={600} className="gv-mono">
                {selected.radiusKm > 0 ? `${Math.round(selected.radiusKm).toLocaleString()} km` : "—"} · {selected.massEm > 0 ? `${selected.massEm.toFixed(3)} EM` : "—"}
              </Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">Atmosphere / Volcanism</Text>
              <Text size="sm" fw={600}>
                {selected.atmosphere || "None"} / {selected.volcanism || "None"}
              </Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">Signals &amp; Mapping</Text>
              <Text size="sm" fw={600}>
                Bio: {selected.bioSignals} · Geo: {selected.geoSignals} · {selected.isMapped ? "Mapped" : "Unmapped"}
              </Text>
            </div>
          </SimpleGrid>
        </Card>
      )}
    </Stack>
  );
}
