import { describe, test, expect } from "bun:test";

// A file URL keeps paths with spaces intact; URL.pathname would encode them as %20.
const read = async (f: string) => JSON.parse(await Bun.file(new URL(`../${f}`, import.meta.url)).text());

// agy plugin import reads MCP servers only from .mcp.json, not from an inline plugin.json entry.
describe("hub MCP packaging", () => {
  test("the hub entry lives in .mcp.json and plugin.json points at it", async () => {
    const manifest = await read(".claude-plugin/plugin.json");
    expect(manifest.mcpServers).toBe("./.mcp.json");
    const mcp = await read(".mcp.json");
    expect(mcp.mcpServers.nwdesigns).toEqual({ type: "http", url: "https://hub.nwdesigns.it/mcp" });
  });
});
