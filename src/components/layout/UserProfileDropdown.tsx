import { LogOut, User, Shield, UserCircle, Settings, ShieldCheck, Compass } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/contexts/TranslationContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useGuidedTour } from "@/contexts/GuidedTourContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function UserProfileDropdown() {
  const navigate = useNavigate();
  const { signOut, isAdmin, userRole, user } = useAuth();
  const { t } = useTranslation();
  const { toast } = useToast();
  const { startTour } = useGuidedTour();

  // Fetch user profile for avatar and display name
  const { data: profile } = useQuery({
    queryKey: ['user-profile', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('first_name, last_name, display_name, avatar_url')
        .eq('user_id', user.id)
        .single();
      
      if (error && error.code !== 'PGRST116') return null;
      return data;
    },
    enabled: !!user?.id,
    staleTime: 1000 * 60 * 5,
  });

  const handleSignOut = async () => {
    await signOut();
    toast({
      title: t('auth.signedOut', 'Signed out'),
      description: t('auth.signedOutDescription', 'You have been signed out successfully.'),
    });
    navigate('/auth');
  };

  // Get display name from profile or email
  const getDisplayName = () => {
    if (profile?.display_name) return profile.display_name;
    if (profile?.first_name) {
      return profile.last_name 
        ? `${profile.first_name} ${profile.last_name}`
        : profile.first_name;
    }
    return user?.email?.split('@')[0] || 'User';
  };

  // Generate initials from profile or email
  const getInitials = () => {
    if (profile?.first_name && profile?.last_name) {
      return (profile.first_name[0] + profile.last_name[0]).toUpperCase();
    }
    if (profile?.first_name) {
      return profile.first_name.substring(0, 2).toUpperCase();
    }
    const email = user?.email;
    if (!email) return 'U';
    const parts = email.split('@')[0].split(/[._-]/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return email.substring(0, 2).toUpperCase();
  };

  // Generate a consistent color based on email
  const getAvatarColor = (email: string | undefined) => {
    if (!email) return 'hsl(var(--primary))';
    const colors = [
      'hsl(173 58% 39%)', // teal
      'hsl(221 83% 53%)', // blue
      'hsl(262 83% 58%)', // purple
      'hsl(338 68% 51%)', // pink
      'hsl(25 95% 53%)',  // orange
    ];
    const hash = email.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return colors[hash % colors.length];
  };

  const getRoleLabel = () => {
    if (isAdmin) return t('auth.roleAdmin', 'Admin');
    if (userRole === 'superuser') return t('auth.roleSuperuser', 'Superuser');
    if (user) return t('auth.roleClient', 'Client');
    return t('auth.roleGuest', 'Guest');
  };

  const getRoleIcon = () => {
    if (isAdmin) return Shield;
    if (userRole === 'superuser') return ShieldCheck;
    return User;
  };

  const RoleIcon = getRoleIcon();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent/50 transition-colors focus:outline-none focus:ring-2 focus:ring-ring">
          <Avatar className="h-9 w-9 border-2 border-primary/20">
            <AvatarImage src={profile?.avatar_url || undefined} alt={getDisplayName()} />
            <AvatarFallback 
              className="text-sm font-semibold text-white"
              style={{ backgroundColor: getAvatarColor(user?.email) }}
            >
              {getInitials()}
            </AvatarFallback>
          </Avatar>
          <div className="hidden md:flex flex-col items-start">
            <span className="text-sm font-medium text-foreground truncate max-w-[150px]">
              {getDisplayName()}
            </span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <RoleIcon className="h-3 w-3" />
              {getRoleLabel()}
            </span>
          </div>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">{getDisplayName()}</p>
            <p className="text-xs leading-none text-muted-foreground">{user?.email}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="cursor-pointer" onClick={() => navigate('/profile')}>
          <UserCircle className="mr-2 h-4 w-4" />
          <span>{t('nav.profile', 'My Profile')}</span>
        </DropdownMenuItem>
        <DropdownMenuItem className="cursor-pointer" onClick={() => navigate('/settings')}>
          <Settings className="mr-2 h-4 w-4" />
          <span>{t('nav.settings', 'Settings')}</span>
        </DropdownMenuItem>
        <DropdownMenuItem className="cursor-pointer" onClick={startTour}>
          <Compass className="mr-2 h-4 w-4" />
          <span>Guided Tour</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem 
          className="cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10"
          onClick={handleSignOut}
        >
          <LogOut className="mr-2 h-4 w-4" />
          <span>{t('auth.signOut', 'Sign Out')}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}