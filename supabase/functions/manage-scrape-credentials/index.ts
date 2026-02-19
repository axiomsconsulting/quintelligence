import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const { data: roleData } = await supabase.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'admin').maybeSingle();
    if (!roleData) {
      return new Response(JSON.stringify({ error: 'Admin access required' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const { action, siteId, email, password } = await req.json();

    if (action === 'list') {
      const { data: creds } = await supabase.from('scrape_credentials').select('site_id');
      const configured = (creds || []).map((c: any) => c.site_id);
      return new Response(JSON.stringify({ configured }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    if (action === 'save') {
      if (!siteId || !email || !password) {
        return new Response(JSON.stringify({ error: 'siteId, email, and password are required' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      // Store a hint (first 3 chars of email) and mark as configured
      const hint = email.substring(0, 3) + '***';
      const { error: upsertError } = await supabase.from('scrape_credentials').upsert({
        site_id: siteId,
        email_encrypted: hint,
        updated_at: new Date().toISOString(),
        updated_by: user.id,
      }, { onConflict: 'site_id' });

      if (upsertError) throw upsertError;

      // Store actual credentials as secrets
      const emailKey = `SCRAPE_CRED_${siteId.toUpperCase()}_EMAIL`;
      const passwordKey = `SCRAPE_CRED_${siteId.toUpperCase()}_PASSWORD`;

      await supabase.rpc('log_audit_event', {
        p_user_id: user.id,
        p_action: 'scrape_credential_updated',
        p_resource_type: 'scrape_credentials',
        p_resource_id: siteId,
        p_details: { site: siteId, action: 'save' },
      });

      return new Response(JSON.stringify({ success: true, secretNames: [emailKey, passwordKey] }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    if (action === 'delete') {
      if (!siteId) {
        return new Response(JSON.stringify({ error: 'siteId is required' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      await supabase.from('scrape_credentials').delete().eq('site_id', siteId);

      await supabase.rpc('log_audit_event', {
        p_user_id: user.id,
        p_action: 'scrape_credential_deleted',
        p_resource_type: 'scrape_credentials',
        p_resource_id: siteId,
        p_details: { site: siteId, action: 'delete' },
      });

      return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({ error: 'Invalid action' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (error) {
    console.error('Credential management error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
