import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { BrandingProvider } from "@/contexts/BrandingContext";
import { TranslationProvider } from "@/contexts/TranslationContext";
import { LayoutProvider } from "@/contexts/LayoutContext";

import { DemoProvider } from "@/components/demo/DemoContext";
import { DemoEngine } from "@/components/demo/DemoEngine";
import { DemoControlBar } from "@/components/demo/DemoControlBar";

import { ProtectedRoute } from "@/components/ProtectedRoute";
import { MainLayout } from "@/components/layout/MainLayout";
import Dashboard from "./pages/Dashboard";
import BulkUpload from "./pages/BulkUpload";
import BulkValuation from "./pages/BulkValuation";
import ListMyBus from "./pages/ListMyBus";
import Settings from "./pages/Settings";
import ProfileSettings from "./pages/ProfileSettings";
import ValuationDetail from "./pages/ValuationDetail";
import Documentation from "./pages/Documentation";
import ModelHub from "./pages/ModelHub";
import ComparablesDatabase from "./pages/ComparablesDatabase";
import Reports from "./pages/Reports";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound";
import SpeakerView from "./pages/SpeakerView";

const queryClient = new QueryClient();

function App() {
  return (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <BrandingProvider>
        <TranslationProvider>
          <LayoutProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <BrowserRouter>
                
                <DemoProvider>
                <DemoEngine />
                <DemoControlBar />
                
                <Routes>
                {/* Public route */}
                <Route path="/auth" element={<Auth />} />
                
                {/* Protected routes */}
                <Route element={<ProtectedRoute />}>
                  <Route element={<MainLayout />}>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/valuation" element={<ListMyBus />} />
                    <Route path="/list-my-bus" element={<Navigate to="/valuation" replace />} />
                    <Route path="/comparables" element={<ComparablesDatabase />} />
                    <Route path="/valuation/:id" element={<ValuationDetail />} />
                    <Route path="/bulk-upload" element={<BulkUpload />} />
                    <Route path="/bulk-valuation" element={<BulkValuation />} />
                    
                    {/* Documentation - consolidated */}
                    <Route path="/documentation" element={<Documentation />} />
                    <Route path="/reason-codes" element={<Documentation />} />
                    <Route path="/api-docs" element={<Documentation />} />
                    
                    {/* Reports */}
                    <Route path="/reports" element={<Reports />} />
                    
                    <Route path="/settings" element={<Settings />} />
                    <Route path="/profile" element={<ProfileSettings />} />
                    
                    {/* Legacy redirect - User Management is now in Settings */}
                    <Route path="/user-management" element={<Navigate to="/settings" replace />} />
                  </Route>
                </Route>
                
                {/* Admin-only routes - Model Hub consolidated */}
                <Route element={<ProtectedRoute requireAdmin />}>
                  <Route element={<MainLayout />}>
                    <Route path="/model-hub" element={<ModelHub />} />
                    <Route path="/model-training" element={<ModelHub />} />
                    <Route path="/ml-dashboard" element={<ModelHub />} />
                    <Route path="/import" element={<ModelHub />} />
                  </Route>
                </Route>
                
                <Route path="*" element={<NotFound />} />
                </Routes>
                </DemoProvider>

                {/* Speaker View — standalone, outside DemoProvider so navigation commands only affect main window */}
                <Routes>
                  <Route path="/speaker-view" element={<SpeakerView />} />
                </Routes>
                
              </BrowserRouter>
            </TooltipProvider>
          </LayoutProvider>
        </TranslationProvider>
      </BrandingProvider>
    </AuthProvider>
  </QueryClientProvider>
  );
}

export default App;
