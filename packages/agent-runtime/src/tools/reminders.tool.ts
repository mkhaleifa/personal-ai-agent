import { z } from "zod";
import type { ToolDefinition } from "./types.js";

export interface ReminderToolRepository {
    create(userId: string, input: { title: string; details?: string | null; dueAt?: Date | null }): Promise<unknown>;
    list(userId: string, includeCompleted: boolean): Promise<unknown[]>;
    complete(userId: string, reminderId: string): Promise<unknown | null>;
}

const createSchema = z.object({ title: z.string().trim().min(1).max(200), details: z.string().trim().max(2000).optional(), dueAt: z.string().datetime({ offset: true }).optional() }).strict();
const listSchema = z.object({ includeCompleted: z.boolean().default(false) }).strict();
const completeSchema = z.object({ reminderId: z.string().uuid() }).strict();

export function createReminderTools(repository: ReminderToolRepository): ToolDefinition[] {
    return [
        {
            name: "create_reminder",
            description: "Create a reminder for the current user. Use an ISO-8601 date-time with timezone when provided; omit dueAt for a reminder with no scheduled time.",
            inputSchema: createSchema,
            parameters: {
                type: "object", properties: { title: { type: "string", maxLength: 200 },
                    details: { type: "string", maxLength: 2000 },
                    dueAt: { type: "string", format: "date-time", description: "ISO-8601 timestamp including timezone offset" }
                },
                required: ["title"], additionalProperties: false },
            timeoutMs: 5000, execute: ({ title, details, dueAt },
                                       context) => repository.create(context.userId, { title, details, dueAt: dueAt ? new Date(dueAt) : null }) },

        { name: "list_reminders", description: "List reminders belonging to the current user, ordered by due date. Completed reminders are excluded by default.", inputSchema: listSchema, parameters: { type: "object", properties: { includeCompleted: { type: "boolean", default: false } }, required: [], additionalProperties: false }, timeoutMs: 5000, execute: ({ includeCompleted }, context) => repository.list(context.userId, includeCompleted) },
        { name: "complete_reminder", description: "Mark one of the current user's reminders as completed. Requires its reminder ID from the reminder list.", inputSchema: completeSchema, parameters: { type: "object", properties: { reminderId: { type: "string", format: "uuid" } }, required: ["reminderId"], additionalProperties: false }, timeoutMs: 5000, execute: async ({ reminderId }, context) => { const result = await repository.complete(context.userId, reminderId); if (!result) throw new Error("Reminder was not found for this user"); return result; } },
    ];
}
