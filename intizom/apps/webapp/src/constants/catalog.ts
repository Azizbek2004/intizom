export interface WebProduct {
  id: string;
  title: string;
  description: string;
  priceUZS: number;
  emoji: string;
  type: 'consumable' | 'entitlement';
  tokenAmount?: number;
  featureKey?: string;
}

export const CATALOG: WebProduct[] = [
  {
    id: 'mercy_token_1',
    title: '1 Mercy Token',
    description: 'Forgive one missed day and keep your streak alive.',
    priceUZS: 5_000,
    emoji: '🔥',
    type: 'consumable',
    tokenAmount: 1,
  },
  {
    id: 'mercy_token_pack_5',
    title: '5 Mercy Tokens',
    description: 'A pocket full of forgiveness.',
    priceUZS: 20_000,
    emoji: '💥',
    type: 'consumable',
    tokenAmount: 5,
  },
  {
    id: 'family_circle_unlock',
    title: 'Family Circle',
    description: 'Build consistency with up to 5 family members.',
    priceUZS: 35_000,
    emoji: '👨‍👩‍👧',
    type: 'entitlement',
    featureKey: 'family_circle_unlock',
  },
  {
    id: 'export_pack',
    title: 'PDF & CSV Export',
    description: 'Download your habit analytics as premium reports.',
    priceUZS: 15_000,
    emoji: '📊',
    type: 'entitlement',
    featureKey: 'export_pack',
  },
  {
    id: 'theme_pack_islamic',
    title: 'Islamic Themes',
    description: 'Unlock green, gold & dark sapphire visual themes.',
    priceUZS: 12_000,
    emoji: '🕌',
    type: 'entitlement',
    featureKey: 'theme_pack_islamic',
  },
];
