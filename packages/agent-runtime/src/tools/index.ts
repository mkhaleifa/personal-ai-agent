import { ToolRegistry } from "./tool-registry.js";

import { calculatorTool } from "./calculator.tool.js";
import { currentTimeTool } from "./current-time.tool.js";
import { webSearchTool } from "./web-search.tool.js";
import { createDocumentSearchTool } from "./document-search.tool.js";

import { createReminderTools, type ReminderToolRepository } from "./reminders.tool.js";
import type { DocumentRetriever } from "@personal-agent/core";

export * from "./types.js";
export * from "./tool-registry.js";
export * from "./web-search.tool.js";
export * from "./document-search.tool.js";
export * from "./reminders.tool.js";

export function createDefaultToolRegistry(dependencies: { documentRetriever?: DocumentRetriever; reminders?: ReminderToolRepository } = {}): ToolRegistry {
    const registry = new ToolRegistry();

    registry.register(calculatorTool);
    registry.register(currentTimeTool);
    registry.register(webSearchTool);
    if (dependencies.documentRetriever) registry.register(createDocumentSearchTool(dependencies.documentRetriever));
    if (dependencies.reminders) for (const tool of createReminderTools(dependencies.reminders)) registry.register(tool);

    return registry;
}
