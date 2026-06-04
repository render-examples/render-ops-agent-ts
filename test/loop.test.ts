import { describe, expect, it, vi } from "vitest";
import { runLoop, type AgentTool } from "../agent/loop.js";

function testTool(): AgentTool {
  return {
    definition: {
      name: "list_services",
      description: "List Render services.",
      input_schema: { type: "object", properties: {} },
    },
    execute: vi.fn(async () => [{ id: "srv-123", name: "ops-target" }]),
  };
}

describe("runLoop", () => {
  it("returns final assistant text", async () => {
    const create = vi.fn(async () => ({
      content: [{ type: "text" as const, text: "Everything looks healthy." }],
      stop_reason: "end_turn",
    }));

    const result = await runLoop({
      client: { messages: { create } },
      model: "test-model",
      systemPrompt: "You are a Render agent.",
      prompt: "Check my services.",
      tools: [],
      maxTurns: 3,
    });

    expect(result.summary).toBe("Everything looks healthy.");
    expect(create).toHaveBeenCalledOnce();
  });

  it("dispatches a tool call and sends the result back to the model", async () => {
    const tool = testTool();
    const create = vi
      .fn()
      .mockResolvedValueOnce({
        content: [
          {
            type: "tool_use",
            id: "toolu-123",
            name: "list_services",
            input: {},
          } as const,
        ],
        stop_reason: "tool_use",
      })
      .mockResolvedValueOnce({
        content: [{ type: "text" as const, text: "Found ops-target." }],
        stop_reason: "end_turn",
      });

    const result = await runLoop({
      client: { messages: { create } },
      model: "test-model",
      systemPrompt: "You are a Render agent.",
      prompt: "Check my services.",
      tools: [tool],
      maxTurns: 3,
    });

    expect(result.summary).toBe("Found ops-target.");
    expect(tool.execute).toHaveBeenCalledWith({});
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[1][0].messages).toEqual([
      { role: "user", content: "Check my services." },
      {
        role: "assistant",
        content: [
          {
            type: "tool_use",
            id: "toolu-123",
            name: "list_services",
            input: {},
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: "toolu-123",
            content: '[{"id":"srv-123","name":"ops-target"}]',
          },
        ],
      },
    ]);
  });

  it("returns a max-turns summary when the model never finishes", async () => {
    const create = vi.fn(async () => ({
      content: [
        {
          type: "tool_use",
          id: "toolu-123",
          name: "missing_tool",
          input: {},
        } as const,
      ],
      stop_reason: "tool_use",
    }));

    const result = await runLoop({
      client: { messages: { create } },
      model: "test-model",
      systemPrompt: "You are a Render agent.",
      prompt: "Check my services.",
      tools: [],
      maxTurns: 1,
    });

    expect(result.summary).toBe("Max turns reached.");
  });
});
