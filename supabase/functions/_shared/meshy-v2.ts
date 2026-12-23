export const MESHY_API_BASE = "https://api.meshy.ai/openapi/v2";
export const MESHY_GEOMETRY_MODEL = "meshy-7.5";
export const MESHY_TEXTURE_MODEL = "meshy-7";
export const MESHY_MAX_PROMPT_LENGTH = 800;

export type MeshyTaskStatus =
  | "PENDING"
  | "IN_PROGRESS"
  | "SUCCEEDED"
  | "FAILED"
  | "CANCELED";

export interface MeshyTask {
  id: string;
  type: string;
  status: MeshyTaskStatus;
  progress: number;
  created_at?: number;
  started_at?: number | null;
  finished_at?: number | null;
  expires_at?: number | null;
  consumed_credits?: number;
  task_error?: { message?: string; code?: string } | null;
  input?: Record<string, unknown>;
  output?: {
    model_urls?: { glb?: string; [format: string]: string | undefined };
    [key: string]: unknown;
  } | null;
}

export interface MeshyRequestOptions {
  apiKey: string;
  fetchImpl?: typeof fetch;
}

export interface MeshyTextInput extends MeshyRequestOptions {
  prompt: string;
}

export interface MeshyImageInput extends MeshyRequestOptions {
  imageUrl: string;
}

export class MeshyApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "MeshyApiError";
    this.status = status;
    this.code = code;
  }
}

function requireApiKey(value: string): string {
  const key = value.trim();
  if (!key || key.length > 512 || /\s/.test(key)) {
    throw new Error("MESHY_API_KEY no está configurada correctamente.");
  }
  return key;
}

function validatePrompt(value: string): string {
  const prompt = value.trim();
  if (prompt.length < 10 || prompt.length > MESHY_MAX_PROMPT_LENGTH) {
    throw new Error("El prompt debe tener entre 10 y 800 caracteres para Meshy API v2.");
  }
  return prompt;
}

function validateImageUrl(value: string): string {
  const raw = value.trim();
  if (!raw || raw.length > 4000) throw new Error("La URL de imagen no es válida.");
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("La URL de imagen no es válida.");
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    throw new Error("Meshy requiere una URL HTTPS pública para la imagen.");
  }
  return parsed.toString();
}

async function readError(response: Response): Promise<MeshyApiError> {
  const payload = await response.json().catch(() => null) as Record<string, unknown> | null;
  const nested = payload && typeof payload.error === "object" && payload.error !== null
    ? payload.error as Record<string, unknown>
    : payload;
  const message = typeof nested?.message === "string"
    ? nested.message
    : typeof nested?.detail === "string"
    ? nested.detail
    : `Meshy respondió con HTTP ${response.status}.`;
  const code = typeof nested?.code === "string" ? nested.code : undefined;
  return new MeshyApiError(message.slice(0, 500), response.status, code);
}

function parseTask(payload: unknown): MeshyTask {
  if (!payload || typeof payload !== "object") {
    throw new MeshyApiError("Meshy devolvió una respuesta no válida.", 502);
  }
  const task = payload as Record<string, unknown>;
  const statuses: MeshyTaskStatus[] = ["PENDING", "IN_PROGRESS", "SUCCEEDED", "FAILED", "CANCELED"];
  if (
    typeof task.id !== "string" ||
    !task.id ||
    typeof task.type !== "string" ||
    typeof task.status !== "string" ||
    !statuses.includes(task.status as MeshyTaskStatus) ||
    typeof task.progress !== "number" ||
    !Number.isFinite(task.progress)
  ) {
    throw new MeshyApiError("Meshy devolvió datos de tarea incompletos.", 502);
  }
  return task as unknown as MeshyTask;
}

async function meshRequest(
  path: string,
  options: MeshyRequestOptions & { method: "GET" | "POST"; body?: Record<string, unknown> },
): Promise<{ task: MeshyTask; retryAfterSeconds: number | null }> {
  const apiKey = requireApiKey(options.apiKey);
  const fetchImpl = options.fetchImpl ?? fetch;
  const response = await fetchImpl(`${MESHY_API_BASE}${path}`, {
    method: options.method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) throw await readError(response);
  const task = parseTask(await response.json());
  const retryHeader = response.headers.get("Retry-After");
  const retryValue = retryHeader ? Number(retryHeader) : NaN;
  const retryAfterSeconds = Number.isFinite(retryValue) && retryValue >= 0
    ? Math.min(Math.ceil(retryValue), 300)
    : null;
  return { task, retryAfterSeconds };
}

export async function createMeshyTextTask(input: MeshyTextInput) {
  const prompt = validatePrompt(input.prompt);
  return await meshRequest("/text-to-3d", {
    apiKey: input.apiKey,
    fetchImpl: input.fetchImpl,
    method: "POST",
    body: {
      prompt,
      ai_model: MESHY_GEOMETRY_MODEL,
      should_texture: true,
      texture_model: MESHY_TEXTURE_MODEL,
      enable_pbr: true,
      target_formats: ["glb", "stl"],
    },
  });
}

export async function createMeshyImageTask(input: MeshyImageInput) {
  const image_url = validateImageUrl(input.imageUrl);
  return await meshRequest("/image-to-3d", {
    apiKey: input.apiKey,
    fetchImpl: input.fetchImpl,
    method: "POST",
    body: {
      image_url,
      ai_model: MESHY_GEOMETRY_MODEL,
      should_texture: true,
      texture_model: MESHY_TEXTURE_MODEL,
      enable_pbr: true,
      target_formats: ["glb", "stl"],
    },
  });
}

export async function getMeshyTask(input: MeshyRequestOptions & { taskId: string }) {
  const taskId = input.taskId.trim();
  if (!/^[a-zA-Z0-9-]{8,100}$/.test(taskId)) {
    throw new Error("El identificador de tarea Meshy no es válido.");
  }
  return await meshRequest(`/tasks/${encodeURIComponent(taskId)}`, {
    apiKey: input.apiKey,
    fetchImpl: input.fetchImpl,
    method: "GET",
  });
}
