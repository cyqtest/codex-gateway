export const runtime = "nodejs";

export function GET() {
  const configured = Boolean(process.env.OPENAI_API_KEY && process.env.GATEWAY_SECRET);

  return Response.json(
    {
      ok: configured,
      service: "codex-gateway",
      upstream: "https://api.openai.com",
      configured
    },
    { status: configured ? 200 : 503 }
  );
}
