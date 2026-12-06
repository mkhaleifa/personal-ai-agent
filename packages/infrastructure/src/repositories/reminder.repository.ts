import { and, asc, eq, isNull } from "drizzle-orm";
import type { AppDatabase } from "../db/client.js";
import { reminders } from "../db/schema.js";

export function createReminderRepository(db: AppDatabase) {
    return {
        async create(userId: string, input: { title: string; details?: string | null; dueAt?: Date | null }) {
            const [item] = await db.insert(reminders).values({ userId, title: input.title, details: input.details ?? null, dueAt: input.dueAt ?? null }).returning();
            if (!item) throw new Error("Failed to create reminder");
            return item;
        },
        async list(userId: string, includeCompleted = false) {
            return db.select().from(reminders).where(includeCompleted ? eq(reminders.userId, userId) : and(eq(reminders.userId, userId), isNull(reminders.completedAt))).orderBy(asc(reminders.dueAt), asc(reminders.createdAt)).limit(100);
        },
        async complete(userId: string, reminderId: string) {
            const [item] = await db.update(reminders).set({ completedAt: new Date() }).where(and(eq(reminders.id, reminderId), eq(reminders.userId, userId), isNull(reminders.completedAt))).returning();
            return item ?? null;
        },
    };
}
