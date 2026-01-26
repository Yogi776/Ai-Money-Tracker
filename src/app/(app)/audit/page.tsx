"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { History, FileText, Bot, Calendar, Upload, AlertTriangle } from "lucide-react";

// Mock data for demonstration
const MOCK_AUDIT_LOGS = [
  {
    id: "1",
    action: "CREATE",
    entityType: "Expense",
    entityId: "exp_1",
    source: "MANUAL",
    createdAt: new Date("2024-12-15T10:30:00"),
    metadata: { amount: 1500, category: "Groceries" },
  },
  {
    id: "2",
    action: "SCHEDULE_TRIGGERED",
    entityType: "RecurringSchedule",
    entityId: "sch_1",
    source: "SCHEDULE",
    createdAt: new Date("2024-12-05T06:00:00"),
    metadata: { scheduleName: "Home Loan EMI", amount: 25000 },
  },
  {
    id: "3",
    action: "AI_DRAFT_ACCEPTED",
    entityType: "Expense",
    entityId: "exp_2",
    source: "AI_SUGGESTED",
    createdAt: new Date("2024-12-10T14:20:00"),
    metadata: { suggestion: "Add fuel expense ₹2,500" },
  },
  {
    id: "4",
    action: "BUDGET_ALERT",
    entityType: "Budget",
    entityId: "bud_1",
    source: "SYSTEM",
    createdAt: new Date("2024-12-20T20:00:00"),
    metadata: { threshold: 80, category: "Dining Out" },
  },
  {
    id: "5",
    action: "UPDATE",
    entityType: "Expense",
    entityId: "exp_3",
    source: "MANUAL",
    createdAt: new Date("2024-12-18T11:45:00"),
    metadata: { field: "amount", oldValue: 500, newValue: 550 },
  },
];

const ACTION_ICONS: Record<string, typeof History> = {
  CREATE: FileText,
  UPDATE: History,
  DELETE: AlertTriangle,
  SCHEDULE_TRIGGERED: Calendar,
  AI_DRAFT_CREATED: Bot,
  AI_DRAFT_ACCEPTED: Bot,
  AI_DRAFT_REJECTED: Bot,
  IMPORT_COMPLETED: Upload,
  BUDGET_ALERT: AlertTriangle,
};

const SOURCE_COLORS: Record<string, string> = {
  MANUAL: "bg-blue-100 text-blue-700",
  AI_SUGGESTED: "bg-purple-100 text-purple-700",
  SCHEDULE: "bg-green-100 text-green-700",
  IMPORT: "bg-orange-100 text-orange-700",
  SYSTEM: "bg-gray-100 text-gray-700",
};

function formatAction(action: string): string {
  return action.split("_").map(word => 
    word.charAt(0) + word.slice(1).toLowerCase()
  ).join(" ");
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function AuditPage() {
  const [filter, setFilter] = useState<string>("all");

  const filteredLogs = filter === "all"
    ? MOCK_AUDIT_LOGS
    : MOCK_AUDIT_LOGS.filter((log) => log.source === filter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Audit Log</h1>
        <p className="text-muted-foreground">
          Track all changes and system events in your account
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {["all", "MANUAL", "AI_SUGGESTED", "SCHEDULE", "SYSTEM"].map((f) => (
          <Button
            key={f}
            variant={filter === f ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter(f)}
          >
            {f === "all" ? "All" : f.replace("_", " ")}
          </Button>
        ))}
      </div>

      {/* Audit Log List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[500px]">
            <div className="space-y-4">
              {filteredLogs.map((log) => {
                const Icon = ACTION_ICONS[log.action] || History;
                return (
                  <div
                    key={log.id}
                    className="flex gap-4 p-4 rounded-lg border hover:bg-muted/50 transition-colors"
                  >
                    <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                      <Icon className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium">
                          {formatAction(log.action)}
                        </span>
                        <span className="text-muted-foreground">on</span>
                        <span className="font-mono text-sm bg-muted px-1.5 py-0.5 rounded">
                          {log.entityType}
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded ${
                            SOURCE_COLORS[log.source] || "bg-gray-100"
                          }`}
                        >
                          {log.source.replace("_", " ")}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {formatDate(log.createdAt)}
                      </p>
                      {log.metadata && (
                        <p className="text-sm mt-2 p-2 bg-muted rounded">
                          {JSON.stringify(log.metadata)}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Data Lineage Info */}
      <Card>
        <CardHeader>
          <CardTitle>Understanding Data Lineage</CardTitle>
        </CardHeader>
        <CardContent className="prose prose-sm max-w-none">
          <p className="text-muted-foreground">
            Every expense in AI Money Tracker has a complete lineage trail showing:
          </p>
          <ul className="text-muted-foreground space-y-2 mt-2">
            <li>
              <strong>Manual</strong> - Created by you directly
            </li>
            <li>
              <strong>AI Suggested</strong> - Created from AI assistant recommendation
            </li>
            <li>
              <strong>Schedule</strong> - Auto-generated from recurring schedules
            </li>
            <li>
              <strong>Import</strong> - Imported from CSV or bank statement
            </li>
            <li>
              <strong>System</strong> - System-generated events (alerts, rollups)
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
