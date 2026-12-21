import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        storage: {
          getItem: (key: string) => {
            if (typeof window === "undefined") return null;
            const item = localStorage.getItem(key);
            return item;
          },
          setItem: (key: string, value: string) => {
            if (typeof window === "undefined") return;
            localStorage.setItem(key, value);
          },
          removeItem: (key: string) => {
            if (typeof window === "undefined") return;
            localStorage.removeItem(key);
          },
        },
      },
    }
  );
}
