import { NextResponse } from "next/server";
import { getSubmissionLogs } from "@/lib/api/endpoints";
import { isNotFound, isUnavailable } from "@/lib/api/errors";
import { decodeSubmissionHash, isSubmissionHash } from "@/lib/routes";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ sha256: string }> }
) {
  const { sha256: raw } = await params;
  const sha256 = decodeSubmissionHash(raw);
  const headers = { "Cache-Control": "no-store" };

  if (!isSubmissionHash(sha256)) {
    return NextResponse.json(
      { available: false, logs: [], error: "Invalid submission hash." },
      { status: 400, headers }
    );
  }

  const subIdParam = new URL(request.url).searchParams.get("submission_id");
  const subId = subIdParam ? Number.parseInt(subIdParam, 10) : null;

  try {
    const res = await getSubmissionLogs(sha256);
    const logs =
      subId !== null && Number.isFinite(subId)
        ? res.logs.filter((item) => item.submission_id === subId)
        : res.logs;
    return NextResponse.json({ available: logs.length > 0, logs }, { headers });
  } catch (error) {
    if (isNotFound(error)) {
      return NextResponse.json({ available: false, logs: [] }, { headers });
    }
    return NextResponse.json(
      {
        available: false,
        logs: [],
        error: isUnavailable(error)
          ? "Validator API temporarily unavailable."
          : "Could not load submission logs.",
      },
      { status: 502, headers }
    );
  }
}
