export function parseDnsTxtRecords(answer: unknown): string[] {
  if (!answer || typeof answer !== "object" || !Array.isArray((answer as { Answer?: unknown }).Answer)) {
    throw new Error("La respuesta DNS no tiene un formato válido.");
  }

  return ((answer as { Answer: Array<{ type?: number; data?: string }> }).Answer ?? [])
    .filter((item) => item.type === 16 && typeof item.data === "string")
    .map((item) => (item.data ?? "").replace(/^"|"$/g, "").replaceAll('\\"', '"'));
}
