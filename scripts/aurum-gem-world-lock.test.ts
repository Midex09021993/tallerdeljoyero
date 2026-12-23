import { expect, test } from "bun:test";
import * as THREE from "three";
import { createAurumGemEnvironment } from "../src/lib/aurum/gem-environment";

const createGemMesh = (yaw: number) => {
  const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
  const material: any = {
    userData: {
      aurumOpticalProfile: { familia: "Diamante" },
      aurumGemFamily: "Diamante",
      aurumIJEWELParameters: { diamondOrientedEnvMap: 1 },
      aurumGemBaseEnvIntensity: 1.14,
    },
    envMapRotation: {
      x: 0,
      y: 0,
      z: 0,
      set(x: number, y: number, z: number) {
        this.x = x;
        this.y = y;
        this.z = z;
      },
    },
  };

  return {
    isMesh: true,
    material,
    getWorldQuaternion(target: THREE.Quaternion) {
      return target.copy(quaternion);
    },
  };
};

test("gem HDR remains world-locked when an oriented ring rotates", () => {
  const environment = createAurumGemEnvironment(
    { fromEquirectangular: (texture: unknown) => texture },
    class {},
  );
  const texture = { uuid: "fixed-studio-gem-hdr" };
  const baseRotation = Math.PI / 3;
  const first = createGemMesh(0);
  const rotated = createGemMesh(Math.PI / 2);

  environment.applyToTargets([first, rotated], texture, {
    rotation: baseRotation,
    intensityScale: 1,
  });

  expect(first.material.envMapRotation.y).toBeCloseTo(baseRotation);
  expect(rotated.material.envMapRotation.y).toBeCloseTo(baseRotation);
  expect(first.material.userData.aurumGemEnvironmentRotation).toBeCloseTo(baseRotation);
  expect(rotated.material.userData.aurumGemEnvironmentRotation).toBeCloseTo(baseRotation);
  expect(first.material.envMap).toBe(texture);
  expect(rotated.material.envMap).toBe(texture);
});
