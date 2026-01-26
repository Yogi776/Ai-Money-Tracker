"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatINR } from "@/lib/utils";
import { formatRecurrenceType, generateOccurrences } from "@/lib/recurrence";
import { PAYMENT_MODES } from "@/types";
import {
  Plus,
  Calendar,
  Loader2,
  Play,
  Pause,
  Clock,
  RefreshCw,
} from "lucide-react";

interface Schedule {
  id: string;
  name: string;
  description?: string;
  amount: number;
  isEstimate: boolean;
  categoryId?: string;
  merchantName?: string;
  paymentMode: string;
  recurrenceType: string;
  dayOfMonth?: number;
  intervalDays?: number;
  startDate: string;
  endDate?: string;
  isActive: boolean;
  nextRunDate?: string;
  lastRunDate?: string;
  category?: {
    id: string;
    name: string;
    color?: string;
  };
  expenseCount: number;
}

interface Category {
  id: string;
  name: string;
}

const RECURRENCE_TYPES = [
  { value: "DAILY", label: "Daily" },
  { value: "WEEKLY", label: "Weekly" },
  { value: "MONTHLY_DATE", label: "Monthly (specific date)" },
  { value: "MONTHLY_LAST_DAY", label: "Monthly (last day)" },
  { value: "EVERY_N_DAYS", label: "Every N days" },
  { value: "QUARTERLY", label: "Quarterly" },
  { value: "HALF_YEARLY", label: "Half-yearly" },
  { value: "YEARLY", label: "Yearly" },
];

async function fetchSchedules() {
  const res = await fetch("/api/schedules");
  if (!res.ok) throw new Error("Failed to fetch schedules");
  return res.json();
}

async function fetchCategories() {
  const res = await fetch("/api/categories");
  if (!res.ok) throw new Error("Failed to fetch categories");
  return res.json();
}

