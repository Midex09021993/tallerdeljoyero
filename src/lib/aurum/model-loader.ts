// @ts-nocheck -- AURUM Render engine: strict-mode typing pending; runtime behaviour unchanged.
import * as THREE from "three";
import { inspectAurumMesh } from "./mesh-preflight";
import { getAurumModelParts } from "./model-parts";
import { findAurumOverlapCandidates } from "./overlap-experiment";
import { applyAurumMetalUnionExperiment } from "./metal-union-experiment";
import { applyAurumFastVisualMerge } from "./fast-visual-merge";
import { applyAurumVoxelRemeshExperiment } from "./voxel-remesh-experiment";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { captureAurumGlbQualitySnapshot, evaluateAurumGlbQuality } from "./core/glb-quality-gate";

/**
 * Rhino3dmLoader may report worker failures as plain objects instead of Error
 * instances. Avoid the unhelpful "[object Object]" detail in the UI.
 */
function formatRhinoLoaderError(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    const candidates = [record.message, record.error, record.reason, record.code, record.statusText]
      .filter((value) => typeof value === "string" && value.trim());
    if (candidates.length) return candidates.join(" · ");
    try {
      return JSON.stringify(error, (_key, value) => {
        if (typeof value === "string" && value.length > 1000) return value.slice(0, 1000) + "…";
        return value;
      }).slice(0, 2000);
    } catch {
      return Object.prototype.toString.call(error);
    }
  }
  return String(error ?? "Error desconocido");
}

// Reuse one Draco decoder across GLB loads. Decoder assets are served locally
// from the versioned, Apache-2.0 Google Draco distribution in public/.
let aurumDracoLoaderPromise: Promise<any> | null = null;
async function getAurumDracoLoader() {
  if (!aurumDracoLoaderPromise) {
    aurumDracoLoaderPromise = import("three/examples/jsm/loaders/DRACOLoader.js")
      .then(({ DRACOLoader }) => {
        const loader = new DRACOLoader();
        loader.setDecoderPath("/draco/1.5.7/");
        loader.setWorkerLimit(2);
        return loader;
      })
      .catch((error) => {
        aurumDracoLoaderPromise = null;
        throw error;
      });
  }
  return aurumDracoLoaderPromise;
}


type AurumNormalMode = "authored" | "diagnostic" | "recompute-metal" | "crease-metal";

function getAurumNormalExperimentMode(): AurumNormalMode {
  try {
    const value = new URLSearchParams(window.location.search).get("aurumNormals");
    if (value === "authored" || value === "diagnostic" || value === "recompute-metal" || value === "crease-metal") return value;
  } catch {
    // URL diagnostics are optional; preserve the authored CAD normals by default.
  }
  // Preserve authored CAD normals by default. The crease-normal path remains
  // available as an explicit diagnostic experiment via ?aurumNormals=crease-metal;
  // forcing it on every metal mesh can introduce visible shading seams on polished
  // jewelry even when the source normals are already correct.
  return "authored";
}

function getAurumMeshFamily(x: any): "metal" | "gema" | "otro" {
  const layer = x?.userData?.aurumRhino ?? {};
  const text = [
    x?.name,
    layer?.capa,
    x?.userData?.attributes?.layerName,
    x?.userData?.attributes?.LayerName,
    ...(Array.isArray(x?.material) ? x.material : [x?.material]).map((m: any) => m?.name),
  ].map((v: any) => String(v ?? "").toLowerCase()).join(" ");
  if (layer?.categoria === "gema" || /(gem|gema|piedra|diamond|diamante|zafiro|sapphire|rubi|rubí|ruby|esmeralda|emerald|moissanita|citrino|amatista|topacio)/.test(text)) return "gema";
  if (layer?.categoria === "metal" || /(metal|oro|gold|plata|silver|platino|platinum|acero|steel)/.test(text)) return "metal";
  return "otro";
}

function isLikelyGem(x: any) {
  return getAurumMeshFamily(x) === "gema";
}

function inspectMeshNormals(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  if (!position || !normal || normal.count !== position.count) return { valid: false, suspiciousRatio: 1, vertices: position?.count ?? 0 };
  const accumulated = new Float32Array(position.count * 3);
  const index = geometry.getIndex();
  const addFace = (ia: number, ib: number, ic: number) => {
    const ax = position.getX(ia), ay = position.getY(ia), az = position.getZ(ia);
    const bx = position.getX(ib), by = position.getY(ib), bz = position.getZ(ib);
    const cx = position.getX(ic), cy = position.getY(ic), cz = position.getZ(ic);
    const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
    const nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
    if (!Number.isFinite(Math.hypot(nx, ny, nz)) || Math.hypot(nx, ny, nz) < 1e-12) return;
    for (const i of [ia, ib, ic]) { accumulated[i * 3]! += nx; accumulated[i * 3 + 1]! += ny; accumulated[i * 3 + 2]! += nz; }
  };
  if (index) for (let i = 0; i + 2 < index.count; i += 3) addFace(index.getX(i), index.getX(i + 1), index.getX(i + 2));
  else for (let i = 0; i + 2 < position.count; i += 3) addFace(i, i + 1, i + 2);
  let comparable = 0, suspicious = 0;
  for (let i = 0; i < position.count; i++) {
    const ax = accumulated[i * 3] ?? 0, ay = accumulated[i * 3 + 1] ?? 0, az = accumulated[i * 3 + 2] ?? 0, al = Math.hypot(ax, ay, az);
    const nx = normal.getX(i), ny = normal.getY(i), nz = normal.getZ(i), nl = Math.hypot(nx, ny, nz);
    if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz) || !Number.isFinite(nl) || nl < 1e-8) { suspicious++; comparable++; continue; }
    if (al < 1e-10) continue;
    const dot = (nx * ax + ny * ay + nz * az) / (nl * al); comparable++;
    if (!Number.isFinite(dot) || dot < 0.15) suspicious++;
  }
  return { valid: true, suspiciousRatio: comparable ? suspicious / comparable : 0, vertices: position.count };
}

function isRhinoObjectHiddenForExport(attributes: any): boolean {
  if (!attributes) return false;
  const mode = attributes.mode ?? attributes.Mode ?? attributes.objectMode ?? attributes.ObjectMode;
  const modeText = typeof mode === "string" ? mode.toLowerCase() : "";
  return attributes.visible === false || attributes.Visible === false || attributes.isVisible === false
    || mode === 1 || modeText === "hidden" || modeText === "hidden_object" || modeText === "hiddenobject";
}

