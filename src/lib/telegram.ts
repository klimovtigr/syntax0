export function initTelegram() {
  if (typeof window === 'undefined') return;
  const tg = window.Telegram?.WebApp;
  if (tg) {
    try {
      tg.ready();
      tg.expand();
      if (tg.setHeaderColor) tg.setHeaderColor('#09090B');
      if (tg.setBackgroundColor) tg.setBackgroundColor('#09090B');
    } catch {
      /* noop */
    }
  }
}

export function getTelegramUsername(): string {
  const user = window.Telegram?.WebApp?.initDataUnsafe?.user;
  if (user?.username) return `@${user.username}`;
  return '@guest_dev';
}

export function shareOnTelegram(url: string, text: string) {
  const tg = window.Telegram?.WebApp;
  const fullText = `${text}\n\n${url}`;
  if (tg?.openTelegramLink) {
    tg.openTelegramLink(
      `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
    );
  } else {
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(fullText)}`,
      '_blank',
    );
  }
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        setHeaderColor?: (color: string) => void;
        setBackgroundColor?: (color: string) => void;
        initDataUnsafe?: {
          user?: {
            username?: string;
            id?: number;
            first_name?: string;
          };
        };
        openTelegramLink?: (url: string) => void;
      };
    };
  }
}
