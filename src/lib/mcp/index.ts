import { defineMcp } from "@lovable.dev/mcp-js";
import listServicesTool from "./tools/list-services";

export default defineMcp({
  name: "engageflow-mcp",
  title: "Engageflow MCP",
  version: "0.1.0",
  instructions:
    "Tools for Engageflow, a social media marketing services platform. Use `list_services` to browse active services, prices, and quantity limits.",
  tools: [listServicesTool],
});
