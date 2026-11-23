import { z } from "zod";

export const memoryKindSchema = z.enum(["semantic", "episodic"]);

export const memoryCategorySchema = z.enum([
    "profile",
    "preference",
    "skill",
    "goal",
    "project",
    "constraint",
    "fact",
]);

export const memoryCandidateSchema = z
    .object({
        kind: memoryKindSchema,
        category: memoryCategorySchema,
        content: z.string().trim().min(3).max(300),
        confidence: z.number().min(0).max(1),
        importance: z.number().min(0).max(1).default(0.5),
        occurredAt: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .nullable()
            .optional(),
        sourceMessageIndex: z.number().int().nonnegative(),
    })
    .strict();

// Loose envelope: each item is validated separately,
// so one bad item doesn't discard the whole batch.
export const memoryExtractionEnvelopeSchema = z.object({
    memories: z.array(z.unknown()),
});

export type RawMemoryCandidate = z.infer<typeof memoryCandidateSchema>;