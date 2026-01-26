"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatINR } from "@/lib/utils";
import { Plus, Wallet, AlertTriangle, Loader2, TrendingUp } from "lucide-react";

interface Budget {
  id: string;
  year: number;
  month: number;
  totalBudget?: number;
  categoryId?: string;
  categoryBudget?: number;
  category?: {
    id: string;
    name: string;
    color?: string;
  };
}

interface Category {
  id: string;
  name: string;
  color?: string;
}

async function fetchBudgets(year: number, month: number) {
  const params = new URLSearchParams({ year: year.toString(), month: month.toString() });
  const res = await fetch(`/api/budgets?${params}`);
  if (!res.ok) throw new Error("Failed to fetch budgets");
  return res.json();
}

async function fetchCategories() {
  const res = await fetch("/api/categories");
  if (!res.ok) throw new Error("Failed to fetch categories");
  return res.json();
}

async function fetchDashboard(range: string) {
  const params = new URLSearchParams({ range });
  const res = await fetch(`/api/dashboard/summary?${params}`);
  if (!res.ok) throw new Error("Failed to fetch dashboard");
  return res.json();
}

async function createBudget(data: Record<string, unknown>) {
  const res = await fetch("/api/budgets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to create budget");
  return res.json();
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export default function BudgetsPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    totalBudget: "",
    categoryId: "",
    categoryBudget: "",
  });

  const { data: budgetsData, isLoading: budgetsLoading } = useQuery({
    queryKey: ["budgets", year, month],
    queryFn: () => fetchBudgets(year, month),
  });

  const { data: categoriesData } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const { data: dashboardData } = useQuery({
    queryKey: ["dashboard", "month"],
    queryFn: () => fetchDashboard("month"),
  });

  const createMutation = useMutation({
    mutationFn: createBudget,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      setIsAddOpen(false);
      setFormData({ totalBudget: "", categoryId: "", categoryBudget: "" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      year,
      month,
      totalBudget: formData.totalBudget ? parseFloat(formData.totalBudget) : undefined,
      categoryId: formData.categoryId || undefined,
      categoryBudget: formData.categoryBudget ? parseFloat(formData.categoryBudget) : undefined,
    });
  };

  const budgets: Budget[] = budgetsData?.data || [];
  const categories: Category[] = categoriesData?.data || [];
  const totalSpend = dashboardData?.data?.totalSpend || 0;
  const topCategories = dashboardData?.data?.topCategories || [];

  // Get total budget for the month
  const monthlyBudget = budgets.find((b) => !b.categoryId)?.totalBudget || 0;
  const budgetUsedPercent = monthlyBudget > 0 ? (totalSpend / monthlyBudget) * 100 : 0;

  // Get category budgets
  const categoryBudgets = budgets.filter((b) => b.categoryId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Budgets</h1>
          <p className="text-muted-foreground">
            Set and track monthly spending limits
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={month.toString()} onValueChange={(v) => setMonth(parseInt(v))}>
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTHS.map((m, i) => (
                <SelectItem key={i} value={(i + 1).toString()}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={year.toString()} onValueChange={(v) => setYear(parseInt(v))}>
            <SelectTrigger className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[2024, 2025, 2026].map((y) => (
                <SelectItem key={y} value={y.toString()}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Set Budget
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Set Budget</DialogTitle>
                <DialogDescription>
                  Set overall monthly budget or category-specific budgets
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit}>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="totalBudget">Monthly Budget (₹)</Label>
                    <Input
                      id="totalBudget"
                      type="number"
                      placeholder="e.g., 50000"
                      value={formData.totalBudget}
                      onChange={(e) =>
                        setFormData({ ...formData, totalBudget: e.target.value })
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      Overall spending limit for the month
                    </p>
                  </div>

                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-background px-2 text-muted-foreground">
                        Or set category budget
                      </span>
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="category">Category</Label>
                    <Select
                      value={formData.categoryId}
                      onValueChange={(v) =>
                        setFormData({ ...formData, categoryId: v })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {formData.categoryId && (
                    <div className="grid gap-2">
                      <Label htmlFor="categoryBudget">Category Budget (₹)</Label>
                      <Input
                        id="categoryBudget"
                        type="number"
                        placeholder="e.g., 10000"
                        value={formData.categoryBudget}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            categoryBudget: e.target.value,
                          })
                        }
                      />
                    </div>
                  )}
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsAddOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Save Budget
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Monthly Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5" />
            {MONTHS[month - 1]} {year} Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          {monthlyBudget > 0 ? (
            <div className="space-y-4">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Spent</p>
                  <p className="text-3xl font-bold">{formatINR(totalSpend)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Budget</p>
                  <p className="text-xl">{formatINR(monthlyBudget)}</p>
                </div>
              </div>
              <Progress
                value={Math.min(budgetUsedPercent, 100)}
                className={`h-3 ${
                  budgetUsedPercent > 100
                    ? "[&>div]:bg-destructive"
                    : budgetUsedPercent > 80
                    ? "[&>div]:bg-yellow-500"
                    : ""
                }`}
              />
              <div className="flex items-center justify-between text-sm">
                <span>{Math.round(budgetUsedPercent)}% used</span>
                <span
                  className={
                    budgetUsedPercent > 100
                      ? "text-destructive"
                      : "text-muted-foreground"
                  }
                >
                  {budgetUsedPercent > 100
                    ? `Over by ${formatINR(totalSpend - monthlyBudget)}`
                    : `${formatINR(monthlyBudget - totalSpend)} remaining`}
                </span>
              </div>
              {budgetUsedPercent > 80 && budgetUsedPercent <= 100 && (
                <div className="flex items-center gap-2 text-sm text-yellow-600 bg-yellow-50 p-2 rounded">
                  <AlertTriangle className="h-4 w-4" />
                  You&apos;ve used more than 80% of your monthly budget
                </div>
              )}
              {budgetUsedPercent > 100 && (
                <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 p-2 rounded">
                  <AlertTriangle className="h-4 w-4" />
                  You&apos;ve exceeded your monthly budget
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8">
              <Wallet className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">
                No monthly budget set for {MONTHS[month - 1]}
              </p>
              <Button onClick={() => setIsAddOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Set Monthly Budget
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Category Budgets */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {categoryBudgets.map((budget) => {
          const categorySpend =
            topCategories.find(
              (c: { id: string }) => c.id === budget.categoryId
            )?.total || 0;
          const usedPercent =
            budget.categoryBudget && budget.categoryBudget > 0
              ? (categorySpend / budget.categoryBudget) * 100
              : 0;

          return (
            <Card key={budget.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <div
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: budget.category?.color || "#9ca3af" }}
                  />
                  {budget.category?.name || "Category"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>{formatINR(categorySpend)}</span>
                  <span className="text-muted-foreground">
                    / {formatINR(budget.categoryBudget || 0)}
                  </span>
                </div>
                <Progress
                  value={Math.min(usedPercent, 100)}
                  className={`h-2 ${
                    usedPercent > 100 ? "[&>div]:bg-destructive" : ""
                  }`}
                />
                <p className="text-xs text-muted-foreground">
                  {Math.round(usedPercent)}% used
                </p>
              </CardContent>
            </Card>
          );
        })}

        {/* Add category budget card */}
        <Card
          className="border-dashed cursor-pointer hover:bg-muted/50 transition-colors"
          onClick={() => setIsAddOpen(true)}
        >
          <CardContent className="flex flex-col items-center justify-center h-full min-h-[120px] text-muted-foreground">
            <Plus className="h-8 w-8 mb-2" />
            <span className="text-sm">Add Category Budget</span>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
