import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

serve(() =>
  new Response(
    JSON.stringify({
      ok: false,
      error: "deprecated_use_authenticated_app_route",
    }),
    {
      status: 410,
      headers: { "Content-Type": "application/json" },
    },
  ),
);