export function enforceRhinoLayerVisibilityBeforeExport(object: THREE.Object3D) {
  const rootData = (object as any)?.userData ?? {};
  // Rhino3dmLoader versions and the GLB round-trip expose the same layer table
  // under different keys. Resolve all supported forms instead of silently
  // skipping visibility enforcement when one alias is absent.
  const layers = [
    rootData.layers,
    rootData.rhinoLayers,
    rootData.aurumRhinoSourceLayers,
  ].find((value:any) => Array.isArray(value) && value.length) ?? [];
  const byId = new Map<string, any>();
  const byName = new Map<string, any>();
  layers.forEach((layer:any,index:number) => {
    const id = layer?.id ?? layer?.Id;
    if (id != null) byId.set(String(id), layer);
    const name = String(layer?.name ?? layer?.Name ?? "").trim().toLowerCase();
    if (name) byName.set(name, layer);
  });

  const cache = new Map<number, boolean>();
  const directVisible = (layer:any) => {
    if (!layer) return true;
    const mode = layer.mode ?? layer.Mode ?? layer.visibilityMode ?? layer.VisibilityMode;
    const modeText = typeof mode === "string" ? mode.toLowerCase() : "";
    const hiddenFlag = layer.hidden ?? layer.isHidden ?? layer.Hidden ?? layer.IsHidden;
    const visibilityText = String(layer.visibility ?? layer.Visibility ?? "").trim().toLowerCase();
    return hiddenFlag !== true && hiddenFlag !== 1
      && layer.visible !== false && layer.visible !== 0
      && layer.Visible !== false && layer.Visible !== 0
      && layer.isVisible !== false && layer.isVisible !== 0
      && layer.visibility !== false && layer.visibility !== 0
      && visibilityText !== "hidden" && visibilityText !== "off"
      && mode !== 1 && modeText !== "hidden" && modeText !== "hidden_layer" && modeText !== "hiddenlayer";
  };
  const effectiveVisible = (index:number, trail = new Set<number>()): boolean => {
    if (index < 0 || index >= layers.length) return true;
    if (cache.has(index)) return cache.get(index)!;
    if (trail.has(index)) return true;
    const layer = layers[index];
    if (!directVisible(layer)) {
      cache.set(index,false);
      return false;
    }
    const parentId = layer?.parentLayerId ?? layer?.parentId ?? layer?.parentLayerID ?? layer?.ParentLayerId;
    if (parentId != null && String(parentId) && String(parentId) !== "00000000-0000-0000-0000-000000000000") {
      const parent = byId.get(String(parentId));
      if (parent) {
        const parentIndex = layers.indexOf(parent);
        if (parentIndex >= 0) {
          const nextTrail = new Set(trail);
          nextTrail.add(index);
          const visible = effectiveVisible(parentIndex,nextTrail);
          cache.set(index,visible);
          return visible;
        }
      }
    }
    cache.set(index,true);
    return true;
  };
  const firstValidIndex = (values:any[]) => {
    for (const value of values) {
      if (value === null || value === undefined || value === "") continue;
      const index = Number(value);
      if (Number.isInteger(index) && index >= 0 && index < layers.length) return index;
    }
    return -1;
  };
  const resolveLayer = (node:any) => {
    const data = node?.userData ?? {};
    const attrs = data.attributes ?? {};
    const instance = data.aurumRhinoInstanceReference ?? {};
    const instanceSource = data.aurumRhinoInstanceSource ?? {};
    const source = data.aurumRhinoSource ?? {};
    const rhino = data.aurumRhino ?? {};
    const index = firstValidIndex([
      instance.layerIndex,
      instanceSource.layerIndex,
      source.layerIndex,
      attrs.layerIndex, attrs.LayerIndex,
      data.layerIndex, data.LayerIndex,
      rhino.layerIndex,
    ]);
    const layerId = instance.layerId ?? instanceSource.layerId ?? source.layerId
      ?? attrs.layerId ?? attrs.LayerId ?? data.layerId ?? data.LayerId ?? rhino.rhinoLayerId;
    const layerName = String(instance.layerName ?? instanceSource.layerName ?? source.layerName
      ?? attrs.layerName ?? attrs.LayerName ?? data.layerName ?? data.LayerName ?? rhino.capa ?? "").trim().toLowerCase();
    let resolvedIndex = index;
    if (resolvedIndex < 0 && layerId != null) {
      const match = byId.get(String(layerId));
      if (match) resolvedIndex = layers.indexOf(match);
    }
    if (resolvedIndex < 0 && layerName) {
      const match = byName.get(layerName);
      if (match) resolvedIndex = layers.indexOf(match);
    }
    const layer = resolvedIndex >= 0 ? layers[resolvedIndex] : null;
    // Instanced Rhino geometry has two independent layer memberships:
    // the definition object's layer and the placed InstanceReference layer.
    // Both must be visible; the instance layer must never overwrite the
    // definition layer's visibility decision.
    const definitionIndex = firstValidIndex([
      instance.definitionLayerIndex,
      instanceSource.definitionLayerIndex,
      attrs.definitionLayerIndex,
      source.definitionLayerIndex,
    ]);
    const instanceLayerVisible = resolvedIndex >= 0 ? effectiveVisible(resolvedIndex) : true;
    const definitionLayerVisible = definitionIndex >= 0 ? effectiveVisible(definitionIndex) : true;
    return {
      index: resolvedIndex,
      id: layer?.id ?? layer?.Id ?? layerId ?? null,
      name: layer?.name ?? layer?.Name ?? (layerName || null),
      visible: instanceLayerVisible && definitionLayerVisible,
      instanceLayerVisible,
      definitionLayerIndex: definitionIndex,
      definitionLayerVisible,
    };
  };

  let hiddenByLayer = 0;
  let hiddenByObject = 0;
  let preservedHidden = 0;
  object.traverse((node:any) => {
    const data = node?.userData ?? {};
    const attrs = data.attributes ?? {};
    const instance = data.aurumRhinoInstanceReference ?? {};
    const instanceVisibility = instance.objectVisibility ?? {};
    const layer = resolveLayer(node);
    const objectVisible = !isRhinoObjectHiddenForExport(attrs)
      && !isRhinoObjectHiddenForExport(instanceVisibility);
    const layerVisible = layer.visible;
    const wasAlreadyHidden = node.visible === false;
    const visible = !wasAlreadyHidden && objectVisible && layerVisible;

    if (!objectVisible) hiddenByObject++;
    if (!layerVisible) hiddenByLayer++;
    if (wasAlreadyHidden) preservedHidden++;
    if (!visible) node.visible = false;

    node.userData = {
      ...data,
      aurumRhinoVisibility: {
        enforcedBeforeExport: true,
        layerIndex: layer.index,
        layerId: layer.id,
        layerName: layer.name,
        layerVisible,
        instanceLayerVisible: layer.instanceLayerVisible ?? layerVisible,
        definitionLayerIndex: layer.definitionLayerIndex ?? -1,
        definitionLayerVisible: layer.definitionLayerVisible ?? true,
        objectVisible,
        visible: node.visible !== false,
      },
    };
  });
  object.updateMatrixWorld(true);
  const audit = { layerCount: layers.length, hiddenByLayer, hiddenByObject, preservedHidden };
  (object as any).userData = { ...((object as any).userData ?? {}), aurumRhinoVisibilityAudit: audit };
  console.info("[AURUM][RHINO VISIBILITY]",audit);
}

