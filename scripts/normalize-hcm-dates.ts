import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { hcmEndOfDay, hcmStartOfDay } from "../src/lib/timezone";

const prisma = new PrismaClient();

function isLegacyUtcMidnight(date: Date | null | undefined): date is Date {
  if (!date) return false;
  return date.toISOString().endsWith("T00:00:00.000Z");
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  console.log(
    `[normalize-hcm-dates] Starting ${dryRun ? "(DRY RUN)" : "(LIVE UPDATE)"} — Asia/Ho_Chi_Minh (+07:00)`
  );

  const tasks = await prisma.task.findMany({
    select: {
      id: true,
      startDate: true,
      deadline: true,
    },
  });

  let taskUpdates = 0;
  for (const task of tasks) {
    const data: { startDate?: Date; deadline?: Date } = {};

    if (isLegacyUtcMidnight(task.startDate)) {
      data.startDate = hcmStartOfDay(task.startDate.toISOString().slice(0, 10));
    }
    if (isLegacyUtcMidnight(task.deadline)) {
      data.deadline = hcmEndOfDay(task.deadline.toISOString().slice(0, 10));
    }

    if (Object.keys(data).length > 0) {
      taskUpdates += 1;
      if (!dryRun) {
        await prisma.task.update({
          where: { id: task.id },
          data,
        });
      }
    }
  }

  const projects = await prisma.project.findMany({
    select: {
      id: true,
      startDate: true,
      endDate: true,
    },
  });

  let projectUpdates = 0;
  for (const project of projects) {
    const data: { startDate?: Date; endDate?: Date } = {};

    if (isLegacyUtcMidnight(project.startDate)) {
      data.startDate = hcmStartOfDay(project.startDate.toISOString().slice(0, 10));
    }
    if (isLegacyUtcMidnight(project.endDate)) {
      data.endDate = hcmEndOfDay(project.endDate.toISOString().slice(0, 10));
    }

    if (Object.keys(data).length > 0) {
      projectUpdates += 1;
      if (!dryRun) {
        await prisma.project.update({
          where: { id: project.id },
          data,
        });
      }
    }
  }

  console.log(
    `[normalize-hcm-dates] Done. Tasks ${dryRun ? "to update" : "updated"}: ${taskUpdates}/${tasks.length}. Projects ${dryRun ? "to update" : "updated"}: ${projectUpdates}/${projects.length}.`
  );
}

main()
  .catch((error) => {
    console.error("[normalize-hcm-dates] Failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
