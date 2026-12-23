import { expect, test } from "bun:test";
import { scaleAurumReflectionPosition } from "../src/lib/aurum/lighting";
import { getAurumReflectionRigProfile } from "../src/lib/aurum-reflection-engine";

const sourceNames = ["softbox", "strip", "front", "kicker", "edgeLeft", "edgeRight"] as const;
const rigNames = ["productSoft", "studioSoft", "studioHard", "ijewelReference", "ijewelEnvironmentReference", "jewelry", "luxury"];

test("studio reflectors preserve authored relative coordinates under one shared world scale", () => {
  for (const rigName of rigNames) {
    const rig = getAurumReflectionRigProfile(rigName);
    const worldUnitScale = 0.225;

    for (const sourceName of sourceNames) {
      const authored = rig[sourceName].position;
      const actual = scaleAurumReflectionPosition(authored, worldUnitScale);

      expect(actual[0]).toBeCloseTo(authored[0] * worldUnitScale, 8);
      expect(actual[1]).toBeCloseTo(authored[1] * worldUnitScale, 8);
      expect(actual[2]).toBeCloseTo(authored[2] * worldUnitScale, 8);

      const doubled = scaleAurumReflectionPosition(authored, worldUnitScale * 2);
      expect(doubled[0]).toBeCloseTo(actual[0] * 2, 8);
      expect(doubled[1]).toBeCloseTo(actual[1] * 2, 8);
      expect(doubled[2]).toBeCloseTo(actual[2] * 2, 8);
    }
  }
});

test("invalid studio scale cannot introduce non-finite reflector coordinates", () => {
  expect(scaleAurumReflectionPosition([3.8, 5.8, 4.8], Number.NaN)).toEqual([0, 0, 0]);
});
