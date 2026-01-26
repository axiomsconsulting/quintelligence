import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { BrandingProvider } from "@/contexts/BrandingContext";
import { TranslationProvider } from "@/contexts/TranslationContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { MainLayout } from "@/components/layout/MainLayout";
import Dashboard from "./pages/Dashboard";
// ScenarioAnalysis removed - functionality integrated into InlineWhatIfPanel
import BulkUpload from "./pages/BulkUpload";
import ListMyBus from "./pages/ListMyBus";
import Settings from "./pages/Settings";
import ProfileSettings from "./pages/ProfileSettings";
import ValuationDetail from "./pages/ValuationDetail";
import ModelTraining from "./pages/ModelTraining";
import MLDashboard from "./pages/MLDashboard";
import UserManagement from "./pages/UserManagement";
import UnifiedImport from "./pages/UnifiedImport";
import ReasonCodesWiki from "./pages/ReasonCodesWiki";
import ApiDocumentation from "./pages/ApiDocumentation";
import ComparablesDatabase from "./pages/ComparablesDatabase";
import Auth from "./pages/Auth";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function App() {
  return (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <BrandingProvider>
        <TranslationProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <Routes>
                {/* Public route */}
                <Route path="/auth" element={<Auth />} />
                
                {/* Protected routes */}
                <Route element={<ProtectedRoute />}>
                  <Route element={<MainLayout />}>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/valuation" element={<ListMyBus />} />
                    <Route path="/list-my-bus" element={<Navigate to="/valuation" replace />} />
                    {/* Scenario Analysis removed - use What-If panel in Valuation */}
                    <Route path="/comparables" element={<ComparablesDatabase />} />
                    <Route path="/valuation/:id" element={<ValuationDetail />} />
                    <Route path="/bulk-upload" element={<BulkUpload />} />
                    <Route path="/import" element={<UnifiedImport />} />
                    <Route path="/reason-codes" element={<ReasonCodesWiki />} />
                    <Route path="/api-docs" element={<ApiDocumentation />} />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="/profile" element={<ProfileSettings />} />
                  </Route>
                </Route>
                
                {/* Admin-only routes */}
                <Route element={<ProtectedRoute requireAdmin />}>
                  <Route element={<MainLayout />}>
                    <Route path="/model-training" element={<ModelTraining />} />
                    <Route path="/ml-dashboard" element={<MLDashboard />} />
                    <Route path="/user-management" element={<UserManagement />} />
                  </Route>
                </Route>
                
                <Route path="*" element={<NotFound />} />
              </Routes>
            </BrowserRouter>
          </TooltipProvider>
        </TranslationProvider>
      </BrandingProvider>
    </AuthProvider>
  </QueryClientProvider>
  );
}

export default App;
