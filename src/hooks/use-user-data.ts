"use client";

import useSWR from "swr";
import { createClient } from "@/lib/supabase/client";

const supabase = createClient();

export function useUserData() {
  return useSWR(
    "user-data",
    async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;

      const { data: subscription } = await supabase
        .from("subscriptions")
        .select("plan, status")
        .eq("agency_id", user.id)
        .eq("status", "active")
        .maybeSingle();

      return {
        user,
        plan: subscription?.plan || "free",
        status: subscription?.status || "inactive",
      };
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 300000, // 5 minutes cache
    }
  );
}