export async function preprocessAurumModel(
  object: THREE.Object3D,
  onProgress?: (message: string, completed: number, total: number) => void,
  options: { largeModelMode?: boolean } = {},
) {
  const largeModelMode = options.largeModelMode === true;
  object.updateMatrixWorld(true);
  const experimentMode = getAurumNormalExperimentMode();
  let meshes = 0, triangles = 0, normalsBuilt = 0, normalsRecomputedForTest = 0, creasedNormalsForTest = 0;
  const normalsRepaired = 0, windingFacesFlipped = 0;
  let lineObjectsRemoved = 0, pointObjectsRemoved = 0, meshesWithoutNormals = 0, meshesWithSuspiciousNormals = 0, repeatedGeometryRefs = 0, meshesWithBoundaryEdges = 0, meshesWithNonManifoldEdges = 0, meshesWithDegenerateTriangles = 0;
  const geometryRefs = new Map<any, number>(), removeQueue: any[] = [];
  const queuedObjects: any[] = [];
  object.traverse((x: any) => queuedObjects.push(x));
  for (let objectIndex = 0; objectIndex < queuedObjects.length; objectIndex++) {
    // Yield between small batches so large CAD assemblies do not monopolize
    // the main thread for the entire preprocessing pass.
    if (objectIndex > 0 && objectIndex % 32 === 0) {
      onProgress?.(`Preparando geometría (${objectIndex}/${queuedObjects.length})`, objectIndex, queuedObjects.length);
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
    const x = queuedObjects[objectIndex];

    if (x !== object && (x.isLine || x.isLineSegments || x.isPoints)) { removeQueue.push(x); if (x.isPoints) pointObjectsRemoved++; else lineObjectsRemoved++; continue; }
    if (!x.isMesh || !x.geometry) continue;
    meshes++; let geometry = x.geometry as THREE.BufferGeometry; geometryRefs.set(geometry, (geometryRefs.get(geometry) ?? 0) + 1);
    const position = geometry.getAttribute("position"); if (!position || position.count < 3) continue;
    const index = geometry.getIndex(); triangles += index ? Math.floor(index.count / 3) : Math.floor(position.count / 3);
    // Full mesh preflight and per-vertex normal inspection are diagnostic tools,
    // not part of the production 3DM -> GLB path. On jewelry meshes with hundreds
    // of thousands of triangles they duplicate most of the CPU work of export.
    const diagnostic = experimentMode === "diagnostic";
    const preflight = diagnostic ? inspectAurumMesh(geometry) : null;
    if (preflight) {
      if (preflight.boundaryEdges > 0) meshesWithBoundaryEdges++;
      if (preflight.nonManifoldEdges > 0) meshesWithNonManifoldEdges++;
      if (preflight.degenerateTriangles > 0) meshesWithDegenerateTriangles++;
    }
    const normal = geometry.getAttribute("normal");
    const generated = !normal || normal.count !== position.count;
    const gem = isLikelyGem(x);
    const normalInspection = diagnostic && !generated ? inspectMeshNormals(geometry) : null;
    if (generated) {
      meshesWithoutNormals++;
      const family = getAurumMeshFamily(x);
      if (family === "metal") {
        // Rhino/mesh imports without authored normals can look faceted when plain
        // per-triangle vertex normals are generated. Repair only these metal meshes
        // with a crease-aware pass; keep gem facets and unknown parts untouched.
        if (largeModelMode) {
          // Large CAD imports avoid a geometry clone/crease expansion which can
          // multiply peak memory on hundreds-of-MB source files. Authored normals
          // remain untouched; only missing normals are generated in-place.
          geometry.computeVertexNormals();
          x.userData = { ...x.userData, aurumLargeModelNormalsFallback: "vertex-normals-in-place" };
        } else {
          geometry = geometry.clone();
          geometry = toCreasedNormals(geometry, 50 * Math.PI / 180);
          x.geometry = geometry;
          x.userData = { ...x.userData, aurumMetalNormalsGeneratedWithCreases: true };
          creasedNormalsForTest++;
        }
      } else {
        geometry.computeVertexNormals();
        if (gem) x.userData = { ...x.userData, aurumNeedsFacetNormals: true };
      }
      normalsBuilt++;
    } else if ((experimentMode === "crease-metal" || experimentMode === "recompute-metal") && getAurumMeshFamily(x) === "metal") {
      // Controlled repair experiment: touch only meshes positively identified as
      // metal, never gemstones or unknown/ornamental geometry. Clone first so
      // shared CAD geometries and other layer instances remain unchanged.
      geometry = geometry.clone();
      if (experimentMode === "crease-metal") {
        geometry = toCreasedNormals(geometry, 35 * Math.PI / 180);
        creasedNormalsForTest++;
      } else {
        geometry.computeVertexNormals();
        normalsRecomputedForTest++;
      }
      x.geometry = geometry;
      x.userData = { ...x.userData, aurumMetalNormalsExperimentApplied: experimentMode };
    } else if (normalInspection && normalInspection.suspiciousRatio >= 0.12) {
      meshesWithSuspiciousNormals++;
      x.userData = {
        ...x.userData,
        aurumNormalsSuspicious:true,
        aurumNormalRepairAvailable:true,
        aurumNormalRepairRatio:Number(normalInspection.suspiciousRatio.toFixed(3))
      };
    }
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    // Gemstone transmission already costs a full optical pass. Casting a shadow
    // from every facet duplicates that work in the shadow pass and adds little
    // visible information at jewelry scale. Keep metal/opaque parts as shadow
    // casters; gems still receive shadows for contact/readability.
    x.castShadow = !gem;
    x.receiveShadow = true;
    x.userData = { ...x.userData, aurumPreprocessed: true, aurumNormalsGenerated: generated, aurumMeshPreflight: preflight, aurumNormalExperiment: experimentMode, aurumNormalDiagnostics: normalInspection };
  }
  onProgress?.("Finalizando preparación de geometría", queuedObjects.length, queuedObjects.length);
  removeQueue.forEach((x: any) => x.parent?.remove(x)); geometryRefs.forEach((count) => { if (count > 1) repeatedGeometryRefs += count; }); object.updateMatrixWorld(true);
  object.userData = { ...object.userData, aurumPreprocess: { version: 9, experimentMode, meshes, triangles, normalsBuilt, normalsRepaired, normalsRecomputedForTest, creasedNormalsForTest, windingFacesFlipped, meshesWithoutNormals, meshesWithSuspiciousNormals, meshesWithBoundaryEdges, meshesWithNonManifoldEdges, meshesWithDegenerateTriangles, lineObjectsRemoved, pointObjectsRemoved, repeatedGeometryRefs, preserveAuthoredNormals: experimentMode === "authored" || experimentMode === "diagnostic", autoRepairNormals: false, metalNormalsExperimentOnly: experimentMode === "crease-metal" || experimentMode === "recompute-metal", creaseAngleDegrees: 60, facetNormalsRequiredForGems: true, renderReadyChecks: { constructionLinesRemoved: lineObjectsRemoved > 0, constructionPointsRemoved: pointObjectsRemoved > 0, normalsAvailable: meshesWithoutNormals === 0, geometryStatsAvailable: true } } };
  if (experimentMode === "diagnostic") {
    const suspiciousMeshes: any[] = [];
    object.traverse((x: any) => {
      if (!x.isMesh) return;
      const diagnostic = x.userData?.aurumNormalDiagnostics;
      if (diagnostic?.valid && Number(diagnostic.suspiciousRatio) >= 0.12) {
        suspiciousMeshes.push({
          mesh: String(x.name || x.uuid),
          family: getAurumMeshFamily(x),
          vertices: diagnostic.vertices,
          suspiciousNormalRatio: Number(Number(diagnostic.suspiciousRatio).toFixed(3)),
          triangles: x.geometry?.index ? Math.floor(x.geometry.index.count / 3) : Math.floor((x.geometry?.attributes?.position?.count ?? 0) / 3),
          material: Array.isArray(x.material) ? x.material.map((m: any) => m?.name || m?.type) : (x.material?.name || x.material?.type || null),
        });
      }
    });
    console.info("[AURUM][NORMALS AUDIT]", { ...object.userData["aurumPreprocess"], suspiciousMeshes });
  }
  // Explicit, opt-in geometry audit. Never changes meshes; use ?aurumOverlap=1 in the viewer.
  try {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("aurumOverlap") === "1") {
      const overlapCandidates = findAurumOverlapCandidates(object, {
        metalOnly: true,
        maxTrianglesPerMesh: 12000,
        maxTrianglePairTests: 1500000,
      });
      console.info("[AURUM][METAL OVERLAP AUDIT]", {
        totalCandidates: overlapCandidates.length,
        confirmedSurfaceIntersections: overlapCandidates.filter((item) => item.status === "surface-intersection").length,
        boundsOnly: overlapCandidates.filter((item) => item.status === "bounds-only").length,
        budgetExceeded: overlapCandidates.filter((item) => item.status === "budget-exceeded").length,
        candidates: overlapCandidates,
      });
    }
  } catch (error) {
    console.warn("[AURUM][METAL OVERLAP AUDIT] Diagnostic failed safely", error);
  }
  // Opt-in voxel remesh experiment. This is independent from the legacy Boolean/CSG test.
  // Original metal meshes are only hidden after a complete voxel surface is built.
  try {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("aurumWrap") === "1") {
      const voxelResult = applyAurumVoxelRemeshExperiment(object, 88);
      console.info("[AURUM][VOXEL REMESH EXPERIMENT]", voxelResult);
    }
  } catch (error) {
    console.warn("[AURUM][VOXEL REMESH EXPERIMENT] Failed safely; source meshes retained", error);
  }
  return object;
}

