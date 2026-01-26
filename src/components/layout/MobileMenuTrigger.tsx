import { Menu } from "lucide-react";
import { useLayout } from "@/contexts/LayoutContext";

export function MobileMenuTrigger() {
  const { setIsMobileMenuOpen } = useLayout();

  return (
    <button
      onClick={() => setIsMobileMenuOpen(true)}
      className="md:hidden p-2 rounded-lg hover:bg-accent transition-colors"
      aria-label="Open menu"
    >
      <Menu className="w-5 h-5" />
    </button>
  );
}
