"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useSession } from "next-auth/react";

// Theme template types matching Prisma enum
export type ThemeTemplate = "CLASSIC_INDIAN" | "FESTIVE" | "MINIMAL" | "DARK";

// Map template to CSS class
const templateToClass: Record<ThemeTemplate, string> = {
  CLASSIC_INDIAN: "theme-classic-indian",
  FESTIVE: "theme-festive",
  MINIMAL: "theme-minimal",
  DARK: "", // Dark is handled by next-themes
};

interface ThemeTemplateContextType {
  template: ThemeTemplate;
  setTemplate: (template: ThemeTemplate) => void;
  isLoading: boolean;
}

const ThemeTemplateContext = createContext<ThemeTemplateContextType>({
  template: "CLASSIC_INDIAN",
  setTemplate: () => {},
  isLoading: true,
});

export function useThemeTemplate() {
  return useContext(ThemeTemplateContext);
}

interface ThemeTemplateProviderProps {
  children: React.ReactNode;
  defaultTemplate?: ThemeTemplate;
}

export function ThemeTemplateProvider({
  children,
  defaultTemplate = "CLASSIC_INDIAN",
}: ThemeTemplateProviderProps) {
  const { data: session, status } = useSession();
  const [template, setTemplateState] = useState<ThemeTemplate>(defaultTemplate);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch user's theme preference when session is available
  useEffect(() => {
    let isMounted = true;

    async function fetchUserTheme() {
      const stored = localStorage.getItem("theme-template") as ThemeTemplate | null;
      if (stored && templateToClass[stored] !== undefined) {
        setTemplateState(stored);

        // Apply immediately
        const root = document.documentElement;
        const className = templateToClass[stored];
        if (className) {
          root.classList.add(className);
        }
      }

      if (status === "loading") return;
      
      if (status === "authenticated" && session?.user) {
        try {
          const response = await fetch("/api/user/preferences");
          if (response.ok) {
            const data = await response.json();
            if (data.themeTemplate) {
              setTemplateState(data.themeTemplate);
            }
          }
        } catch (error) {
          console.error("Failed to fetch theme preference:", error);
        }
      }
      
      if (isMounted) {
        setIsLoading(false);
      }
    }

    fetchUserTheme();
    return () => {
      isMounted = false;
    };
  }, [session, status]);

  // Apply theme class to document
  useEffect(() => {
    if (isLoading) return;

    const root = document.documentElement;
    
    // Remove all theme template classes
    Object.values(templateToClass).forEach((className) => {
      if (className) {
        root.classList.remove(className);
      }
    });

    // Add current template class
    const newClass = templateToClass[template];
    if (newClass) {
      root.classList.add(newClass);
    }

    // Store in localStorage for faster initial load
    localStorage.setItem("theme-template", template);
  }, [template, isLoading]);

  const setTemplate = async (newTemplate: ThemeTemplate) => {
    setTemplateState(newTemplate);
    
    // Save to server if authenticated
    if (status === "authenticated") {
      try {
        await fetch("/api/user/preferences", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ themeTemplate: newTemplate }),
        });
      } catch (error) {
        console.error("Failed to save theme preference:", error);
      }
    }
  };

  return (
    <ThemeTemplateContext.Provider value={{ template, setTemplate, isLoading }}>
      {children}
    </ThemeTemplateContext.Provider>
  );
}
