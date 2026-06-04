import React from "react";
import { render } from "ink";
import { App } from "./App.js";

const agentUrl = process.env.AGENT_URL ?? "http://localhost:3000";

render(<App agentUrl={agentUrl} />);
