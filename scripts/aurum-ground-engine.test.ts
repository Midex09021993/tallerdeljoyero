import { expect, test } from "bun:test";
import * as THREE from "three";
import { createAurumGround } from "../src/lib/aurum/ground";

const createTestThree = () => ({
  ...THREE,
  TextureLoader: class {
    load() {
      return new THREE.Texture();
    }
  },
});

test("AURUM ground starts matte and respects scene-authored material values", () => {
  const three = createTestThree();
  const scene = new THREE.Scene();
  const ground = createAurumGround(three, scene);

  ground.updateFromPreset({
    ground: 0xf4f1e9,
    groundRoughness: 0.82,
    groundMetalness: 0.01,
    groundVisible: true,
    shadowIntensity: 0.2,
    groundReflection: false,
  });

  expect(ground.mesh.material.color.getHex()).toBe(0xf4f1e9);
  expect(ground.mesh.material.roughness).toBe(0.82);
  expect(ground.mesh.material.metalness).toBe(0.01);
  expect(ground.getReflectionDiagnostics().enabled).toBe(false);
  expect(ground.mesh.visible).toBe(true);
  expect(ground.mesh.material.opacity).toBe(1);
  expect(ground.mesh.material.transparent).toBe(false);
  ground.setSurfacePreset("matte");
  expect(ground.getReflectionDiagnostics().enabled).toBe(false);
  expect(ground.mesh.visible).toBe(true);
  expect(ground.mesh.material.opacity).toBe(1);
  expect(ground.mesh.material.transparent).toBe(false);
  expect(ground.mesh.material.roughness).toBe(1);
  ground.setSurfacePreset("obsidian");
  expect(ground.getReflectionDiagnostics().enabled).toBe(true);
  expect(ground.getReflectionDiagnostics().strength).toBe(0.24);
  expect(ground.mesh.material.color.getHex()).toBe(0x101216);
  expect(scene.children.some((child: any) => child.isReflector)).toBe(true);
  ground.setSurfacePreset("porcelain");
  expect(ground.mesh.material.map).not.toBeNull();
  expect(ground.mesh.material.roughnessMap).not.toBeNull();
  expect(ground.mesh.material.normalMap).not.toBeNull();
  expect(ground.getReflectionDiagnostics().enabled).toBe(true);
  expect(scene.children.some((child: any) => child.isReflector)).toBe(true);
  expect(ground.getReflectionDiagnostics().strength).toBe(0.28);
  expect(ground.mesh.material.color.getHex()).toBe(0xfffdf7);
  expect(scene.children.some((child: any) => child.isReflector)).toBe(true);
  ground.setSurfacePreset("satin");
  expect(ground.mesh.material.map).toBeNull();
  expect(ground.mesh.material.roughness).toBe(0.42);
  expect(ground.getReflectionDiagnostics().enabled).toBe(true);
  expect(ground.getReflectionDiagnostics().strength).toBe(0.22);
  expect(scene.children.some((child: any) => child.isReflector)).toBe(true);
  ground.setSurfacePreset("matte");
  expect(ground.getReflectionDiagnostics().enabled).toBe(false);
  expect(scene.children.some((child: any) => child.isReflector)).toBe(false);
  ground.setSurfacePreset("mirror");
  expect(ground.getReflectionDiagnostics().enabled).toBe(true);
  expect(ground.getReflectionDiagnostics().strength).toBe(0.5);
  expect(scene.children.some((child: any) => child.isReflector)).toBe(true);
  ground.dispose();
});

test("AURUM planar reflection follows the scene preset and can be explicitly disabled", () => {
  const three = createTestThree();
  const scene = new THREE.Scene();
  const ground = createAurumGround(three, scene);

  ground.updateFromPreset({
    ground: 0xae3737,
    groundRoughness: 0,
    groundMetalness: 0.4,
    groundVisible: true,
    shadowIntensity: 0.22,
    groundReflection: true,
  });
  ground.setSurfacePreset("obsidian");

  expect(ground.getReflectionDiagnostics()).toEqual({
    enabled: true,
    quality: "settled",
    resolution: 2048,
    strength: 0.24,
  });
  const reflector = scene.children.find((child: any) => child.isReflector) as any;
  expect(reflector).toBeDefined();
  expect(reflector.getRenderTarget().samples).toBe(4);
  expect(reflector.getRenderTarget().width).toBe(2048);

  ground.setReflectionQuality("interactive");
  expect(ground.getReflectionDiagnostics().resolution).toBe(1280);
  expect(reflector.getRenderTarget().width).toBe(1280);
  expect(reflector.getRenderTarget().samples).toBe(4);
  ground.setReflectionQuality("settled");
  expect(ground.getReflectionDiagnostics().resolution).toBe(2048);
  expect(reflector.getRenderTarget().width).toBe(2048);
  expect(reflector.getRenderTarget().samples).toBe(4);
  ground.setReflectionEnabled(false);
  expect(ground.getReflectionDiagnostics().enabled).toBe(false);
  expect(scene.children.some((child: any) => child.isReflector)).toBe(false);

  ground.setReflectionEnabled(true);
  expect(ground.getReflectionDiagnostics().enabled).toBe(true);
  ground.dispose();
});

test("AURUM ground visibility suspends the planar reflection without losing preset intent", () => {
  const three = createTestThree();
  const scene = new THREE.Scene();
  const ground = createAurumGround(three, scene);

  ground.updateFromPreset({
    ground: 0x516d8e,
    groundRoughness: 0,
    groundMetalness: 0.52,
    groundVisible: true,
    shadowIntensity: 0.22,
    groundReflection: true,
  });
  ground.setSurfacePreset("obsidian");
  ground.setVisible(false);
  expect(ground.getReflectionDiagnostics().enabled).toBe(false);
  ground.setVisible(true);
  expect(ground.getReflectionDiagnostics().enabled).toBe(true);
  ground.dispose();
});
