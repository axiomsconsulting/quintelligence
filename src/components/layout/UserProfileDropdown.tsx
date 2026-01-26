import { LogOut, User, Shield, UserCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/contexts/TranslationContext";
import { useToast } from "@/hooks/use-toast";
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
  const { signOut, isAdmin, user } = useAuth();
  const { t } = useTranslation();
  const { toast } = useToast();

  const handleSignOut = async () => {
    await signOut();
    toast({
      title: t('auth.signedOut', 'Signed out'),
      description: t('auth.signedOutDescription', 'You have been signed out successfully.'),
    });
    navigate('/auth');
  };

  // Generate initials from email
  const getInitials = (email: string | undefined) => {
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
    if (user) return t('auth.roleClient', 'Client');
    return t('auth.roleGuest', 'Guest');
  };

  const getRoleIcon = () => {
    if (isAdmin) return Shield;
    return User;
  };

  const RoleIcon = getRoleIcon();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-accent/50 transition-colors focus:outline-none focus:ring-2 focus:ring-ring">
          <Avatar className="h-9 w-9 border-2 border-primary/20">
            <AvatarImage src={undefined} alt={user?.email || 'User'} />
            <AvatarFallback 
              className="text-sm font-semibold text-white"
              style={{ backgroundColor: getAvatarColor(user?.email) }}
            >
              {getInitials(user?.email)}
            </AvatarFallback>
          </Avatar>
          <div className="hidden md:flex flex-col items-start">
            <span className="text-sm font-medium text-foreground truncate max-w-[150px]">
              {user?.email?.split('@')[0] || 'User'}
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
            <p className="text-sm font-medium leading-none">{user?.email?.split('@')[0]}</p>
            <p className="text-xs leading-none text-muted-foreground">{user?.email}</p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="cursor-pointer" onClick={() => navigate('/settings')}>
          <UserCircle className="mr-2 h-4 w-4" />
          <span>{t('nav.settings', 'Settings')}</span>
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