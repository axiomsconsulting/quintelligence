import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth, AppRole } from '@/contexts/AuthContext';
import { useAuditLog } from '@/hooks/useAuditLog';
import { useRolePermissions } from '@/hooks/useRolePermissions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Users, Shield, Activity, RefreshCw, UserPlus, Mail, Send, Trash2, RotateCcw, Clock } from 'lucide-react';
import { format } from 'date-fns';

interface ManagedUser {
  id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  role: AppRole;
  status: 'active' | 'pending';
  created_at: string;
  last_sign_in_at: string | null;
  email_confirmed_at: string | null;
  invited_at: string | null;
}

const roleDescriptions: Record<AppRole, string> = {
  admin: 'Full access to all features including user management, model training, and system configuration.',
  superuser: 'Can view all admin features but cannot perform destructive operations like deleting users or training models.',
  user: 'Standard access to create valuations and view reports.',
};

const roleBadgeVariants: Record<AppRole, 'default' | 'secondary' | 'outline'> = {
  admin: 'default',
  superuser: 'secondary',
  user: 'outline',
};

export function UserManagementPanel() {
  const { user: currentUser } = useAuth();
  const { logEvent } = useAuditLog();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const permissions = useRolePermissions();
  
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<AppRole>('user');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<ManagedUser | null>(null);

  // Fetch all users via edge function
  const { data: users, isLoading: usersLoading, refetch: refetchUsers } = useQuery({
    queryKey: ['managed-users'],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('manage-users', {
        body: { action: 'list' },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data.users as ManagedUser[];
    },
  });

  // Fetch audit logs
  const { data: auditLogs, isLoading: logsLoading, refetch: refetchLogs } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      return data;
    },
  });

  // Change user role mutation
  const changeRoleMutation = useMutation({
    mutationFn: async ({ userId, newRole }: { userId: string; newRole: AppRole }) => {
      const { data: existingRole } = await supabase
        .from('user_roles')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (existingRole) {
        const { error } = await supabase
          .from('user_roles')
          .update({ role: newRole })
          .eq('user_id', userId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('user_roles')
          .insert({ user_id: userId, role: newRole });
        if (error) throw error;
      }

      await logEvent({
        action: 'user_role_changed',
        resourceType: 'user',
        resourceId: userId,
        details: { new_role: newRole },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['managed-users'] });
      toast({
        title: 'Role updated',
        description: 'User role has been changed successfully.',
      });
    },
    onError: () => {
      toast({
        title: 'Error',
        description: 'Failed to update user role.',
        variant: 'destructive',
      });
    },
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      const { data, error } = await supabase.functions.invoke('manage-users', {
        body: { action: 'delete', userId },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['managed-users'] });
      setDeleteDialogOpen(false);
      setUserToDelete(null);
      toast({
        title: 'User deleted',
        description: 'The user has been removed from the system.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete user.',
        variant: 'destructive',
      });
    },
  });

  // Resend invitation mutation
  const resendInviteMutation = useMutation({
    mutationFn: async (userId: string) => {
      const { data, error } = await supabase.functions.invoke('manage-users', {
        body: { action: 'resend_invite', userId },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['managed-users'] });
      toast({
        title: 'Invitation resent',
        description: data?.message || 'A new invitation email has been sent.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to resend invitation.',
        variant: 'destructive',
      });
    },
  });

  // Invite user mutation
  const inviteUserMutation = useMutation({
    mutationFn: async ({ email, role }: { email: string; role: AppRole }) => {
      const response = await supabase.functions.invoke('send-invitation', {
        body: { email, role },
      });

      if (response.error) {
        const errorMessage = response.error.message || 'Failed to send invitation';
        throw new Error(errorMessage);
      }
      
      if (response.data?.error) {
        throw new Error(response.data.error);
      }
      
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['managed-users'] });
      setInviteDialogOpen(false);
      setInviteEmail('');
      setInviteRole('user');
      toast({
        title: 'Invitation sent',
        description: data?.message || 'The user will receive an email to set up their account.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Cannot send invitation',
        description: error.message || 'Could not send invitation email.',
        variant: 'destructive',
      });
    },
  });

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    inviteUserMutation.mutate({ email: inviteEmail.trim(), role: inviteRole });
  };

  const handleDeleteClick = (user: ManagedUser) => {
    if (!permissions.canDeleteUsers) return;
    setUserToDelete(user);
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = () => {
    if (userToDelete) {
      deleteUserMutation.mutate(userToDelete.id);
    }
  };

  const formatAction = (action: string) => {
    return action.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  };

  const activeUsers = users?.filter(u => u.status === 'active') || [];
  const pendingUsers = users?.filter(u => u.status === 'pending') || [];

  return (
    <div className="space-y-6">
      {/* Superuser notice */}
      {permissions.isSuperuser && (
        <div className="bg-muted/50 border rounded-lg p-4 flex items-center gap-3">
          <Shield className="h-5 w-5 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">View-Only Mode</p>
            <p className="text-xs text-muted-foreground">
              As a Superuser, you can view all user management features but cannot make changes.
            </p>
          </div>
        </div>
      )}

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users" className="gap-2">
            <Users className="h-4 w-4" />
            Active Users ({activeUsers.length})
          </TabsTrigger>
          <TabsTrigger value="pending" className="gap-2">
            <Clock className="h-4 w-4" />
            Pending ({pendingUsers.length})
          </TabsTrigger>
          <TabsTrigger value="audit" className="gap-2">
            <Activity className="h-4 w-4" />
            Audit Log
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Users className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle>Active Users</CardTitle>
                    <CardDescription>Users who have accepted their invitation</CardDescription>
                  </div>
                </div>
                
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => refetchUsers()} className="gap-2">
                    <RefreshCw className="h-4 w-4" />
                    Refresh
                  </Button>
                  <Dialog open={inviteDialogOpen} onOpenChange={permissions.canInviteUsers ? setInviteDialogOpen : undefined}>
                    <DialogTrigger asChild>
                      <Button 
                        className="gap-2" 
                        disabled={!permissions.canInviteUsers}
                        title={!permissions.canInviteUsers ? 'Only admins can invite users' : undefined}
                      >
                        <UserPlus className="h-4 w-4" />
                        Invite User
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                          <Mail className="h-5 w-5 text-primary" />
                          Invite New User
                        </DialogTitle>
                        <DialogDescription>
                          Send an invitation email to a new user. They will be able to set their own password.
                        </DialogDescription>
                      </DialogHeader>
                      <form onSubmit={handleInviteSubmit}>
                        <div className="space-y-4 py-4">
                          <div className="space-y-2">
                            <Label htmlFor="invite-email">Email Address</Label>
                            <Input
                              id="invite-email"
                              type="email"
                              placeholder="user@example.com"
                              value={inviteEmail}
                              onChange={(e) => setInviteEmail(e.target.value)}
                              required
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="invite-role">Role</Label>
                            <Select value={inviteRole} onValueChange={(v: AppRole) => setInviteRole(v)}>
                              <SelectTrigger id="invite-role">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="user">User</SelectItem>
                                <SelectItem value="superuser">Superuser</SelectItem>
                                <SelectItem value="admin">Admin</SelectItem>
                              </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground">
                              {roleDescriptions[inviteRole]}
                            </p>
                          </div>
                        </div>
                        <DialogFooter>
                          <Button 
                            type="button" 
                            variant="outline" 
                            onClick={() => setInviteDialogOpen(false)}
                          >
                            Cancel
                          </Button>
                          <Button 
                            type="submit" 
                            disabled={inviteUserMutation.isPending || !inviteEmail.trim()}
                            className="gap-2"
                          >
                            {inviteUserMutation.isPending ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Send className="h-4 w-4" />
                            )}
                            Send Invitation
                          </Button>
                        </DialogFooter>
                      </form>
                    </DialogContent>
                  </Dialog>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {usersLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : activeUsers.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No active users yet.
                </div>
              ) : (
                <div className="rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead>User</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Last Sign In</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeUsers.map((user) => (
                        <TableRow key={user.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                                <span className="text-sm font-medium text-primary">
                                  {(user.display_name || user.email || '?').charAt(0).toUpperCase()}
                                </span>
                              </div>
                              <span className="font-medium">
                                {user.display_name || 'Unknown'}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {user.email || '-'}
                          </TableCell>
                          <TableCell>
                            <Badge variant={roleBadgeVariants[user.role] || 'outline'}>
                              {user.role}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {user.last_sign_in_at 
                              ? format(new Date(user.last_sign_in_at), 'MMM d, yyyy HH:mm')
                              : 'Never'}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              {user.id !== currentUser?.id && (
                                <>
                                  <Select
                                    value={user.role}
                                    onValueChange={(value: AppRole) => 
                                      permissions.canChangeRoles && changeRoleMutation.mutate({ userId: user.id, newRole: value })
                                    }
                                    disabled={!permissions.canChangeRoles}
                                  >
                                    <SelectTrigger 
                                      className={`w-28 ${!permissions.canChangeRoles ? 'opacity-50' : ''}`}
                                      title={!permissions.canChangeRoles ? 'Only admins can change roles' : undefined}
                                    >
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="user">User</SelectItem>
                                      <SelectItem value="superuser">Superuser</SelectItem>
                                      <SelectItem value="admin">Admin</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className={`text-destructive hover:text-destructive hover:bg-destructive/10 ${!permissions.canDeleteUsers ? 'opacity-50 cursor-not-allowed' : ''}`}
                                    onClick={() => handleDeleteClick(user)}
                                    disabled={!permissions.canDeleteUsers}
                                    title={!permissions.canDeleteUsers ? 'Only admins can delete users' : undefined}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pending" className="mt-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-warning/10">
                  <Clock className="h-5 w-5 text-warning" />
                </div>
                <div>
                  <CardTitle>Pending Invitations</CardTitle>
                  <CardDescription>Users who haven't accepted their invitation yet</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {usersLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : pendingUsers.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No pending invitations.
                </div>
              ) : (
                <div className="rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead>Email</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Invited</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingUsers.map((user) => (
                        <TableRow key={user.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                                <Mail className="h-4 w-4 text-muted-foreground" />
                              </div>
                              <span className="font-medium">{user.email}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={roleBadgeVariants[user.role] || 'outline'}>
                              {user.role}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {user.invited_at 
                              ? format(new Date(user.invited_at), 'MMM d, yyyy')
                              : user.created_at 
                                ? format(new Date(user.created_at), 'MMM d, yyyy')
                                : '-'}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className={`gap-2 ${!permissions.canInviteUsers ? 'opacity-50' : ''}`}
                                onClick={() => permissions.canInviteUsers && resendInviteMutation.mutate(user.id)}
                                disabled={!permissions.canInviteUsers || resendInviteMutation.isPending}
                                title={!permissions.canInviteUsers ? 'Only admins can resend invitations' : undefined}
                              >
                                {resendInviteMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <RotateCcw className="h-4 w-4" />
                                )}
                                Resend
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className={`text-destructive hover:text-destructive hover:bg-destructive/10 ${!permissions.canDeleteUsers ? 'opacity-50 cursor-not-allowed' : ''}`}
                                onClick={() => handleDeleteClick(user)}
                                disabled={!permissions.canDeleteUsers}
                                title={!permissions.canDeleteUsers ? 'Only admins can delete users' : undefined}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit" className="mt-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Activity className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle>Audit Log</CardTitle>
                    <CardDescription>Recent system activity</CardDescription>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => refetchLogs()} className="gap-2">
                  <RefreshCw className="h-4 w-4" />
                  Refresh
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {logsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead>Action</TableHead>
                        <TableHead>Resource</TableHead>
                        <TableHead>User ID</TableHead>
                        <TableHead>Time</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {auditLogs?.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell>
                            <Badge variant="outline">{formatAction(log.action)}</Badge>
                          </TableCell>
                          <TableCell>
                            <span className="text-muted-foreground">{log.resource_type}</span>
                            {log.resource_id && (
                              <span className="text-xs text-muted-foreground ml-1">
                                ({log.resource_id.slice(0, 8)}...)
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {log.user_id?.slice(0, 8)}...
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {format(new Date(log.created_at), 'MMM d, HH:mm')}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{userToDelete?.email}</strong>? 
              This action cannot be undone and will remove all their data from the system.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteUserMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Trash2 className="h-4 w-4 mr-2" />
              )}
              Delete User
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
