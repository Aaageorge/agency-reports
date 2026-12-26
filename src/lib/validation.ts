import { z } from "zod";
import { NextResponse } from "next/server";

const uuid = z.string().uuid();
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Must be a hex color like #1e40af");

export const checkoutBody = z.object({
  plan: z.string().min(1).max(50),
  interval: z.enum(["month", "year"]).optional(),
});

export const createClientBody = z.object({
  name: z.string().trim().min(1, "Client name is required").max(200),
  template_id: z.string().max(100).nullish(),
  template_sections: z.array(z.unknown()).max(500).nullish(),
});

export const updateClientBody = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    logo_url: z.string().url().max(2000).nullish(),
    primary_color: hexColor.optional(),
    secondary_color: hexColor.optional(),
    is_published: z.boolean().optional(),
    template_id: z.string().max(100).nullish(),
    template_sections: z.array(z.unknown()).max(500).nullish(),
    append_template: z
      .object({
        template_id: z.string().min(1).max(100),
        template_sections: z.array(z.unknown()).max(500).optional(),
      })
      .optional(),
    template_index: z.number().int().positive().max(100).optional(),
  })
  .passthrough(); // extra keys are ignored by ALLOWED_FIELDS downstream

export const importBody = z.object({
  rows: z
    .array(z.record(z.union([z.string(), z.number(), z.boolean(), z.null()])))
    .min(1)
    .max(20000),
});

export const manualSaveBody = z.object({
  accessToken: z.string().min(1).max(5000).optional(),
  sessionId: uuid.optional(),
  accountToken: z.string().max(5000).optional(),
  platform: z.enum(["meta_ads", "facebook_page", "instagram"]).optional(),
  externalId: z.string().max(200).optional(),
  accountName: z.string().max(300).optional(),
  clientId: uuid.nullish(),
});

export const integrationPatchBody = z.object({
  client_id: uuid.nullish(),
});

export const syncOneBody = z.object({
  integrationId: uuid,
});

export const generateReportBody = z.object({
  all: z.boolean().optional(),
  t: z.union([z.string().max(10), z.number().int().min(0).max(100)]).optional(),
});

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

/** Parse + validate a JSON request body. Returns a ready 400 Response on failure. */
export async function parseBody<S extends z.ZodTypeAny>(
  request: Request,
  schema: S
): Promise<ValidationResult<z.infer<S>>> {
  const json = await request.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid request body", issues: parsed.error.issues.slice(0, 5) },
        { status: 400 }
      ),
    };
  }
  return { ok: true, data: parsed.data };
}
