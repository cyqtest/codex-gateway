import { timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 300;

const OPENAI_ORIGIN = "https://api.openai.com";
const ALLOWED_ROUTES = new Set([
  "responses",
  "chat/completions",
  "models"
]);

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function getRoutePath(request: Request): string | null {
  const pathname = new URL(request.url).pathname;
  if (!pathname.startsWith("/v1/")) return null;

  const path = pathname.slice("/v1/".length).replace(/\/+$/, "");
  return ALLOWED_ROUTES.has(path) ? path : null;
}

function jsonError(message: string, status: number) {
  return Response.json(
    { error: { message, type: "gateway_error" } },
    { status }
  );
}

function isAuthorized(request: Request, secret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  return safeEqual(match[1].trim(), secret);
}

function makeUpstreamHeaders(request: Request, openAiKey: string): Headers {
  const headers = new Headers(request.headers);

  // Never forward the client's gateway token to OpenAI.
  headers.delete("authorization");
  headers.delete("host");
  headers.delete("connection");
  headers.delete("content-length");
  headers.delete("transfer-encoding");
  headers.delete("accept-encoding");
  headers.delete("cookie");
  headers.delete("origin");

  headers.set("authorization", `Bearer ${openAiKey}`);
  headers.set("accept-encoding", "identity");

  return headers;
}

function makeDownstreamHeaders(upstream: Response): Headers {
  const headers = new Headers();

  // Preserve content type and useful OpenAI diagnostics, while letting the
  // platform manage hop-by-hop and transfer-encoding headers.
  const allowed = [
    "content-type",
    "cache-control",
    "x-request-id",
    "openai-processing-ms",
    "openai-version",
    "retry-after"
  ];

  for (const name of allowed) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }

  headers.set("cache-control", "no-cache, no-transform");
  headers.set("x-accel-buffering", "no");
  return headers;
}

async function proxy(request: Request): Promise<Response> {
  const openAiKey = process.env.OPENAI_API_KEY;
  const gatewaySecret = process.env.GATEWAY_SECRET;

  if (!openAiKey || !gatewaySecret) {
    return jsonError("Gateway is not configured on the server.", 503);
  }

  if (!isAuthorized(request, gatewaySecret)) {
    return jsonError("Unauthorized. Supply the gateway token as Bearer auth.", 401);
  }

  const routePath = getRoutePath(request);
  if (!routePath) {
    return jsonError("This API route is not enabled by the gateway.", 404);
  }

  const upstreamUrl = `${OPENAI_ORIGIN}/v1/${routePath}`;
  const headers = makeUpstreamHeaders(request, openAiKey);

  try {
    const init: RequestInit = {
      method: request.method,
      headers,
      redirect: "manual",
      signal: request.signal
    };

    if (request.method !== "GET" && request.method !== "HEAD") {
      // Buffer the incoming JSON body, but stream the upstream response back
      // to the client without collecting the model output in memory.
      init.body = await request.arrayBuffer();
    }

    const upstream = await fetch(upstreamUrl, init);

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: makeDownstreamHeaders(upstream)
    });
  } catch (error) {
    // Do not return secrets, request bodies, or raw exception details.
    const message = error instanceof Error ? error.message : "Unknown upstream error";
    return jsonError(`Upstream request failed: ${message.slice(0, 180)}`, 502);
  }
}

export async function POST(request: Request) {
  return proxy(request);
}

export async function GET(request: Request) {
  return proxy(request);
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Allow": "GET, POST, OPTIONS"
    }
  });
}
