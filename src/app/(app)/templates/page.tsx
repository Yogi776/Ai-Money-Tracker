"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { THEME_CONFIGS, ThemeTemplate } from "@/types";
import { Check, Palette } from "lucide-react";

export default function TemplatesPage() {
  const [selectedTheme, setSelectedTheme] = useState<ThemeTemplate>("CLASSIC_INDIAN");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Templates</h1>
        <p className="text-muted-foreground">
          Choose a theme that suits your style
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {THEME_CONFIGS.map((theme) => (
          <Card
            key={theme.id}
            className={`cursor-pointer transition-all ${
              selectedTheme === theme.id
                ? "ring-2 ring-primary"
                : "hover:shadow-md"
            }`}
            onClick={() => setSelectedTheme(theme.id)}
          >
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Palette className="h-5 w-5" />
                  {theme.name}
                </CardTitle>
                {selectedTheme === theme.id && (
                  <div className="h-6 w-6 rounded-full bg-primary flex items-center justify-center">
                    <Check className="h-4 w-4 text-primary-foreground" />
                  </div>
                )}
              </div>
              <CardDescription>{theme.description}</CardDescription>
            </CardHeader>
            <CardContent>
              {/* Color Preview */}
              <div className="flex gap-2 mb-4">
                <div
                  className="h-8 w-8 rounded-full"
                  style={{ backgroundColor: theme.colors.primary }}
                  title="Primary"
                />
                <div
                  className="h-8 w-8 rounded-full"
                  style={{ backgroundColor: theme.colors.secondary }}
                  title="Secondary"
                />
                <div
                  className="h-8 w-8 rounded-full"
                  style={{ backgroundColor: theme.colors.accent }}
                  title="Accent"
                />
                <div
                  className="h-8 w-8 rounded-full border"
                  style={{ backgroundColor: theme.colors.background }}
                  title="Background"
                />
              </div>

              {/* Mini Preview */}
              <div
                className="rounded-lg p-4 space-y-2"
                style={{ backgroundColor: theme.colors.background }}
              >
                <div
                  className="h-4 w-24 rounded"
                  style={{ backgroundColor: theme.colors.primary }}
                />
                <div className="flex gap-2">
                  <div
                    className="h-3 w-16 rounded"
                    style={{ backgroundColor: theme.colors.secondary }}
                  />
                  <div
                    className="h-3 w-12 rounded"
                    style={{ backgroundColor: theme.colors.accent }}
                  />
                </div>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className="h-2 flex-1 rounded"
                      style={{
                        backgroundColor: theme.colors.primary,
                        opacity: 1 - i * 0.15,
                      }}
                    />
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Indian Locale Features</CardTitle>
          <CardDescription>
            Localization features enabled for Indian users
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3">
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              <span>Indian Rupee (₹) with lakh/crore formatting (1,00,000)</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              <span>Fiscal Year support (April - March)</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              <span>30+ Indian expense categories pre-configured</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              <span>Hindi labels support (structure ready for i18n)</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              <span>Indian merchants database (Swiggy, BigBasket, etc.)</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              <span>UPI as default payment mode</span>
            </li>
          </ul>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button>Apply Theme</Button>
      </div>
    </div>
  );
}
