import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./AuthContext";

export type LayoutMode = "sidebar" | "topnav" | "bottomnav";

interface LayoutContextType {
  layoutMode: LayoutMode;
  setLayoutMode: (mode: LayoutMode) => void;
  enableSubMenus: boolean;
  setEnableSubMenus: (enabled: boolean) => void;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (open: boolean) => void;
  isLoadingSettings: boolean;
}

const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

const LAYOUT_STORAGE_KEY = "busvalue-layout-mode";
const SUBMENU_STORAGE_KEY = "busvalue-sub-menus";

export function LayoutProvider({ children }: { children: ReactNode }) {
  const [layoutMode, setLayoutModeState] = useState<LayoutMode>(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem(LAYOUT_STORAGE_KEY) as LayoutMode) || "sidebar";
    }
    return "sidebar";
  });
  const [enableSubMenus, setEnableSubMenusState] = useState(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(SUBMENU_STORAGE_KEY);
      return stored !== null ? stored === "true" : true;
    }
    return true;
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLoadingSettings, setIsLoadingSettings] = useState(true);

  // Load from DB on mount
  useEffect(() => {
    const load = async () => {
      try {
        const { data, error } = await (supabase as any)
          .from("nav_settings")
          .select("layout_mode, enable_sub_menus")
          .limit(1)
          .single();
        if (!error && data) {
          setLayoutModeState(data.layout_mode as LayoutMode);
          setEnableSubMenusState(data.enable_sub_menus);
          localStorage.setItem(LAYOUT_STORAGE_KEY, data.layout_mode);
          localStorage.setItem(SUBMENU_STORAGE_KEY, String(data.enable_sub_menus));
        }
      } catch {
        // fallback to localStorage defaults
      } finally {
        setIsLoadingSettings(false);
      }
    };
    load();
  }, []);

  const saveToDb = useCallback(async (mode: LayoutMode, subMenus: boolean) => {
    try {
      // Get the singleton row id
      const { data: rows } = await (supabase as any)
        .from("nav_settings")
        .select("id")
        .limit(1)
        .single();
      if (rows?.id) {
        await (supabase as any)
          .from("nav_settings")
          .update({
            layout_mode: mode,
            enable_sub_menus: subMenus,
            updated_at: new Date().toISOString(),
          })
          .eq("id", rows.id);
      }
    } catch {
      // Silently fail for non-admins (RLS will block)
    }
  }, []);

  const setLayoutMode = useCallback((mode: LayoutMode) => {
    setLayoutModeState(mode);
    localStorage.setItem(LAYOUT_STORAGE_KEY, mode);
    saveToDb(mode, enableSubMenus);
  }, [enableSubMenus, saveToDb]);

  const setEnableSubMenus = useCallback((enabled: boolean) => {
    setEnableSubMenusState(enabled);
    localStorage.setItem(SUBMENU_STORAGE_KEY, String(enabled));
    saveToDb(layoutMode, enabled);
  }, [layoutMode, saveToDb]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <LayoutContext.Provider
      value={{
        layoutMode,
        setLayoutMode,
        enableSubMenus,
        setEnableSubMenus,
        isMobileMenuOpen,
        setIsMobileMenuOpen,
        isLoadingSettings,
      }}
    >
      {children}
    </LayoutContext.Provider>
  );
}

export function useLayout() {
  const context = useContext(LayoutContext);
  if (!context) {
    throw new Error("useLayout must be used within a LayoutProvider");
  }
  return context;
}
