import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  LayoutDashboard, UserCircle, Sparkles, ArrowRight, ArrowLeft, Check,
} from "lucide-react";
import { DEFAULT_LAYOUTS, DashboardLayoutItem, CARD_REGISTRY } from "@/lib/card-registry";
import { getIconComponent } from "./CardContent";
import { useRolePermissions } from "@/hooks/useRolePermissions";

interface OnboardingWizardProps {
  open: boolean;
  onComplete: (layout: DashboardLayoutItem[]) => void;
}

type Template = "analyst" | "manager" | "admin";

const TEMPLATES: { id: Template; title: string; description: string; icon: React.ReactNode }[] = [
  {
    id: "analyst",
    title: "Valuation Analyst",
    description: "Focus on valuations, comparables, and market data",
    icon: <Sparkles className="w-6 h-6" />,
  },
  {
    id: "manager",
    title: "Fleet Manager",
    description: "Fleet overview, reports, and scheduling",
    icon: <UserCircle className="w-6 h-6" />,
  },
  {
    id: "admin",
    title: "Admin / Data Scientist",
    description: "Full access including model training and data imports",
    icon: <LayoutDashboard className="w-6 h-6" />,
  },
];

export function OnboardingWizard({ open, onComplete }: OnboardingWizardProps) {
  const [step, setStep] = useState(0);
  const [selectedTemplate, setSelectedTemplate] = useState<Template>("analyst");
  const { isAdmin } = useRolePermissions();

  const totalSteps = 3;

  const templateCards = DEFAULT_LAYOUTS[selectedTemplate] || [];
  const cardDefs = templateCards
    .map((item) => CARD_REGISTRY.find((c) => c.id === item.cardId))
    .filter(Boolean);

  const handleComplete = () => {
    onComplete(DEFAULT_LAYOUTS[selectedTemplate]);
  };

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="max-w-xl" onPointerDownOutside={(e) => e.preventDefault()}>
        {/* Progress */}
        <div className="mb-2">
          <Progress value={((step + 1) / totalSteps) * 100} className="h-1.5" />
          <p className="text-xs text-muted-foreground mt-2">Step {step + 1} of {totalSteps}</p>
        </div>

        {/* Step 1: Welcome */}
        {step === 0 && (
          <>
            <DialogHeader>
              <DialogTitle className="text-2xl">Welcome to Your Dashboard 👋</DialogTitle>
              <DialogDescription className="text-base">
                Let's set up your personalised home page. You'll be able to choose which
                cards to display, rearrange them by dragging, and add or remove cards at any time.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                <div className="p-2 rounded-lg bg-primary/10">
                  <LayoutDashboard className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-sm">Drag & Drop Layout</p>
                  <p className="text-xs text-muted-foreground">Arrange cards freely on a responsive grid</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Sparkles className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-sm">Personalised Experience</p>
                  <p className="text-xs text-muted-foreground">Your layout is saved and synced across sessions</p>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Step 2: Template selection */}
        {step === 1 && (
          <>
            <DialogHeader>
              <DialogTitle>Choose a Starting Template</DialogTitle>
              <DialogDescription>
                Pick a template that matches your role. You can customise everything afterwards.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-4">
              {TEMPLATES.filter((t) => t.id !== "admin" || isAdmin).map((template) => (
                <button
                  key={template.id}
                  onClick={() => setSelectedTemplate(template.id)}
                  className={`w-full flex items-center gap-4 p-4 rounded-lg border transition-all text-left ${
                    selectedTemplate === template.id
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-border hover:border-primary/50"
                  }`}
                >
                  <div className="p-2 rounded-lg bg-muted">{template.icon}</div>
                  <div className="flex-1">
                    <p className="font-medium">{template.title}</p>
                    <p className="text-sm text-muted-foreground">{template.description}</p>
                  </div>
                  {selectedTemplate === template.id && (
                    <Check className="w-5 h-5 text-primary" />
                  )}
                </button>
              ))}
            </div>
          </>
        )}

        {/* Step 3: Preview */}
        {step === 2 && (
          <>
            <DialogHeader>
              <DialogTitle>Your Dashboard Preview</DialogTitle>
              <DialogDescription>
                These cards will appear on your home page. You can add, remove, or rearrange them anytime.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-2 max-h-[300px] overflow-y-auto">
              {cardDefs.map((card) => {
                if (!card) return null;
                const Icon = getIconComponent(card.icon);
                return (
                  <div key={card.id} className="flex items-center gap-3 p-3 rounded-lg border">
                    <div className="p-1.5 rounded-md bg-muted">
                      <Icon className="w-4 h-4 text-foreground" />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-sm">{card.title}</p>
                      <p className="text-xs text-muted-foreground">{card.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Navigation */}
        <DialogFooter className="flex-row justify-between sm:justify-between">
          <Button
            variant="outline"
            onClick={() => setStep((s) => s - 1)}
            disabled={step === 0}
            className="gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
          {step < totalSteps - 1 ? (
            <Button onClick={() => setStep((s) => s + 1)} className="gap-2">
              Next
              <ArrowRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button onClick={handleComplete} className="gap-2">
              <Check className="w-4 h-4" />
              Create My Dashboard
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
