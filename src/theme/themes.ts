import { createTheme, type MantineColorsTuple, type MantineThemeOverride } from "@mantine/core";

export interface HorizonThemePreset {
  id: string;
  name: string;
  tagline: string;
  swatches: [string, string, string, string]; // [sidebar, primary, accent, canvas]
  brandScale: MantineColorsTuple;
  accentColor: string;
  radius: "sm" | "md" | "lg";
  light: {
    canvas: string;
    card: string;
    header: string;
    sidebar: string;
    sidebarText: string;
    sidebarMuted: string;
    sidebarActiveBg: string;
    border: string;
  };
  dark: {
    canvas: string;
    card: string;
    header: string;
    sidebar: string;
    sidebarText: string;
    sidebarMuted: string;
    sidebarActiveBg: string;
    border: string;
  };
}

export const HORIZON_THEMES: HorizonThemePreset[] = [
  {
    id: "aegean-azure",
    name: "Aegean Azure",
    tagline: "goover.dev Master — Sunlit sky mist, deep ocean & warm sun",
    swatches: ["#082f49", "#0284c7", "#f59e0b", "#edf7ff"],
    brandScale: [
      "#e6f6ff", "#cceaff", "#99d4ff", "#61bcff", "#34a7fa",
      "#1497f0", "#0284c7", "#036fa8", "#045c8c", "#054970",
    ],
    accentColor: "yellow",
    radius: "md",
    light: {
      canvas: "#edf7ff",
      card: "#ffffff",
      header: "#f7fbff",
      sidebar: "#082f49",
      sidebarText: "#f0f9ff",
      sidebarMuted: "#7eb4d6",
      sidebarActiveBg: "rgba(56, 189, 248, 0.22)",
      border: "#cce4f7",
    },
    dark: {
      canvas: "#061926",
      card: "#0b2538",
      header: "#081f30",
      sidebar: "#04111b",
      sidebarText: "#e8f6ff",
      sidebarMuted: "#73a6c7",
      sidebarActiveBg: "rgba(2, 132, 199, 0.28)",
      border: "#163b57",
    },
  },
  {
    id: "elite-amber",
    name: "Elite Amber HUD",
    tagline: "Crisp cockpit amber on deep space obsidian with high contrast",
    swatches: ["#140c06", "#f97316", "#38bdf8", "#111013"],
    brandScale: [
      "#fff4e6", "#ffe3c2", "#ffc585", "#ffa447", "#ff871a",
      "#f97316", "#e05d09", "#bd4905", "#993a05", "#7a2e06",
    ],
    accentColor: "cyan",
    radius: "sm",
    light: {
      canvas: "#fbf6f0",
      card: "#ffffff",
      header: "#fffaf5",
      sidebar: "#1f1208",
      sidebarText: "#fff7ed",
      sidebarMuted: "#c99f7d",
      sidebarActiveBg: "rgba(249, 115, 22, 0.24)",
      border: "#eedbc7",
    },
    dark: {
      canvas: "#0e0c0b",
      card: "#181412",
      header: "#13100e",
      sidebar: "#0a0807",
      sidebarText: "#fff3e6",
      sidebarMuted: "#b59272",
      sidebarActiveBg: "rgba(249, 115, 22, 0.26)",
      border: "#33251a",
    },
  },
  {
    id: "goover-signature",
    name: "gOOvER.dev Signature",
    tagline: "Official gOOvER.dev cyan & warm amber-gold",
    swatches: ["#08131a", "#0891b2", "#f59e0b", "#ecf9fc"],
    brandScale: [
      "#e4faff", "#c5f3fc", "#8ee6f8", "#54d8f3", "#26cbee",
      "#0dbde6", "#0891b2", "#067896", "#05617a", "#044a5e",
    ],
    accentColor: "yellow",
    radius: "md",
    light: {
      canvas: "#ecf9fc",
      card: "#ffffff",
      header: "#f7fdff",
      sidebar: "#08131a",
      sidebarText: "#f0fbff",
      sidebarMuted: "#7fa8b8",
      sidebarActiveBg: "rgba(34, 211, 238, 0.18)",
      border: "#c8eaf2",
    },
    dark: {
      canvas: "#061017",
      card: "#0c1b24",
      header: "#08151d",
      sidebar: "#040b10",
      sidebarText: "#e8f8fd",
      sidebarMuted: "#749bab",
      sidebarActiveBg: "rgba(245, 158, 11, 0.22)",
      border: "#163242",
    },
  },
  {
    id: "imperial-cyan",
    name: "Imperial Cyan",
    tagline: "Clean Gutamaya ice-cyan & deep navy cockpit styling",
    swatches: ["#071829", "#06b6d4", "#a78bfa", "#081320"],
    brandScale: [
      "#e5fbff", "#c2f4fc", "#85e8f8", "#47dbf4", "#1ecce9",
      "#06b6d4", "#0897b3", "#0a7b94", "#0b6176", "#0c4b5c",
    ],
    accentColor: "violet",
    radius: "md",
    light: {
      canvas: "#edf9fc",
      card: "#ffffff",
      header: "#f5fcfe",
      sidebar: "#071829",
      sidebarText: "#ecfeff",
      sidebarMuted: "#79adc4",
      sidebarActiveBg: "rgba(6, 182, 212, 0.24)",
      border: "#c7e7f0",
    },
    dark: {
      canvas: "#07111d",
      card: "#0d1c2e",
      header: "#091624",
      sidebar: "#040b14",
      sidebarText: "#e6faff",
      sidebarMuted: "#6c9bb5",
      sidebarActiveBg: "rgba(6, 182, 212, 0.25)",
      border: "#18334f",
    },
  },
  {
    id: "tactical-night",
    name: "Tactical Night Vision",
    tagline: "Low-glare crimson HUD for dark-room cockpit sessions",
    swatches: ["#140507", "#dc2626", "#f59e0b", "#120608"],
    brandScale: [
      "#ffebeb", "#ffd1d1", "#ffa1a1", "#ff6e6e", "#f74545",
      "#dc2626", "#bd1c1c", "#9c1616", "#7d1212", "#610e0e",
    ],
    accentColor: "orange",
    radius: "sm",
    light: {
      canvas: "#fdf2f2",
      card: "#ffffff",
      header: "#fff8f8",
      sidebar: "#1f080b",
      sidebarText: "#fef2f2",
      sidebarMuted: "#c98b90",
      sidebarActiveBg: "rgba(220, 38, 38, 0.24)",
      border: "#f2d0d3",
    },
    dark: {
      canvas: "#0f0507",
      card: "#1a0a0d",
      header: "#14070a",
      sidebar: "#0a0304",
      sidebarText: "#ffe8ea",
      sidebarMuted: "#b5747b",
      sidebarActiveBg: "rgba(220, 38, 38, 0.28)",
      border: "#38161b",
    },
  },
  {
    id: "nordic-forest",
    name: "Nordic Forest",
    tagline: "Deep pine sidebar, emerald & calm explorer tones",
    swatches: ["#0d2820", "#0d9468", "#ca8a04", "#eff7f3"],
    brandScale: [
      "#e7faf3", "#ccf2e4", "#9be3c8", "#65d3ab", "#3ac592",
      "#1eb881", "#0d9468", "#097f58", "#066c4a", "#03573b",
    ],
    accentColor: "yellow",
    radius: "md",
    light: {
      canvas: "#eff7f3",
      card: "#ffffff",
      header: "#f8fcfa",
      sidebar: "#0d2820",
      sidebarText: "#ecfdf5",
      sidebarMuted: "#86b8a6",
      sidebarActiveBg: "rgba(52, 211, 153, 0.2)",
      border: "#cde5d9",
    },
    dark: {
      canvas: "#081713",
      card: "#0f241d",
      header: "#0c1e18",
      sidebar: "#05110d",
      sidebarText: "#e6faf1",
      sidebarMuted: "#74a895",
      sidebarActiveBg: "rgba(16, 185, 129, 0.24)",
      border: "#1d3d32",
    },
  },
  {
    id: "holo-bridge",
    name: "Holo Bridge Console",
    tagline: "Deep void obsidian, gunmetal panels & electric cerulean telemetry",
    swatches: ["#060910", "#00a2ff", "#ffb03b", "#111824"],
    brandScale: [
      "#e6f7ff", "#bae7ff", "#8cd6ff", "#5cc4ff", "#2eb3ff",
      "#00a2ff", "#0084d4", "#0069ab", "#004f82", "#00375c",
    ],
    accentColor: "orange",
    radius: "sm",
    light: {
      canvas: "#eef4fa",
      card: "#ffffff",
      header: "#f6f9fc",
      sidebar: "#0b111c",
      sidebarText: "#e6f2ff",
      sidebarMuted: "#7d93ad",
      sidebarActiveBg: "rgba(0, 162, 255, 0.22)",
      border: "#cbd9e8",
    },
    dark: {
      canvas: "#070b12",
      card: "#111824",
      header: "#0b101a",
      sidebar: "#05080e",
      sidebarText: "#d8e9fa",
      sidebarMuted: "#6e859d",
      sidebarActiveBg: "rgba(0, 162, 255, 0.24)",
      border: "#223045",
    },
  },
  {
    id: "orbital-telemetry",
    name: "Orbital Telemetry",
    tagline: "Deep-space phosphor green & dark titanium exploration deck",
    swatches: ["#070d0b", "#00d97e", "#38bdf8", "#0d1714"],
    brandScale: [
      "#e5fff4", "#bffce2", "#8af7c9", "#52f0ae", "#24e696",
      "#00d97e", "#00b568", "#009153", "#006e3e", "#004d2b",
    ],
    accentColor: "cyan",
    radius: "sm",
    light: {
      canvas: "#edf8f3",
      card: "#ffffff",
      header: "#f5fcf9",
      sidebar: "#091712",
      sidebarText: "#e6fff4",
      sidebarMuted: "#73a892",
      sidebarActiveBg: "rgba(0, 217, 126, 0.22)",
      border: "#c5e6d7",
    },
    dark: {
      canvas: "#060c0a",
      card: "#0e1915",
      header: "#0a1310",
      sidebar: "#040807",
      sidebarText: "#daf7eb",
      sidebarMuted: "#638f7d",
      sidebarActiveBg: "rgba(0, 217, 126, 0.24)",
      border: "#1d382d",
    },
  },
];

