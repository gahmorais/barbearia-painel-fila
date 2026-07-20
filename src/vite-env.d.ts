/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Barbearia padrão do painel; `?barbearia=` na URL tem precedência. */
  readonly VITE_BARBEARIA_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
