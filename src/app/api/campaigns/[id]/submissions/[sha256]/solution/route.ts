import { NextResponse } from "next/server";
import { huggingFaceTreeHref, isSafeArtifactUrl } from "@/lib/api/artifacts";
import { getPublicApiDisplayUrl } from "@/lib/api/config";
import { fetchRawSolutionZip, getSolutionReveal } from "@/lib/api/endpoints";
import { ApiError, isNotFound } from "@/lib/api/errors";
import { apiMocksEnabled } from "@/lib/api/mocks";
import { decodeSubmissionHash, isSubmissionHash } from "@/lib/routes";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; sha256: string }> }
) {
  const { id: campaignId, sha256: raw } = await params;
  const sha256 = decodeSubmissionHash(raw);
  const headers = { "Cache-Control": "no-store" };

  if (!isSubmissionHash(sha256)) {
    return NextResponse.json(
      { error: "Invalid submission hash." },
      { status: 400, headers }
    );
  }

  const rawFlag = new URL(request.url).searchParams.get("raw");
  if (rawFlag === "1" || rawFlag === "true") {
    if (apiMocksEnabled()) {
      return NextResponse.json(
        {
          error:
            "ZIP download streaming requires a live RADiant validator API (RADIANT_USE_MOCKS=1 is enabled).",
        },
        { status: 501, headers }
      );
    }
    try {
      const upstream = await fetchRawSolutionZip(campaignId, sha256);
      const body = await upstream.arrayBuffer();
      const disposition =
        upstream.headers.get("content-disposition") ??
        `attachment; filename="${sha256.replace(/^sha256:/, "").slice(0, 16)}.code.zip"`;
      const codeSha = upstream.headers.get("x-radiant-code-sha256");
      return new NextResponse(body, {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": disposition,
          "Cache-Control": "no-store",
          ...(codeSha ? { "X-Radiant-Code-Sha256": codeSha } : {}),
        },
      });
    } catch (error) {
      if (error instanceof ApiError) {
        return NextResponse.json(
          { error: "Solution archive is not available for download." },
          {
            status:
              error.status === 403 ? 403 : error.status === 404 ? 404 : 503,
            headers,
          }
        );
      }
      return NextResponse.json(
        { error: "Solution archive temporarily unavailable." },
        { status: 503, headers }
      );
    }
  }

  try {
    const reveal = await getSolutionReveal(campaignId, sha256, {
      timeoutMs: 30_000,
    });
    const publicApi = getPublicApiDisplayUrl();
    return NextResponse.json(
      {
        revealed: reveal.revealed,
        revealedAt: reveal.revealed_at,
        eligibleAt: reveal.eligible_at,
        delaySeconds: reveal.delay_s,
        fastReveal: reveal.fast_reveal,
        downloadUrl: reveal.download_url,
        downloadable: isSafeArtifactUrl(reveal.download_url),
        rawProxyHref: `/api/campaigns/${encodeURIComponent(campaignId)}/submissions/${encodeURIComponent(sha256)}/solution?raw=1`,
        pinRepo: reveal.pin_repo,
        pinRevision: reveal.pin_revision,
        hfHref:
          reveal.revealed && reveal.pin_repo
            ? huggingFaceTreeHref(reveal.pin_repo, reveal.pin_revision)
            : null,
        forkCommand: `radiant-sdk prepare --from ${sha256} --campaign ${campaignId} --api-url ${publicApi} --out my-fork`,
      },
      { headers }
    );
  } catch (error) {
    return NextResponse.json(
      { error: "Solution reveal status is temporarily unavailable." },
      { status: isNotFound(error) ? 404 : 503, headers }
    );
  }
}