/**
 * Reads a 3MF OPC package and resolves Production Extension component paths.
 * ThreeMFLoader handles ordinary single-model packages, but does not resolve
 * external model-part references emitted by slicers such as Creality Print.
 */
async function parseAurum3mfPackage(buffer: ArrayBuffer): Promise<THREE.Group> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder("utf-8");
  const encoder = new TextEncoder();
  const findEndRecord = () => {
    const min = Math.max(0, bytes.length - 22 - 0xffff);
    for (let offset = bytes.length - 22; offset >= min; offset--) {
      if (view.getUint32(offset, true) === 0x06054b50) return offset;
    }
    throw new Error("El archivo 3MF no contiene un directorio ZIP válido.");
  };
  const end = findEndRecord();
  const entryCount = view.getUint16(end + 10, true);
  let cursor = view.getUint32(end + 16, true);
  const entries = new Map<string, { method: number; compressedSize: number; size: number; localOffset: number }>();
  for (let index = 0; index < entryCount; index++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("Directorio ZIP 3MF dañado.");
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const size = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength)).replace(/\\/g, "/").replace(/^\/+/, "");
    entries.set(name, { method, compressedSize, size, localOffset });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  const readEntry = async (requestedPath: string): Promise<Uint8Array> => {
    const name = requestedPath.replace(/\\/g, "/").replace(/^\/+/, "");
    const entry = entries.get(name);
    if (!entry) throw new Error("El paquete 3MF referencia un componente que no existe: " + name);
    const offset = entry.localOffset;
    if (view.getUint32(offset, true) !== 0x04034b50) throw new Error("Entrada ZIP 3MF inválida: " + name);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const start = offset + 30 + nameLength + extraLength;
    const compressed = bytes.slice(start, start + entry.compressedSize);
    if (entry.method === 0) return compressed;
    if (entry.method !== 8 || typeof DecompressionStream === "undefined") {
      throw new Error("El navegador no puede descomprimir el método ZIP usado por este 3MF.");
    }
    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    const result = new Uint8Array(await new Response(stream).arrayBuffer());
    if (result.byteLength !== entry.size) throw new Error("La geometría 3MF está incompleta: " + name);
    return result;
  };
  const normalizePath = (base: string, target: string) => {
    const parts = (target.startsWith("/") ? target.slice(1) : base.slice(0, base.lastIndexOf("/") + 1) + target).split("/");
    const resolved: string[] = [];
    for (const part of parts) {
      if (!part || part === ".") continue;
      if (part === "..") resolved.pop();
      else resolved.push(part);
    }
    return resolved.join("/");
  };
  const parseXml = async (path: string) => {
    const xml = decoder.decode(await readEntry(path));
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.querySelector("parsererror")) throw new Error("No se pudo interpretar el XML 3MF: " + path);
    return doc;
  };
  const localElements = (parent: Element, localName: string) =>
    Array.from(parent.getElementsByTagNameNS("*", localName));
  const direct = (parent: Element, localName: string) =>
    Array.from(parent.children).find((child) => child.localName === localName) ?? null;
  const rootDoc = await parseXml("3D/3dmodel.model");
  const rootModel = rootDoc.documentElement;
  const unit = rootModel.getAttribute("unit") || "millimeter";
  const unitScale: Record<string, number> = { micron: 0.001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 };
  const scale = unitScale[unit] ?? 1;
  const docs = new Map<string, Document>([["3D/3dmodel.model", rootDoc]]);
  const resourceCache = new Map<string, THREE.Group>();
  const resolveResource = async (modelPath: string, objectId: string, stack: Set<string>): Promise<THREE.Group> => {
    const cacheKey = modelPath + "#" + objectId;
    if (stack.has(cacheKey)) throw new Error("El 3MF contiene una referencia circular de componentes.");
    const cached = resourceCache.get(cacheKey);
    if (cached) return cached.clone(true);
    let doc = docs.get(modelPath);
    if (!doc) {
      doc = await parseXml(modelPath);
      docs.set(modelPath, doc);
    }
    const objects = localElements(doc.documentElement, "object");
    const object = objects.find((candidate) => candidate.getAttribute("id") === objectId);
    if (!object) throw new Error("No se encontró el objeto 3MF " + objectId + " en " + modelPath);
    const nextStack = new Set(stack);
    nextStack.add(cacheKey);
    const group = new THREE.Group();
    group.name = object.getAttribute("name") || "3MF object " + objectId;
    const meshElement = direct(object, "mesh");
    if (meshElement) {
      const verticesElement = direct(meshElement, "vertices");
      const trianglesElement = direct(meshElement, "triangles");
      const vertices = verticesElement ? Array.from(verticesElement.children) : [];
      const positions = new Float32Array(vertices.length * 3);
      vertices.forEach((vertex, index) => {
        positions[index * 3] = Number(vertex.getAttribute("x")) * scale;
        positions[index * 3 + 1] = Number(vertex.getAttribute("y")) * scale;
        positions[index * 3 + 2] = Number(vertex.getAttribute("z")) * scale;
      });
      const triangles = trianglesElement ? Array.from(trianglesElement.children) : [];
      const indices = new Uint32Array(triangles.length * 3);
      triangles.forEach((triangle, index) => {
        indices[index * 3] = Number(triangle.getAttribute("v1"));
        indices[index * 3 + 1] = Number(triangle.getAttribute("v2"));
        indices[index * 3 + 2] = Number(triangle.getAttribute("v3"));
      });
      if (positions.length && indices.length) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        geometry.setIndex(new THREE.BufferAttribute(indices, 1));
        geometry.computeVertexNormals();
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
        const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0xc8a64a, metalness: 0.35, roughness: 0.38 }));
        mesh.name = group.name;
        mesh.userData.aurumSourceFormat = "3mf";
        group.add(mesh);
      }
    }
    const components = direct(object, "components");
    if (components) {
      for (const component of Array.from(components.children)) {
        const childId = component.getAttribute("objectid");
        if (!childId) continue;
        const externalPath = component.getAttributeNS("http://schemas.microsoft.com/3dmanufacturing/production/2015/06", "path")
          || component.getAttribute("p:path");
        const childPath = externalPath ? normalizePath(modelPath, externalPath) : modelPath;
        const child = await resolveResource(childPath, childId, nextStack);
        const transformText = component.getAttribute("transform");
        if (transformText) {
          const values = transformText.trim().split(/\s+/).map(Number);
          if (values.length === 12 && values.every(Number.isFinite)) {
            const matrix = new THREE.Matrix4().set(
              values[0], values[3], values[6], values[9] * scale,
              values[1], values[4], values[7], values[10] * scale,
              values[2], values[5], values[8], values[11] * scale,
              0, 0, 0, 1,
            );
            child.applyMatrix4(matrix);
          }
        }
        group.add(child);
      }
    }
    resourceCache.set(cacheKey, group.clone(true));
    return group;
  };
  const result = new THREE.Group();
  result.name = "AURUM 3MF Import";
  const build = direct(rootModel, "build");
  const items = build ? Array.from(build.children).filter((item) => item.localName === "item") : [];
  if (!items.length) throw new Error("El paquete 3MF no contiene elementos de construcción.");
  for (const item of items) {
    const objectId = item.getAttribute("objectid");
    if (!objectId) continue;
    const model = await resolveResource("3D/3dmodel.model", objectId, new Set());
    const transformText = item.getAttribute("transform");
    if (transformText) {
      const values = transformText.trim().split(/\s+/).map(Number);
      if (values.length === 12 && values.every(Number.isFinite)) {
        model.applyMatrix4(new THREE.Matrix4().set(
          values[0], values[3], values[6], values[9] * scale,
          values[1], values[4], values[7], values[10] * scale,
          values[2], values[5], values[8], values[11] * scale,
          0, 0, 0, 1,
        ));
      }
    }
    result.add(model);
  }
  result.userData = { aurumSourceFormat: "3mf", aurum3mfUnit: unit, aurum3mfScale: scale };
  result.traverse((node) => {
    if (node.isMesh) node.userData = { ...(node.userData ?? {}), aurumSourceFormat: "3mf" };
  });
  return result;
}

