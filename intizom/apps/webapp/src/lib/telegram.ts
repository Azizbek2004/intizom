// Telegram WebApp SDK type shim (loaded via CDN in index.html).
export interface TelegramWebApp {
  initData: string;
  initDataUnsafe: {
    user?: { id: number; first_name?: string; username?: string; language_code?: string };
  };
  themeParams: {
    bg_color?: string;
    text_color?: string;
    hint_color?: string;
    button_color?: string;
    button_text_color?: string;
    secondary_bg_color?: string;
  };
  colorScheme: 'light' | 'dark';
  ready(): void;
  expand(): void;
  openTelegramLink(url: string): void;
  openLink(url: string): void;
  showAlert(message: string, callback?: () => void): void;
  close(): void;
}

declare global {
  interface Window {
    Telegram?: { WebApp: TelegramWebApp };
  }
}

export const WebApp: TelegramWebApp | undefined = window.Telegram?.WebApp;

export function applyTelegramTheme() {
  const tg = WebApp;
  if (!tg) return;
  const p = tg.themeParams;
  const root = document.documentElement;
  if (p.bg_color) root.style.setProperty('--tg-bg', p.bg_color);
  if (p.text_color) root.style.setProperty('--tg-text', p.text_color);
  if (p.hint_color) root.style.setProperty('--tg-hint', p.hint_color);
  if (p.button_color) root.style.setProperty('--tg-button', p.button_color);
  if (p.button_text_color) root.style.setProperty('--tg-button-text', p.button_text_color);
  if (p.secondary_bg_color) root.style.setProperty('--tg-secondary-bg', p.secondary_bg_color);
}
