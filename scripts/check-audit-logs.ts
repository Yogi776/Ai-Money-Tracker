/**
 * Script to check audit log entries
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Checking GovernanceAuditLog entries...\n");

  // Get total count
  const total = await prisma.governanceAuditLog.count();
  console.log(`Total audit log entries: ${total}`);

  if (total === 0) {
    console.log("\nNo audit logs found. This could mean:");
    console.log("1. No user actions have been logged yet");
    console.log("2. The audit logging is not being called");
    console.log("\nTry signing up or logging in to generate audit logs.");
    return;
  }

  // Get recent entries
  const recentLogs = await prisma.governanceAuditLog.findMany({
    take: 10,
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        select: {
          email: true,
          name: true,
        },
      },
    },
  });

  console.log("\n--- Recent Audit Logs ---\n");
  
  for (const log of recentLogs) {
    console.log(`[${log.createdAt.toISOString()}] ${log.eventType}`);
    console.log(`  User: ${log.user?.email || "N/A"}`);
    console.log(`  Success: ${log.success}`);
    console.log(`  IP: ${log.ipAddress || "N/A"}`);
    if (log.metadata) {
      console.log(`  Metadata: ${JSON.stringify(log.metadata)}`);
    }
    if (log.errorMessage) {
      console.log(`  Error: ${log.errorMessage}`);
    }
    console.log();
  }

  // Get event type breakdown
  console.log("--- Event Type Summary ---\n");
  
  const eventTypes = await prisma.governanceAuditLog.groupBy({
    by: ["eventType"],
    _count: true,
    orderBy: {
      _count: {
        eventType: "desc",
      },
    },
  });

  for (const event of eventTypes) {
    console.log(`  ${event.eventType}: ${event._count} entries`);
  }
}

main()
  .catch((e) => {
    console.error("Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