async function createSchedule(data: Record<string, unknown>) {
  const res = await fetch("/api/schedules", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to create schedule");
  return res.json();
}

async function runSchedule(id: string) {
  const res = await fetch(`/api/schedules/${id}/run`, { method: "POST" });
  if (!res.ok) throw new Error("Failed to run schedule");
  return res.json();
}

export default function SchedulesPage() {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    amount: "",
    categoryId: "",
    merchantName: "",
    paymentMode: "UPI",
    recurrenceType: "MONTHLY_DATE",
    dayOfMonth: "1",
    intervalDays: "28",
    startDate: format(new Date(), "yyyy-MM-dd"),
    endDate: "",
    isEstimate: false,
    autoSkipIfManual: true,
  });

  const { data: schedulesData, isLoading } = useQuery({
    queryKey: ["schedules"],
    queryFn: fetchSchedules,
  });

  const { data: categoriesData } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const createMutation = useMutation({
    mutationFn: createSchedule,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["schedules"] });
      setIsAddOpen(false);
      setFormData({
        name: "",
        description: "",
        amount: "",
        categoryId: "",
        merchantName: "",
        paymentMode: "UPI",
        recurrenceType: "MONTHLY_DATE",
        dayOfMonth: "1",
        intervalDays: "28",
        startDate: format(new Date(), "yyyy-MM-dd"),
        endDate: "",
        isEstimate: false,
        autoSkipIfManual: true,
      });
    },
  });

  const runMutation = useMutation({
    mutationFn: runSchedule,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["schedules"] });
      queryClient.invalidateQueries({ queryKey: ["expenses"] });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      name: formData.name,
      description: formData.description || undefined,
      amount: parseFloat(formData.amount),
      categoryId: formData.categoryId || undefined,
      merchantName: formData.merchantName || undefined,
      paymentMode: formData.paymentMode,
      recurrenceType: formData.recurrenceType,
      dayOfMonth: formData.recurrenceType === "MONTHLY_DATE" ? parseInt(formData.dayOfMonth) : undefined,
      intervalDays: formData.recurrenceType === "EVERY_N_DAYS" ? parseInt(formData.intervalDays) : undefined,
      startDate: formData.startDate,
      endDate: formData.endDate || undefined,
      isEstimate: formData.isEstimate,
      autoSkipIfManual: formData.autoSkipIfManual,
    });
  };

  // Preview next occurrences
  const previewOccurrences = formData.recurrenceType && formData.startDate
    ? generateOccurrences(
        {
          recurrenceType: formData.recurrenceType as Parameters<typeof generateOccurrences>[0]["recurrenceType"],
          startDate: new Date(formData.startDate),
          endDate: formData.endDate ? new Date(formData.endDate) : undefined,
          dayOfMonth: formData.recurrenceType === "MONTHLY_DATE" ? parseInt(formData.dayOfMonth) : undefined,
          intervalDays: formData.recurrenceType === "EVERY_N_DAYS" ? parseInt(formData.intervalDays) : undefined,
        },
        12
      )
    : [];

  const schedules: Schedule[] = schedulesData?.data || [];
  const categories: Category[] = categoriesData?.data || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Recurring Schedules</h1>
          <p className="text-muted-foreground">
            Manage EMI, rent, subscriptions, and other recurring expenses
          </p>
        </div>
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Schedule
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>Create Recurring Schedule</DialogTitle>
              <DialogDescription>
                Set up automatic expense tracking for recurring bills
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit}>
              <ScrollArea className="max-h-[60vh] pr-4">
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="name">Name *</Label>
                    <Input
                      id="name"
                      placeholder="e.g., Home Loan EMI, Netflix"
                      value={formData.name}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="amount">Amount *</Label>
                      <Input
                        id="amount"
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={formData.amount}
                        onChange={(e) =>
                          setFormData({ ...formData, amount: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="recurrenceType">Frequency *</Label>
                      <Select
                        value={formData.recurrenceType}
                        onValueChange={(value) =>
                          setFormData({ ...formData, recurrenceType: value })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {RECURRENCE_TYPES.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {formData.recurrenceType === "MONTHLY_DATE" && (
                    <div className="grid gap-2">
                      <Label htmlFor="dayOfMonth">Day of Month (1-31)</Label>
                      <Input
                        id="dayOfMonth"
                        type="number"
                        min="1"
                        max="31"
                        value={formData.dayOfMonth}
                        onChange={(e) =>
                          setFormData({ ...formData, dayOfMonth: e.target.value })
                        }
                      />
                    </div>
                  )}

                  {formData.recurrenceType === "EVERY_N_DAYS" && (
                    <div className="grid gap-2">
                      <Label htmlFor="intervalDays">Every N Days</Label>
                      <Input
                        id="intervalDays"
                        type="number"
                        min="1"
                        value={formData.intervalDays}
                        onChange={(e) =>
                          setFormData({ ...formData, intervalDays: e.target.value })
                        }
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="startDate">Start Date *</Label>
                      <Input
                        id="startDate"
                        type="date"
                        value={formData.startDate}
                        onChange={(e) =>
                          setFormData({ ...formData, startDate: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="endDate">End Date (optional)</Label>
                      <Input
                        id="endDate"
                        type="date"
                        value={formData.endDate}
                        onChange={(e) =>
                          setFormData({ ...formData, endDate: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="category">Category</Label>
                    <Select
                      value={formData.categoryId}
                      onValueChange={(value) =>
                        setFormData({ ...formData, categoryId: value })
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

                  <div className="grid gap-2">
                    <Label htmlFor="paymentMode">Payment Mode</Label>
                    <Select
                      value={formData.paymentMode}
                      onValueChange={(value) =>
                        setFormData({ ...formData, paymentMode: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PAYMENT_MODES.map((mode) => (
                          <SelectItem key={mode.value} value={mode.value}>
                            {mode.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Preview */}
                  {previewOccurrences.length > 0 && (
                    <div className="mt-4 p-4 bg-muted rounded-lg">
                      <h4 className="font-medium mb-2">Next 12 Occurrences</h4>
                      <div className="grid grid-cols-3 gap-2 text-sm">
                        {previewOccurrences.map((date, i) => (
                          <div key={i} className="text-muted-foreground">
                            {format(date, "MMM d, yyyy")}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>
              <DialogFooter className="mt-4">
                <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Create Schedule
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Schedules List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : schedules.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">No recurring schedules yet</p>
            <Button onClick={() => setIsAddOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create your first schedule
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {schedules.map((schedule) => (
            <Card key={schedule.id} className={!schedule.isActive ? "opacity-60" : ""}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{schedule.name}</CardTitle>
                    <CardDescription>
                      {formatRecurrenceType(
                        schedule.recurrenceType as Parameters<typeof formatRecurrenceType>[0],
                        schedule.dayOfMonth,
                        schedule.intervalDays
                      )}
                    </CardDescription>
                  </div>
                  <div
                    className={`px-2 py-1 rounded text-xs font-medium ${
                      schedule.isActive
                        ? "bg-green-100 text-green-700"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {schedule.isActive ? "Active" : "Paused"}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-bold">{formatINR(schedule.amount)}</span>
                  {schedule.category && (
                    <span
                      className="px-2 py-1 rounded text-xs"
                      style={{
                        backgroundColor: `${schedule.category.color}20`,
                        color: schedule.category.color,
                      }}
                    >
                      {schedule.category.name}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    Next: {schedule.nextRunDate
                      ? format(new Date(schedule.nextRunDate), "MMM d")
                      : "N/A"}
                  </div>
                  <div className="flex items-center gap-1">
                    <RefreshCw className="h-4 w-4" />
                    {schedule.expenseCount} generated
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => runMutation.mutate(schedule.id)}
                    disabled={!schedule.isActive || runMutation.isPending}
                  >
                    {runMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Play className="h-4 w-4 mr-1" />
                        Run Now
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
