import { describe, expect, test } from "bun:test";
import {
  createMeshyImageTask,
  createMeshyTextTask,
  getMeshyTask,
  MeshyApiError,
  MESHY_API_BASE,
} from "../supabase/functions/_shared/meshy-v2.ts";

function fakeFetch(payload: unknown, status = 202, headers: Record<string, string> = {}) {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json", ...headers },
    });
  }) as typeof fetch;
}

const acceptedTask = {
  id: "018a210d-8ba4-705c-b111-1f1776f7f578",
  type: "text-to-3d",
  status: "PENDING",
  progress: 0,
};

describe("Meshy API v2 adapter", () => {
  test("creates a textured text task with the supported model pair and GLB plus STL outputs", async () => {
    let requestUrl = "";
    let requestBody: Record<string, unknown> = {};
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      requestUrl = String(input);
      requestBody = JSON.parse(String(init?.body));
      return new Response(JSON.stringify(acceptedTask), {
        status: 202,
        headers: { "Content-Type": "application/json", "Retry-After": "7" },
      });
    }) as typeof fetch;

    const result = await createMeshyTextTask({
      apiKey: "test-key",
      prompt: "An 18k yellow gold engagement ring with an oval diamond",
      fetchImpl,
    });

    expect(requestUrl).toBe(`${MESHY_API_BASE}/text-to-3d`);
    expect(requestBody.ai_model).toBe("meshy-7.5");
    expect(requestBody.texture_model).toBe("meshy-7");
    expect(requestBody.target_formats).toEqual(["glb", "stl"]);
    expect(result.task.id).toBe(acceptedTask.id);
    expect(result.retryAfterSeconds).toBe(7);
  });

  test("rejects prompts longer than Meshy's 800-character limit without a request", async () => {
    let called = false;
    const fetchImpl = (async () => {
      called = true;
      return new Response("{}");
    }) as typeof fetch;

    await expect(createMeshyTextTask({
      apiKey: "test-key",
      prompt: "x".repeat(801),
      fetchImpl,
    })).rejects.toThrow("800 caracteres");
    expect(called).toBe(false);
  });

  test("creates image tasks only from HTTPS image URLs", async () => {
    let requestBody: Record<string, unknown> = {};
    const fetchImpl = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      requestBody = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ ...acceptedTask, type: "image-to-3d" }), { status: 202 });
    }) as typeof fetch;

    await createMeshyImageTask({
      apiKey: "test-key",
      imageUrl: "https://storage.example.com/jewelry.webp",
      fetchImpl,
    });
    expect(requestBody.image_url).toBe("https://storage.example.com/jewelry.webp");

    await expect(createMeshyImageTask({
      apiKey: "test-key",
      imageUrl: "http://storage.example.com/jewelry.webp",
      fetchImpl,
    })).rejects.toThrow("HTTPS");
  });

  test("reads every task type through the v2 tasks endpoint", async () => {
    let requestUrl = "";
    const fetchImpl = (async (input: RequestInfo | URL) => {
      requestUrl = String(input);
      return new Response(JSON.stringify({ ...acceptedTask, status: "IN_PROGRESS", progress: 35 }), {
        status: 200,
        headers: { "Retry-After": "5" },
      });
    }) as typeof fetch;

    const result = await getMeshyTask({
      apiKey: "test-key",
      taskId: acceptedTask.id,
      fetchImpl,
    });
    expect(requestUrl).toBe(`${MESHY_API_BASE}/tasks/${acceptedTask.id}`);
    expect(result.task.progress).toBe(35);
  });

  test("surfaces provider HTTP errors without exposing request credentials", async () => {
    const fetchImpl = fakeFetch({ message: "Invalid API key", code: "unauthorized" }, 401);
    try {
      await createMeshyTextTask({
        apiKey: "test-key",
        prompt: "A silver wedding band with engraved details",
        fetchImpl,
      });
      throw new Error("Expected MeshyApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(MeshyApiError);
      expect((error as MeshyApiError).status).toBe(401);
      expect((error as Error).message).toBe("Invalid API key");
      expect((error as Error).message).not.toContain("test-key");
    }
  });
});
