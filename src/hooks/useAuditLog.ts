import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Json } from '@/integrations/supabase/types';

type AuditAction = 
  | 'login'
  | 'logout'
  | 'signup'
  | 'password_reset_request'
  | 'valuation_created'
  | 'valuation_viewed'
  | 'bus_created'
  | 'bus_updated'
  | 'bus_deleted'
  | 'bulk_upload'
  | 'model_training_started'
  | 'model_version_activated'
  | 'training_data_added'
  | 'user_role_changed'
  | 'settings_updated';

type ResourceType = 
  | 'auth'
  | 'bus'
  | 'valuation'
  | 'model'
  | 'training_data'
  | 'user'
  | 'settings';

interface AuditLogParams {
  action: AuditAction;
  resourceType: ResourceType;
  resourceId?: string;
  details?: Json;
}

export function useAuditLog() {
  const { user } = useAuth();

  const logEvent = async ({ action, resourceType, resourceId, details }: AuditLogParams) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from('audit_logs')
        .insert([{
          user_id: user.id,
          action,
          resource_type: resourceType,
          resource_id: resourceId || null,
          details: details ?? null,
        }]);

      if (error) {
        console.error('Failed to log audit event:', error);
      }
    } catch (err) {
      console.error('Audit log error:', err);
    }
  };

  return { logEvent };
}
