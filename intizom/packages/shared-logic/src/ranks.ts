export const RANKS = [
  { id: 'boshliqchi', name: 'Boshliqchi', nameRu: 'Начинающий',   nameEn: 'Beginner',    emoji: '🌱', color: '#5DCAA5', minNP: 0       },
  { id: 'izlovchi',   name: 'Izlovchi',   nameRu: 'Искатель',     nameEn: 'Seeker',      emoji: '🌿', color: '#1D9E75', minNP: 500     },
  { id: 'murid',      name: 'Murid',      nameRu: 'Ученик',       nameEn: 'Student',     emoji: '📿', color: '#0F6E56', minNP: 1500    },
  { id: 'intizomli',  name: 'Intizomli',  nameRu: 'Дисципл.',     nameEn: 'Disciplined', emoji: '⚡', color: '#F59E0B', minNP: 4000    },
  { id: 'ahli',       name: 'Ahli',       nameRu: 'Преданный',    nameEn: 'Devoted',     emoji: '🏆', color: '#F97316', minNP: 10000   },
  { id: 'ustoz',      name: 'Ustoz',      nameRu: 'Мастер',       nameEn: 'Master',      emoji: '💫', color: '#8B5CF6', minNP: 25000   },
  { id: 'shayx',      name: 'Shayx',      nameRu: 'Шейх',         nameEn: 'Sheikh',      emoji: '👑', color: '#D4537E', minNP: 60000,   isElite: false },
  { id: 'qutb',       name: 'Qutb',       nameRu: 'Полюс',        nameEn: 'The Pole',    emoji: '💎', color: '#E24B4A', minNP: 150000,
    isElite: true, maxHolders: 100 }  // Top 100 all-time only
] as const;

export type RankId = typeof RANKS[number]['id'];

export function getRankFromNP(np: number): typeof RANKS[number] {
  // Qutb is special — checked separately against leaderboard position
  for (let i = RANKS.length - 2; i >= 0; i--) {
    if (np >= RANKS[i].minNP) return RANKS[i];
  }
  return RANKS[0];
}

export function getNPToNextRank(np: number): number {
  const current = getRankFromNP(np);
  const nextRank = RANKS.find(r => r.minNP > current.minNP && !('isElite' in r && r.isElite));
  return nextRank ? nextRank.minNP - np : 0;
}

export function getRankProgressPct(np: number): number {
  const current = getRankFromNP(np);
  const next = RANKS.find(r => r.minNP > current.minNP && !('isElite' in r && r.isElite));
  if (!next) return 100;
  const range = next.minNP - current.minNP;
  const progress = np - current.minNP;
  return Math.min(100, Math.round((progress / range) * 100));
}