export function getThemePreset(id: string): HorizonThemePreset {
  return HORIZON_THEMES.find((t) => t.id === id) ?? HORIZON_THEMES[0];
}

export function buildMantineTheme(preset: HorizonThemePreset): MantineThemeOverride {
  return createTheme({
    primaryColor: "brand",
    primaryShade: { light: 6, dark: 5 },
    colors: {
      brand: preset.brandScale,
    },
    defaultRadius: preset.radius,
    fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    fontFamilyMonospace: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
    headings: {
      fontFamily: "'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif",
      fontWeight: "600",
    },
  });
}

export function applyThemeCssVars(
  preset: HorizonThemePreset,
  colorScheme: "light" | "dark",
  uiScalePercent: number
): void {
  const tokens = colorScheme === "dark" ? preset.dark : preset.light;
  const root = document.documentElement;
  root.style.setProperty("--gv-canvas", tokens.canvas);
  root.style.setProperty("--gv-card", tokens.card);
  root.style.setProperty("--gv-header", tokens.header);
  root.style.setProperty("--gv-sidebar", tokens.sidebar);
  root.style.setProperty("--gv-sidebar-text", tokens.sidebarText);
  root.style.setProperty("--gv-sidebar-muted", tokens.sidebarMuted);
  root.style.setProperty("--gv-sidebar-active", tokens.sidebarActiveBg);
  root.style.setProperty("--gv-border", tokens.border);
  root.style.setProperty("--gv-brand", preset.brandScale[5]);
  const scale = Math.max(85, Math.min(130, uiScalePercent)) / 100;
  root.style.fontSize = `${16 * scale}px`;
}
