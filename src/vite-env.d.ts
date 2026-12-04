/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME: string;
  readonly VITE_DB_NAME: string;
  readonly VITE_CURRENCY: string;
  readonly VITE_LOCALE: string;
  readonly VITE_DEFAULT_BUDGET_PAISE: string;
  readonly VITE_DEFAULT_USER_NAME: string;
  readonly VITE_DEFAULT_USER_EMAIL: string;
  readonly VITE_DEMO_ENABLED: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
