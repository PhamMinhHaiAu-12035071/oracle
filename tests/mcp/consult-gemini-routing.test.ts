import { beforeEach, describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

const mockExecuteBrowser = vi.fn();

vi.mock("../../src/gemini-web/index.js", () => ({
  createGeminiWebExecutor: vi.fn(() => ({ executeBrowser: mockExecuteBrowser })),
}));

vi.mock("../../src/remote/client.js", () => ({
  createRemoteBrowserExecutor: vi.fn(() => ({ executeBrowser: vi.fn() })),
}));

vi.mock("../../src/cli/sessionRunner.js", () => ({
  performSessionRun: vi.fn(async () => {}),
}));

vi.mock("../../src/sessionStore.js", async () => {
  const original = await vi.importActual<typeof import("../../src/sessionStore.js")>(
    "../../src/sessionStore.js",
  );
  return {
    ...original,
    sessionStore: {
      ...original.sessionStore,
      createSession: vi.fn(async () => ({
        id: "test-session-1",
        createdAt: new Date().toISOString(),
        status: "running",
        cwd: "/tmp",
        model: "gemini-3-pro",
        mode: "browser",
      })),
      createLogWriter: vi.fn(() => ({
        logLine: vi.fn(),
        writeChunk: vi.fn(),
        stream: { end: vi.fn() },
      })),
      readSession: vi.fn(async () => ({
        id: "test-session-1",
        createdAt: new Date().toISOString(),
        status: "completed",
        cwd: "/tmp",
        model: "gemini-3-pro",
        mode: "browser",
      })),
    },
  };
});

vi.mock("../../src/config.js", () => ({
  loadUserConfig: vi.fn(async () => ({ config: {} })),
}));

vi.mock("../../src/cli/notifier.js", () => ({
  resolveNotificationSettings: vi.fn(() => ({})),
}));

vi.mock("chrome-launcher", () => ({
  Launcher: {
    getFirstInstallation: vi.fn(() => "/Applications/Google Chrome.app"),
  },
}));

vi.mock("../../src/mcp/utils.js", async () => {
  const actual = await vi.importActual<typeof import("../../src/mcp/utils.js")>(
    "../../src/mcp/utils.js",
  );
  return {
    ...actual,
    resolveRemoteServiceConfig: vi.fn(() => ({ host: undefined, token: undefined })),
  };
});

const { registerConsultTool } = await import("../../src/mcp/tools/consult.ts");
const { createGeminiWebExecutor } = await import("../../src/gemini-web/index.js");

describe("MCP consult tool — Gemini browser routing", () => {
  let consultHandler: ((input: unknown) => Promise<unknown>) | null = null;

  beforeEach(async () => {
    mockExecuteBrowser.mockReset();
    consultHandler = null;
    registerConsultTool({
      registerTool: (_name: string, _def: unknown, fn: (input: unknown) => Promise<unknown>) => {
        consultHandler = fn;
      },
    } as unknown as McpServer);
    if (!consultHandler) throw new Error("consult handler not registered");
  });

  it("routes Gemini browser model without error", async () => {
    const result = await consultHandler!({
      prompt: "hello gemini",
      model: "gemini-3-pro",
      engine: "browser",
    });

    expect(createGeminiWebExecutor).toHaveBeenCalledWith({});
    expect(result).not.toMatchObject({ isError: true });
  });

  it("handles gemini-3.5-pro and other gemini variants without error", async () => {
    const result = await consultHandler!({
      prompt: "hello gemini 3.5",
      model: "gemini-3.5-ultra",
      engine: "browser",
    });

    expect(createGeminiWebExecutor).toHaveBeenCalled();
    expect(result).not.toMatchObject({ isError: true });
  });
});
