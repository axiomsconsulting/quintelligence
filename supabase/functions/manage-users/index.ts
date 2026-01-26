import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ManageUserRequest {
  action: 'list' | 'delete' | 'resend_invite';
  userId?: string;
  email?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify the requesting user is an admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Missing authorization header");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user: requestingUser }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !requestingUser) {
      throw new Error("Unauthorized");
    }

    // Check if requesting user is admin
    const { data: adminRole } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', requestingUser.id)
      .eq('role', 'admin')
      .single();

    if (!adminRole) {
      throw new Error("Only admins can manage users");
    }

    const { action, userId, email }: ManageUserRequest = await req.json();

    if (action === 'list') {
      // Fetch all users from auth.users using admin API
      const { data: authUsers, error: listError } = await supabase.auth.admin.listUsers();
      
      if (listError) throw listError;

      // Fetch roles
      const { data: roles } = await supabase
        .from('user_roles')
        .select('user_id, role');

      // Fetch profiles for display names
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, display_name, first_name, email, avatar_url');

      // Combine data
      const users = authUsers.users.map(authUser => {
        const profile = profiles?.find(p => p.user_id === authUser.id);
        const userRole = roles?.find(r => r.user_id === authUser.id);
        
        // Determine if user has confirmed their email (active) or is pending
        const isPending = !authUser.email_confirmed_at;
        const lastSignIn = authUser.last_sign_in_at;
        
        return {
          id: authUser.id,
          email: authUser.email,
          display_name: profile?.display_name || profile?.first_name || null,
          avatar_url: profile?.avatar_url || null,
          role: userRole?.role || 'user',
          status: isPending ? 'pending' : 'active',
          created_at: authUser.created_at,
          last_sign_in_at: lastSignIn,
          email_confirmed_at: authUser.email_confirmed_at,
          invited_at: authUser.invited_at,
        };
      });

      return new Response(
        JSON.stringify({ users }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    if (action === 'delete') {
      if (!userId) {
        throw new Error("User ID is required for deletion");
      }

      // Prevent self-deletion
      if (userId === requestingUser.id) {
        throw new Error("You cannot delete your own account");
      }

      // Delete user from auth.users (cascades to profiles and user_roles)
      const { error: deleteError } = await supabase.auth.admin.deleteUser(userId);
      
      if (deleteError) throw deleteError;

      // Log the action
      await supabase.from('audit_logs').insert({
        user_id: requestingUser.id,
        action: 'user_deleted',
        resource_type: 'user',
        resource_id: userId,
        details: { deleted_by: requestingUser.email },
      });

      return new Response(
        JSON.stringify({ success: true, message: "User deleted successfully" }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    if (action === 'resend_invite') {
      if (!userId && !email) {
        throw new Error("User ID or email is required");
      }

      // Get user info
      let userEmail = email;
      if (userId && !email) {
        const { data: userData, error: getUserError } = await supabase.auth.admin.getUserById(userId);
        if (getUserError || !userData.user) throw new Error("User not found");
        userEmail = userData.user.email;
      }

      if (!userEmail) {
        throw new Error("Could not determine user email");
      }

      // Generate a new invite link by re-inviting the user
      // First delete the user, then re-invite
      if (userId) {
        // Get the user's current role before deletion
        const { data: userRole } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', userId)
          .single();

        const role = userRole?.role || 'user';

        // Delete the pending user
        await supabase.auth.admin.deleteUser(userId);

        // Re-invite with the same role
        const { data: newUser, error: inviteError } = await supabase.auth.admin.inviteUserByEmail(userEmail, {
          redirectTo: `${supabaseUrl.replace('.supabase.co', '.lovable.app')}/auth`,
        });

        if (inviteError) throw inviteError;

        // Reassign the role
        if (newUser?.user) {
          await supabase.from('user_roles').upsert({
            user_id: newUser.user.id,
            role: role,
          }, { onConflict: 'user_id' });
        }

        // Send custom email via Resend
        if (RESEND_API_KEY) {
          const { data: branding } = await supabase
            .from('branding_settings')
            .select('*')
            .limit(1)
            .single();

          const appName = branding?.app_name || 'Bus Valuation Engine';

          await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${RESEND_API_KEY}`,
            },
            body: JSON.stringify({
              from: `${appName} <swapnil@decisioning.uk>`,
              to: [userEmail],
              subject: `Reminder: You're Invited to ${appName}`,
              html: `
                <h2>Invitation Reminder</h2>
                <p>This is a reminder that you've been invited to join ${appName}.</p>
                <p>Please check your email for the invitation link to set up your account.</p>
              `,
            }),
          });
        }

        // Log the action
        await supabase.from('audit_logs').insert({
          user_id: requestingUser.id,
          action: 'invitation_resent',
          resource_type: 'user',
          resource_id: newUser?.user?.id,
          details: { email: userEmail },
        });

        return new Response(
          JSON.stringify({ success: true, message: `Invitation resent to ${userEmail}` }),
          { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
    }

    throw new Error("Invalid action");
  } catch (error: any) {
    console.error("Error in manage-users function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
