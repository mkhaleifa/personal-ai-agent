
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { createRepositories } from "@personal-agent/infrastructure";
import type { DocumentIngestionService } from "../services/document-ingestion.service.js";

import {
    mkdtemp,
    rm,
    writeFile,
} from "node:fs/promises";

import {
    basename,
    extname,
    join,
} from "node:path";

import { tmpdir } from "node:os";

type Repositories = ReturnType<typeof createRepositories>;

interface DocumentParams {
    id: string;
}

const MAX_FILE_SIZE = 20 * 1024 * 1024;

function getUserId(request: FastifyRequest): string | null {
    const value = request.headers["x-user-id"];

    if (typeof value !== "string" || !value.trim()) {
        return null;
    }

    return value;
}

function isUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function sanitizeFilename(filename: string): string {
    const name = basename(filename)
        .replace(/[\u0000-\u001f]/g, "")
        .replace(/[^a-zA-Z0-9._ -]/g, "_")
        .trim();

    return name || "uploaded-document";
}

export async function registerDocumentRoutes(
    app: FastifyInstance,
    repositories: Repositories,
    ingestion: DocumentIngestionService | null,
) {
    // List documents
    app.get("/api/documents", async (request, reply) => {
        const userId = getUserId(request);

        if (!userId || !isUuid(userId)) {
            return reply.code(401).send({
                error: "UNAUTHORIZED",
                message: "A valid x-user-id header is required",
            });
        }

        const documents = await repositories.documents.listByUser(userId);

        return reply.send({
            data: documents,
        });
    });

    // Get document details and chunks
    app.get<{ Params: DocumentParams }>(
        "/api/documents/:id",
        async (request, reply) => {
            const userId = getUserId(request);

            if (!userId || !isUuid(userId)) {
                return reply.code(401).send({
                    error: "UNAUTHORIZED",
                    message: "A valid x-user-id header is required",
                });
            }

            if (!isUuid(request.params.id)) {
                return reply.code(400).send({
                    error: "INVALID_DOCUMENT_ID",
                    message: "Invalid document ID",
                });
            }

            const document = await repositories.documents.findById(
                userId,
                request.params.id,
            );

            if (!document) {
                return reply.code(404).send({
                    error: "NOT_FOUND",
                    message: "Document not found",
                });
            }

            const chunks = await repositories.documents.findChunks(
                userId,
                document.id,
            );

            return reply.send({
                data: {
                    ...document,
                    chunkCount: chunks.length,
                    chunks,
                },
            });
        },
    );

    // Upload and ingest a document
    app.post("/api/documents", async (request, reply) => {
        const userId = getUserId(request);

        if (!userId || !isUuid(userId)) {
            return reply.code(401).send({
                error: "UNAUTHORIZED",
                message: "A valid x-user-id header is required",
            });
        }

        if (!ingestion) {
            return reply.code(503).send({
                error: "INGESTION_UNAVAILABLE",
                message: "Document ingestion is unavailable",
            });
        }

        let temporaryDirectory: string | undefined;

        try {
            const upload = await request.file({
                limits: {
                    files: 1,
                    fileSize: MAX_FILE_SIZE,
                },
            });

            if (!upload || upload.fieldname !== "file") {
                return reply.code(400).send({
                    error: "FILE_REQUIRED",
                    message: 'Upload a document using the "file" field',
                });
            }

            const filename = sanitizeFilename(upload.filename);
            const extension = extname(filename).toLowerCase();

            if (![".pdf", ".txt", ".md", ".markdown"].includes(extension)) {
                return reply.code(415).send({
                    error: "UNSUPPORTED_FILE_TYPE",
                    message: "Only PDF, TXT, and Markdown files are supported",
                });
            }

            const buffer = await upload.toBuffer();

            if (buffer.length === 0) {
                return reply.code(400).send({
                    error: "EMPTY_FILE",
                    message: "The uploaded file is empty",
                });
            }

            temporaryDirectory = await mkdtemp(
                join(tmpdir(), "personal-agent-"),
            );

            const filePath = join(temporaryDirectory, filename);

            await writeFile(filePath, buffer, { flag: "wx" });

            const result = await ingestion.ingestFile(
                userId,
                filePath,
            );

            const document = await repositories.documents.findById(
                userId,
                result.documentId,
            );

            if (!document) {
                throw new Error("Ingested document could not be found");
            }

            return reply.code(result.duplicate ? 200 : 201).send({
                data: {
                    document,
                    duplicate: result.duplicate,
                    chunksCreated: result.chunksCreated,
                    embeddingsCreated: result.embeddingsCreated,
                },
            });
        } catch (error) {
            const uploadError = error as {
                code?: string;
                message?: string;
            };

            if (
                uploadError.code === "FST_REQ_FILE_TOO_LARGE" ||
                uploadError.code === "FST_FILES_LIMIT"
            ) {
                return reply.code(413).send({
                    error: "FILE_TOO_LARGE",
                    message: "The maximum upload size is 20 MB",
                });
            }

            request.log.error(error);

            return reply.code(422).send({
                error: "DOCUMENT_INGESTION_FAILED",
                message:
                    error instanceof Error
                        ? error.message
                        : "Document ingestion failed",
            });
        } finally {
            if (temporaryDirectory) {
                await rm(temporaryDirectory, {
                    recursive: true,
                    force: true,
                });
            }
        }
    });

    // Delete a document
    app.delete<{ Params: DocumentParams }>(
        "/api/documents/:id",
        async (request, reply) => {
            const userId = getUserId(request);

            if (!userId || !isUuid(userId)) {
                return reply.code(401).send({
                    error: "UNAUTHORIZED",
                    message: "A valid x-user-id header is required",
                });
            }

            if (!isUuid(request.params.id)) {
                return reply.code(400).send({
                    error: "INVALID_DOCUMENT_ID",
                    message: "Invalid document ID",
                });
            }

            const deleted = await repositories.documents.deleteDocument(
                userId,
                request.params.id,
            );

            if (!deleted) {
                return reply.code(404).send({
                    error: "NOT_FOUND",
                    message: "Document not found",
                });
            }

            return reply.code(204).send();
        },
    );
}
