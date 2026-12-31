import { createTheme, type MantineColorsTuple, type MantineThemeOverride } from "@mantine/core";

export interface CockpitThemeConfig {
  presetId: string;
  surfaceMode: "obsidian" | "terminal";
  primaryHex: string;
  primaryDarkModifier: number;
  secondaryHex: string;
  secondaryDarkModifier: number;
  crtScanlines: boolean;
  crtTextGlow: boolean;
}

export interface CockpitThemePreset {
  id: string;
  name: string;
  tagline: string;
  surfaceMode: "obsidian" | "terminal";
  primaryHex: string;
  primaryDarkModifier: number;
  secondaryHex: string;
  secondaryDarkModifier: number;
  crtScanlines: boolean;
  crtTextGlow: boolean;
}

export const DEFAULT_COCKPIT_THEME: CockpitThemeConfig = {
  presetId: "obsidian-amber",
  surfaceMode: "obsidian",
  primaryHex: "#f59e0b", // Crisp Elite Amber on Matte Carbon (#0d0e11 / #16181d)
  primaryDarkModifier: 205,
  secondaryHex: "#22c55e", // Clean Emerald status accent
  secondaryDarkModifier: 200,
  crtScanlines: false,
  crtTextGlow: false,
};

export const COCKPIT_PRESETS: CockpitThemePreset[] = [
  {
    id: "obsidian-amber",
    name: "Obsidian Amber (Clean)",
    tagline: "Matte carbon charcoal (#0D0E11 / #16181D) with crisp Elite amber (#F59E0B)",
    surfaceMode: "obsidian",
    primaryHex: "#f59e0b",
    primaryDarkModifier: 205,
    secondaryHex: "#22c55e",
    secondaryDarkModifier: 200,
    crtScanlines: false,
    crtTextGlow: false,
  },
  {
    id: "obsidian-cyan",
    name: "Obsidian Ice Cyan",
    tagline: "Matte dark charcoal with clean Imperial cyan (#06B6D4) accents",
    surfaceMode: "obsidian",
    primaryHex: "#06b6d4",
    primaryDarkModifier: 205,
    secondaryHex: "#f59e0b",
    secondaryDarkModifier: 200,
    crtScanlines: false,
    crtTextGlow: false,
  },
  {
    id: "obsidian-emerald",
    name: "Obsidian Explorer",
    tagline: "Matte dark charcoal with calm emerald (#10B981) exploration accents",
    surfaceMode: "obsidian",
    primaryHex: "#10b981",
    primaryDarkModifier: 205,
    secondaryHex: "#38bdf8",
    secondaryDarkModifier: 200,
    crtScanlines: false,
    crtTextGlow: false,
  },
  {
    id: "obsidian-crimson",
    name: "Obsidian Combat Red",
    tagline: "Matte dark charcoal with tactical crimson (#EF4444) combat highlights",
    surfaceMode: "obsidian",
    primaryHex: "#ef4444",
    primaryDarkModifier: 210,
    secondaryHex: "#f59e0b",
    secondaryDarkModifier: 200,
    crtScanlines: false,
    crtTextGlow: false,
  },
  {
    id: "terminal-amber",
    name: "Retro Terminal Orange",
    tagline: "Jura cockpit terminal with RGB orange/cyan glow & optional scanlines",
    surfaceMode: "terminal",
    primaryHex: "#fa9600",
    primaryDarkModifier: 200,
    secondaryHex: "#14f5ff",
    secondaryDarkModifier: 200,
    crtScanlines: true,
    crtTextGlow: true,
  },
  {
    id: "terminal-cyan",
    name: "Retro Terminal Cyan",
    tagline: "Jura holographic terminal with ice-cyan & amber contrast",
    surfaceMode: "terminal",
    primaryHex: "#00d8ff",
    primaryDarkModifier: 205,
    secondaryHex: "#ffb03b",
    secondaryDarkModifier: 200,
    crtScanlines: true,
    crtTextGlow: true,
  },
];

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 245, g: 158, b: 11 };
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
    rgbToHex(r + (target - r) * factor, g + (target - g) * factor, b + (target - b) * factor);
  return [
    mix(0.86, 255),
    mix(0.7, 255),
    mix(0.52, 255),
    mix(0.32, 255),
    mix(0.14, 255),
    rgbToHex(r, g, b),
    mix(0.14, 0),
    mix(0.3, 0),
    mix(0.46, 0),
    mix(0.62, 0),
  ];
}

