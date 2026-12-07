import { expect, test } from "bun:test";
import { createAurumApi } from "../src/lib/aurum/api";

test("AURUM API forwards photographic floor selection to the ground controller", () => {
  const selected: string[] = [];
  const api = createAurumApi({
    superficie: (preset: string) => selected.push(preset),
  });

  expect(typeof api.superficie).toBe("function");
  api.superficie?.("matte");
  api.superficie?.("porcelain");
  api.superficie?.("satin");
  api.superficie?.("mirror");
  api.superficie?.("obsidian");
  expect(selected).toEqual(["matte", "porcelain", "satin", "mirror", "obsidian"]);
});
