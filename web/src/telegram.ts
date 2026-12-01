export interface ThemeParams {
  bg_color?: string;
  secondary_bg_color?: string;
  section_bg_color?: string;
  text_color?: string;
  hint_color?: string;
  button_color?: string;
  button_text_color?: string;
  link_color?: string;
}

interface CloudStorage {
  setItem: (key: string, value: string, callback?: (error: string | null) => void) => void;
  getItem: (key: string, callback: (error: string | null, value?: string) => void) => void;
}

interface BackButton {
  show: () => void;
  hide: () => void;
  onClick: (callback: () => void) => void;
}

export interface TelegramWebApp {
  ready: () => void;
  expand: () => void;
  themeParams: ThemeParams;
  onEvent: (event: string, callback: () => void) => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  BackButton?: BackButton;
  HapticFeedback?: {
    impactOccurred: (style: "light" | "medium" | "heavy") => void;
    notificationOccurred: (type: "error" | "success" | "warning") => void;
    selectionChanged: () => void;
  };
  CloudStorage?: CloudStorage;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

export function webApp(): TelegramWebApp | undefined {
  return window.Telegram?.WebApp;
}

export function bootTelegram(onTheme: () => void): void {
  const app = webApp();
  if (!app) return;
  try {
    app.ready();
    app.expand();
  } catch {
    /* Outside a current Telegram client these can throw. */
  }
  applyTheme(app.themeParams);
  paintChrome(app.themeParams);
  try {
    app.onEvent("themeChanged", () => {
      applyTheme(app.themeParams);
      paintChrome(app.themeParams);
      onTheme();
    });
  } catch {
    /* Theme events are optional. */
  }
}

export function applyTheme(params: ThemeParams | undefined): void {
  if (!params) return;
  const root = document.documentElement;
  const set = (name: string, value: string | undefined) => {
    if (value) root.style.setProperty(name, value);
  };
  set("--ink", params.bg_color);
  set("--panel", params.secondary_bg_color ?? params.section_bg_color);
  set("--parchment", params.text_color);
  set("--faded", params.hint_color);
  set("--gold", params.button_color);
  set("--on-gold", params.button_text_color);
  set("--link", params.link_color);
}

function paintChrome(params: ThemeParams | undefined): void {
  const app = webApp();
  const color = params?.bg_color;
  if (!app || !color) return;
  try {
    app.setHeaderColor?.(color);
    app.setBackgroundColor?.(color);
  } catch {
    /* Older clients reject custom header colors. */
  }
}

export function haptic(kind: "tap" | "step" | "play" | "success" | "error"): void {
  const hapticFeedback = webApp()?.HapticFeedback;
  if (!hapticFeedback) return;
  try {
    if (kind === "tap") hapticFeedback.selectionChanged();
    else if (kind === "step") hapticFeedback.impactOccurred("light");
    else if (kind === "play") hapticFeedback.impactOccurred("medium");
    else if (kind === "success") hapticFeedback.notificationOccurred("success");
    else hapticFeedback.notificationOccurred("error");
  } catch {
    /* Haptics are a courtesy. */
  }
}

let backHandler: (() => void) | undefined;

export function bindBack(handler: () => void): void {
  const button = webApp()?.BackButton;
  if (!button || backHandler) return;
  backHandler = handler;
  try {
    button.onClick(handler);
  } catch {
    backHandler = undefined;
  }
}

export function syncBack(visible: boolean): void {
  const button = webApp()?.BackButton;
  if (!button) return;
  try {
    if (visible) button.show();
    else button.hide();
  } catch {
    /* BackButton is Telegram-only. */
  }
}

const CLOUD_KEY = "kingdom_sim_reign";

export interface CloudRead {
  available: boolean;
  value: string | null;
}

export function cloudGet(): Promise<CloudRead> {
  const storage = webApp()?.CloudStorage;
  if (!storage) return Promise.resolve({ available: false, value: null });
  return new Promise((resolve) => {
    let settled = false;
    const finish = (read: CloudRead) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(read);
    };
    const timer = window.setTimeout(() => finish({ available: false, value: null }), 1800);
    try {
      storage.getItem(CLOUD_KEY, (error, value) => {
        if (error) finish({ available: false, value: null });
        else finish({ available: true, value: value || null });
      });
    } catch {
      finish({ available: false, value: null });
    }
  });
}

let cloudWritable = false;

export function allowCloudWrites(allowed: boolean): void {
  cloudWritable = allowed;
}

export function cloudSet(value: string): void {
  const storage = webApp()?.CloudStorage;
  if (!storage || !cloudWritable) return;
  try {
    storage.setItem(CLOUD_KEY, value);
  } catch {
    /* CloudStorage can reject values over its limit. The local copy remains. */
  }
}
