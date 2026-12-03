import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Eye, EyeOff, RotateCcw, Scan } from "lucide-react";
import { supabasePublic } from "@/integrations/supabase/client";
import { PublicCatalogViewer } from "@/components/PublicCatalogViewer";

type Props = { moduleIndex: number };
const GOLD = "#D8B979";
const DARK = "#171C24";

function line(scene: THREE.Scene, points: THREE.Vector3[], color = GOLD, dashed = false) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = dashed
    ? new THREE.LineDashedMaterial({ color, dashSize: 0.16, gapSize: 0.1, transparent: true, opacity: 0.8 })
    : new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
  const object = new THREE.Line(geometry, material);
  object.userData["selectable"] = true;
  if (dashed) object.computeLineDistances();
  scene.add(object);
}

function axisLabel(scene: THREE.Scene, label: string, color: string, position: THREE.Vector3) {
  const canvas = document.createElement("canvas");
  canvas.width = 128; canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.font = "600 34px Inter, Arial, sans-serif";
  context.fillStyle = color; context.textAlign = "center"; context.textBaseline = "middle";
  context.fillText(label, 64, 32);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.position.copy(position); sprite.scale.set(0.62, 0.31, 1); scene.add(sprite);
}

function buildAxes(scene: THREE.Scene) {
  const grid = new THREE.GridHelper(12, 24, "#536171", "#303b48");
  grid.rotation.x = Math.PI / 2; grid.position.z = -0.015; scene.add(grid);
  [
    { label: "X", direction: new THREE.Vector3(1, 0, 0), color: "#e35d5b" },
    { label: "Y", direction: new THREE.Vector3(0, 1, 0), color: "#58b889" },
    { label: "Z", direction: new THREE.Vector3(0, 0, 1), color: "#6ca7e8" },
  ].forEach(({ label, direction, color }) => {
    scene.add(new THREE.ArrowHelper(direction, new THREE.Vector3(), 4.8, color, 0.22, 0.12));
    axisLabel(scene, label, color, direction.clone().multiplyScalar(5.15));
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), new THREE.MeshBasicMaterial({ color: "#f4f1e9" })));
  return grid;
}

function buildPoint(scene: THREE.Scene) {
  const p = new THREE.Vector3(0.8, 0.6, 2.2);
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 18), new THREE.MeshStandardMaterial({
    color: GOLD, metalness: 0.45, roughness: 0.28, emissive: "#493719", emissiveIntensity: 0.25,
  }));
  marker.position.copy(p); marker.userData["selectable"] = true; scene.add(marker);
  line(scene, [p, new THREE.Vector3(p.x, p.y, 0)], GOLD, true);
  line(scene, [new THREE.Vector3(0, p.y, 0), new THREE.Vector3(p.x, p.y, 0)], "#8FB8D8", true);
  line(scene, [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, p.y, 0)], "#8FB8D8", true);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.018, 8, 48), new THREE.MeshBasicMaterial({ color: GOLD }));
  halo.position.copy(p); scene.add(halo);
}

function buildCurves(scene: THREE.Scene) {
  line(scene, [new THREE.Vector3(-4, -2.3, 0.06), new THREE.Vector3(-1.7, -2.3, 0.06)], GOLD);
  line(scene, [
    new THREE.Vector3(-4, 0.4, 0.06), new THREE.Vector3(-2.8, 1.7, 0.06),
    new THREE.Vector3(-1.4, 0.5, 0.06), new THREE.Vector3(-0.3, 1.55, 0.06),
  ], "#8FB8D8");
  const circle = Array.from({ length: 97 }, (_, i) => {
    const a = (i / 96) * Math.PI * 2;
    return new THREE.Vector3(2 + Math.cos(a) * 1.25, 1.25 + Math.sin(a) * 1.25, 0.06);
  });
  line(scene, circle, GOLD);
  line(scene, [
    new THREE.Vector3(1, -2.8, 0.06), new THREE.Vector3(3.5, -2.8, 0.06),
    new THREE.Vector3(3.5, -1.1, 0.06), new THREE.Vector3(1, -1.1, 0.06),
    new THREE.Vector3(1, -2.8, 0.06),
  ], "#9BAFC4");
}

