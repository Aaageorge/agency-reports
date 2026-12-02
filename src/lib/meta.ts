export interface MetaSyncResult {
  daily: Map<string, { spend: number; conversions: number; revenue: number }>;
}

interface MetaInsight {
  date_start: string;
  spend?: string;
  clicks?: string;
  impressions?: string;
  actions?: { action_type: string; value: string }[];
  action_values?: { action_type: string; value: string }[];
}

function actionSum(list: { action_type: string; value: string }[] | undefined, patterns: string[]) {
  if (!list) return 0;
  return list
    .filter((a) => patterns.some((p) => a.action_type.includes(p)))
    .reduce((sum, a) => sum + (Number(a.value) || 0), 0);
}

function actionValueSum(list: { action_type: string; value: string }[] | undefined, patterns: string[]) {
  if (!list) return 0;
  return list
    .filter((a) => patterns.some((p) => a.action_type.includes(p)))
    .reduce((sum, a) => sum + (Number(a.value) || 0), 0);
}

export async function syncMeta(
  adAccountId: string,
  accessToken: string
): Promise<MetaSyncResult> {
  const account = adAccountId.startsWith("act_") ? adAccountId : `act_${adAccountId}`;
  const since = new Date();
  since.setDate(since.getDate() - 30);

  const params = new URLSearchParams({
    fields: "date_start,spend,clicks,impressions,reach,actions,action_values",
    time_increment: "1",
    time_range: JSON.stringify({
      since: since.toISOString().slice(0, 10),
      until: new Date().toISOString().slice(0, 10),
    }),
    access_token: accessToken,
    limit: "500",
  });

  const res = await fetch(`https://graph.facebook.com/v21.0/${account}/insights?${params}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Meta API failed: ${data?.error?.message ?? res.statusText}`);
  }

  const daily = new Map<string, { spend: number; conversions: number; revenue: number }>();
  for (const row of (data.data ?? []) as MetaInsight[]) {
    daily.set(row.date_start, {
      spend: Number(row.spend) || 0,
      conversions: actionSum(row.actions, ["purchase", "lead"]),
      revenue: actionValueSum(row.action_values, ["purchase"]),
    });
  }
  return { daily };
}
