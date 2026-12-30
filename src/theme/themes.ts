import { createTheme, type MantineColorsTuple, type MantineThemeOverride } from "@mantine/core";

export interface CockpitThemeConfig {
  presetId: string;
  primaryHex: string;
  primaryDarkModifier: number; // 1..255 (default 200)
  secondaryHex: string;
  secondaryDarkModifier: number; // 1..255 (default 200)
  crtScanlines: boolean;
  crtTextGlow: boolean;
}

export interface CockpitThemePreset {
  id: string;
  name: string;
  tagline: string;
  primaryHex: string;
  primaryDarkModifier: number;
  secondaryHex: string;
  secondaryDarkModifier: number;
}

export const DEFAULT_COCKPIT_THEME: CockpitThemeConfig = {
  presetId: "classic-amber",
  primaryHex: "#fa9600", // rgb(250, 150, 0) — Classic Elite / EDData Cockpit Orange
  primaryDarkModifier: 200,
  secondaryHex: "#14f5ff", // rgb(20, 245, 255) — Holographic Cyan
  secondaryDarkModifier: 200,
  crtScanlines: true,
  crtTextGlow: true,
};

export const COCKPIT_PRESETS: CockpitThemePreset[] = [
  {
    id: "classic-amber",
    name: "Elite Classic Orange",
    tagline: "Original cockpit amber-orange (#FA9600) & holographic cyan (#14F5FF)",
    primaryHex: "#fa9600",
    primaryDarkModifier: 200,
    secondaryHex: "#14f5ff",
    secondaryDarkModifier: 200,
  },
  {
    id: "imperial-cyan",
    name: "Imperial Ice Cyan",
    tagline: "Gutamaya holo-cyan (#00D8FF) & warm amber accent (#FFB03B)",
    primaryHex: "#00d8ff",
    primaryDarkModifier: 205,
    secondaryHex: "#ffb03b",
    secondaryDarkModifier: 200,
  },
  {
    id: "federal-cobalt",
    name: "Federal Tactical Blue",
    tagline: "Deep electric blue (#3B9EFF) & crisp cyan telemetry (#22F5FF)",
    primaryHex: "#3b9eff",
    primaryDarkModifier: 200,
    secondaryHex: "#22f5ff",
    secondaryDarkModifier: 200,
  },
  {
    id: "alliance-emerald",
    name: "Alliance Phosphor",
    tagline: "Terminal emerald green (#00E676) & ice cyan (#18FFFF)",
    primaryHex: "#00e676",
    primaryDarkModifier: 205,
    secondaryHex: "#18ffff",
    secondaryDarkModifier: 200,
  },
  {
    id: "tactical-crimson",
    name: "Crimson Combat HUD",
    tagline: "Low-glare tactical red (#FF3B3B) & amber target highlight (#FFB300)",
    primaryHex: "#ff3b3b",
    primaryDarkModifier: 210,
    secondaryHex: "#ffb300",
    secondaryDarkModifier: 200,
  },
  {
    id: "deep-violet",
    name: "Deep Space Violet",
    tagline: "Exploration violet (#B366FF) & electric aqua (#14F5FF)",
    primaryHex: "#b366ff",
    primaryDarkModifier: 205,
    secondaryHex: "#14f5ff",
    secondaryDarkModifier: 200,
  },
];

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3
    ? clean.split("").map((c) => c + c).join("")
    : clean.padEnd(6, "0").slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 250, g: 150, b: 0 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function rgbToHex(r: number, g: number, b: number): string {
  const toH = (v: number) => clampByte(v).toString(16).padStart(2, "0");
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

function buildScaleFromHex(hex: string): MantineColorsTuple {
  const { r, g, b } = hexToRgb(hex);
  const mix = (factor: number, target: number) =>
    rgbToHex(
      r + (target - r) * factor,
      g + (target - g) * factor,
      b + (target - b) * factor
    );
  return [
    mix(0.86, 255),
    mix(0.70, 255),
    mix(0.52, 255),
    mix(0.32, 255),
    mix(0.14, 255),
    rgbToHex(r, g, b),
    mix(0.14, 0),
    mix(0.30, 0),
    mix(0.46, 0),
    mix(0.62, 0),
  ];
}

export function buildMantineTheme(cfg: CockpitThemeConfig): MantineThemeOverride {
  return createTheme({
    primaryColor: "brand",
    primaryShade: { light: 5, dark: 5 },
    colors: {
      brand: buildScaleFromHex(cfg.primaryHex),
      accent: buildScaleFromHex(cfg.secondaryHex),
    },
    defaultRadius: "xs",
    fontFamily: "'Jura', -apple-system, BlinkMacSystemFont, sans-serif",
    fontFamilyMonospace: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
    headings: {
      fontFamily: "'Jura', -apple-system, BlinkMacSystemFont, sans-serif",
      fontWeight: "700",
    },
  });
}

export function applyCockpitTheme(cfg: CockpitThemeConfig, uiScalePercent: number): void {
  const p = hexToRgb(cfg.primaryHex);
  const s = hexToRgb(cfg.secondaryHex);
  const pMod = Math.max(1, Math.min(255, Math.round(cfg.primaryDarkModifier)));
  const sMod = Math.max(1, Math.min(255, Math.round(cfg.secondaryDarkModifier)));

  const pDarkR = clampByte(p.r - pMod);
  const pDarkG = clampByte(p.g - pMod);
  const pDarkB = clampByte(p.b - pMod);

  const sDarkR = clampByte(s.r - sMod);
  const sDarkG = clampByte(s.g - sMod);
  const sDarkB = clampByte(s.b - sMod);

  const root = document.documentElement;
  root.style.setProperty("--color-primary-r", String(p.r));
  root.style.setProperty("--color-primary-g", String(p.g));
  root.style.setProperty("--color-primary-b", String(p.b));
  root.style.setProperty("--color-primary-dark-modifier", String(pMod));
  root.style.setProperty("--color-primary-dark-r", String(pDarkR));
  root.style.setProperty("--color-primary-dark-g", String(pDarkG));
  root.style.setProperty("--color-primary-dark-b", String(pDarkB));

  root.style.setProperty("--color-secondary-r", String(s.r));
  root.style.setProperty("--color-secondary-g", String(s.g));
  root.style.setProperty("--color-secondary-b", String(s.b));
  root.style.setProperty("--color-secondary-dark-modifier", String(sMod));
  root.style.setProperty("--color-secondary-dark-r", String(sDarkR));
  root.style.setProperty("--color-secondary-dark-g", String(sDarkG));
  root.style.setProperty("--color-secondary-dark-b", String(sDarkB));

  root.style.setProperty("--color-primary", `rgb(${p.r}, ${p.g}, ${p.b})`);
  root.style.setProperty("--color-primary-dark", `rgb(${pDarkR}, ${pDarkG}, ${pDarkB})`);
  root.style.setProperty("--color-secondary", `rgb(${s.r}, ${s.g}, ${s.b})`);
  root.style.setProperty("--color-secondary-dark", `rgb(${sDarkR}, ${sDarkG}, ${sDarkB})`);

  // Map semantic shell tokens onto the live cockpit palette
  root.style.setProperty("--gv-canvas", `rgb(${clampByte(pDarkR * 0.28)}, ${clampByte(pDarkG * 0.28)}, ${clampByte(pDarkB * 0.28)})`);
  root.style.setProperty("--gv-card", `rgba(${pDarkR}, ${pDarkG}, ${pDarkB}, 0.52)`);
  root.style.setProperty("--gv-header", `rgba(${clampByte(pDarkR * 0.5)}, ${clampByte(pDarkG * 0.5)}, ${clampByte(pDarkB * 0.5)}, 0.92)`);
  root.style.setProperty("--gv-sidebar", `rgba(${clampByte(pDarkR * 0.42)}, ${clampByte(pDarkG * 0.42)}, ${clampByte(pDarkB * 0.42)}, 0.96)`);
  root.style.setProperty("--gv-sidebar-text", `rgb(${p.r}, ${p.g}, ${p.b})`);
  root.style.setProperty("--gv-sidebar-muted", `rgba(${p.r}, ${p.g}, ${p.b}, 0.62)`);
  root.style.setProperty("--gv-sidebar-active", `rgba(${p.r}, ${p.g}, ${p.b}, 0.18)`);
  root.style.setProperty("--gv-border", `rgba(${p.r}, ${p.g}, ${p.b}, 0.36)`);
  root.style.setProperty("--gv-brand", `rgb(${p.r}, ${p.g}, ${p.b})`);

  root.setAttribute("data-fx-crt", cfg.crtScanlines ? "true" : "false");
  root.setAttribute("data-fx-crt-text", cfg.crtTextGlow ? "true" : "false");

  const scale = Math.max(85, Math.min(130, uiScalePercent)) / 100;
  root.style.fontSize = `${16 * scale}px`;
}

export function loadLocalCockpitTheme(): CockpitThemeConfig {
  if (typeof window === "undefined") return DEFAULT_COCKPIT_THEME;
  try {
    const raw = window.localStorage.getItem("edhorizon-cockpit-theme");
    if (!raw) return DEFAULT_COCKPIT_THEME;
    const parsed = JSON.parse(raw) as Partial<CockpitThemeConfig>;
    return {
      presetId: typeof parsed.presetId === "string" ? parsed.presetId : DEFAULT_COCKPIT_THEME.presetId,
      primaryHex: typeof parsed.primaryHex === "string" ? parsed.primaryHex : DEFAULT_COCKPIT_THEME.primaryHex,
      primaryDarkModifier:
        typeof parsed.primaryDarkModifier === "number"
          ? parsed.primaryDarkModifier
          : DEFAULT_COCKPIT_THEME.primaryDarkModifier,
      secondaryHex:
        typeof parsed.secondaryHex === "string" ? parsed.secondaryHex : DEFAULT_COCKPIT_THEME.secondaryHex,
      secondaryDarkModifier:
        typeof parsed.secondaryDarkModifier === "number"
          ? parsed.secondaryDarkModifier
          : DEFAULT_COCKPIT_THEME.secondaryDarkModifier,
      crtScanlines:
        typeof parsed.crtScanlines === "boolean" ? parsed.crtScanlines : DEFAULT_COCKPIT_THEME.crtScanlines,
      crtTextGlow:
        typeof parsed.crtTextGlow === "boolean" ? parsed.crtTextGlow : DEFAULT_COCKPIT_THEME.crtTextGlow,
    };
  } catch {
    return DEFAULT_COCKPIT_THEME;
  }
}

export function saveLocalCockpitTheme(cfg: CockpitThemeConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem("edhorizon-cockpit-theme", JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}
