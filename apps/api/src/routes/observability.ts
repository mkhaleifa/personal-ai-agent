import type { FastifyInstance } from "fastify";
import type { Registry } from "prom-client";

export async function registerObservabilityRoutes(
    app: FastifyInstance,
    registry: Registry,
): Promise<void> {
    app.get("/metrics", async (_request, reply) => {
        const metrics = await registry.metrics();

        return reply
            .header("Content-Type", registry.contentType)
            .send(metrics);
    });
}