export type LogLevel = "info" | "warn" | "error";

export interface StructuredLogger {
    info(
        event: string,
        attributes?: Record<string, unknown>,
    ): void;

    warn(
        event: string,
        attributes?: Record<string, unknown>,
    ): void;

    error(
        event: string,
        attributes?: Record<string, unknown>,
    ): void;
}

function writeLog(
    level: LogLevel,
    event: string,
    attributes: Record<string, unknown> = {},
): void {
    const record = {
        timestamp: new Date().toISOString(),
        level,
        event,
        ...attributes,
    };

    const output = JSON.stringify(record);

    if (level === "error") {
        console.error(output);
        return;
    }

    if (level === "warn") {
        console.warn(output);
        return;
    }

    console.log(output);
}

export function createStructuredLogger(): StructuredLogger {
    return {
        info(event, attributes) {
            writeLog("info", event, attributes);
        },

        warn(event, attributes) {
            writeLog("warn", event, attributes);
        },

        error(event, attributes) {
            writeLog("error", event, attributes);
        },
    };
}