export async function parseAurumInput(file: File, ext: string, fallbackMaterial: THREE.Material, onProgress?: (message: string) => void) {
  const loadAuditEnabled = typeof window !== "undefined"
    && new URLSearchParams(window.location.search).get("aurumLoadAudit") === "1";
  const auditStarted = performance.now();
  let auditPrevious = auditStarted;
  const auditStep = (stage:string, details:Record<string, unknown> = {}) => {
    if (!loadAuditEnabled) return;
    const now = performance.now();
    console.info("[AURUM][3DM AUDIT]", {
      file: file.name,
      stage,
      stageMs: Number((now - auditPrevious).toFixed(1)),
      totalMs: Number((now - auditStarted).toFixed(1)),
      ...details,
    });
    auditPrevious = now;
  };
  const large3dmMode = ext === "3dm" && file.size >= 300 * 1024 * 1024;
  onProgress?.(large3dmMode
    ? `Archivo Rhino grande (${(file.size / (1024 * 1024)).toFixed(0)} MiB). Preparando lectura de bajo consumo...`
    : "Leyendo archivo de origen");
  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch (error) {
    throw new Error(
      `No se pudo leer ${file.name} (${(file.size / (1024 * 1024)).toFixed(0)} MiB). `
      + "El navegador pudo quedarse sin memoria disponible. Cierra otras pestañas y vuelve a intentar."
    );
  }
  auditStep("file-arraybuffer-ready", { bytes: buffer.byteLength, format: ext, large3dmMode });
  if (ext === "3mf") {
    onProgress?.("Resolviendo piezas y geometría del paquete 3MF");
    return await parseAurum3mfPackage(buffer);
  }
  if (ext === "stl") {
    onProgress?.("Interpretando geometría STL");
    const { STLLoader } = await import("three/examples/jsm/loaders/STLLoader.js");
    const geometry = new STLLoader().parse(buffer);
    geometry.computeBoundingBox();
    const size = geometry.boundingBox?.getSize(new THREE.Vector3()) ?? new THREE.Vector3();
    const model = new THREE.Mesh(geometry, fallbackMaterial);
    // STL has no up-axis metadata. Correct only a clearly thin Y-axis model.
    const yIsClearlyThin = size.y > 0 && size.y < size.x * 0.65 && size.y < size.z * 0.65;
    if (yIsClearlyThin) {
      // This STL's thin axis is Y, so the ring lies in the source XZ plane.
      // Map source +Z to viewer +Y: a positive X quarter-turn maps +Z to -Y
      // and places the head below the shank. The negative quarter-turn keeps
      // the source's positive-Z setting above the band.
      model.rotation.set(-Math.PI / 2, 0, 0);
      model.userData["aurumStlOrientation"] = "heuristic-upright-setting-up";
    } else {
      model.userData["aurumStlOrientation"] = "unchanged";
    }
    model.userData["aurumSourceFormat"] = "stl";
    model.userData["aurumRhino"] = { categoria: "otro", capa: "STL sin capas", layerKey: "stl-unclassified" };
    model.userData["aurumStlDimensions"] = { x: size.x, y: size.y, z: size.z };
    return model;
  }
  if (ext === "obj") { onProgress?.("Interpretando geometría OBJ"); const { OBJLoader } = await import("three/examples/jsm/loaders/OBJLoader.js"); return new OBJLoader().parse(new TextDecoder().decode(buffer)); }
  if (ext === "fbx") { onProgress?.("Interpretando geometría FBX"); const { FBXLoader } = await import("three/examples/jsm/loaders/FBXLoader.js"); return new FBXLoader().parse(buffer, ""); }
  if (ext === "glb") {
    onProgress?.("Interpretando archivo GLB");
    const [{ GLTFLoader }, dracoLoader] = await Promise.all([
      import("three/examples/jsm/loaders/GLTFLoader.js"),
      getAurumDracoLoader(),
    ]);
    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);
    return (await loader.parseAsync(buffer, "")).scene;
  }
  if (ext === "3dm") {
    onProgress?.("Interpretando archivo Rhino 3DM");
    const { Rhino3dmLoader } = await import("three/examples/jsm/loaders/3DMLoader.js");
    auditStep("rhino-loader-module-ready");
    const loader:any = new Rhino3dmLoader();
    loader.setLibraryPath("https://cdn.jsdelivr.net/npm/rhino3dm@8.32.2/");
    // Rhino3dmLoader expands block instances by cloning definition meshes, but
    // its stock implementation drops the InstanceReference's own attributes.
    // That makes a stone placed on layer 6 inherit its definition mesh's layer 5.
    // Patch the conversion boundary: match each generated instance group to its
    // source InstanceReference transform and carry the reference layer onto the
    // cloned meshes before the GLB metadata snapshot is taken.
    // Break down Rhino's main-thread geometry conversion by source object.
    // The upstream loader parses BufferGeometry JSON synchronously inside _createObject.
    const createObject = loader._createObject.bind(loader);
    let objectBuildCalls = 0;
    let objectBuildMs = 0;
    loader._createObject = (data:any, material:any) => {
      const started = performance.now();
      const result = createObject(data, material);
      // Preserve Rhino's source geometry class: THREE.Mesh is also used to
      // represent tessellated Breps/Surfaces, so it cannot identify Rhino Mesh.
      const sourceGeometryType = String(data?.objectType ?? "").trim();
      if (sourceGeometryType) {
        result.traverse((child: any) => {
          if (!child?.isMesh) return;
          child.userData = {
            ...(child.userData ?? {}),
            aurumRhinoGeometryType: sourceGeometryType,
          };
        });
      }
      const elapsed = performance.now() - started;
      objectBuildCalls++;
      objectBuildMs += elapsed;
      if (loadAuditEnabled && elapsed >= 25) {
        const geometry = data?.geometry;
        const attributes = geometry?.data?.attributes ?? geometry?.attributes ?? {};
        const geometrySummary = Object.fromEntries(
          Object.entries(attributes).map(([key,value]:[string,any]) => [
            key,
            { itemSize: value?.itemSize ?? null, count: Array.isArray(value?.array) ? value.array.length : null, componentType: value?.type ?? null },
          ])
        );
        console.info("[AURUM][3DM AUDIT]", {
          file: file.name,
          stage: "rhino-create-object",
          objectType: data?.objectType ?? null,
          objectName: data?.attributes?.name ?? null,
          stageMs: Number(elapsed.toFixed(1)),
          cumulativeObjectMs: Number(objectBuildMs.toFixed(1)),
          geometryAttributes: geometrySummary,
        });
      }
      return result;
    };
    const createGeometry = loader._createGeometry.bind(loader);
    let geometryBuildCalls = 0;
    let geometryBuildMs = 0;
    loader._createGeometry = (data:any) => {
      const geometryStarted = performance.now();
      const root:THREE.Object3D = createGeometry(data);
      const geometryElapsed = performance.now() - geometryStarted;
      geometryBuildCalls++;
      geometryBuildMs += geometryElapsed;
      if (loadAuditEnabled) {
        let meshCount = 0, triangles = 0, vertices = 0;
        root.traverse((child:any) => {
          if (!child.isMesh || !child.geometry) return;
          meshCount++;
          const position = child.geometry.getAttribute("position");
          const index = child.geometry.getIndex();
          vertices += position?.count ?? 0;
          triangles += index ? Math.floor(index.count / 3) : Math.floor((position?.count ?? 0) / 3);
        });
        console.info("[AURUM][3DM AUDIT]", {
          file: file.name,
          stage: "rhino-create-geometry",
          call: geometryBuildCalls,
          stageMs: Number(geometryElapsed.toFixed(1)),
          cumulativeGeometryMs: Number(geometryBuildMs.toFixed(1)),
          objectsInPayload: Array.isArray(data?.objects) ? data.objects.length : null,
          meshes: meshCount,
          vertices,
          triangles,
        });
      }
      const references = (Array.isArray(data?.objects) ? data.objects : []).filter((item:any) =>
        item?.objectType === "InstanceReference" && item?.geometry?.xform?.array
      );
      const instanceGroups = root.children.filter((child:any) =>
        !child.isMesh && !child.isLine && !child.isPoints && child.children?.length
      );
      const used = new Set<THREE.Object3D>();
      let patchedReferences = 0;
      const closeMatrix = (a:THREE.Matrix4,b:THREE.Matrix4) => {
        const ae=a.elements,be=b.elements;
        for(let index=0;index<16;index++){
          const av=ae[index],bv=be[index];
          const tolerance=index>=12&&index<=14
            ? 1e-3 + Math.max(Math.abs(av),Math.abs(bv))*1e-7
            : 1e-4 + Math.max(Math.abs(av),Math.abs(bv))*1e-5;
          if(Math.abs(av-bv)>tolerance)return false;
        }
        return true;
      };
      for (const reference of references) {
        const values = reference.geometry.xform.array;
        if (!Array.isArray(values) && !ArrayBuffer.isView(values)) continue;
        if ((values as ArrayLike<number>).length !== 16) continue;
        const expected = new THREE.Matrix4();
        expected.set(...Array.from(values as ArrayLike<number>).map(Number) as [number,number,number,number,number,number,number,number,number,number,number,number,number,number,number,number]);
        let group:THREE.Object3D | undefined;
        for (const candidate of instanceGroups) {
          if (used.has(candidate)) continue;
          candidate.updateMatrix();
          if (closeMatrix(candidate.matrix,expected)) { group = candidate; break; }
        }
        if (!group) continue;
        used.add(group);
        const attrs = reference.attributes ?? {};
        const rawIndex = attrs.layerIndex ?? attrs.LayerIndex;
        const layerIndex = rawIndex !== null && rawIndex !== undefined && rawIndex !== "" && Number.isInteger(Number(rawIndex)) && Number(rawIndex) >= 0
          ? Number(rawIndex) : null;
        const sourceLayers = Array.isArray(root.userData?.["layers"]) ? root.userData["layers"] as any[] : [];
        const sourceLayer = layerIndex !== null ? sourceLayers[layerIndex] : null;
        const referenceIdentity = {
          objectId: attrs.id ?? attrs.Id ?? null,
          objectName: attrs.name ?? attrs.Name ?? null,
          layerIndex,
          layerId: sourceLayer?.id ?? sourceLayer?.Id ?? null,
          layerName: sourceLayer?.name ?? sourceLayer?.Name ?? null,
          layerColor: sourceLayer?.color ?? sourceLayer?.Color ?? null,
          // Preserve the instance's own visibility state; the block definition's
          // mesh attributes are not authoritative for an individual placement.
          objectVisibility: {
            visible: attrs.visible ?? attrs.Visible ?? attrs.isVisible ?? null,
            mode: attrs.mode ?? attrs.Mode ?? attrs.objectMode ?? attrs.ObjectMode ?? null,
          },
          materialSource: attrs.materialSource ?? null,
        };
        group.userData = { ...group.userData, aurumRhinoInstanceReference: referenceIdentity };
        group.traverse((child:any) => {
          if (!child.isMesh) return;
          const definitionAttributes = child.userData?.attributes ?? {};
          child.userData = {
            ...child.userData,
            aurumRhinoInstanceSource: {
              ...referenceIdentity,
              definitionObjectId: definitionAttributes.id ?? definitionAttributes.Id ?? null,
              definitionObjectName: definitionAttributes.name ?? definitionAttributes.Name ?? child.name ?? null,
              definitionLayerIndex: definitionAttributes.layerIndex ?? definitionAttributes.LayerIndex ?? null,
            },
            attributes: layerIndex === null ? definitionAttributes : {
              ...definitionAttributes,
              definitionLayerIndex: definitionAttributes.layerIndex ?? definitionAttributes.LayerIndex ?? null,
              layerIndex,
              instanceReferenceId: attrs.id ?? attrs.Id ?? null,
              instanceReferenceName: attrs.name ?? attrs.Name ?? null,
            },
          };
        });
        patchedReferences++;
      }
      root.userData = {
        ...root.userData,
        aurumInstanceLayerHydration: {
          detectedReferences: references.length,
          generatedInstanceGroups: instanceGroups.length,
          patchedReferences,
          unmatchedReferences: references.length - patchedReferences,
        },
      };
      return root;
    };
    // One 3DM is normally decoded by one worker. A small adaptive pool avoids
    // unnecessarily serializing heavy WASM work on capable desktops while
    // preventing mobile/low-core devices from spawning excessive workers.
    const cores = typeof navigator !== "undefined" ? Number(navigator.hardwareConcurrency || 2) : 2;
    // Heavy 3DM files can cause concurrent WASM workers to amplify peak memory.
    // Use one worker for large source files, two for medium files, and the
    // existing adaptive pool only for smaller models.
    const workerLimit = large3dmMode
      ? 1
      : file.size >= 100 * 1024 * 1024
        ? 2
        : Math.max(1, Math.min(4, Math.floor(cores / 2) || 1));
    loader.setWorkerLimit(workerLimit);
    auditStep("rhino-parse-start", { workerLimit, hardwareConcurrency: cores, large3dmMode, fileBytes: file.size });
    return await new Promise<any>((resolve, reject) => loader.parse(buffer, (model:any) => {
      auditStep("rhino-parse-complete", {
        geometryBuildCalls,
        geometryBuildMs: Number(geometryBuildMs.toFixed(1)),
        objectBuildCalls,
        objectBuildMs: Number(objectBuildMs.toFixed(1)),
        workerLimit,
      });
      // Apply Rhino layer/object visibility on the direct 3DM load path.
      // This runs immediately after Rhino3dmLoader has built the Object3D,
      // before AurumRender or PublicCatalogViewer preprocess or display it.
      enforceRhinoLayerVisibilityBeforeExport(model);
      const visibilityAudit = model.userData?.aurumRhinoVisibilityAudit ?? {};
      auditStep("rhino-visibility-enforced", visibilityAudit);
      // Rhino parsing has finished; release the full source ArrayBuffer reference
      // before preprocessing allocates additional geometry-related buffers.
      buffer = new ArrayBuffer(0);
      resolve(model);
    }, (error:any) => {
      const message = formatRhinoLoaderError(error);
      auditStep("rhino-parse-error", { message, fileBytes: file.size, large3dmMode });
      // Release the original file buffer on failed parse as well.
      buffer = new ArrayBuffer(0);
      reject(new Error(
        `No se pudo cargar e interpretar directamente el archivo Rhino 3DM (${(file.size / (1024 * 1024)).toFixed(0)} MiB). `
        + (large3dmMode
          ? "El navegador pudo quedarse sin memoria al interpretar el 3DM directamente, o Rhino3dmLoader encontró geometría no compatible. "
          : "Revisa que el archivo esté íntegro y que su geometría sea compatible con el lector Rhino3dm. ")
        + `Detalle: ${message}`
      ));
    }));
  }
  throw new Error("Formato no compatible.");
}

