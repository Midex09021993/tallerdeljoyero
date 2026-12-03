import * as THREE from "three";

/**
 * Shared Mini AURUM Render diamond discovery.
 * This deliberately mirrors the exact name-first, geometry-second selection
 * used by MiniAurumRender so public previews cannot drift into another target
 * selection strategy.
 */
export function identifyMiniAurumDiamondMeshes(model: THREE.Object3D): THREE.Mesh[] {
  const diamondMeshes: THREE.Mesh[] = [];

  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !object.geometry?.getAttribute("position")) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    if (materials.length !== 1) return;
    const material = materials[0];
    const identity = `${object.name} ${material.name}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (!/(diamond|diamante|brilliant|brillante|gem|gema|piedra|stone)/.test(identity)) return;
    material.userData = { ...(material.userData ?? {}), aurumGemFamily: "diamante" };
    object.userData = {
      ...(object.userData ?? {}),
      aurumActiveGemId: "diamante_natural",
      aurumActiveGemFamily: "diamante",
      aurumMiniDiamondTarget: true,
    };
    diamondMeshes.push(object);
  });

  if (diamondMeshes.length > 0) return diamondMeshes;

  // CAD exports frequently use generic names. Match Mini's geometric fallback:
  // one compact, faceted stone in the upper central region, never the ring or prongs.
  const modelBounds = new THREE.Box3().setFromObject(model);
  const modelSize = modelBounds.getSize(new THREE.Vector3());
  const modelCenter = modelBounds.getCenter(new THREE.Vector3());
  const candidates: Array<{ mesh: THREE.Mesh; score: number }> = [];

  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !object.geometry?.getAttribute("position")) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    if (materials.length !== 1) return;
    object.updateWorldMatrix(true, false);
    const bounds = new THREE.Box3().setFromObject(object);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const heightRatio = size.y / Math.max(modelSize.y, 1e-6);
    const xOffset = Math.abs(center.x - modelCenter.x) / Math.max(modelSize.x, 1e-6);
    const zOffset = Math.abs(center.z - modelCenter.z) / Math.max(modelSize.z, 1e-6);
    const topRatio = (center.y - modelBounds.min.y) / Math.max(modelSize.y, 1e-6);
    const triangles = Math.floor(
      (object.geometry.getIndex()?.count ?? object.geometry.getAttribute("position").count) / 3,
    );
    const widthRatio = size.x / Math.max(modelSize.x, 1e-6);
    const depthRatio = size.z / Math.max(modelSize.z, 1e-6);
    if (
      heightRatio > 0.48 ||
      topRatio < 0.62 ||
      xOffset > 0.24 ||
      zOffset > 0.24 ||
      widthRatio < 0.075 ||
      depthRatio < 0.075 ||
      triangles < 8
    ) return;
    const compactness = Math.max(size.x, size.y, size.z) / Math.max(Math.min(size.x, size.y, size.z), 1e-5);
    if (compactness > 4.2) return;
    const footprint = widthRatio * depthRatio;
    const score = topRatio * 3 - xOffset * 2 - zOffset * 2 + footprint * 5 - Math.abs(heightRatio - 0.22) - Math.max(0, compactness - 2.2) * 0.16;
    candidates.push({ mesh: object, score });
  });

  candidates.sort((a, b) => b.score - a.score);
  const inferredDiamond = candidates[0]?.mesh;
  if (inferredDiamond) {
    const material = Array.isArray(inferredDiamond.material) ? inferredDiamond.material[0] : inferredDiamond.material;
    if (material) material.userData = { ...(material.userData ?? {}), aurumGemFamily: "diamante" };
    inferredDiamond.userData = {
      ...(inferredDiamond.userData ?? {}),
      aurumActiveGemId: "diamante_natural",
      aurumActiveGemFamily: "diamante",
      aurumMiniDiamondTarget: true,
    };
    diamondMeshes.push(inferredDiamond);
    console.info("[AURUM mini] Diamante identificado por geometría", {
      mesh: inferredDiamond.name || inferredDiamond.uuid,
      candidatos: candidates.length,
    });
  } else {
    console.warn("[AURUM mini] No se encontró una malla de diamante aislada en la parte superior del GLB.");
  }

  return diamondMeshes;
}
