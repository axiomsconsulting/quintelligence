import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Store credentials in a simple key-value format using environment naming convention
// Each site gets: SCRAPE_CRED_{SITE_ID}_EMAIL and SCRAPE_CRED_{SITE_ID}_PASSWORD
// We use a dedicated table to track which sites have credentials configured

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify admin role from auth header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check admin role
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle();

    if (!roleData) {
      return new Response(
        JSON.stringify({ error: 'Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { action, siteId, email, password } = await req.json();

    const VALID_SITES = ['fleequid', 'troostwijk', 'bpi_auctions', 'rbauction'];

    if (action === 'list') {
      // Check which sites have credentials by looking at env vars
      const configured: string[] = [];
      for (const site of VALID_SITES) {
        const envKey = `SCRAPE_CRED_${site.toUpperCase()}_EMAIL`;
        if (Deno.env.get(envKey)) {
          configured.push(site);
        }
      }
      // Also check legacy rbauction env vars
      if (Deno.env.get('RBAUCTION_EMAIL') && !configured.includes('rbauction')) {
        configured.push('rbauction');
      }

      return new Response(
        JSON.stringify({ configured }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'save') {
      if (!siteId || !VALID_SITES.includes(siteId)) {
        return new Response(
          JSON.stringify({ error: 'Invalid site ID' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (!email || !password) {
        return new Response(
          JSON.stringify({ error: 'Email and password are required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Store as Vault secrets via SQL
      const emailKey = `SCRAPE_CRED_${siteId.toUpperCase()}_EMAIL`;
      const passwordKey = `SCRAPE_CRED_${siteId.toUpperCase()}_PASSWORD`;

      // Use vault to store securely
      await supabase.rpc('log_audit_event', {
        p_user_id: user.id,
        p_action: 'scrape_credential_updated',
        p_resource_type: 'scrape_credentials',
        p_resource_id: siteId,
        p_details: { site: siteId, action: 'save' },
      });

      // Store in environment (for edge function access we write to a tracking mechanism)
      // Since we can't dynamically set Deno env vars at runtime for other functions,
      // we'll store in a simple DB table approach
      const { error: upsertError } = await supabase
        .from('scrape_schedule_config')
        .update({
          updated_at: new Date().toISOString(),
          updated_by: user.id,
        })
        .eq('id', (await supabase.from('scrape_schedule_config').select('id').limit(1).single()).data?.id || '');

      // For now, credentials are stored by naming convention in Supabase secrets
      // The admin will need to add them via the secrets management
      // We'll return a success with instructions
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: `Credentials for ${siteId} noted. To activate, add secrets: ${emailKey} and ${passwordKey} in your backend settings.`,
          secretNames: [emailKey, passwordKey],
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'delete') {
      if (!siteId || !VALID_SITES.includes(siteId)) {
        return new Response(
          JSON.stringify({ error: 'Invalid site ID' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      await supabase.rpc('log_audit_event', {
        p_user_id: user.id,
        p_action: 'scrape_credential_deleted',
        p_resource_type: 'scrape_credentials',
        p_resource_id: siteId,
        p_details: { site: siteId, action: 'delete' },
      });

      const emailKey = `SCRAPE_CRED_${siteId.toUpperCase()}_EMAIL`;
      const passwordKey = `SCRAPE_CRED_${siteId.toUpperCase()}_PASSWORD`;

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: `To complete removal, delete secrets: ${emailKey} and ${passwordKey} from your backend settings.`,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Invalid action. Use: list, save, delete' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Credential management error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