type AurumMaterialConsolidationAudit = {
  metalMeshes: number;
  distinctLayerKeys: number;
  materialInstancesBefore: number;
  materialInstancesAfter: number;
  consolidatedMaterialReferences: number;
  skippedWithoutLayerIdentity: number;
};

/**
 * Share only visually identical material instances within the same Rhino metal
 * layer. Geometry, transforms, source materials and every non-metal mesh remain
 * untouched. The material JSON fingerprint retains all serialized render
 * properties; only the per-instance UUID is excluded.
 */
export function consolidateAurumMetalMaterialsByLayer(root: THREE.Object3D): AurumMaterialConsolidationAudit {
  // A Rhino layer is organizational metadata, not an optical property.
  // Share references across layers only when the complete serialized material
  // definition is identical; render properties and textures remain in the key.
  const groups = new Map<string, THREE.Material>();
  const layerKeys = new Set<string>();
  const audit: AurumMaterialConsolidationAudit = {
    metalMeshes: 0,
    distinctLayerKeys: 0,
    materialInstancesBefore: 0,
    materialInstancesAfter: 0,
    consolidatedMaterialReferences: 0,
    skippedWithoutLayerIdentity: 0,
  };
  const fingerprint = (material: THREE.Material): string => {
    const serialized = material.toJSON() as Record<string, any>;
    const normalized = { ...serialized };
    delete normalized.uuid;
    return JSON.stringify(normalized);
  };

  root.traverse((node: any) => {
    if (!node?.isMesh || !node.material) return;
    const meta = node.userData?.aurumRhino ?? {};
    if (meta.categoria !== "metal") return;
    audit.metalMeshes++;
    const layerKey = String(meta.layerKey ?? "").trim();
    if (layerKey) layerKeys.add(layerKey);

    const materials = Array.isArray(node.material) ? node.material : [node.material];
    const consolidated = materials.map((material: THREE.Material) => {
      if (!material?.isMaterial) return material;
      audit.materialInstancesBefore++;
      const key = fingerprint(material);
      const existing = groups.get(key);
      if (existing) {
        if (existing !== material) audit.consolidatedMaterialReferences++;
        return existing;
      }
      groups.set(key, material);
      return material;
    });
    node.material = Array.isArray(node.material) ? consolidated : consolidated[0];
  });

  audit.distinctLayerKeys = layerKeys.size;
  audit.materialInstancesAfter = groups.size;
  return audit;
}

