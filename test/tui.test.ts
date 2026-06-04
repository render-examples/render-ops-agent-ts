import { describe, expect, it } from "vitest";
import { formatRunEvent, parseRunEvents } from "../tui/events.js";

describe("parseRunEvents", () => {
  it("parses newline-delimited run events", () => {
    expect(
      parseRunEvents('{"type":"start"}\n{"type":"done","summary":"ok"}\n'),
    ).toEqual([{ type: "start" }, { type: "done", summary: "ok" }]);
  });

  it("ignores blank lines", () => {
    expect(parseRunEvents("\n\n")).toEqual([]);
  });

  it("formats run events for display", () => {
    expect(formatRunEvent({ type: "start" })).toBe("Run started");
    expect(formatRunEvent({ type: "tool_call", name: "list_services" })).toBe(
      "[tool] list_services",
    );
    expect(formatRunEvent({ type: "done", summary: "All clear." })).toBe(
      "All clear.",
    );
  });
});
