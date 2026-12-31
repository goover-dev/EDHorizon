interface IconProps {
  size?: number;
  className?: string;
}

export function SuperpowerIcon({
  allegiance,
  size = 18,
}: IconProps & { allegiance: string }) {
  const a = allegiance.toLowerCase();
  if (a.includes("federation")) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9.5" stroke="#ef4444" strokeWidth="1.8" />
        <polygon points="12,4 14.2,9.5 20,9.5 15.2,13 17,19 12,15.3 7,19 8.8,13 4,9.5 9.8,9.5" fill="#ef4444" />
      </svg>
    );
  }
  if (a.includes("empire")) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M12 3L16 8L21 7L17 13L19 20L12 16.5L5 20L7 13L3 7L8 8L12 3Z" stroke="#60a5fa" strokeWidth="1.7" fill="rgba(96,165,250,0.22)" />
      </svg>
    );
  }
  if (a.includes("alliance")) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <polygon points="12,3 20.5,18 3.5,18" stroke="#34d399" strokeWidth="1.8" fill="rgba(52,211,153,0.18)" />
        <circle cx="12" cy="13.2" r="2.6" fill="#34d399" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <polygon points="12,3 21,12 12,21 3,12" stroke="#f59e0b" strokeWidth="1.6" fill="rgba(245,158,11,0.14)" />
    </svg>
  );
}

export function StarBodySvg({ subType, size = 34 }: IconProps & { subType: string }) {
  const s = subType.toUpperCase();
  let core = "#f59e0b";
  let glow = "rgba(245,158,11,0.45)";
  if (s === "O" || s === "B" || s.startsWith("D")) {
    core = "#93c5fd";
    glow = "rgba(147,197,253,0.55)";
  } else if (s === "A" || s === "F") {
    core = "#fef3c7";
    glow = "rgba(254,243,199,0.5)";
  } else if (s === "M" || s === "L" || s === "T" || s === "Y") {
    core = "#ef4444";
    glow = "rgba(239,68,68,0.45)";
  } else if (s === "N") {
    core = "#c4b5fd";
    glow = "rgba(167,139,250,0.7)";
  } else if (s === "H" || s.includes("BLACK")) {
    core = "#090a0d";
    glow = "rgba(245,158,11,0.85)";
  }

  return (
    <svg width={size} height={size} viewBox="0 0 44 44">
      <defs>
        <radialGradient id={`star-${s.replace(/\W/g, "")}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={core} />
          <stop offset="68%" stopColor={core} />
          <stop offset="100%" stopColor={glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="22" cy="22" r="20" fill={`url(#star-${s.replace(/\W/g, "")})`} />
      <circle
        cx="22"
        cy="22"
        r="12"
        fill={core}
        stroke={s === "H" ? "#f59e0b" : "none"}
        strokeWidth={s === "H" ? 2 : 0}
      />
      {s === "N" && (
        <>
          <line x1="22" y1="2" x2="22" y2="42" stroke="#e9d5ff" strokeWidth="1.6" opacity="0.85" />
          <ellipse cx="22" cy="22" rx="18" ry="4" stroke="#a78bfa" strokeWidth="1" fill="none" opacity="0.6" />
        </>
      )}
    </svg>
  );
}

export function PlanetBodySvg({
  subType,
  landable,
  terraformable,
  hasAtmosphere,
  size = 30,
}: IconProps & {
  subType: string;
  landable: boolean;
  terraformable: boolean;
  hasAtmosphere: boolean;
}) {
  const s = subType.toLowerCase();
  let fill = "#94a3b8";
  let band = "#64748b";
  let isGasGiant = false;

  if (s.includes("earthlike")) {
    fill = "#2563eb";
    band = "#22c55e";
  } else if (s.includes("water")) {
    fill = "#0284c7";
    band = "#38bdf8";
  } else if (s.includes("ammonia")) {
    fill = "#92400e";
    band = "#d97706";
  } else if (s.includes("metal rich")) {
    fill = "#78716c";
    band = "#d97706";
  } else if (s.includes("high metal")) {
    fill = "#a8a29e";
    band = "#78716c";
  } else if (s.includes("icy")) {
    fill = "#bae6fd";
    band = "#7dd3fc";
  } else if (s.includes("gas giant")) {
    isGasGiant = true;
    fill = s.includes("water") ? "#38bdf8" : s.includes("ammonia") ? "#d97706" : "#d6b88c";
    band = "#9a6b3e";
  }

  return (
    <svg width={size} height={size} viewBox="0 0 44 44">
      {hasAtmosphere && (
        <circle cx="22" cy="22" r="15.5" fill="none" stroke="rgba(56,189,248,0.55)" strokeWidth="1.8" />
      )}
      {isGasGiant && (
        <ellipse
          cx="22"
          cy="22"
          rx="20"
          ry="5.5"
          fill="none"
          stroke="rgba(226,232,240,0.45)"
          strokeWidth="2"
          transform="rotate(-14 22 22)"
        />
      )}
      <circle cx="22" cy="22" r="12.5" fill={fill} />
      <path
        d="M11 19 Q22 15 33 19 Q22 24 11 19 Z"
        fill={band}
        opacity="0.7"
      />
      {terraformable && (
        <circle
          cx="22"
          cy="22"
          r="18"
          fill="none"
          stroke="#2dd4bf"
          strokeWidth="1.5"
          strokeDasharray="3 2"
        />
      )}
      {landable && (
        <path
          d="M 8 28 A 16 16 0 0 0 36 28"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
