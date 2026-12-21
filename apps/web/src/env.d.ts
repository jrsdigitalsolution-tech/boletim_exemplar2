/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Endereço do projeto Supabase (https://<projeto>.supabase.co). Definido pelo proprietário no .env. */
  readonly VITE_SUPABASE_URL?: string;
  /** Chave pública "anon" do Supabase. Nunca a service_role. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}
