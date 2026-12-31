import { useEffect, useState } from "react";
import { Badge, Box, Group, Stack, Text } from "@mantine/core";
import { getBootstrapState, isTauriRuntime, subscribeLiveUpdates } from "../lib/tauri";
import type { BootstrapState } from "../types";

export function HudOverlayView() {
  const [state, setState] = useState<BootstrapState | null>(null);

  useEffect(() => {
    document.body.style.background = "transparent";
    document.documentElement.style.background = "transparent";

    if (!isTauriRuntime()) return;
    getBootstrapState(null).then(setState).catch(() => {});

    let unsub: (() => void) | undefined;
    subscribeLiveUpdates({
      onStatus: (liveStatus) => setState((p) => (p ? { ...p, liveStatus } : p)),
      onRoute: (navRoute) => setState((p) => (p ? { ...p, navRoute } : p)),
      onJournal: () => {
        getBootstrapState(null).then(setState).catch(() => {});
      },
    }).then((fn) => {
      unsub = fn;
    });
    return () => unsub?.();
  }, []);

  const cmdr = state?.commanders[0];
  const live = state?.liveStatus;
  const nextHop = state?.navRoute.hops[1]?.starSystem ?? state?.navRoute.hops[0]?.starSystem;

  return (
    <Box
      p="sm"
      style={{
        background: "rgba(6, 11, 20, 0.82)",
        border: "1px solid rgba(0, 162, 255, 0.45)",
        borderRadius: 10,
        color: "#e6f4ff",
        userSelect: "none",
        backdropFilter: "blur(6px)",
      }}
    >
      <Stack gap={6}>
        <Group justify="space-between" wrap="nowrap">
          <Text size="xs" fw={700} c="#00a2ff" className="gv-mono">
            ELITESTARLOG HUD
          </Text>
          <Group gap={4}>
            {live?.lowFuel && (
              <Badge size="xs" color="red" variant="filled">
                LOW FUEL
              </Badge>
            )}
            {live?.overheating && (
              <Badge size="xs" color="orange" variant="filled">
                HEAT
              </Badge>
            )}
            {live?.isInDanger && (
              <Badge size="xs" color="red" variant="filled">
                DANGER
              </Badge>
            )}
            <Badge size="xs" color={live?.available ? "teal" : "gray"} variant="dot">
              {live?.available ? "LIVE" : "IDLE"}
            </Badge>
          </Group>
        </Group>

        <Group justify="space-between">
          <div>
            <Text size="xs" c="dimmed">
              System
            </Text>
            <Text size="sm" fw={700} className="gv-mono">
              {cmdr?.lastSystem || "—"}
            </Text>
          </div>
          <div style={{ textAlign: "right" }}>
            <Text size="xs" c="dimmed">
              Next Hop
            </Text>
            <Text size="sm" fw={600} c="#ffb03b" className="gv-mono">
              {nextHop || "No Route"}
            </Text>
          </div>
        </Group>

        <Group justify="space-between" pt={4} style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
          <Text size="xs" className="gv-mono">
            PIPS: {live?.pips[0] ?? 0}/{live?.pips[1] ?? 0}/{live?.pips[2] ?? 0}
          </Text>
          <Text size="xs" className="gv-mono">
            FUEL: {(live?.fuelMain ?? 0).toFixed(1)}t
          </Text>
          <Text size="xs" className="gv-mono">
            CARGO: {live?.cargo ?? 0}t
          </Text>
        </Group>
      </Stack>
    </Box>
  );
}
