import { NextResponse } from "next/server";
import {
  buildRoundAuditSummary,
  formatRoundAuditMarkdown,
} from "@/lib/api/audit-summary";
import { getRoundEvidenceByOrdinal } from "@/lib/api/endpoints";
import { isConflict, isNotFound, isUnavailable } from "@/lib/api/errors";
import { parseEntryId, parseRoundOrdinal } from "@/lib/routes";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function wantsMarkdown(request: Request, formatParam: string | null): boolean {
  if (formatParam === "markdown" || formatParam === "md") return true;
  if (formatParam === "json") return false;
  const accept = (request.headers.get("accept") ?? "").toLowerCase();
  return (
    accept.includes("text/markdown") && !accept.includes("application/json")
  );
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; ordinal: string }> }
) {
  const { id: campaignId, ordinal: rawOrdinal } = await params;
  const ordinal = parseRoundOrdinal(rawOrdinal);
  if (ordinal === null) {
    return NextResponse.json(
      { error: "Invalid round ordinal; expected a positive integer." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const sp = new URL(request.url).searchParams;

  const formatRaw = sp.get("format")?.trim().toLowerCase() ?? null;
  if (
    formatRaw !== null &&
    formatRaw !== "" &&
    formatRaw !== "json" &&
    formatRaw !== "markdown" &&
    formatRaw !== "md"
  ) {
    return NextResponse.json(
      { error: "Invalid format; expected 'json' or 'markdown'." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const entryRaw = sp.get("entry")?.trim() ?? "";
  let entryId: number | undefined;
  if (entryRaw !== "") {
    const parsed = parseEntryId(entryRaw);
    if (parsed === null) {
      return NextResponse.json(
        {
          error: "Invalid entry query parameter; expected a positive integer.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    entryId = parsed;
  }

  const thresholdRaw = sp.get("threshold")?.trim() ?? "";
  let threshold: number | undefined;
  if (thresholdRaw !== "") {
    const parsed = Number(thresholdRaw);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
      return NextResponse.json(
        {
          error:
            "Invalid threshold query parameter; expected a number between 0 and 1.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    threshold = parsed;
  }

  const includeRocRaw = sp.get("include_roc")?.trim().toLowerCase() ?? "";
  const includeRoc = includeRocRaw === "1" || includeRocRaw === "true";

  const labelRaw = sp.get("label")?.trim() ?? "";

  let evidence;
  try {
    evidence = await getRoundEvidenceByOrdinal(campaignId, ordinal);
  } catch (error) {
    if (isConflict(error)) {
      return NextResponse.json(
        {
          error:
            "Audit evidence is not published yet; evidence is only available after a round reaches completed status.",
        },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }
    if (isNotFound(error)) {
      return NextResponse.json(
        { error: "Campaign or round not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      {
        error: isUnavailable(error)
          ? "Validator API temporarily unavailable."
          : "Could not load round evidence.",
      },
      { status: isUnavailable(error) ? 503 : 502, headers: NO_STORE_HEADERS }
    );
  }

  if (
    entryId !== undefined &&
    !evidence.entries.some((e) => e.entry_id === entryId)
  ) {
    return NextResponse.json(
      { error: `Entry ${entryId} was not found in round ${ordinal}.` },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  let matchedLabel: string | undefined;
  if (labelRaw !== "") {
    const lower = labelRaw.toLowerCase();
    matchedLabel = evidence.labels.find((l) => l.toLowerCase() === lower);
    if (!matchedLabel) {
      return NextResponse.json(
        {
          error: `Unknown label "${labelRaw}".`,
          available_labels: evidence.labels,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
  }

  const summary = buildRoundAuditSummary(evidence, {
    entryId,
    label: matchedLabel,
    threshold,
    includeRoc,
  });

  const okHeaders = {
    "Cache-Control": "public, max-age=30",
    Vary: "Accept",
  };

  if (wantsMarkdown(request, formatRaw || null)) {
    return new NextResponse(formatRoundAuditMarkdown(summary), {
      status: 200,
      headers: {
        ...okHeaders,
        "Content-Type": "text/markdown; charset=utf-8",
      },
    });
  }

  return NextResponse.json(summary, { status: 200, headers: okHeaders });
}
