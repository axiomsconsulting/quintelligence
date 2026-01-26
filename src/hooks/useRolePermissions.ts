import { useAuth, AppRole } from '@/contexts/AuthContext';

interface RolePermissions {
  role: AppRole;
  isAdmin: boolean;
  isSuperuser: boolean;
  isUser: boolean;
  canViewAdminFeatures: boolean;
  canPerformDestructiveActions: boolean;
  canManageUsers: boolean;
  canInviteUsers: boolean;
  canDeleteUsers: boolean;
  canChangeRoles: boolean;
  canTrainModels: boolean;
  canDeleteTrainingData: boolean;
  canManageBranding: boolean;
  canManageThemes: boolean;
  canDeleteComparables: boolean;
  canRevertImports: boolean;
  canRunScrapeJobs: boolean;
}

export function useRolePermissions(): RolePermissions {
  const { userRole } = useAuth();
  
  const role = userRole || 'user';
  const isAdmin = role === 'admin';
  const isSuperuser = role === 'superuser';
  const isUser = role === 'user';
  
  // Superusers can VIEW admin features but cannot perform destructive actions
  const canViewAdminFeatures = isAdmin || isSuperuser;
  const canPerformDestructiveActions = isAdmin;
  
  return {
    role,
    isAdmin,
    isSuperuser,
    isUser,
    canViewAdminFeatures,
    canPerformDestructiveActions,
    // User management
    canManageUsers: canViewAdminFeatures,
    canInviteUsers: isAdmin, // Only admins can invite
    canDeleteUsers: isAdmin, // Only admins can delete
    canChangeRoles: isAdmin, // Only admins can change roles
    // Model training
    canTrainModels: isAdmin, // Only admins can trigger training
    canDeleteTrainingData: isAdmin, // Only admins can delete training data
    // Branding & Themes
    canManageBranding: isAdmin, // Only admins can modify branding
    canManageThemes: isAdmin, // Only admins can modify themes
    // Data management
    canDeleteComparables: isAdmin, // Only admins can delete comparables
    canRevertImports: isAdmin, // Only admins can revert imports
    canRunScrapeJobs: isAdmin, // Only admins can run scrape jobs
  };
}

// Utility for showing disabled state with tooltip
export function getDisabledProps(canPerform: boolean, reason?: string) {
  if (canPerform) {
    return {};
  }
  return {
    disabled: true,
    className: 'opacity-50 cursor-not-allowed',
    title: reason || 'You do not have permission to perform this action',
  };
}
