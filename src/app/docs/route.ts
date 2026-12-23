// Scalar runs on the app's origin with the user's session, so the build is
// pinned and checked. To upgrade, change the version and its hash together.
const SCALAR_URL =
  "https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.89.0/dist/browser/standalone.js";
const SCALAR_INTEGRITY =
  "sha384-xe2T/vWpnA8/GyHv6E94/qAF/Ajwj9UzVI2Q5fRon0voFzu5RRIIc+3+XDsFp5zB";

// No telemetry, AI agent, hosted client or developer tools: nothing about the
// API leaves this origin. Without `proxyUrl`, test requests go straight here.
const CONFIG = {
  url: "/api/openapi.json",
  telemetry: false,
  agent: { disabled: true },
  hideClientButton: true,
  showDeveloperTools: "never",
};

const HTML = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>API de Kairos</title>
  </head>
  <body>
    <div id="app"></div>
    <script src="${SCALAR_URL}" integrity="${SCALAR_INTEGRITY}" crossorigin="anonymous"></script>
    <script>Scalar.createApiReference("#app", ${JSON.stringify(CONFIG)});</script>
  </body>
</html>
`;

export function GET() {
  return new Response(HTML, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
