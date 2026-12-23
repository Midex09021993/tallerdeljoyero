import { describe, expect, test } from "bun:test";
import { parseDnsTxtRecords } from "../src/lib/dns-txt";

describe("parseDnsTxtRecords", () => {
  test("extrae registros TXT y descarta otros tipos DNS", () => {
    expect(parseDnsTxtRecords({
      Answer: [
        { type: 1, data: "192.0.2.1" },
        { type: 16, data: '"aurum-token-123"' },
        { type: 28, data: "2001:db8::1" },
      ],
    })).toEqual(["aurum-token-123"]);
  });

  test("normaliza comillas escapadas dentro del valor TXT", () => {
    expect(parseDnsTxtRecords({
      Answer: [{ type: 16, data: '"token-\\"segmento\\"-final"' }],
    })).toEqual(['token-"segmento"-final']);
  });

  test("devuelve una lista vacía si no hay respuestas TXT", () => {
    expect(parseDnsTxtRecords({ Answer: [{ type: 1, data: "192.0.2.1" }] })).toEqual([]);
  });

  test("rechaza respuestas sin el arreglo Answer", () => {
    expect(() => parseDnsTxtRecords({ Status: 0 })).toThrow("La respuesta DNS no tiene un formato válido.");
  });
});
