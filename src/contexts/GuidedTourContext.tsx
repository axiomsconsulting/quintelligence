import { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRolePermissions } from '@/hooks/useRolePermissions';
import {
  LayoutDashboard,
  ListPlus,
  Database,
  FileText,
  Layers,
  Brain,
  Settings,
  User,
} from 'lucide-react';

export type TourMode = 'quick' | 'detailed';

export interface TourStep {
  id: string;
  route: string;
  title: string;
  shortDescription: string;
  detailedDescription: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const allTourSteps: TourStep[] = [
  {
    id: 'dashboard',
    route: '/',
    title: 'Dashboard',
    shortDescription: 'Your home base with key metrics and quick actions.',
    detailedDescription:
      'The Dashboard is your personalised command center. It displays key performance indicators like total valuations, fleet value, and data quality scores. You can customise which cards appear using the card editor, and the layout is saved per-user. Widgets include market trends, recent valuations, model accuracy tracking, and data quality charts.',
    icon: LayoutDashboard,
  },
  {
    id: 'valuation',
    route: '/valuation',
    title: 'Valuation',
    shortDescription: 'Value individual buses or entire fleets.',
    detailedDescription:
      'The Valuation page lets you select a bus from your inventory — or enter details manually — and generate a market-calibrated price estimate. It uses comparable sales data, depreciation curves, and condition scoring. You can compare scenarios side-by-side, view feature influence breakdowns, and export professional PDF reports for stakeholders.',
    icon: ListPlus,
  },
  {
    id: 'comparables',
    route: '/comparables',
    title: 'Comparables Database',
    shortDescription: 'Browse and manage market comparable listings.',
    detailedDescription:
      'The Comparables Database stores all scraped and imported market listings used to calibrate valuations. You can search, filter, and inspect individual records. Admins can schedule automated scraping jobs, deduplicate entries, and review data quality scores. Each comparable shows make, model, year, mileage, price, and source details.',
    icon: Database,
  },
  {
    id: 'documentation',
    route: '/documentation',
    title: 'Documentation',
    shortDescription: 'Reason codes, API docs, and methodology guides.',
    detailedDescription:
      'Documentation consolidates three knowledge areas: Reason Codes (the factors that influence price adjustments and their weights), API Documentation (endpoints for programmatic access with live testing), and Methodology (the academic and algorithmic foundations of the pricing engine). Use this as your reference when interpreting valuation outputs.',
    icon: FileText,
  },
  {
    id: 'reports',
    route: '/reports',
    title: 'Reports',
    shortDescription: 'Generate and schedule valuation reports.',
    detailedDescription:
      'The Reports section provides four report types: Valuation Reports (detailed bus-level PDFs), Analytics Reports (market trend summaries), ML Performance Reports (model accuracy over time), and Scheduled Reports (automated email delivery). You can filter by date range, export to CSV/PDF, and set up recurring report schedules.',
    icon: Layers,
  },
  {
    id: 'model-hub',
    route: '/model-hub',
    title: 'Model Hub',
    shortDescription: 'Train, monitor, and manage ML pricing models.',
    detailedDescription:
      'The Model Hub is the admin control center for machine learning. It includes Data Import (bulk CSV/web scraping), Model Training (trigger training runs, view metrics like R², MAE, RMSE), ML Dashboard (live performance monitoring), and Training Data management (review, correct, and filter training records). Model versions are tracked with full audit history.',
    icon: Brain,
    adminOnly: true,
  },
  {
    id: 'settings',
    route: '/settings',
    title: 'Settings',
    shortDescription: 'Configure branding, users, and preferences.',
    detailedDescription:
      'Settings contains Branding (logo, app name, tagline — admin only), General (currency, region, navigation layout), Notifications (email alerts, weekly digest, price change alerts), Data Management (export/clear), User Management (invite, assign roles — admin only), and Version History (development log and feature changelog).',
    icon: Settings,
  },
  {
    id: 'profile',
    route: '/profile',
    title: 'Profile',
    shortDescription: 'Manage your personal info and password.',
    detailedDescription:
      'Your Profile page lets you set your display name, upload a profile picture, add your location and bio, and change your password. The profile picture and name appear throughout the app in the navigation header. You can restart this guided tour anytime from here.',
    icon: User,
  },
];

interface GuidedTourContextType {
  isTourActive: boolean;
  tourMode: TourMode | null;
  currentStepIndex: number;
  currentStep: TourStep | null;
  steps: TourStep[];
  totalSteps: number;
  showWelcome: boolean;
  startTour: () => void;
  beginTour: (mode: TourMode) => void;
  nextStep: () => void;
  prevStep: () => void;
  exitTour: () => void;
  dismissWelcome: () => void;
}

const GuidedTourContext = createContext<GuidedTourContextType | undefined>(undefined);

export function GuidedTourProvider({ children }: { children: ReactNode }) {
  const [isTourActive, setIsTourActive] = useState(false);
  const [tourMode, setTourMode] = useState<TourMode | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [showWelcome, setShowWelcome] = useState(false);
  const navigate = useNavigate();
  const { canViewAdminFeatures } = useRolePermissions();

  const steps = allTourSteps.filter(
    (step) => !step.adminOnly || canViewAdminFeatures
  );

  const currentStep = isTourActive ? steps[currentStepIndex] || null : null;

  const startTour = useCallback(() => {
    setShowWelcome(true);
  }, []);

  const beginTour = useCallback(
    (mode: TourMode) => {
      setTourMode(mode);
      setShowWelcome(false);
      setCurrentStepIndex(0);
      setIsTourActive(true);
      navigate(steps[0].route);
    },
    [navigate, steps]
  );

  const nextStep = useCallback(() => {
    if (currentStepIndex < steps.length - 1) {
      const next = currentStepIndex + 1;
      setCurrentStepIndex(next);
      navigate(steps[next].route);
    } else {
      // Tour complete
      setIsTourActive(false);
      setTourMode(null);
      setCurrentStepIndex(0);
    }
  }, [currentStepIndex, steps, navigate]);

  const prevStep = useCallback(() => {
    if (currentStepIndex > 0) {
      const prev = currentStepIndex - 1;
      setCurrentStepIndex(prev);
      navigate(steps[prev].route);
    }
  }, [currentStepIndex, steps, navigate]);

  const exitTour = useCallback(() => {
    setIsTourActive(false);
    setTourMode(null);
    setCurrentStepIndex(0);
    setShowWelcome(false);
  }, []);

  const dismissWelcome = useCallback(() => {
    setShowWelcome(false);
  }, []);

  return (
    <GuidedTourContext.Provider
      value={{
        isTourActive,
        tourMode,
        currentStepIndex,
        currentStep,
        steps,
        totalSteps: steps.length,
        showWelcome,
        startTour,
        beginTour,
        nextStep,
        prevStep,
        exitTour,
        dismissWelcome,
      }}
    >
      {children}
    </GuidedTourContext.Provider>
  );
}

export function useGuidedTour() {
  const context = useContext(GuidedTourContext);
  if (!context) {
    throw new Error('useGuidedTour must be used within a GuidedTourProvider');
  }
  return context;
}
