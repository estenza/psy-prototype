"use client";

import type { CSSProperties } from "react";

const AVATAR_ASSET_BASE_PATH = "/avatar-assets";

type AvatarThemeName =
  | "blue"
  | "emerald"
  | "green"
  | "orange"
  | "purple"
  | "red"
  | "scarlet"
  | "sky_blue"
  | "yellow";

const AVATAR_THEMES: Record<AvatarThemeName, { background: string; foreground: string }> = {
  scarlet: {
    background: "#FFCBE0",
    foreground: "#4A2F3A",
  },
  red: {
    background: "#FFCED4",
    foreground: "#4E3535",
  },
  orange: {
    background: "#FFD6BC",
    foreground: "#50423A",
  },
  yellow: {
    background: "#FCF0B9",
    foreground: "#514C3A",
  },
  green: {
    background: "#DCF9B7",
    foreground: "#49543A",
  },
  emerald: {
    background: "#C3FCEC",
    foreground: "#304640",
  },
  sky_blue: {
    background: "#CDE9FE",
    foreground: "#3A4853",
  },
  blue: {
    background: "#D9DBFF",
    foreground: "#3B3D5B",
  },
  purple: {
    background: "#E5D5FF",
    foreground: "#483F56",
  },
};

const FALLBACK_THEME_NAMES = Object.keys(AVATAR_THEMES) as AvatarThemeName[];

const ADJECTIVE_THEME_ENTRIES: Array<readonly [string, AvatarThemeName]> = [
  ["глубок бордов", "red"],
  ["глубок синий", "blue"],
  ["пыльно-голуб", "sky_blue"],
  ["туманно-голуб", "sky_blue"],
  ["холодн бел", "sky_blue"],
  ["бордов", "red"],
  ["вишнев", "red"],
  ["гранатов", "red"],
  ["бархат", "red"],
  ["кораллов", "scarlet"],
  ["малинов", "scarlet"],
  ["пудров", "scarlet"],
  ["розов", "scarlet"],
  ["апельсинов", "orange"],
  ["огнен", "orange"],
  ["медов", "orange"],
  ["персиков", "orange"],
  ["терракотов", "orange"],
  ["шафранов", "orange"],
  ["янтарн", "orange"],
  ["коричнев", "orange"],
  ["золот", "yellow"],
  ["лунн", "yellow"],
  ["мерцающ", "yellow"],
  ["молочн", "yellow"],
  ["серебрист", "yellow"],
  ["солнечн", "yellow"],
  ["пастельно-зелен", "green"],
  ["серо-зелен", "green"],
  ["малахитов", "green"],
  ["оливков", "green"],
  ["аквамаринов", "emerald"],
  ["изумруд", "emerald"],
  ["мятн", "emerald"],
  ["нефритов", "emerald"],
  ["голуб", "sky_blue"],
  ["лазур", "sky_blue"],
  ["ледян", "sky_blue"],
  ["небесн", "sky_blue"],
  ["ультрамаринов", "blue"],
  ["штормов", "blue"],
  ["син", "blue"],
  ["дымчат", "purple"],
  ["лилов", "purple"],
  ["пурпурн", "purple"],
  ["сиренев", "purple"],
  ["сливов", "purple"],
  ["сумеречн", "purple"],
  ["фиалков", "purple"],
  ["черничн", "purple"],
];

const HEADS = [
  "head_round.svg",
  "head_onion.svg",
  "head_cloud.svg",
] as const;

const EYES = [
  "eyes_basic.svg",
  "eyes_calm.svg",
  "eyes_happy.svg",
  "eyes_rounded.svg",
  "eyes_squinted.svg",
  "eyes_wink.svg",
] as const;

const WEIGHTED_EYES = [
  ...EYES,
  ...EYES,
  ...EYES,
  ...EYES,
  "eyes_glasses.svg",
] as const;

const MOUTHS = [
  "mouth_basic.svg",
  "mouth_rounded.svg",
  "mouth_smile.svg",
  "mouth_wiggled.svg",
] as const;

function normalizeAvatarSeed(seed: string | null | undefined) {
  return seed?.trim().toLowerCase() || "vnutri";
}

function normalizeThemeSource(value: string | null | undefined) {
  return value
    ?.trim()
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/\s+/g, " ")
    ?? "";
}

function hashString(value: string) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function pickItem<T>(items: readonly T[], seed: string, salt: string) {
  return items[hashString(`${seed}:${salt}`) % items.length];
}

function resolveAvatarTheme(seed: string, themeSource: string | null | undefined) {
  const normalizedThemeSource = normalizeThemeSource(themeSource);
  const matchedEntry = ADJECTIVE_THEME_ENTRIES.find(([adjective]) =>
    normalizedThemeSource.includes(adjective),
  );

  if (matchedEntry) {
    return AVATAR_THEMES[matchedEntry[1]];
  }

  return AVATAR_THEMES[pickItem(FALLBACK_THEME_NAMES, seed, "theme")];
}

function getGeneratedAvatarParts(seed: string | null | undefined, themeSource: string | null | undefined) {
  const normalizedSeed = normalizeAvatarSeed(seed);
  const shouldShowPlant = hashString(`${normalizedSeed}:accessory`) % 4 === 0;
  const theme = resolveAvatarTheme(normalizedSeed, themeSource);

  return {
    background: theme.background,
    foreground: theme.foreground,
    head: pickItem(HEADS, normalizedSeed, "head"),
    eyes: pickItem(WEIGHTED_EYES, normalizedSeed, "eyes"),
    mouth: pickItem(MOUTHS, normalizedSeed, "mouth"),
    accessory: shouldShowPlant ? "accessory_plant.svg" : null,
  };
}

function getAssetMaskStyle(assetName: string): CSSProperties {
  const assetUrl = `url("${AVATAR_ASSET_BASE_PATH}/${assetName}")`;

  return {
    WebkitMaskImage: assetUrl,
    WebkitMaskPosition: "center",
    WebkitMaskRepeat: "no-repeat",
    WebkitMaskSize: "100% 100%",
    maskImage: assetUrl,
    maskPosition: "center",
    maskRepeat: "no-repeat",
    maskSize: "100% 100%",
  };
}

function AvatarAssetLayer({
  assetName,
  foreground,
}: {
  assetName: string;
  foreground: string;
}) {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-0"
      style={{
        ...getAssetMaskStyle(assetName),
        backgroundColor: foreground,
      }}
    />
  );
}

type GeneratedUserAvatarProps = {
  className?: string;
  name?: string | null;
  seed: string | null | undefined;
};

export function GeneratedUserAvatar({
  className = "",
  name,
  seed,
}: GeneratedUserAvatarProps) {
  const parts = getGeneratedAvatarParts(seed, name);

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden rounded-full ${className}`.trim()}
      style={{ backgroundColor: parts.background }}
    >
      <AvatarAssetLayer assetName={parts.head} foreground={parts.foreground} />
      <AvatarAssetLayer assetName={parts.eyes} foreground={parts.foreground} />
      <AvatarAssetLayer assetName={parts.mouth} foreground={parts.foreground} />
      {parts.accessory ? (
        <AvatarAssetLayer assetName={parts.accessory} foreground={parts.foreground} />
      ) : null}
    </span>
  );
}
