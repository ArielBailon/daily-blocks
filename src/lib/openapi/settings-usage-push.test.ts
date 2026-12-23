import { describe, expect, it } from "vitest";
import type { z } from "zod";
import type { POST as postDeliver } from "@/app/api/push/deliver/route";
import type { POST as postTest } from "@/app/api/push/test/route";
import type { POST as postScheduled } from "@/app/api/push/test-scheduled/route";
import type { PUT as putUsageDay } from "@/app/api/usage/days/[date]/[device]/route";
import type { PUT as putRules } from "@/app/api/usage/rules/route";
import type { Appearance } from "@/lib/appearance/palette";
import type { NotificationSettingsValues } from "@/lib/notifications/block-pushes";
import type { UsageDayDto } from "@/lib/usage/days";
import type { UsageRulesDto } from "@/lib/usage/rules";
import { usageDayBody, usageRulesBody } from "@/lib/validation/usage";
import { openApiDocument } from "./document";
import { deliverResponse, scheduledResponse, testResponse } from "./push";
import { appearanceResponse, notificationSettingsResponse } from "./settings";
import { docExample, type RouteBody, type Same } from "./test-helpers";
import {
  savedRulesResponse,
  usageDayResponse,
  usageRulesResponse,
  usageUploadResponse,
} from "./usage";

// Compile-time check: `true` stops type-checking when schema and code differ.
// Not subscribe: parseBody leaves its response untyped.
const SAME_AS_CODE: {
  appearance: Same<z.infer<typeof appearanceResponse>, Appearance>;
  notifications: Same<z.infer<typeof notificationSettingsResponse>, NotificationSettingsValues>;
  usageDay: Same<z.infer<typeof usageDayResponse>, UsageDayDto>;
  usageUpload: Same<z.infer<typeof usageUploadResponse>, RouteBody<typeof putUsageDay>>;
  rules: Same<z.infer<typeof usageRulesResponse>, UsageRulesDto>;
  savedRules: Same<z.infer<typeof savedRulesResponse>, RouteBody<typeof putRules>>;
  test: Same<z.infer<typeof testResponse>, RouteBody<typeof postTest>>;
  scheduled: Same<z.infer<typeof scheduledResponse>, RouteBody<typeof postScheduled>>;
  deliver: Same<z.infer<typeof deliverResponse>, RouteBody<typeof postDeliver>>;
} = {
  appearance: true,
  notifications: true,
  usageDay: true,
  usageUpload: true,
  rules: true,
  savedRules: true,
  test: true,
  scheduled: true,
  deliver: true,
};

const op = (path: string, method: "get" | "post" | "put" | "delete") =>
  openApiDocument.paths![`/api${path}`][method]!;
const bodySchema = (path: string, method: "post" | "put") => {
  const body = op(path, method).requestBody as { content: Record<string, { schema: unknown }> };
  return body.content["application/json"].schema;
};

describe("settings, usage and push schemas", () => {
  it.each<[string, z.ZodType, RegExp]>([
    ["usage upload body", usageDayBody, /^### `PUT \/api\/usage\/days\/\[date\]\/\[device\]`$/m],
    // The response is the block after the list of body fields.
    ["usage upload", usageUploadResponse, /^- `categories`: hasta 500/m],
    ["usage day", usageDayResponse, /^### `GET \/api\/usage\/days\/\[date\]`$/m],
    ["rules body", usageRulesBody, /^### `PUT \/api\/usage\/rules`$/m],
    ["rules", usageRulesResponse, /^### `GET \/api\/usage\/rules`$/m],
  ])("matches the documented example of %s", (_name, schema, anchor) => {
    const example = docExample("docs/mobile-api.md", anchor);
    // Unknown keys are stripped by parse, so equality also rejects extra fields.
    expect(schema.parse(example)).toEqual(example);
  });

  it("has the types of the code", () => {
    expect(Object.values(SAME_AS_CODE).every(Boolean)).toBe(true);
  });
});

describe("settings, usage and push operations", () => {
  it.each<[string, Parameters<typeof op>[1], string]>([
    ["/appearance", "get", "200 401"],
    ["/appearance", "put", "200 400 401 500"],
    ["/notifications/settings", "get", "200 401 500"],
    ["/notifications/settings", "put", "200 400 401 500"],
    ["/usage/days/{date}", "get", "200 400 401 500"],
    ["/usage/days/{date}/{device}", "put", "200 400 401 500"],
    ["/usage/rules", "get", "200 401 500"],
    ["/usage/rules", "put", "200 400 401 500"],
    ["/push/subscribe", "post", "200 400 401 500"],
    ["/push/subscribe", "delete", "200 400 401 500"],
    ["/push/test", "post", "200 401 500 503"],
    ["/push/test-scheduled", "post", "200 401 500 503"],
    ["/push/deliver", "post", "200 400 401 404 500"],
  ])("%s %s answers with the codes of its route", (path, method, codes) => {
    expect(Object.keys(op(path, method).responses!).join(" ")).toBe(codes);
  });

  it("names the rejected field and rejects unknown settings", () => {
    for (const path of ["/appearance", "/notifications/settings"]) {
      expect(bodySchema(path, "put")).toMatchObject({ additionalProperties: false });
      expect(JSON.stringify(op(path, "put").responses!["400"])).toContain("schemas/FieldError");
    }
  });

  it("describes the measurement time as text", () => {
    expect(bodySchema("/usage/days/{date}/{device}", "put")).toMatchObject({
      properties: { measuredAt: { type: "string", format: "date-time" } },
    });
  });

  it("documents the signature that opens deliver", () => {
    const deliver = op("/push/deliver", "post");
    expect(deliver.parameters).toContainEqual(
      expect.objectContaining({ in: "header", name: "upstash-signature", required: true }),
    );
    // Its 401 is the plain error, not the one of a missing session.
    expect(JSON.stringify(deliver.responses!["401"])).toContain("schemas/Error");
  });
});