function buildSurface(scene: THREE.Scene) {
  const segments = 36, positions: number[] = [], indices: number[] = [];
  for (let row = 0; row <= segments; row++) {
    const v = row / segments;
    for (let column = 0; column <= segments; column++) {
      const u = column / segments;
      positions.push((u - 0.5) * 5.2, (v - 0.5) * 4, 1.25 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) + 0.08);
    }
  }
  for (let row = 0; row < segments; row++) for (let column = 0; column < segments; column++) {
    const a = row * (segments + 1) + column, b = a + 1, c = a + segments + 1, d = c + 1;
    indices.push(a, b, d, a, d, c);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const surface = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: "#8FB8D8", metalness: 0.12, roughness: 0.42, side: THREE.DoubleSide, transparent: true, opacity: 0.88,
  }));
  surface.userData["selectable"] = true;
  scene.add(surface);
  scene.add(new THREE.LineSegments(new THREE.WireframeGeometry(geometry), new THREE.LineBasicMaterial({
    color: "#d4e5f3", transparent: true, opacity: 0.2,
  })));
  line(scene, [
    new THREE.Vector3(-2.6, -2, 0.08), new THREE.Vector3(2.6, -2, 0.08),
    new THREE.Vector3(2.6, 2, 0.08), new THREE.Vector3(-2.6, 2, 0.08),
    new THREE.Vector3(-2.6, -2, 0.08),
  ], GOLD);
}


const PUBLIC_DIAMOND_REFERENCE_TOKEN = "0efbba97f2db36709ce24c97";

function PublicDiamondReference() {
  const [model, setModel] = useState<{ url: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void supabasePublic.functions.invoke("resolver-enlace-visor-3d", {
      body: { token: PUBLIC_DIAMOND_REFERENCE_TOKEN },
    }).then(({ data, error: invokeError }) => {
      if (!active) return;
      if (invokeError || data?.ok !== true || typeof data?.url !== "string" || !data.url.startsWith("https://") || typeof data?.nombre !== "string") {
        setError("No se pudo resolver el modelo de referencia. Comprueba que el enlace público siga vigente.");
        return;
      }
      setModel({ url: data.url, name: data.nombre });
    }).catch(() => {
      if (active) setError("No se pudo conectar con el visor público para cargar el modelo.");
    });
    return () => { active = false; };
  }, []);

  return (
    <div className="flex h-full min-h-[260px] w-full min-w-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-[#171C24]">
      <div className="shrink-0 border-b border-white/10 bg-[#1D2630] px-3 py-2">
        <p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#D8B979]">AURUM · Referencia pública real</p>
        <p className="text-[11px] text-[#AAB7C5]">Mismo modelo GLB, geometría y pipeline óptico del visor compartido</p>
      </div>
      <div className="relative min-h-0 flex-1 bg-white">
        {model ? (
          <PublicCatalogViewer
            modelUrl={model.url}
            modelName={model.name}
            materialId="oro18a_ijewel_premium"
            gemId="diamante_natural"
            hideControls
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center bg-[#f7f6f2] px-5 text-center text-sm text-[#77756f]">
            {error ?? "Resolviendo enlace seguro y preparando el diamante Mini AURUM…"}
          </div>
        )}
      </div>
      <div className="shrink-0 border-t border-white/10 bg-[#1D2630] px-3 py-2 text-[10px] text-[#AAB7C5]">
        El diamante se procesa con el mismo selector Mini AURUM, HDR de gemas y runtime BVH del visor público
      </div>
    </div>
  );
}

