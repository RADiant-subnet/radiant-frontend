import { NextResponse } from "next/server";
import { getPublicApiDisplayUrl, getSiteBaseUrl } from "@/lib/api/config";
import { getCampaigns, getInfo } from "@/lib/api/endpoints";
import { renderLlmsTxt } from "@/lib/llms";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  let fallbackOrigin: string | undefined;
  try {
    fallbackOrigin = new URL(request.url).origin;
  } catch {
    fallbackOrigin = undefined;
  }

  const siteUrl = getSiteBaseUrl(fallbackOrigin);
  const apiUrl = getPublicApiDisplayUrl();

  const [info, campaigns] = await Promise.all([
    getInfo().catch(() => null),
    getCampaigns().catch(() => null),
  ]);

  const body = renderLlmsTxt({ siteUrl, apiUrl, info, campaigns });

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=60",
    },
  });
}
