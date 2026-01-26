"use client";

import { useThemeTemplate, type ThemeTemplate } from "./theme-template-provider";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { Check, Sun, Moon, Sparkles, Palette, Minus } from "lucide-react";

const themes: {
  id: ThemeTemplate;
  name: string;
  description: string;
  icon: React.ElementType;
  preview: {
    bg: string;
    primary: string;
    accent: string;
  };
}[] = [
  {
    id: "CLASSIC_INDIAN",
    name: "Classic Indian",
    description: "Warm earthy tones inspired by Indian heritage",
    icon: Palette,
    preview: {
      bg: "bg-amber-50",
      primary: "bg-violet-600",
      accent: "bg-teal-500",
    },
  },
  {
    id: "FESTIVE",
    name: "Festive",
    description: "Vibrant saffron and gold for celebrations",
    icon: Sparkles,
    preview: {
      bg: "bg-orange-50",
      primary: "bg-orange-500",
      accent: "bg-yellow-400",
    },
  },
  {
    id: "MINIMAL",
    name: "Minimal",
    description: "Clean and simple design",
    icon: Minus,
    preview: {
      bg: "bg-gray-50",
      primary: "bg-gray-900",
      accent: "bg-blue-500",
    },
  },
  {
    id: "DARK",
    name: "Dark Mode",
    description: "Easy on the eyes in low light",
    icon: Moon,
    preview: {
      bg: "bg-gray-900",
      primary: "bg-violet-500",
      accent: "bg-violet-400",
    },
  },
];

export function ThemeSelector() {
  const { template, setTemplate, isLoading } = useThemeTemplate();
  const { setTheme } = useTheme();

  const handleSelectTemplate = (id: ThemeTemplate) => {
    setTemplate(id);
    
    // If selecting DARK template, also enable dark mode
    if (id === "DARK") {
      setTheme("dark");
    } else {
      setTheme("light");
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-32 rounded-xl bg-muted animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        {themes.map((themeOption) => {
          const isSelected = template === themeOption.id;
          const Icon = themeOption.icon;

          return (
            <button
              key={themeOption.id}
              onClick={() => handleSelectTemplate(themeOption.id)}
              className={cn(
                "relative flex flex-col items-start p-4 rounded-xl border-2 transition-all text-left",
                "hover:border-primary/50 hover:shadow-md",
                isSelected
                  ? "border-primary bg-primary/5 shadow-sm"
                  : "border-border bg-card"
              )}
            >
              {/* Selection indicator */}
              {isSelected && (
                <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                  <Check className="w-3 h-3 text-primary-foreground" />
                </div>
              )}

              {/* Preview colors */}
              <div className="flex gap-1 mb-3">
                <div
                  className={cn(
                    "w-8 h-8 rounded-lg border",
                    themeOption.preview.bg
                  )}
                />
                <div
                  className={cn(
                    "w-8 h-8 rounded-lg",
                    themeOption.preview.primary
                  )}
                />
                <div
                  className={cn(
                    "w-8 h-8 rounded-lg",
                    themeOption.preview.accent
                  )}
                />
              </div>

              {/* Theme info */}
              <div className="flex items-center gap-2 mb-1">
                <Icon className="w-4 h-4 text-muted-foreground" />
                <span className="font-medium text-sm">{themeOption.name}</span>
              </div>
              <p className="text-xs text-muted-foreground line-clamp-2">
                {themeOption.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Dark mode toggle for non-DARK templates */}
      {template !== "DARK" && (
        <DarkModeToggle />
      )}
    </div>
  );
}

function DarkModeToggle() {
  const { theme, setTheme } = useTheme();

  return (
    <div className="flex items-center justify-between p-4 rounded-xl border bg-card">
      <div className="flex items-center gap-3">
        {theme === "dark" ? (
          <Moon className="w-5 h-5 text-muted-foreground" />
        ) : (
          <Sun className="w-5 h-5 text-muted-foreground" />
        )}
        <div>
          <p className="font-medium text-sm">Dark Mode</p>
          <p className="text-xs text-muted-foreground">
            {theme === "dark" ? "Currently enabled" : "Currently disabled"}
          </p>
        </div>
      </div>
      <button
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        className={cn(
          "relative w-12 h-6 rounded-full transition-colors",
          theme === "dark" ? "bg-primary" : "bg-muted"
        )}
      >
        <div
          className={cn(
            "absolute top-1 w-4 h-4 rounded-full bg-white transition-transform shadow-sm",
            theme === "dark" ? "translate-x-7" : "translate-x-1"
          )}
        />
      </button>
    </div>
  );
}

// Compact version for header/nav
export function ThemeToggleCompact() {
  const { theme, setTheme } = useTheme();

  return (
    <button
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      className="p-2 rounded-lg hover:bg-muted transition-colors"
      title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    >
      {theme === "dark" ? (
        <Sun className="w-5 h-5" />
      ) : (
        <Moon className="w-5 h-5" />
      )}
    </button>
  );
}