export default function GeometryLabViewport3D({ moduleIndex }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const gridRef = useRef<THREE.Object3D | null>(null);
  const resetRef = useRef<(() => void) | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.Camera | null>(null);
  const manualPanRef = useRef<{ pointerId: number; lastX: number; lastY: number; moved: boolean } | null>(null);
  const selectionGestureRef = useRef<{ pointerId: number; startX: number; startY: number; lastX: number; lastY: number; ctrlKey: boolean; moved: boolean } | null>(null);
  const selectedObjectsRef = useRef<THREE.Object3D[]>([]);
  const selectionHelpersRef = useRef<THREE.Box3Helper[]>([]);
  const [selectionRect, setSelectionRect] = useState<{ left: number; top: number; width: number; height: number; crossing: boolean } | null>(null);
  const [selectedCount, setSelectedCount] = useState(0);
  const [showGrid, setShowGrid] = useState(true);
  const [wireframe, setWireframe] = useState(false);

  const clearSelectionHelpers = () => {
    const scene = sceneRef.current;
    selectionHelpersRef.current.forEach((helper) => {
      scene?.remove(helper);
      helper.geometry.dispose();
      const material = helper.material;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material.dispose();
    });
    selectionHelpersRef.current = [];
  };

  const applySelection = (objects: THREE.Object3D[], additive: boolean) => {
    const next = additive
      ? [...selectedObjectsRef.current, ...objects.filter((object) => !selectedObjectsRef.current.includes(object))]
      : objects;
    selectedObjectsRef.current = next;
    clearSelectionHelpers();
    const scene = sceneRef.current;
    next.forEach((object) => {
      const bounds = new THREE.Box3().setFromObject(object);
      if (bounds.isEmpty()) return;
      const helper = new THREE.Box3Helper(bounds, 0xffcc66);
      helper.userData["selectionHelper"] = true;
      scene?.add(helper);
      selectionHelpersRef.current.push(helper);
    });
    setSelectedCount(next.length);
  };

  const selectByClick = (clientX: number, clientY: number, additive: boolean) => {
    const host = hostRef.current;
    const camera = cameraRef.current;
    const scene = sceneRef.current;
    if (!host || !camera || !scene) return;
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const pointer = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const selectable: THREE.Object3D[] = [];
    scene.traverse((object) => { if (object.userData["selectable"] === true && object.visible) selectable.push(object); });
    const raycaster = new THREE.Raycaster();
    raycaster.params.Line = { threshold: 0.12 };
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(selectable, false)[0]?.object;
    if (hit) {
      if (additive && selectedObjectsRef.current.includes(hit)) {
        applySelection(selectedObjectsRef.current.filter((object) => object !== hit), false);
      } else {
        applySelection(additive ? [...selectedObjectsRef.current, hit] : [hit], false);
      }
    } else if (!additive) {
      applySelection([], false);
    }
  };

  const selectByWindow = (startX: number, startY: number, endX: number, endY: number, additive: boolean) => {
    const host = hostRef.current;
    const camera = cameraRef.current;
    const scene = sceneRef.current;
    if (!host || !camera || !scene) return;
    const hostRect = host.getBoundingClientRect();
    if (!hostRect.width || !hostRect.height) return;
    const left = Math.min(startX, endX), right = Math.max(startX, endX);
    const top = Math.min(startY, endY), bottom = Math.max(startY, endY);
    const crossing = endX < startX;
    camera.updateMatrixWorld(true);
    const selectable: THREE.Object3D[] = [];
    scene.traverse((object) => { if (object.userData["selectable"] === true && object.visible) selectable.push(object); });
    const matches = selectable.filter((object) => {
      object.updateWorldMatrix(true, false);
      const bounds = new THREE.Box3().setFromObject(object);
      if (bounds.isEmpty()) return false;
      const corners = [
        new THREE.Vector3(bounds.min.x, bounds.min.y, bounds.min.z), new THREE.Vector3(bounds.min.x, bounds.min.y, bounds.max.z),
        new THREE.Vector3(bounds.min.x, bounds.max.y, bounds.min.z), new THREE.Vector3(bounds.min.x, bounds.max.y, bounds.max.z),
        new THREE.Vector3(bounds.max.x, bounds.min.y, bounds.min.z), new THREE.Vector3(bounds.max.x, bounds.min.y, bounds.max.z),
        new THREE.Vector3(bounds.max.x, bounds.max.y, bounds.min.z), new THREE.Vector3(bounds.max.x, bounds.max.y, bounds.max.z),
      ];
      const projected = corners.map((corner) => corner.project(camera)).filter((point) => point.z >= -1 && point.z <= 1);
      if (!projected.length) return false;
      const xs = projected.map((point) => hostRect.left + (point.x + 1) * 0.5 * hostRect.width);
      const ys = projected.map((point) => hostRect.top + (1 - point.y) * 0.5 * hostRect.height);
      const objectLeft = Math.min(...xs), objectRight = Math.max(...xs);
      const objectTop = Math.min(...ys), objectBottom = Math.max(...ys);
      if (crossing) return objectRight >= left && objectLeft <= right && objectBottom >= top && objectTop <= bottom;
      return projected.length === 8 && objectLeft >= left && objectRight <= right && objectTop >= top && objectBottom <= bottom;
    });
    applySelection(matches, additive);
  };

  useEffect(() => {
    if (moduleIndex === 3) return;
    const host = hostRef.current;
    if (!host) return;
    let disposed = false, frame = 0;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(DARK);
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.up.set(0, 0, 1); camera.position.set(7.8, -9.5, 7.1); camera.lookAt(0, 0, 0.8);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.className = "block h-full w-full touch-none";
    renderer.domElement.setAttribute("aria-label", "Viewport tridimensional interactivo de geometría");
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight("#e5eefb", "#30251a", 1.35));
    const key = new THREE.DirectionalLight("#fff2d5", 2.8); key.position.set(4, 6, 7); scene.add(key);
    const fill = new THREE.DirectionalLight("#b6d4f6", 1.15); fill.position.set(-4, -3, 4); scene.add(fill);
    gridRef.current = buildAxes(scene);
    if (moduleIndex === 0) buildPoint(scene);
    else if (moduleIndex === 1) buildCurves(scene);
    else if (moduleIndex === 2) buildSurface(scene);

    const controls = new OrbitControls(camera, renderer.domElement);
    // Match the navigation gestures taught in Session 01 RhinoViewportTrainer3D.
    // LMB is reserved for future object/point selection; RMB orbits by default.
    controls.mouseButtons.LEFT = undefined;
    controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
    controls.enableDamping = true; controls.dampingFactor = 0.075;
    controls.enableRotate = true; controls.enablePan = true; controls.enableZoom = true;
    controls.zoomToCursor = true; controls.screenSpacePanning = true;
    controls.minDistance = 1.25; controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.touches.ONE = THREE.TOUCH.ROTATE;
    controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    controls.update();
    controlsRef.current = controls;
    cameraRef.current = camera;

    const resize = () => {
      if (disposed) return;
      const width = Math.max(host.clientWidth, 1), height = Math.max(host.clientHeight, 1);
      camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize); observer.observe(host); resize();
    resetRef.current = () => {
      camera.position.set(7.8, -9.5, 7.1); controls.target.set(0, 0, 0.8); controls.update();
    };
    const render = () => { if (disposed) return; frame = requestAnimationFrame(render); controls.update(); renderer.render(scene, camera); };
    render();

    return () => {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect(); controls.dispose();
      resetRef.current = null; controlsRef.current = null; cameraRef.current = null; manualPanRef.current = null; selectionGestureRef.current = null; selectedObjectsRef.current = []; selectionHelpersRef.current = []; setSelectionRect(null); setSelectedCount(0); sceneRef.current = null; gridRef.current = null;
      scene.traverse((object) => {
        const renderable = object as THREE.Object3D & { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
        renderable.geometry?.dispose?.();
        const materials = Array.isArray(renderable.material) ? renderable.material : renderable.material ? [renderable.material] : [];
        materials.forEach((material) => {
          const withMap = material as THREE.Material & { map?: THREE.Texture | null };
          withMap.map?.dispose();
          material.dispose();
        });
      });
      renderer.dispose(); renderer.domElement.remove();
    };
  }, [moduleIndex]);

  useEffect(() => { if (gridRef.current) gridRef.current.visible = showGrid; }, [showGrid, moduleIndex]);
  useEffect(() => {
    sceneRef.current?.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((material) => {
        if ("wireframe" in material) (material as THREE.MeshStandardMaterial).wireframe = wireframe;
      });
    });
  }, [wireframe, moduleIndex]);

  if (moduleIndex === 3) return <PublicDiamondReference />;

  return (
    <div className="flex h-full min-h-[260px] w-full min-w-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-[#171C24]">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#1D2630] px-3 py-2">
        <div><p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#D8B979]">Perspectiva · Rhino Z-up</p><p className="text-[11px] text-[#AAB7C5]">Proyección en perspectiva · escena didáctica</p></div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setShowGrid((value) => !value)} aria-pressed={showGrid} className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold ${showGrid ? "border-[#C6A15B]/50 bg-[#C6A15B]/10 text-[#D8B979]" : "border-white/15 text-[#AAB7C5]"}`}>
            {showGrid ? <Eye className="size-3.5"/> : <EyeOff className="size-3.5"/>} Cuadrícula
          </button>
          <button type="button" onClick={() => setWireframe((value) => !value)} aria-pressed={wireframe} className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold ${wireframe ? "border-[#C6A15B]/50 bg-[#C6A15B]/10 text-[#D8B979]" : "border-white/15 text-[#AAB7C5]"}`}>
            <Scan className="size-3.5"/> Malla
          </button>
          <button type="button" onClick={() => resetRef.current?.()} className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-2.5 py-1.5 text-[10px] font-semibold text-[#AAB7C5]"><RotateCcw className="size-3.5"/> Encuadrar</button>
        </div>
      </div>
      <div
        ref={hostRef}
        className="relative min-h-0 flex-1 overflow-hidden"
        style={{ touchAction: "none" }}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Escape" && selectionGestureRef.current) {
            event.preventDefault();
            selectionGestureRef.current = null;
            setSelectionRect(null);
          }
        }}
        onContextMenu={(event) => event.preventDefault()}
        onPointerDownCapture={(event) => {
          if (event.button === 0) {
            event.currentTarget.focus();
            selectionGestureRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, lastX: event.clientX, lastY: event.clientY, ctrlKey: event.ctrlKey, moved: false };
            try { event.currentTarget.setPointerCapture(event.pointerId); } catch { selectionGestureRef.current = null; }
            return;
          }
          if (event.button !== 2) return;
          const controls = controlsRef.current;
          if (!controls) return;
          if (event.ctrlKey) {
            controls.mouseButtons.RIGHT = THREE.MOUSE.DOLLY;
            return;
          }
          if (event.shiftKey) {
            event.preventDefault();
            event.stopPropagation();
            const camera = cameraRef.current;
            const host = hostRef.current;
            if (!(camera instanceof THREE.PerspectiveCamera) || !host) return;
            manualPanRef.current = {
              pointerId: event.pointerId,
              lastX: event.clientX,
              lastY: event.clientY,
              moved: false,
            };
            try { event.currentTarget.setPointerCapture(event.pointerId); } catch { manualPanRef.current = null; }
          }
        }}
        onPointerMoveCapture={(event) => {
          const selection = selectionGestureRef.current;
          if (selection?.pointerId === event.pointerId) {
            const delta = Math.abs(event.clientX - selection.startX) + Math.abs(event.clientY - selection.startY);
            if (delta > 5) selection.moved = true;
            selection.lastX = event.clientX;
            selection.lastY = event.clientY;
            if (selection.moved) {
              const hostRect = event.currentTarget.getBoundingClientRect();
              const left = Math.min(selection.startX, event.clientX) - hostRect.left;
              const top = Math.min(selection.startY, event.clientY) - hostRect.top;
              setSelectionRect({ left, top, width: Math.abs(event.clientX - selection.startX), height: Math.abs(event.clientY - selection.startY), crossing: event.clientX < selection.startX });
            }
            return;
          }
          const gesture = manualPanRef.current;
          if (!gesture || gesture.pointerId !== event.pointerId) return;
          event.preventDefault();
          event.stopPropagation();
          const camera = cameraRef.current;
          const controls = controlsRef.current;
          const host = hostRef.current;
          if (!(camera instanceof THREE.PerspectiveCamera) || !controls || !host) return;
          const deltaX = event.clientX - gesture.lastX;
          const deltaY = event.clientY - gesture.lastY;
          if (Math.abs(event.clientX - gesture.lastX) + Math.abs(event.clientY - gesture.lastY) > 0) gesture.moved = true;
          if (deltaX !== 0 || deltaY !== 0) {
            camera.updateMatrixWorld(true);
            const distance = Math.max(camera.position.distanceTo(controls.target), camera.near);
            const worldUnitsPerPixel = (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))) / Math.max(host.clientHeight, 1);
            const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).normalize();
            const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).normalize();
            const offset = right.multiplyScalar(-deltaX * worldUnitsPerPixel).add(up.multiplyScalar(deltaY * worldUnitsPerPixel));
            camera.position.add(offset);
            controls.target.add(offset);
            camera.lookAt(controls.target);
            camera.updateMatrixWorld(true);
            controls.update();
          }
          gesture.lastX = event.clientX;
          gesture.lastY = event.clientY;
        }}
        onPointerUpCapture={(event) => {
          const selection = selectionGestureRef.current;
          if (selection?.pointerId === event.pointerId) {
            event.preventDefault();
            event.stopPropagation();
            selectionGestureRef.current = null;
            setSelectionRect(null);
            if (selection.moved) selectByWindow(selection.startX, selection.startY, event.clientX, event.clientY, selection.ctrlKey);
            else selectByClick(event.clientX, event.clientY, selection.ctrlKey);
            try { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* Pointer capture may already be released. */ }
            return;
          }
          const gesture = manualPanRef.current;
          if (gesture?.pointerId === event.pointerId) {
            event.preventDefault();
            event.stopPropagation();
            manualPanRef.current = null;
            try { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* Pointer may already be released. */ }
          }
          if (event.button === 2 && controlsRef.current) controlsRef.current.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
        }}
        onPointerCancelCapture={(event) => {
          if (selectionGestureRef.current?.pointerId === event.pointerId) {
            selectionGestureRef.current = null;
            setSelectionRect(null);
          }
          if (manualPanRef.current?.pointerId === event.pointerId) manualPanRef.current = null;
          if (controlsRef.current) controlsRef.current.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
        }}
      >
        {selectionRect && (
          <div
            className="pointer-events-none absolute z-20 border"
            style={{
              left: selectionRect.left,
              top: selectionRect.top,
              width: selectionRect.width,
              height: selectionRect.height,
              borderColor: selectionRect.crossing ? "#55C78B" : "#65A9F2",
              backgroundColor: selectionRect.crossing ? "rgba(85,199,139,.12)" : "rgba(101,169,242,.12)",
              borderStyle: selectionRect.crossing ? "dashed" : "solid",
            }}
          >
            <span className="absolute left-1 top-0.5 text-[9px] font-semibold uppercase tracking-wider text-white drop-shadow">{selectionRect.crossing ? "Captura" : "Ventana"}</span>
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#1D2630] px-3 py-2 text-[10px] text-[#AAB7C5]">
        <span>Clic: seleccionar · Izq.→der.: ventana · Der.→izq.: captura · Ctrl: añadir/quitar · RMB: orbitar · Shift+RMB: desplazar · Ctrl+RMB/rueda: zoom{selectedCount > 0 ? ` · ${selectedCount} seleccionados` : ""}</span><span className="text-[#D8B979]">X rojo · Y verde · Z azul</span>
      </div>
    </div>
  );
}
