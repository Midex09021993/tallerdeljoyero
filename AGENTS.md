<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Interactive viewer

- Keep the interactive WebGL drawing buffer preserved while the viewer uses demand-driven rendering; otherwise the browser can clear the last frame after the render loop becomes idle.

## Agent integrations (MCP)

- MCP server logic lives in `src/lib/mcp/` (one `defineTool` per file, registered in `index.ts`) and uses OAuth tokens from the managed auth issuer with a caller-scoped client so RLS always applies as the signed-in user; never use admin keys there.
- MCP tools stay read-only and exclude costs and internal notes unless the owner explicitly asks otherwise, because operators and other roles share the same connector.
- `/auth` honors a validated same-origin `next` path after login so the OAuth consent route (`src/routes/[.]lovable.oauth.consent.tsx`) can resume.
- AURI interno reutiliza los handlers MCP de `src/lib/mcp/tools/` desde una server fn con `requireSupabaseAuth` (`src/lib/auri/`), pasando el token de sesión verificado para que RLS aplique; la Edge Function `auri-chat` es solo pública y rechaza cualquier campo distinto de `message`/`history`. Why: separa datos privados del chat comercial sin duplicar herramientas.
- La voz de AURI (Gemini TTS, voz y modelo fijos en servidor) vive en `src/lib/auri/auri-tts.functions.ts` con lógica pura en `tts-core.ts`; solo se usa para AURI público/Tutor y AURI interno lee con la voz local del navegador. Why: no se crean Edge Functions nuevas y las respuestas internas pueden contener datos del taller.

## Navigation

- Desktop nav dropdowns use `src/components/nav/NavDropdown.tsx` (hover bridge + 150 ms cancelable close, click, keyboard, Escape/outside/route close). Why: one consistent, robust pattern instead of ad-hoc mouseleave handlers.

## Catalog domains

- Resolve only verified, unrevoked storefront domains against their visible participant catalog; canonical hosts must be verified for the same participant. Why: prevent tenant mixups and unsafe redirects.
- Use TanStack Router input/output rewrites on both server and browser, preserving the incoming request and serialized HTML; keep storefront responses out of the platform homepage cache. Why: preserve hydration, clean URLs and tenant isolation.

## Pagos

- Suscripciones con Paddle y PayPal: catálogo y reglas puras en `src/lib/suscripcion-planes.ts`, sincronización verificada del taller en `src/lib/suscripcion-sync.server.ts`, servidores en `src/lib/paddle.server.ts` / `src/lib/paypal.server.ts`, funciones en `src/lib/payments.functions.ts` / `src/lib/paypal.functions.ts` y webhooks firmados en `src/routes/api/public/payments/webhook.ts` y `src/routes/api/public/paypal/webhook.ts`. Solo el servidor (tras verificar firma o consultar al proveedor) cambia `plan_comercial` del taller y verifica pertenencia del usuario. Why: el navegador nunca decide el plan.