export function buildMantineTheme(cfg: CockpitThemeConfig): MantineThemeOverride {
  const isTerminal = cfg.surfaceMode === "terminal";
  return createTheme({
    primaryColor: "brand",
    primaryShade: { light: 5, dark: 5 },
    colors: {
      brand: buildScaleFromHex(cfg.primaryHex),
      accent: buildScaleFromHex(cfg.secondaryHex),
      dark: [
        "#e5e7eb",
        "#b4bac4",
        "#8b929e",
        "#646b77",
        "#2d3139",
        "#22252c",
        "#1b1d23",
        "#16181d",
        "#111317",
        "#0d0e11",
      ],
    },
    defaultRadius: isTerminal ? "xs" : "md",
    fontFamily: isTerminal
      ? "'Jura', -apple-system, BlinkMacSystemFont, sans-serif"
      : "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    fontFamilyMonospace: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
    headings: {
      fontFamily: isTerminal
        ? "'Jura', -apple-system, BlinkMacSystemFont, sans-serif"
        : "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      fontWeight: isTerminal ? "700" : "600",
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

  if (cfg.surfaceMode === "terminal") {
    root.style.setProperty(
      "--gv-canvas",
      `rgb(${clampByte(pDarkR * 0.28)}, ${clampByte(pDarkG * 0.28)}, ${clampByte(pDarkB * 0.28)})`
    );
    root.style.setProperty("--gv-card", `rgba(${pDarkR}, ${pDarkG}, ${pDarkB}, 0.52)`);
    root.style.setProperty(
      "--gv-header",
      `rgba(${clampByte(pDarkR * 0.5)}, ${clampByte(pDarkG * 0.5)}, ${clampByte(pDarkB * 0.5)}, 0.94)`
    );
    root.style.setProperty(
      "--gv-sidebar",
      `rgba(${clampByte(pDarkR * 0.42)}, ${clampByte(pDarkG * 0.42)}, ${clampByte(pDarkB * 0.42)}, 0.96)`
    );
    root.style.setProperty("--gv-sidebar-text", `rgb(${p.r}, ${p.g}, ${p.b})`);
    root.style.setProperty("--gv-sidebar-muted", `rgba(${p.r}, ${p.g}, ${p.b}, 0.6)`);
    root.style.setProperty("--gv-sidebar-active", `rgba(${p.r}, ${p.g}, ${p.b}, 0.18)`);
    root.style.setProperty("--gv-border", `rgba(${p.r}, ${p.g}, ${p.b}, 0.34)`);
  } else {
    // Razor-sharp matte carbon charcoal surfaces
    root.style.setProperty("--gv-canvas", "#0d0e11");
    root.style.setProperty("--gv-card", "#16181d");
    root.style.setProperty("--gv-header", "#111317");
    root.style.setProperty("--gv-sidebar", "#111317");
    root.style.setProperty("--gv-sidebar-text", "#d1d5db");
    root.style.setProperty("--gv-sidebar-muted", "#6b7280");
    root.style.setProperty("--gv-sidebar-active", "rgba(255, 255, 255, 0.07)");
    root.style.setProperty("--gv-border", "rgba(255, 255, 255, 0.08)");
  }
  root.style.setProperty("--gv-brand", `rgb(${p.r}, ${p.g}, ${p.b})`);

  root.setAttribute("data-surface-mode", cfg.surfaceMode);
  root.setAttribute("data-fx-crt", cfg.crtScanlines ? "true" : "false");
  root.setAttribute("data-fx-crt-text", cfg.crtTextGlow ? "true" : "false");

  const scale = Math.max(85, Math.min(130, uiScalePercent)) / 100;
  root.style.fontSize = `${16 * scale}px`;
}

export function loadLocalCockpitTheme(): CockpitThemeConfig {
  if (typeof window === "undefined") return DEFAULT_COCKPIT_THEME;
  try {
    const raw = window.localStorage.getItem("elitestarlog-cockpit-theme-v2");
    if (!raw) return DEFAULT_COCKPIT_THEME;
    const parsed = JSON.parse(raw) as Partial<CockpitThemeConfig>;
    return {
      presetId: typeof parsed.presetId === "string" ? parsed.presetId : DEFAULT_COCKPIT_THEME.presetId,
      surfaceMode:
        parsed.surfaceMode === "terminal" || parsed.surfaceMode === "obsidian"
          ? parsed.surfaceMode
          : DEFAULT_COCKPIT_THEME.surfaceMode,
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
    window.localStorage.setItem("elitestarlog-cockpit-theme-v2", JSON.stringify(cfg));
  } catch {
    // ignore
  }
}
