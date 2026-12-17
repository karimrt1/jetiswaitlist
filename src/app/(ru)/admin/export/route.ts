import { NextResponse, type NextRequest } from "next/server";
import { adminOrNull, applyFilters, parseFilters, ROLE_LABELS, STATUS_LABELS, type Lead } from "@/lib/admin";

export const dynamic = "force-dynamic";

const COLUMNS: (keyof Lead)[] = [
  "id",
  "created_at",
  "role",
  "contact_name",
  "channel",
  "contact",
  "email",
  "organization",
  "status",
  "notes",
  "source",
  "last_source",
  "src",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "landing_url",
  "referrer",
  "first_touch_at",
  "last_touch_at",
  "submission_count",
  "last_submitted_at",
  "consent_given_at",
  "consent_policy_version",
];

/** Quotes a CSV cell and defuses spreadsheet formulas (=, +, -, @ at the start). */
function cell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

const MAX_ROWS = 20_000;
const BATCH = 1000;

export async function GET(request: NextRequest) {
  const admin = await adminOrNull();
  if (!admin) return new NextResponse("Unauthorized", { status: 401, headers: { "Cache-Control": "no-store" } });

  const filters = parseFilters(Object.fromEntries(request.nextUrl.searchParams));
  const rows: Lead[] = [];
  for (let offset = 0; offset < MAX_ROWS; offset += BATCH) {
    const { data, error } = await applyFilters(admin.supabase.from("waitlist_leads").select(COLUMNS.join(",")), filters)
      .order("created_at", { ascending: false })
      .range(offset, offset + BATCH - 1);
    if (error) {
      console.error("[admin] export failed", { code: error.code });
      return new NextResponse("Export failed", { status: 500, headers: { "Cache-Control": "no-store" } });
    }
    rows.push(...((data ?? []) as unknown as Lead[]));
    if (!data || data.length < BATCH) break;
  }

  await admin.supabase.rpc("log_admin_event", {
    p_action: "export",
    p_lead_id: null,
    p_details: { rows: rows.length, filters },
  });

  const lines = [COLUMNS.map(cell).join(",")];
  for (const row of rows) {
    lines.push(
      COLUMNS.map((column) => {
        if (column === "role") return cell(ROLE_LABELS[row.role]);
        if (column === "status") return cell(STATUS_LABELS[row.status]);
        return cell(row[column]);
      }).join(","),
    );
  }
  const date = new Date().toISOString().slice(0, 10);
  // BOM so Excel opens the Cyrillic text as UTF-8.
  return new NextResponse(`﻿${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="jetis-waitlist-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
