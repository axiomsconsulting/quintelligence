import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function sendEmail(to: string, subject: string, html: string, fromName: string) {
  // Use verified domain email
  const fromAddress = `${fromName} <swapnil@decisioning.uk>`;
  
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from: fromAddress,
      to: [to],
      subject,
      html,
    }),
  });

  if (!res.ok) {
    const error = await res.text();
    console.error("Resend API error:", error);
    
    // Check for domain verification error
    if (error.includes("verify a domain") || error.includes("testing emails")) {
      throw new Error("Email domain not verified. Please verify your domain at resend.com/domains to send invitations to other users.");
    }
    throw new Error(`Failed to send email: ${error}`);
  }

  return res.json();
}

interface InvitationRequest {
  email: string;
  role: 'admin' | 'superuser' | 'user';
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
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
      throw new Error("Only admins can send invitations");
    }

    const { email, role }: InvitationRequest = await req.json();

    if (!email) {
      throw new Error("Email is required");
    }

    // Fetch branding settings
    const { data: branding } = await supabase
      .from('branding_settings')
      .select('*')
      .limit(1)
      .single();

    const appName = branding?.app_name || 'Bus Valuation Engine';
    const clientName = branding?.client_name || '';
    const logoUrl = branding?.logo_url || '';
    const tagline = branding?.tagline || 'Secure Access Portal';

    // Get the app URL for the invite link
    const appUrl = supabaseUrl.replace('.supabase.co', '.lovable.app');

    // Generate the invite link ourselves so we can include it in our branded email
    const { data: linkData, error: linkError } = await supabase.auth.admin.generateLink({
      type: 'invite',
      email: email,
      options: {
        redirectTo: `${appUrl}/auth`,
      }
    });

    if (linkError) {
      // If user already exists, return a friendly error (not 500)
      if (linkError.message.includes('already been registered') || linkError.message.includes('already exists')) {
        return new Response(
          JSON.stringify({ error: "A user with this email already exists. They may already have access to the platform." }),
          {
            status: 409,
            headers: { "Content-Type": "application/json", ...corsHeaders },
          }
        );
      }
      throw linkError;
    }

    const newUser = linkData?.user;
    const inviteLink = linkData?.properties?.action_link;

    if (!inviteLink) {
      throw new Error("Failed to generate invitation link");
    }

    // Assign role to the new user
    if (newUser) {
      await supabase
        .from('user_roles')
        .upsert({ 
          user_id: newUser.id, 
          role: role 
        }, { 
          onConflict: 'user_id' 
        });
    }

    // Send custom branded invitation email
    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>You're Invited to ${appName}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" style="max-width: 600px; width: 100%; border-collapse: collapse; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
          <!-- Header with Logo -->
          <tr>
            <td style="padding: 40px 40px 20px; text-align: center; border-bottom: 1px solid #e4e4e7;">
              ${logoUrl ? `<img src="${logoUrl}" alt="${appName}" style="max-height: 60px; max-width: 200px;">` : `<h1 style="margin: 0; font-size: 28px; color: #18181b;">${appName}</h1>`}
              ${clientName ? `<p style="margin: 8px 0 0; font-size: 12px; color: #71717a;">Licensed to ${clientName}</p>` : ''}
            </td>
          </tr>
          
          <!-- Main Content -->
          <tr>
            <td style="padding: 40px;">
              <h2 style="margin: 0 0 16px; font-size: 24px; color: #18181b;">You're Invited!</h2>
              <p style="margin: 0 0 24px; font-size: 16px; color: #3f3f46; line-height: 1.6;">
                You have been invited to join <strong>${appName}</strong>${clientName ? ` by ${clientName}` : ''} as a <strong style="color: ${role === 'admin' ? '#7c3aed' : '#2563eb'};">${role === 'admin' ? 'Administrator' : 'User'}</strong>.
              </p>
              
              <p style="margin: 0 0 16px; font-size: 16px; color: #3f3f46; line-height: 1.6;">
                ${tagline || 'This platform provides powerful tools for your business needs.'}
              </p>
              
              <!-- Feature List -->
              <div style="background-color: #fafafa; border-radius: 8px; padding: 20px; margin: 24px 0;">
                <h3 style="margin: 0 0 16px; font-size: 14px; color: #71717a; text-transform: uppercase; letter-spacing: 0.5px;">What You'll Get Access To:</h3>
                <ul style="margin: 0; padding: 0 0 0 20px; color: #3f3f46; font-size: 14px; line-height: 1.8;">
                  <li><strong>ML-Powered Valuations</strong> — Accurate bus valuations using machine learning models</li>
                  <li><strong>Market Comparables</strong> — Access to real auction data from EU markets</li>
                  <li><strong>Reserve Price Strategies</strong> — Research-backed pricing recommendations</li>
                  <li><strong>Comprehensive Reports</strong> — Export detailed valuation reports in PDF</li>
                  <li><strong>Feature Influence Analysis</strong> — Understand what drives each valuation</li>
                  ${role === 'admin' ? '<li><strong>Admin Dashboard</strong> — Manage users, train models, and configure settings</li>' : ''}
                </ul>
              </div>
              
              <p style="margin: 0 0 24px; font-size: 14px; color: #71717a; line-height: 1.6;">
                Click the button below to set up your password and access the platform. This link will expire in 24 hours.
              </p>
              
              <!-- CTA Button -->
              <div style="text-align: center; margin: 32px 0;">
                <a href="${inviteLink}" 
                   style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600; font-size: 16px;">
                  Set Up Your Password
                </a>
              </div>
              
              <p style="margin: 0; font-size: 12px; color: #a1a1aa; text-align: center;">
                Or copy and paste this link into your browser:<br>
                <span style="word-break: break-all; color: #71717a;">${inviteLink}</span>
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 24px 40px; background-color: #fafafa; border-radius: 0 0 12px 12px; border-top: 1px solid #e4e4e7;">
              <p style="margin: 0; font-size: 12px; color: #a1a1aa; text-align: center;">
                This invitation was sent by an administrator of ${appName}.
                <br>If you didn't expect this email, you can safely ignore it.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    // Send the branded email via Resend (non-blocking - Supabase already sent the auth invite)
    let brandedEmailSent = false;
    try {
      const emailResponse = await sendEmail(
        email,
        `You're Invited to ${appName}`,
        emailHtml,
        appName
      );
      console.log("Branded invitation email sent successfully:", emailResponse);
      brandedEmailSent = true;
    } catch (emailError: any) {
      // Log but don't fail - Supabase auth invite was already sent
      console.warn("Branded email failed (auth invite still sent):", emailError.message);
    }

    // Log the audit event
    await supabase
      .from('audit_logs')
      .insert({
        user_id: requestingUser.id,
        action: 'user_invited',
        resource_type: 'user',
        resource_id: newUser?.id,
        details: { invited_email: email, role },
      });

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Invitation sent to ${email}${brandedEmailSent ? '' : ' (branded email pending domain verification)'}`,
        userId: newUser?.id,
        brandedEmailSent
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error in send-invitation function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
