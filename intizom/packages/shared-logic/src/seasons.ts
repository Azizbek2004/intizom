export interface Season {
  id: string;
  nameUz: string;
  nameRu: string;
  emoji: string;
  months?: number[];
  isDynamic?: boolean;
  categoryMultipliers: Partial<Record<string, number>>;
  globalMultiplier: number;
  exclusiveItemId?: string;
  seasonBadgeId: string;
}

export const SEASONS: Season[] = [
  {
    id: 'ramadan',
    nameUz: 'Ramazon Oyi',
    nameRu: 'Рамадан',
    emoji: '🌙',
    isDynamic: true,
    categoryMultipliers: { spiritual: 3.0, health: 1.5 },
    globalMultiplier: 2.0,
    exclusiveItemId: 'theme_ramadan_gold',
    seasonBadgeId: 'badge_ramadan_2026',
  },
  {
    id: 'yangi_yil',
    nameUz: 'Yangi Yil',
    nameRu: 'Новый год',
    emoji: '🌱',
    months: [0],
    categoryMultipliers: {},
    globalMultiplier: 1.3,
    exclusiveItemId: 'theme_new_year',
    seasonBadgeId: 'badge_resolution',
  },
  {
    id: 'bilim',
    nameUz: 'Bilim Oyi',
    nameRu: 'Месяц знаний',
    emoji: '📚',
    months: [8],
    categoryMultipliers: { learning: 1.5 },
    globalMultiplier: 1.0,
    exclusiveItemId: 'theme_scholar',
    seasonBadgeId: 'badge_scholar',
  },
  {
    id: 'sogliq',
    nameUz: "Sog'liq Oyi",
    nameRu: 'Месяц здоровья',
    emoji: '💪',
    months: [3],
    categoryMultipliers: { health: 1.5, fitness: 1.5 },
    globalMultiplier: 1.0,
    exclusiveItemId: 'theme_vitality',
    seasonBadgeId: 'badge_vitality',
  },
  {
    id: 'oila',
    nameUz: 'Oila Oyi',
    nameRu: 'Семейный месяц',
    emoji: '👨‍👩‍👧',
    months: [5],
    categoryMultipliers: {},
    globalMultiplier: 1.0,
    exclusiveItemId: 'theme_family',
    seasonBadgeId: 'badge_family_bond',
  },
  {
    id: 'musobaqa',
    nameUz: 'Musobaqa Oyi',
    nameRu: 'Сезон соревнований',
    emoji: '🏆',
    months: [10],
    categoryMultipliers: {},
    globalMultiplier: 1.2,
    exclusiveItemId: 'theme_champion',
    seasonBadgeId: 'badge_champion',
  },
];

export function getActiveSeason(date: Date, isRamadan: boolean): Season | null {
  if (isRamadan) return SEASONS.find(s => s.id === 'ramadan') ?? null;
  const month = date.getMonth();
  return SEASONS.find(s => s.months?.includes(month)) ?? null;
}

export function getSeasonMultiplier(
  season: Season | null,
  habitCategory: string
): number {
  if (!season) return 1.0;
  const catMult = season.categoryMultipliers[habitCategory] ?? 1.0;
  const globalMult = season.globalMultiplier ?? 1.0;
  return Math.max(catMult, globalMult);
}
