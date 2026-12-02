import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PLANS } from "@/lib/plans";

const VARIANT_ENV: Record<string, string | undefined> = {
  starter: process.env.LEMON_SQUEEZY_VARIANT_STARTER,
  pro: process.env.LEMON_SQUEEZY_VARIANT_PRO,
  agency: process.env.LEMON_SQUEEZY_VARIANT_AGENCY,
};

export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { plan } = await request.json();
  if (!PLANS.some((p) => p.id === plan)) {
    return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
  }

  const variantId = VARIANT_ENV[plan];
  const storeId = process.env.LEMON_SQUEEZY_STORE_ID;
  const apiKey = process.env.LEMON_SQUEEZY_API_KEY;

  if (!variantId || !storeId || !apiKey) {
    return NextResponse.json(
      { error: "Billing is not configured. Set Lemon Squeezy environment variables." },
      { status: 503 }
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("agency_name")
    .eq("id", user.id)
    .maybeSingle();

  const res = await fetch("https://api.lemonsqueezy.com/v1/checkouts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/vnd.api+json",
      Accept: "application/vnd.api+json",
    },
    body: JSON.stringify({
      data: {
        type: "checkouts",
        attributes: {
          checkout_data: {
            email: user.email,
            custom: { agency_id: user.id, agency_name: profile?.agency_name ?? "" },
          },
        },
        relationships: {
          store: { data: { type: "stores", id: storeId } },
          variant: { data: { type: "variants", id: variantId } },
        },
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    return NextResponse.json(
      { error: data?.errors?.[0]?.detail ?? "Failed to create checkout" },
      { status: 502 }
    );
  }

  return NextResponse.json({ url: data.data.attributes.url });
}
