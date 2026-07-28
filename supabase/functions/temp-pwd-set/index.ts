import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const TARGET_USER_ID = "8371d9c8-4d17-40d6-a159-e12a8c53e62a";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204 });
  try {
    const { password } = await req.json();
    if (!password || password.length < 6) throw new Error("Invalid password");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { error } = await supabase.auth.admin.updateUserById(TARGET_USER_ID, { password });
    if (error) throw error;

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
});
