import { describe, expect, it } from "vitest";
import { parseRunEvents } from "../tui/events.js";

describe("parseRunEvents", () => {
  it("parses newline-delimited run events", () => {
    expect(
      parseRunEvents('{"type":"start"}\n{"type":"done","summary":"ok"}\n'),
    ).toEqual([{ type: "start" }, { type: "done", summary: "ok" }]);
  });

  it("ignores blank lines", () => {
    expect(parseRunEvents("\n\n")).toEqual([]);
  });
});
