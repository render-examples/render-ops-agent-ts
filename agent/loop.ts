import type {
  MessageParam,
  Tool,
  ToolResultBlockParam,
  ToolUseBlockParam,
} from "@anthropic-ai/sdk/resources/messages/messages";
import type { StoredFinding } from "./memory.js";

export interface AgentTool {
  definition: Tool;
  execute(input: unknown): Promise<unknown>;
}

export type AgentEvent =
  | { type: "model_start"; turn: number }
  | { type: "tool_call"; name: string; input: unknown }
  | { type: "tool_result"; name: string }
  | { type: "tool_error"; name: string; error: string };

type AssistantContentBlock = { type: "text"; text: string } | ToolUseBlockParam;

interface MessagesClient {
  messages: {
    create(params: {
      model: string;
      max_tokens: number;
      system: string;
      tools: Tool[];
      messages: MessageParam[];
    }): Promise<{
      content: AssistantContentBlock[];
      stop_reason: string | null;
    }>;
  };
}

export interface RunLoopInput {
  client: MessagesClient;
  model: string;
  systemPrompt: string;
  prompt: string;
  tools: AgentTool[];
  maxTurns?: number;
  onEvent?: (event: AgentEvent) => void;
}

export interface RunLoopResult {
  summary: string;
  findings?: StoredFinding[];
}

function textFromContent(
  content: AssistantContentBlock[],
): string {
  return content
    .filter((block): block is { type: "text"; text: string } => {
      return block.type === "text" && typeof block.text === "string";
    })
    .map((block) => block.text)
    .join("")
    .trim();
}

function toolUsesFromContent(
  content: AssistantContentBlock[],
): ToolUseBlockParam[] {
  return content.filter(
    (block): block is ToolUseBlockParam => block.type === "tool_use",
  );
}

function toToolResult(
  toolUseId: string,
  result: unknown,
  isError = false,
): ToolResultBlockParam {
  const content =
    typeof result === "string" ? result : JSON.stringify(result ?? null);

  return {
    type: "tool_result",
    tool_use_id: toolUseId,
    content,
    ...(isError ? { is_error: true } : {}),
  };
}

export async function runLoop(input: RunLoopInput): Promise<RunLoopResult> {
  const maxTurns = input.maxTurns ?? 6;
  const messages: MessageParam[] = [{ role: "user", content: input.prompt }];
  const toolsByName = new Map(
    input.tools.map((tool) => [tool.definition.name, tool]),
  );

  for (let turn = 0; turn < maxTurns; turn += 1) {
    input.onEvent?.({ type: "model_start", turn: turn + 1 });
    const response = await input.client.messages.create({
      model: input.model,
      max_tokens: 1024,
      system: input.systemPrompt,
      tools: input.tools.map((tool) => tool.definition),
      messages,
    });

    if (response.stop_reason === "end_turn") {
      return {
        summary: textFromContent(response.content) || "No summary returned.",
      };
    }

    const toolUses = toolUsesFromContent(response.content);
    if (toolUses.length === 0) {
      return {
        summary: textFromContent(response.content) || "No tool call returned.",
      };
    }

    messages.push({ role: "assistant", content: response.content });

    const toolResults: ToolResultBlockParam[] = [];
    for (const toolUse of toolUses) {
      const tool = toolsByName.get(toolUse.name);
      input.onEvent?.({
        type: "tool_call",
        name: toolUse.name,
        input: toolUse.input,
      });

      if (!tool) {
        input.onEvent?.({
          type: "tool_error",
          name: toolUse.name,
          error: `Unknown tool: ${toolUse.name}`,
        });
        toolResults.push(
          toToolResult(toolUse.id, `Unknown tool: ${toolUse.name}`, true),
        );
        continue;
      }

      try {
        const result = await tool.execute(toolUse.input);
        input.onEvent?.({ type: "tool_result", name: toolUse.name });
        toolResults.push(toToolResult(toolUse.id, result));
      } catch (error) {
        input.onEvent?.({
          type: "tool_error",
          name: toolUse.name,
          error: error instanceof Error ? error.message : "Tool execution failed",
        });
        toolResults.push(
          toToolResult(
            toolUse.id,
            error instanceof Error ? error.message : "Tool execution failed",
            true,
          ),
        );
      }
    }

    messages.push({ role: "user", content: toolResults });
  }

  return { summary: "Max turns reached." };
}
