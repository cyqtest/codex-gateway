# Codex Gateway

A small Next.js gateway that accepts a private Bearer token and forwards selected OpenAI API routes using a server-side OpenAI API key.

## Supported routes

- `POST /v1/responses` — use this for Codex.
- `POST /v1/chat/completions` — for compatible third-party clients.
- `GET /v1/models` — model catalogue.

The gateway does not translate between Responses and Chat Completions formats. It forwards each protocol to its matching OpenAI endpoint.

## Requirements

- Node.js 20+
- An OpenAI API key with API billing and access to the model you select
- A Vercel account

## Environment variables

Set these in Vercel Project Settings > Environment Variables:

- `OPENAI_API_KEY`: your real OpenAI API key. Server-side only.
- `GATEWAY_SECRET`: a separate random secret used by Codex clients.

Generate a 32-byte random secret in PowerShell:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Never use a `NEXT_PUBLIC_` prefix for either secret. Do not commit `.env.local` or real keys.

## Deploy

1. Create a GitHub repository named `codex-gateway`.
2. Copy this project into the repository and push it to GitHub.
3. In Vercel, choose Add New > Project and import the repository.
4. Add `OPENAI_API_KEY` and `GATEWAY_SECRET` before deploying.
5. Deploy. Vercel assigns a `*.vercel.app` hostname.
6. Open `https://YOUR-PROJECT.vercel.app/api/health`. It should return `ok: true`.

If you add or change environment variables later, redeploy so the new deployment receives them.

## Codex Windows config

Edit `%USERPROFILE%\\.codex\\config.toml`:

```toml
model = "gpt-5.6"
model_provider = "vercel-gateway"

[model_providers.vercel-gateway]
name = "Vercel OpenAI Gateway"
base_url = "https://YOUR-PROJECT.vercel.app/v1"
wire_api = "responses"
env_key = "CODEX_GATEWAY_KEY"
requires_openai_auth = false
supports_websockets = false
```

Set the gateway token in PowerShell:

```powershell
setx CODEX_GATEWAY_KEY "YOUR_GATEWAY_SECRET"
```

Completely exit Codex (including its tray/background process), then reopen it. Change `model` to an API model ID available to your API project if needed.

## Test

PowerShell health check:

```powershell
Invoke-RestMethod "https://YOUR-PROJECT.vercel.app/api/health"
```

Test Responses API:

```powershell
$headers = @{
  Authorization = "Bearer YOUR_GATEWAY_SECRET"
  "Content-Type" = "application/json"
}
$body = @{
  model = "gpt-5.6"
  input = "Reply with exactly: gateway-ok"
  stream = $false
} | ConvertTo-Json -Depth 10

Invoke-RestMethod `
  -Method Post `
  -Uri "https://YOUR-PROJECT.vercel.app/v1/responses" `
  -Headers $headers `
  -Body $body
```

Test Chat Completions API:

```powershell
$body = @{
  model = "gpt-5.6"
  messages = @(
    @{ role = "user"; content = "Reply with exactly: chat-ok" }
  )
  stream = $false
} | ConvertTo-Json -Depth 10

Invoke-RestMethod `
  -Method Post `
  -Uri "https://YOUR-PROJECT.vercel.app/v1/chat/completions" `
  -Headers $headers `
  -Body $body
```

Test that unauthenticated requests are rejected:

```powershell
Invoke-WebRequest `
  -Method Post `
  -Uri "https://YOUR-PROJECT.vercel.app/v1/responses" `
  -ContentType "application/json" `
  -Body '{"model":"gpt-5.6","input":"test"}'
```

Expected result: HTTP 401.

## Important limitations

- This gateway forwards protocols; it does not convert Chat Completions payloads into Responses payloads or vice versa.
- Codex must use `wire_api = "responses"`.
- The Vercel Function streams the upstream response body, but buffers the incoming request body.
- Function duration and request-size limits still apply. Very large Codex contexts or long-running generations may fail due to platform limits.
- Only the three listed routes are allowed. Add routes deliberately rather than exposing an unrestricted URL proxy.
- Keep the Vercel project private to trusted maintainers. Anyone with the gateway token can spend your API quota.
- Vercel hosting does not guarantee mainland-China reachability or guarantee that the upstream OpenAI API is available from the selected deployment region. Verify both before relying on it.
