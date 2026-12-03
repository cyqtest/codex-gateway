export default function Home() {
  return (
    <main style={{ maxWidth: 720, margin: "10vh auto", lineHeight: 1.7 }}>
      <h1>Codex Gateway</h1>
      <p>The gateway is running.</p>
      <p>Health check: <code>/api/health</code></p>
      <p>Supported upstream routes:</p>
      <ul>
        <li><code>POST /v1/responses</code></li>
        <li><code>POST /v1/chat/completions</code></li>
        <li><code>GET /v1/models</code></li>
      </ul>
      <p>API requests require a Bearer token. Do not share this endpoint or gateway token publicly.</p>
    </main>
  );
}