/**
 * Adds export provenance to gem meshes without changing optical properties,
 * geometry, transforms, or visibility. GLTFExporter serializes this userData
 * as glTF extras so the exact source identities can be checked after reopening.
 */
export function tagAurumGemSourcesForGlb(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const sourceKeys = new Set<string>();
  let meshCount = 0;
  root.traverse((node: any) => {
    if (!node?.isMesh || !node.geometry || getAurumMeshFamily(node) !== "gema") return;
    let ancestor = node.parent;
    while (ancestor) {
      if (!ancestor.visible) return;
      ancestor = ancestor.parent;
    }
    if (!node.visible) return;
    const source = node.userData?.aurumRhinoSource ?? {};
    const instance = node.userData?.aurumRhinoInstanceSource ?? {};
    const attrs = node.userData?.attributes ?? {};
    const objectId = instance.definitionObjectId ?? source.objectId ?? attrs.id ?? attrs.Id ?? null;
    const instanceId = instance.objectId ?? attrs.instanceReferenceId ?? null;
    const layerId = instance.layerId ?? source.layerId ?? attrs.layerId ?? attrs.LayerId ?? null;
    const sourceKey = [String(objectId ?? node.uuid), String(instanceId ?? ""), String(layerId ?? ""), String(node.uuid)].join("::");
    const materialNames = (Array.isArray(node.material) ? node.material : [node.material])
      .filter(Boolean).map((material: any) => String(material.name ?? "")).filter(Boolean);
    node.userData = {
      ...(node.userData ?? {}),
      aurumGlbGemSource: {
        sourceKey,
        sourceObjectId: objectId == null ? null : String(objectId),
        instanceReferenceId: instanceId == null ? null : String(instanceId),
        layerId: layerId == null ? null : String(layerId),
        layerName: String(instance.layerName ?? source.layerName ?? node.userData?.aurumRhino?.capa ?? ""),
        objectName: String(node.name ?? source.objectName ?? ""),
        materialNames,
      },
    };
    sourceKeys.add(sourceKey);
    meshCount++;
  });
  const manifest = Object.freeze({ version: "1.0.0", meshCount, sourceKeys: Object.freeze([...sourceKeys].sort()) });
  root.userData = { ...(root.userData ?? {}), aurumGlbGemManifest: manifest };
  return manifest;
}

/**
 * Releases only resources created by the temporary GLTFLoader round-trip scene.
 * The source CAD scene and its shared materials/textures are never traversed here.
 */
function disposeAurumGlbValidationScene(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((node: any) => {
    if (node?.geometry?.isBufferGeometry) geometries.add(node.geometry);
    const nodeMaterials = Array.isArray(node?.material)
      ? node.material
      : node?.material ? [node.material] : [];
    for (const material of nodeMaterials) {
      if (!material?.isMaterial) continue;
      materials.add(material);
      for (const value of Object.values(material)) {
        if ((value as any)?.isTexture) textures.add(value as THREE.Texture);
      }
    }
  });

  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}

export async function convertAurumToGlb(
  object: THREE.Object3D,
  colorRhinoHex?: (color:any) => string | undefined,
  clasificarCapa?: (capa:string,colorCapa?:string) => "metal" | "gema" | "otro",
  onProgress?: (message: string, completed?: number, total?: number) => void,
  options: { metalUnion?: boolean; metalFastVisualMerge?: boolean } = {},
) {
  // Preserve the original Rhino layer table and each mesh's own source
  // attributes as explicit GLB extras. Do not rely on traversal order or on
  // reconstructed metadata after GLTFExporter/GLTFLoader round-tripping.
  const sourceLayers = Array.isArray((object as any)?.userData?.layers)
    ? (object as any).userData.layers
    : Array.isArray((object as any)?.userData?.rhinoLayers)
      ? (object as any).userData.rhinoLayers : [];
  (object as any).userData = {
    ...((object as any).userData ?? {}),
    aurumRhinoSourceLayers: sourceLayers.map((layer:any,index:number) => ({
      index,
      id: layer?.id ?? layer?.Id ?? null,
      name: layer?.name ?? layer?.Name ?? null,
      color: layer?.color ?? layer?.Color ?? null,
      parentLayerId: layer?.parentLayerId ?? layer?.parentId ?? layer?.ParentLayerId ?? null,
      visible: layer?.visible ?? layer?.Visible ?? layer?.isVisible ?? null,
      visibility: layer?.visibility ?? layer?.Visibility ?? null,
      hidden: layer?.hidden ?? layer?.isHidden ?? layer?.Hidden ?? layer?.IsHidden ?? null,
      mode: layer?.mode ?? layer?.Mode ?? layer?.visibilityMode ?? layer?.VisibilityMode ?? null,
    })),
  };
  object.traverse((x:any) => {
    if (!x?.isMesh) return;
    const attrs = x.userData?.attributes ?? {};
    const rawIndex = attrs.layerIndex ?? attrs.LayerIndex ?? x.userData?.layerIndex ?? x.userData?.LayerIndex;
    const index = rawIndex !== null && rawIndex !== undefined && rawIndex !== "" && Number.isInteger(Number(rawIndex)) && Number(rawIndex) >= 0
      ? Number(rawIndex) : null;
    const sourceLayer = index !== null ? sourceLayers[index] : null;
    x.userData = {
      ...(x.userData ?? {}),
      aurumRhinoSource: {
        layerIndex: index,
        layerId: sourceLayer?.id ?? sourceLayer?.Id ?? attrs.layerId ?? attrs.LayerId ?? x.userData?.layerId ?? x.userData?.LayerId ?? null,
        layerName: sourceLayer?.name ?? sourceLayer?.Name ?? attrs.layerName ?? attrs.LayerName ?? x.userData?.layerName ?? x.userData?.LayerName ?? null,
        layerColor: sourceLayer?.color ?? sourceLayer?.Color ?? attrs.layerColor ?? attrs.LayerColor ?? null,
        materialIndex: attrs.materialIndex ?? attrs.MaterialIndex ?? null,
        objectId: attrs.id ?? attrs.Id ?? null,
        objectName: x.name ?? null,
        objectType: x.userData?.aurumRhinoGeometryType ?? null,
        rawLayerIndex: rawIndex ?? null,
        rawLayerName: attrs.layerName ?? attrs.LayerName ?? null,
        rawLayerId: attrs.layerId ?? attrs.LayerId ?? null,
      },
    };
  });
  if (colorRhinoHex && clasificarCapa) {
    const parts = getAurumModelParts(object, colorRhinoHex, clasificarCapa);
    const byId = new Map<string, any>();
    parts.filter((part:any) => part.tipo === "malla").forEach((part:any) => byId.set(part.id, part));
    object.traverse((x:any) => {
      if (!x.isMesh) return;
      const part:any = byId.get(x.uuid);
      if (!part) return;
      x.userData = {
        ...(x.userData ?? {}),
        aurumRhino: {
          ...(x.userData?.aurumRhino ?? {}),
          capa: part.capa,
          colorCapa: part.colorCapa,
          categoria: part.categoria,
          layerIndex: part.layerIndex ?? -1,
          rhinoLayerId: part.layerId ?? x.userData?.aurumRhino?.rhinoLayerId ?? null,
          matrixSlot: part.matrixSlot,
          layerKey: part.layerKey,
        },
      };
    });
  }
  enforceRhinoLayerVisibilityBeforeExport(object);
  const gemSourceManifest = tagAurumGemSourcesForGlb(object);
  console.info("[AURUM][GLB GEM SOURCE MANIFEST]", gemSourceManifest);
  onProgress?.("Preparando geometría y normales");
  await preprocessAurumModel(object, onProgress);
  onProgress?.("Consolidando materiales");
  const materialConsolidation = consolidateAurumMetalMaterialsByLayer(object);
  console.info("[AURUM][METAL MATERIAL CONSOLIDATION]", materialConsolidation);

  // CSG is a visual mesh approximation, not a native Rhino BREP union.
  // The import-plugin enables it by default for 3DM; callers may explicitly
  // disable it with metalUnion:false. A successful CSG result receives the
  // isolated AURUM Visual Weld pass before GLB serialization.
  if (options.metalFastVisualMerge === true) {
    try {
      const mergeResult = applyAurumFastVisualMerge(object);
      console.info("[AURUM][FAST VISUAL MERGE]", mergeResult);
    } catch (error) {
      console.warn("[AURUM][FAST VISUAL MERGE] Failed safely; keeping source meshes", error);
    }
  } else if (options.metalUnion === true) {
    try {
      const unionResult = applyAurumMetalUnionExperiment(object, 16);
      console.info("[AURUM][METAL UNION][EXPLICIT EXPERIMENT]", unionResult);
    } catch (error) {
      console.warn("[AURUM][METAL UNION] Failed safely; keeping source meshes", error);
    }
  }
  onProgress?.("Generando archivo 3D interno");
  const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
  const sourceQuality = captureAurumGlbQualitySnapshot(object);
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(object, async (result: ArrayBuffer | { [key: string]: unknown }) => {
      if (!(result instanceof ArrayBuffer)) {
        reject(new Error("No se pudo generar el GLB interno."));
        return;
      }
      let validationScene: THREE.Object3D | null = null;
      try {
        onProgress?.("Verificando integridad del GLB reabierto");
        const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
        const loader = new GLTFLoader();
        // Validate the exact uncompressed binary produced by GLTFExporter. Draco
        // compression runs later, so encoder behaviour cannot mask export losses.
        const reopened = await loader.parseAsync(result.slice(0), "");
        validationScene = reopened.scene;
        const reopenedQuality = captureAurumGlbQualitySnapshot(validationScene);
        const report = evaluateAurumGlbQuality(sourceQuality, reopenedQuality);
        console.info("[AURUM][GLB QUALITY GATE]", report);
        if (report.status === "failed") {
          reject(new Error(
            "AURUM GLB QUALITY GATE rechazó la exportación: "
            + report.issues.filter((issue) => issue.severity === "error").map((issue) => issue.message).join(" ")
          ));
          return;
        }
        resolve(result);
      } catch (error) {
        reject(new Error(
          "AURUM GLB QUALITY GATE no pudo reabrir y validar el archivo; se rechaza el GLB por seguridad. "
          + (error instanceof Error ? error.message : String(error))
        ));
      } finally {
        if (validationScene) {
          try {
            disposeAurumGlbValidationScene(validationScene);
          } catch (error) {
            // Validation cleanup must not replace the export/quality-gate result.
            console.warn("[AURUM][GLB QUALITY GATE] Temporary scene cleanup failed", error);
          }
        }
      }
    }, (error: unknown) => reject(error), { binary: true, onlyVisible: true, trs: false });
  });
}
