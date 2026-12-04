import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

type ViewId = "Top" | "Perspective" | "Front" | "Right";
export type FadilabViewport3DProps = {
  zoom: number;
  orbit: number;
  pan: { x: number; y: number };
  activeView: string;
  maximized: string | null;
  onActivate: (view: string) => void;
  onMaximize: (view: string) => void;
  onAction: (action: string) => void;
  onZoom: (zoom: number) => void;
  onOrbit: (orbit: number) => void;
  onPan: (pan: { x: number; y: number }) => void;
  demoAction?: string | null;
  demoToken?: number;
  commandRequest?: { command: string; token: number; view: string } | null;
  /** Renderiza una sola vista ortográfica para laboratorios de vista única. */
  singleView?: ViewId;
  onSelectionChange?: (items: Array<{ id: string; name: string }>) => void;
  onModelMeshesChange?: (items: Array<{ id: string; name: string }>) => void;
  layerAssignments?: Record<string, "Metal 01" | "Gem 01">;
  layerVisibility?: Partial<Record<"Metal 01" | "Gem 01", boolean>>;
  lockedObjectIds?: string[];
  selectionResetToken?: number;
  practiceSolids?: Array<{ id: string; type: "cubo" | "esfera" | "cilindro" | "cono" | "toroide"; position: { x: number; y: number; z: number }; layer: "Metal 01" | "Gem 01" }>;
  /** Notifica un intento de seleccionar una malla protegida por el bloqueo de su capa. */
  onBlockedSelectionAttempt?: (item: { id: string; name: string }) => void;
};

const VIEWS: { id: ViewId; title: string; subtitle: string }[] = [
  { id: "Top", title: "TOP · SUPERIOR", subtitle: "XY · PLANTA" },
  { id: "Perspective", title: "PERSPECTIVE · 3D", subtitle: "ORBIT · PERSPECTIVA" },
  { id: "Front", title: "FRONT · FRONTAL", subtitle: "XZ · ELEVACIÓN" },
  { id: "Right", title: "RIGHT · DERECHA", subtitle: "YZ · LATERAL" },
];

function makeJewelryScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#10161e");
  scene.fog = new THREE.Fog("#10161e", 16, 30);
  const modelRoot = new THREE.Group();
  scene.add(modelRoot);

  const grid = new THREE.GridHelper(12, 40, "#56616f", "#293440");
  // Rhino: plano de construcción XY; Z es el eje vertical.
  grid.rotation.x = Math.PI / 2;
  grid.position.z = 0;
  scene.add(grid);
  // Ejes con colores Rhino/estándar CAD: X rojo, Y verde, Z azul.
  // toneMapped=false conserva colores puros frente al tone mapping del viewport.
  const axisOrigin = new THREE.Vector3(0, 0, 0);
  const axisLength = 3.2;
  const axisSpecs: Array<{ direction: THREE.Vector3; color: number }> = [
    { direction: new THREE.Vector3(1, 0, 0), color: 0xff0000 }, // X rojo
    { direction: new THREE.Vector3(0, 1, 0), color: 0x00ff00 }, // Y verde
    { direction: new THREE.Vector3(0, 0, 1), color: 0x0000ff }, // Z azul vertical
  ];
  axisSpecs.forEach(({ direction, color }) => {
    const geometry = new THREE.BufferGeometry().setFromPoints([
      axisOrigin,
      axisOrigin.clone().add(direction.multiplyScalar(axisLength)),
    ]);
    const material = new THREE.LineBasicMaterial({ color, toneMapped: false });
    scene.add(new THREE.Line(geometry, material));
  });

  scene.add(new THREE.HemisphereLight("#e5eefb", "#30251a", 1.35));
  const key = new THREE.DirectionalLight("#fff2d5", 3.4);
  key.position.set(4, 6, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight("#b6d4f6", 1.35);
  fill.position.set(-4, 3, -4);
  scene.add(fill);
  const rim = new THREE.PointLight("#f5d18a", 38, 14);
  rim.position.set(0, 3.5, 2.5);
  scene.add(rim);
  return { scene, modelRoot };
}

export default function FadilabViewport3D(props: FadilabViewport3DProps) {
  const [modelLoadError, setModelLoadError] = useState(false);
  const hostRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const controlsRefs = useRef<Record<string, OrbitControls | null>>({});
  const cameraRefs = useRef<Record<string, THREE.Camera | null>>({});
  const viewStateRefs = useRef<Record<string, { position: [number, number, number]; target: [number, number, number]; zoom?: number | undefined }>>({});
  const onZoomRef = useRef(props.onZoom);
  const onActionRef = useRef(props.onAction);
  const onSelectionChangeRef = useRef(props.onSelectionChange);
  const onModelMeshesChangeRef = useRef(props.onModelMeshesChange);
  const selectionResetRef = useRef(props.selectionResetToken ?? 0);
  onZoomRef.current = props.onZoom;
  onActionRef.current = props.onAction;
  onSelectionChangeRef.current = props.onSelectionChange;
  onModelMeshesChangeRef.current = props.onModelMeshesChange;
  const interactionStartRef = useRef<Record<string, { position: THREE.Vector3; target: THREE.Vector3; distance: number; zoom: number } | null>>({});
  const lastWheelAtRef = useRef<Record<string, number>>({});
  const modelRootRef = useRef<THREE.Group | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const selectedMeshesRef = useRef<THREE.Mesh[]>([]);
  const practiceSolidMeshesRef = useRef<Record<string, THREE.Mesh>>({});
  const selectionHelperRef = useRef<THREE.BoxHelper | null>(null);
  const drawCallbacksRef = useRef<Record<string, () => void>>({});
  const viewHistoryRef = useRef<Record<string, Array<{ position: THREE.Vector3; target: THREE.Vector3; zoom: number }>>>({});
  const commandModeRef = useRef<{ mode: "pan" | "zoom"; viewId: string; originalLeft: OrbitControls["mouseButtons"]["LEFT"] } | null>(null);
  useEffect(() => {
    const renderers: THREE.WebGLRenderer[] = [];
    const observers: ResizeObserver[] = [];
    const cameras: Record<string, THREE.Camera> = {};
    const sceneData = makeJewelryScene();
    sceneRef.current = sceneData.scene;
    modelRootRef.current = sceneData.modelRoot;
    let disposed = false;
    setModelLoadError(false);
    const gltfLoader = new GLTFLoader();
    gltfLoader.load("/models/diseno-de-joyeria.glb", (gltf) => {
      if (disposed) {
        gltf.scene.traverse((object) => {
          if (object instanceof THREE.Mesh) {
            object.geometry.dispose();
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((material) => material.dispose());
          }
        });
        return;
      }
      const model = gltf.scene;
      // El GLB oficial usa Y-up; Rhino trabaja Z-up. La rotación positiva
      // convierte +Y en +Z y mantiene el engaste del anillo hacia arriba.
      model.rotation.x = Math.PI / 2;
      model.updateMatrixWorld(true);
      const sourceBounds = new THREE.Box3().setFromObject(model);
      const sourceSize = sourceBounds.getSize(new THREE.Vector3());
      const sourceCenter = sourceBounds.getCenter(new THREE.Vector3());
      const maxDimension = Math.max(sourceSize.x, sourceSize.y, sourceSize.z);
      if (!Number.isFinite(maxDimension) || maxDimension <= 0) {
        console.error("[Rhino Viewport Trainer] GLB cargado, pero su geometría tiene dimensiones inválidas.");
        setModelLoadError(true);
        return;
      }
      const fitScale = 3.2 / maxDimension;
      model.scale.setScalar(fitScale);
      model.position.set(-sourceCenter.x * fitScale, -sourceCenter.y * fitScale, -sourceCenter.z * fitScale);
      model.updateMatrixWorld(true);
      sceneData.modelRoot.add(model);
      const modelMeshes: Array<{ id: string; name: string }> = [];
      let meshIndex = 0;
      model.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          meshIndex += 1;
          const stableId = `mesh-${String(meshIndex).padStart(4, "0")}`;
          object.userData["fadilabSelectable"] = true;
          object.userData["fadilabId"] = stableId;
          modelMeshes.push({ id: stableId, name: object.name || `Malla ${meshIndex}` });
        }
      });
      onModelMeshesChangeRef.current?.(modelMeshes);

      // Encuadrar las cuatro vistas usando el modelo ya convertido a Z-up.
      const loadedBounds = new THREE.Box3().setFromObject(model);
      const loadedCenter = loadedBounds.getCenter(new THREE.Vector3());
      const loadedSize = loadedBounds.getSize(new THREE.Vector3());
      const loadedRadius = Math.max(loadedSize.x, loadedSize.y, loadedSize.z, 0.1);
      const perspective = cameras["Perspective"] as THREE.PerspectiveCamera | undefined;
      const perspectiveControls = controlsRefs.current["Perspective"];
      if (perspective && perspectiveControls) {
        const distance = Math.max(loadedRadius * 1.8, 4.4);
        perspectiveControls.target.copy(loadedCenter);
        perspective.position.copy(loadedCenter).add(new THREE.Vector3(1.1, -1.4, 0.9).normalize().multiplyScalar(distance));
        perspective.up.set(0, 0, 1);
        perspective.lookAt(loadedCenter);
        perspectiveControls.update();
      }
      const top = cameras["Top"] as THREE.OrthographicCamera | undefined;
      const topControls = controlsRefs.current["Top"];
      if (top && topControls) {
        top.position.copy(loadedCenter).add(new THREE.Vector3(0, 0, 10));
        top.up.set(0, 1, 0);
        topControls.target.copy(loadedCenter);
        top.lookAt(loadedCenter);
        topControls.update();
      }
      const front = cameras["Front"] as THREE.OrthographicCamera | undefined;
      const frontControls = controlsRefs.current["Front"];
      if (front && frontControls) {
        front.position.copy(loadedCenter).add(new THREE.Vector3(0, -10, 0));
        front.up.set(0, 0, 1);
        frontControls.target.copy(loadedCenter);
        front.lookAt(loadedCenter);
        frontControls.update();
      }
      const right = cameras["Right"] as THREE.OrthographicCamera | undefined;
      const rightControls = controlsRefs.current["Right"];
      if (right && rightControls) {
        right.position.copy(loadedCenter).add(new THREE.Vector3(10, 0, 0));
        right.up.set(0, 0, 1);
        rightControls.target.copy(loadedCenter);
        right.lookAt(loadedCenter);
        rightControls.update();
      }
      Object.values(cameras).forEach((camera) => { if (camera instanceof THREE.PerspectiveCamera || camera instanceof THREE.OrthographicCamera) camera.updateProjectionMatrix(); });
      renderers.forEach((renderer, index) => {
        const viewId = VIEWS[index]?.id;
        const camera = viewId ? cameras[viewId] : undefined;
        if (camera) renderer.render(sceneData.scene, camera);
      });
    }, undefined, (error) => {
      if (disposed) return;
      setModelLoadError(true);
      console.error("[Rhino Viewport Trainer] No se pudo cargar el modelo oficial de Mini AURUM RENDER.", error);
    });

    for (const view of VIEWS) {
      const host = hostRefs.current[view.id];
      if (!host) continue;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.setSize(host.clientWidth, host.clientHeight);
      renderer.domElement.className = "block h-full w-full";
      host.appendChild(renderer.domElement);
      renderers.push(renderer);

      const aspect = Math.max(1, host.clientWidth / Math.max(1, host.clientHeight));
      let camera: THREE.Camera;
      if (view.id === "Perspective") {
        // Framing inicial más cercano: el modelo debe ocupar el viewport incluso al maximizar.
        const perspective = new THREE.PerspectiveCamera(38, aspect, 0.1, 100);
        // Sistema Rhino Z-up: cámara y órbita usan Z como vertical.
        perspective.up.set(0, 0, 1);
        perspective.position.set(2.65, 3.2, 1.85);
        perspective.lookAt(0, 0, 0);
        camera = perspective;
        const controls = new OrbitControls(perspective, renderer.domElement);
        // Rhino: el botón izquierdo queda libre para selección; RMB orbita.
        controls.mouseButtons.LEFT = undefined;
        controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
        controls.enableDamping = true;
        controls.dampingFactor = 0.075;
        controls.enablePan = true;
        controls.enableZoom = true;
        controls.zoomToCursor = true;
        controls.screenSpacePanning = true;
        controls.minDistance = 1.25;
        controls.maxDistance = 24;
        controls.target.set(0, 0, 0);
        controlsRefs.current[view.id] = controls;
      } else {
        const ortho = new THREE.OrthographicCamera(-2.1 * aspect, 2.1 * aspect, 2.1, -2.1, 0.1, 100);
        if (view.id === "Top") {
          ortho.position.set(0, 0, 10);
          ortho.up.set(0, 1, 0);
        }
        if (view.id === "Front") {
          ortho.position.set(0, -10, 0.01);
          ortho.up.set(0, 0, 1);
        }
        if (view.id === "Right") {
          ortho.position.set(10, 0, 0.01);
          ortho.up.set(0, 0, 1);
        }
        ortho.lookAt(0, 0, 0);
        camera = ortho;
        const controls = new OrbitControls(ortho, renderer.domElement);
        // Rhino en vistas paralelas: LMB selecciona, RMB desplaza.
        controls.mouseButtons.LEFT = undefined;
        controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
        controls.enableRotate = true;
        controls.enablePan = true;
        controls.enableZoom = true;
        controls.zoomToCursor = true;
        controls.screenSpacePanning = true;
        controlsRefs.current[view.id] = controls;
      }
      const savedView = viewStateRefs.current[view.id];
      if (savedView) {
        camera.position.set(...savedView.position);
        if (camera instanceof THREE.OrthographicCamera && savedView.zoom) camera.zoom = savedView.zoom;
        const savedTarget = new THREE.Vector3(...savedView.target);
        camera.lookAt(savedTarget);
        controlsRefs.current[view.id]?.target.copy(savedTarget);
        controlsRefs.current[view.id]?.update();
      }
      cameras[view.id] = camera;
      cameraRefs.current[view.id] = camera;
      const draw = () => {
        if (host.clientWidth > 0 && host.clientHeight > 0) renderer.render(sceneData.scene, camera);
      };
      drawCallbacksRef.current[view.id] = draw;
      const controls = controlsRefs.current[view.id];
      const onControlsChange = () => {
        draw();
        if (camera instanceof THREE.PerspectiveCamera && view.id === "Perspective") {
          const distance = camera.position.distanceTo(controls?.target ?? new THREE.Vector3());
          onZoomRef.current(Math.max(0.35, Math.min(2.2, 5.6 / Math.max(0.001, distance))));
        } else if (camera instanceof THREE.OrthographicCamera) {
          onZoomRef.current(Math.max(0.35, Math.min(2.2, camera.zoom)));
        }
      };
      const onControlsStart = () => {
        const history = viewHistoryRef.current[view.id] ?? (viewHistoryRef.current[view.id] = []);
        history.push({ position: camera.position.clone(), target: controls?.target.clone() ?? new THREE.Vector3(), zoom: camera instanceof THREE.OrthographicCamera ? camera.zoom : 1 });
        if (history.length > 30) history.shift();
        interactionStartRef.current[view.id] = {
          position: camera.position.clone(),
          target: controls?.target.clone() ?? new THREE.Vector3(),
          distance: camera instanceof THREE.PerspectiveCamera ? camera.position.distanceTo(controls?.target ?? new THREE.Vector3()) : 0,
          zoom: camera instanceof THREE.OrthographicCamera ? camera.zoom : 0,
        };
      };
      const onControlsEnd = () => {
        const start = interactionStartRef.current[view.id];
        if (!start || !controls) {
          pointerStart.current[view.id] = null;
          return;
        }
        const targetMoved = start.target.distanceTo(controls.target) > 0.035;
        const commandCameraMoved = camera.position.distanceTo(start.position) > 0.035;
        const commandZoomChanged = camera instanceof THREE.OrthographicCamera && Math.abs(camera.zoom - start.zoom) > 0.03;
        const commandMode = commandModeRef.current?.viewId === view.id ? commandModeRef.current : null;
        if (commandMode) {
          const changed = commandMode.mode === "pan"
            ? targetMoved || commandCameraMoved
            : targetMoved || commandCameraMoved || commandZoomChanged;
          controls.mouseButtons.LEFT = commandMode.originalLeft;
          commandModeRef.current = null;
          onActionRef.current(changed
            ? commandMode.mode === "pan" ? "commandPan" : "commandZoom"
            : "commandNoMovement");
        } else if (camera instanceof THREE.PerspectiveCamera && view.id === "Perspective") {
          const distance = camera.position.distanceTo(controls.target);
          const gesture = pointerStart.current[view.id];
          const shiftRightPan = gesture?.button === 2 && gesture.shift;
          const wheelZoom = Date.now() - (lastWheelAtRef.current[view.id] ?? 0) < 300;
          const cameraMoved = start.position.distanceTo(camera.position) > 0.015;

          // zoomToCursor también puede mover el target. Si el gesto comenzó
          // con la rueda, debe clasificarse como zoom y nunca como pan.
          if (wheelZoom) {
            if (cameraMoved || targetMoved || Math.abs(distance - start.distance) > 0.015) {
              onActionRef.current("zoomPerspective");
            }
          } else if (shiftRightPan) {
            if (targetMoved) onActionRef.current("panPerspective");
          } else if (Math.abs(distance - start.distance) > 0.08) {
            onActionRef.current("zoomPerspective");
          } else if (start.position.clone().sub(start.target).normalize().angleTo(camera.position.clone().sub(controls.target).normalize()) > 0.04) {
            onActionRef.current("orbit");
          } else if (targetMoved) {
            onActionRef.current("panPerspective");
          }
        } else if (camera instanceof THREE.OrthographicCamera) {
          if (Math.abs(camera.zoom - start.zoom) > 0.03) onActionRef.current("zoomOrtho");
          else if (targetMoved || camera.position.distanceTo(start.position) > 0.035) onActionRef.current(view.id === "Top" ? "panTop" : "panOrtho");
        }
        interactionStartRef.current[view.id] = null;
        // Conservar el modificador Shift y el botón hasta que OrbitControls
        // emita "end"; el pointerup en fase capture ocurre antes que ese evento.
        pointerStart.current[view.id] = null;
      };
      controls?.addEventListener("change", onControlsChange);
      controls?.addEventListener("start", onControlsStart);
      controls?.addEventListener("end", onControlsEnd);
      // Damping solo anima mientras el usuario manipula la cámara; no mantiene 4 render loops permanentes.
      let animationFrame = 0;
      const animateControls = () => {
        animationFrame = 0;
        if (controls?.update()) {
          draw();
          animationFrame = requestAnimationFrame(animateControls);
        }
      };
      const startDamping = () => {
        if (!animationFrame) animationFrame = requestAnimationFrame(animateControls);
      };
      controls?.addEventListener("start", startDamping);
      draw();
      const observer = new ResizeObserver(() => {
        const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
        renderer.setSize(w, h, false);
        if (camera instanceof THREE.PerspectiveCamera) camera.aspect = w / h;
        if (camera instanceof THREE.OrthographicCamera) {
          const halfH = 2.8;
          camera.left = -halfH * (w / h); camera.right = halfH * (w / h);
          camera.top = halfH; camera.bottom = -halfH;
        }
        if (camera instanceof THREE.PerspectiveCamera || camera instanceof THREE.OrthographicCamera) camera.updateProjectionMatrix();
        draw();
      });
      observer.observe(host);
      observers.push(observer);
      (observer as ResizeObserver & { __cancel?: () => void }).__cancel = () => cancelAnimationFrame(animationFrame);
    }
    return () => {
      disposed = true;
      Object.entries(cameraRefs.current).forEach(([id, camera]) => {
        const controls = controlsRefs.current[id];
        if (camera) viewStateRefs.current[id] = {
          position: [camera.position.x, camera.position.y, camera.position.z],
          target: controls ? [controls.target.x, controls.target.y, controls.target.z] : [0, 0, 0],
          zoom: camera instanceof THREE.OrthographicCamera ? camera.zoom : undefined,
        };
      });
      observers.forEach(o => { (o as ResizeObserver & { __cancel?: () => void }).__cancel?.(); o.disconnect(); });
      Object.values(controlsRefs.current).forEach(c => c?.dispose());
      selectionHelperRef.current?.geometry.dispose();
      if (selectionHelperRef.current) {
        const material = selectionHelperRef.current.material;
        if (Array.isArray(material)) material.forEach(item => item.dispose()); else material.dispose();
      }
      selectionHelperRef.current = null;
      selectedMeshesRef.current = [];
      controlsRefs.current = {};
      cameraRefs.current = {};
      drawCallbacksRef.current = {};
      modelRootRef.current = null;
      sceneRef.current = null;
      renderers.forEach(r => { r.dispose(); r.domElement.remove(); });
      sceneData.scene.traverse(obj => {
        if (obj instanceof THREE.Mesh) { obj.geometry.dispose(); const m = obj.material; if (Array.isArray(m)) m.forEach(x => x.dispose()); else m.dispose(); }
      });
    };
  }, [props.maximized]);

  // Demonstración guiada: animación breve de cámara, sin validar ni completar la misión.
  const demoFrameRef = useRef<number | null>(null);
  useEffect(() => {
    if (!props.demoAction || !props.demoToken) return;
    if (demoFrameRef.current !== null) cancelAnimationFrame(demoFrameRef.current);
    const viewId = props.demoAction === "panTop" || props.demoAction === "zoomOrtho" ? "Top" : "Perspective";
    const camera = cameraRefs.current[viewId];
    const controls = controlsRefs.current[viewId];
    if (!camera || !controls) return;
    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const startZoom = camera instanceof THREE.OrthographicCamera ? camera.zoom : 1;
    const endPos = startPos.clone();
    const endTarget = startTarget.clone();
    let endZoom = startZoom;
    const action = props.demoAction;
    if (action === "zoomPerspective") endPos.copy(startTarget).add(startPos.clone().sub(startTarget).multiplyScalar(0.62));
    else if (action === "orbit") { const offset = startPos.clone().sub(startTarget); offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI * 0.48); offset.y += 0.45; endPos.copy(startTarget).add(offset); }
    else if (action === "panPerspective") { const shift = new THREE.Vector3(-0.55, 0.12, 0.25); endTarget.add(shift); endPos.add(shift); }
    else if (action === "panTop") { const shift = new THREE.Vector3(0.55, 0, 0.38); endTarget.add(shift); endPos.add(shift); }
    else if (action === "zoomOrtho") endZoom = startZoom * 1.65;
    else if (action === "fit") { endTarget.set(0, 0, 0); if (camera instanceof THREE.PerspectiveCamera) endPos.set(3.8, 2.65, 4.6); else endZoom = 1; }
    else if (action === "pan") { const shift = new THREE.Vector3(0.5, 0.15, -0.25); endTarget.add(shift); endPos.add(shift); }
    else if (action === "zoom") { if (camera instanceof THREE.PerspectiveCamera) endPos.copy(startTarget).add(startPos.clone().sub(startTarget).multiplyScalar(0.78)); else endZoom = startZoom * 1.25; }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const originalDamping = controls.enableDamping;
    controls.enableDamping = false;
    if (reduceMotion) {
      camera.position.copy(endPos); controls.target.copy(endTarget);
      if (camera instanceof THREE.OrthographicCamera) { camera.zoom = endZoom; camera.updateProjectionMatrix(); }
      camera.lookAt(controls.target); controls.update(); controls.enableDamping = originalDamping;
      return;
    }
    const duration = 1150;
    const started = performance.now();
    const tick = (now: number) => {
      const raw = Math.min(1, (now - started) / duration);
      const t = raw * raw * (3 - 2 * raw);
      camera.position.lerpVectors(startPos, endPos, t);
      controls.target.lerpVectors(startTarget, endTarget, t);
      if (camera instanceof THREE.OrthographicCamera) { camera.zoom = startZoom + (endZoom - startZoom) * t; camera.updateProjectionMatrix(); }
      camera.lookAt(controls.target);
      controls.update();
      if (raw < 1) demoFrameRef.current = requestAnimationFrame(tick); else { demoFrameRef.current = null; controls.enableDamping = originalDamping; }
    };
    demoFrameRef.current = requestAnimationFrame(tick);
    return () => { if (demoFrameRef.current !== null) cancelAnimationFrame(demoFrameRef.current); demoFrameRef.current = null; controls.enableDamping = originalDamping; };
  }, [props.demoAction, props.demoToken]);

  useEffect(() => {
    const token = props.selectionResetToken ?? 0;
    if (selectionResetRef.current === token) return;
    selectionResetRef.current = token;
    selectedMeshesRef.current = [];
    if (selectionHelperRef.current && sceneRef.current) {
      sceneRef.current.remove(selectionHelperRef.current);
      selectionHelperRef.current.geometry.dispose();
      const material = selectionHelperRef.current.material;
      if (Array.isArray(material)) material.forEach(item => item.dispose()); else material.dispose();
      selectionHelperRef.current = null;
    }
    onSelectionChangeRef.current?.([]);
    Object.values(drawCallbacksRef.current).forEach(draw => draw());
  }, [props.selectionResetToken]);

  useEffect(() => {
    const root = modelRootRef.current;
    if (!root) return;
    const solids = props.practiceSolids ?? [];
    const nextIds = new Set(solids.map(solid => solid.id));
    Object.entries(practiceSolidMeshesRef.current).forEach(([id, mesh]) => {
      if (nextIds.has(id)) return;
      root.remove(mesh);
      mesh.geometry.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach(material => material.dispose());
      delete practiceSolidMeshesRef.current[id];
    });
    solids.forEach(solid => {
      let mesh = practiceSolidMeshesRef.current[solid.id];
      if (!mesh) {
        const geometry = solid.type === "cubo"
          ? new THREE.BoxGeometry(0.58, 0.58, 0.58)
          : solid.type === "esfera"
            ? new THREE.SphereGeometry(0.34, 28, 18)
            : solid.type === "cilindro"
              ? new THREE.CylinderGeometry(0.28, 0.28, 0.72, 28)
              : solid.type === "cono"
                ? new THREE.ConeGeometry(0.34, 0.72, 28)
                : new THREE.TorusGeometry(0.32, 0.1, 14, 36);
        const material = new THREE.MeshStandardMaterial({
          color: solid.layer === "Metal 01" ? "#55b98a" : "#6d9ff0",
          metalness: 0.28,
          roughness: 0.42,
        });
        mesh = new THREE.Mesh(geometry, material);
        mesh.userData["fadilabId"] = solid.id;
        mesh.userData["fadilabPracticeSolid"] = true;
        mesh.userData["fadilabSelectable"] = true;
        if (solid.type === "cilindro" || solid.type === "cono") mesh.rotation.x = Math.PI / 2;
        practiceSolidMeshesRef.current[solid.id] = mesh;
        root.add(mesh);
      }
      mesh.position.set(solid.position.x, solid.position.y, solid.position.z);
      const material = mesh.material;
      if (!Array.isArray(material) && material instanceof THREE.MeshStandardMaterial) {
        material.color.set(solid.layer === "Metal 01" ? "#55b98a" : "#6d9ff0");
      }
    });
    Object.values(drawCallbacksRef.current).forEach(draw => draw());
  }, [props.practiceSolids]);

  useEffect(() => {
    const root = modelRootRef.current;
    if (!root) return;
    const assignments = props.layerAssignments ?? {};
    const visibility = props.layerVisibility ?? {};
    const locked = new Set(props.lockedObjectIds ?? []);
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const meshId = String(object.userData["fadilabId"] ?? object.uuid);
      const layer = assignments[meshId];
      object.userData["fadilabLayer"] = layer ?? null;
      object.userData["fadilabLocked"] = locked.has(meshId);
      object.visible = !layer || visibility[layer] !== false;
    });
    const visibleSelection = selectedMeshesRef.current.filter(mesh => mesh.visible && !locked.has(String(mesh.userData["fadilabId"] ?? mesh.uuid)));
    if (visibleSelection.length !== selectedMeshesRef.current.length) {
      selectedMeshesRef.current = visibleSelection;
      onSelectionChangeRef.current?.(visibleSelection.map(mesh => ({ id: String(mesh.userData["fadilabId"] ?? mesh.uuid), name: mesh.name || "Malla sin nombre" })));
      if (selectionHelperRef.current && sceneRef.current) {
        sceneRef.current.remove(selectionHelperRef.current);
        selectionHelperRef.current.geometry.dispose();
        const material = selectionHelperRef.current.material;
        if (Array.isArray(material)) material.forEach(item => item.dispose()); else material.dispose();
        selectionHelperRef.current = null;
      }
    }
    Object.values(drawCallbacksRef.current).forEach(draw => draw());
  }, [props.layerAssignments, props.layerVisibility, props.lockedObjectIds]);

  useEffect(() => {
    const request = props.commandRequest;
    if (!request) return;
    const command = request.command.toLowerCase();
    const viewIds = request.view === "All" ? VIEWS.map(view => view.id) : [request.view];
    const getBounds = (objects: THREE.Object3D[]) => {
      const bounds = new THREE.Box3();
      objects.forEach(object => bounds.expandByObject(object));
      return bounds;
    };
    const save = (id: string, camera: THREE.Camera, controls: OrbitControls) => {
      const history = viewHistoryRef.current[id] ?? (viewHistoryRef.current[id] = []);
      history.push({ position: camera.position.clone(), target: controls.target.clone(), zoom: camera instanceof THREE.OrthographicCamera ? camera.zoom : 1 });
      if (history.length > 30) history.shift();
    };
    const fit = (id: string, bounds: THREE.Box3) => {
      const camera = cameraRefs.current[id];
      const controls = controlsRefs.current[id];
      if (!camera || !controls || bounds.isEmpty()) return false;
      save(id, camera, controls);
      const center = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      const radius = Math.max(size.length() * 0.5, 0.15);
      controls.target.copy(center);
      if (camera instanceof THREE.PerspectiveCamera) {
        const distance = Math.max(radius / Math.sin(THREE.MathUtils.degToRad(camera.fov * 0.5)) * 1.18, 1.5);
        const direction = camera.position.clone().sub(controls.target).normalize();
        if (direction.lengthSq() < 0.001) direction.set(1, -1, 0.7).normalize();
        camera.position.copy(center).add(direction.multiplyScalar(distance));
      } else if (camera instanceof THREE.OrthographicCamera) {
        const largest = Math.max(size.x, size.y, size.z, 0.2);
        camera.zoom = THREE.MathUtils.clamp(2.8 / (largest * 0.72), 0.25, 8);
        camera.updateProjectionMatrix();
      }
      camera.lookAt(center);
      controls.update();
      drawCallbacksRef.current[id]?.();
      return true;
    };
    if (command === "ze" || command === "zea") {
      const model = modelRootRef.current;
      if (!model) { onActionRef.current("commandFailed"); return; }
      const bounds = getBounds([model]);
      const targets = command === "zea" ? VIEWS.map(view => view.id) : viewIds;
      const applied = targets.filter(id => fit(id, bounds)).length;
      onActionRef.current(command === "ze" && applied === 1 ? "ze" : command === "zea" && applied === 4 ? "zea" : "commandFailed");
    } else if (command === "zs") {
      if (!selectedMeshesRef.current.length) { onActionRef.current("selectionRequired"); return; }
      const applied = fit(request.view, getBounds(selectedMeshesRef.current));
      onActionRef.current(applied ? "zs" : "commandFailed");
    } else if (command === "undoview") {
      let restored = 0;
      viewIds.forEach(id => {
        const camera = cameraRefs.current[id];
        const controls = controlsRefs.current[id];
        const previous = viewHistoryRef.current[id]?.pop();
        if (!camera || !controls || !previous) return;
        camera.position.copy(previous.position);
        controls.target.copy(previous.target);
        if (camera instanceof THREE.OrthographicCamera) { camera.zoom = previous.zoom; camera.updateProjectionMatrix(); }
        camera.lookAt(controls.target);
        controls.update();
        drawCallbacksRef.current[id]?.();
        restored += 1;
      });
      onActionRef.current(restored ? "undoView" : "commandFailed");
    } else if (command === "pan" || command === "zoom") {
      const controls = controlsRefs.current[request.view];
      if (!controls) { onActionRef.current("commandFailed"); return; }
      commandModeRef.current = { mode: command, viewId: request.view, originalLeft: controls.mouseButtons.LEFT };
      controls.mouseButtons.LEFT = command === "pan" ? THREE.MOUSE.PAN : THREE.MOUSE.DOLLY;
      onActionRef.current(command === "pan" ? "panMode" : "zoomMode");
    }
  }, [props.commandRequest?.token]);

  // El zoom es informativo; no sincronizarlo entre viewports evita que el estado React
  // reposicione la cámara durante un gesto y produzca saltos o pérdida de control.
  const pointerStart = useRef<Record<string, { x: number; y: number; shift: boolean; button: number } | null>>({});
  const manualPanRef = useRef<{ pointerId: number; viewId: string; startX: number; startY: number; lastX: number; lastY: number; moved: boolean } | null>(null);
  const getPerspectivePanOffset = (camera: THREE.PerspectiveCamera, target: THREE.Vector3, deltaX: number, deltaY: number, viewportHeight: number) => {
    camera.updateMatrixWorld(true);
    const distance = Math.max(camera.position.distanceTo(target), camera.near);
    const worldUnitsPerPixel = (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))) / Math.max(viewportHeight, 1);
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    return right.multiplyScalar(-deltaX * worldUnitsPerPixel).add(up.multiplyScalar(deltaY * worldUnitsPerPixel));
  };
  const view = (item: (typeof VIEWS)[number]) => {
    const isActive = props.activeView === item.id;
    const isMax = props.maximized === item.id;
    return <section key={item.id} className={"group flex min-h-[210px] min-w-0 flex-col overflow-hidden rounded-xl border bg-[#171d25] transition " + (isActive ? "border-[#c9a15c] ring-1 ring-[#c9a15c]/20" : "border-white/10") + (props.demoAction && ((props.demoAction === "panTop" || props.demoAction === "zoomOrtho") ? item.id === "Top" : item.id === "Perspective") ? " shadow-[0_0_0_2px_rgba(217,182,111,.45)]" : "")}>
      <button type="button" onClick={() => props.onActivate(item.id)} onDoubleClick={() => { const restoring = props.maximized === item.id; props.onMaximize(item.id); props.onAction(restoring ? "restore" : "maximize"); }} className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#242b35] px-3 py-2 text-left">
        <span className="text-[10px] font-bold tracking-[.13em] text-slate-200">{item.title}</span><span className="text-[9px] text-slate-500">{item.subtitle}</span>
      </button>
      <div ref={el => { hostRefs.current[item.id] = el; }} onWheelCapture={() => { lastWheelAtRef.current[item.id] = Date.now(); }} onPointerDownCapture={(e) => {
          props.onActivate(item.id);
          lastWheelAtRef.current[item.id] = 0;
          const controls = controlsRefs.current[item.id];
          if (item.id === "Perspective" && e.button === 2 && e.shiftKey && cameraRefs.current[item.id] instanceof THREE.PerspectiveCamera && controls) {
            e.preventDefault();
            e.stopPropagation();
            pointerStart.current[item.id] = null;
            manualPanRef.current = { pointerId: e.pointerId, viewId: item.id, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false };
            try { e.currentTarget.setPointerCapture(e.pointerId); } catch { manualPanRef.current = null; }
            return;
          }
          pointerStart.current[item.id] = { x: e.clientX, y: e.clientY, shift: e.shiftKey, button: e.button };
          if (controls && e.button === 2) {
            if (item.id === "Perspective") {
              // Rhino: RMB orbita, Ctrl+RMB zoom. Shift+RMB se gestiona
              // explícitamente en el viewport para no depender del estado interno del damping.
              controls.mouseButtons.RIGHT = e.ctrlKey ? THREE.MOUSE.DOLLY : THREE.MOUSE.ROTATE;
            } else {
              // En vistas paralelas RMB desplaza; Ctrl+Shift+RMB permite rotar.
              const rotateParallel = e.ctrlKey && e.shiftKey;
              controls.mouseButtons.RIGHT = rotateParallel ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
              controls.enableRotate = rotateParallel;
            }
          }
        }} onPointerMoveCapture={(e) => {
          const gesture = manualPanRef.current;
          if (!gesture || gesture.pointerId !== e.pointerId || gesture.viewId !== item.id) return;
          e.preventDefault();
          e.stopPropagation();
          const camera = cameraRefs.current[item.id];
          const controls = controlsRefs.current[item.id];
          const host = hostRefs.current[item.id];
          if (!(camera instanceof THREE.PerspectiveCamera) || !controls || !host) return;
          const deltaX = e.clientX - gesture.lastX;
          const deltaY = e.clientY - gesture.lastY;
          if (Math.abs(e.clientX - gesture.startX) + Math.abs(e.clientY - gesture.startY) > 3) gesture.moved = true;
          if (deltaX !== 0 || deltaY !== 0) {
            const offset = getPerspectivePanOffset(camera, controls.target, deltaX, deltaY, host.clientHeight);
            camera.position.add(offset);
            controls.target.add(offset);
            camera.lookAt(controls.target);
            camera.updateMatrixWorld(true);
            controls.update();
            drawCallbacksRef.current[item.id]?.();
          }
          gesture.lastX = e.clientX;
          gesture.lastY = e.clientY;
        }} onPointerUpCapture={(e) => {
          const gesture = manualPanRef.current;
          if (!gesture || gesture.pointerId !== e.pointerId || gesture.viewId !== item.id) return;
          e.preventDefault();
          e.stopPropagation();
          manualPanRef.current = null;
          try { if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* El navegador puede liberar la captura antes del evento. */ }
          if (gesture.moved) onActionRef.current("panPerspective");
        }} onPointerCancelCapture={(e) => {
          if (manualPanRef.current?.pointerId === e.pointerId) manualPanRef.current = null;
          const commandMode = commandModeRef.current;
          if (commandMode?.viewId === item.id) {
            const controls = controlsRefs.current[item.id];
            if (controls) controls.mouseButtons.LEFT = commandMode.originalLeft;
            commandModeRef.current = null;
            onActionRef.current("commandCancelled");
          }
        }} onContextMenu={(e) => e.preventDefault()} onPointerUp={(e) => { const start = pointerStart.current[item.id];
          const controls = controlsRefs.current[item.id];
          if (start && e.button === 0 && Math.abs(e.clientX-start.x)+Math.abs(e.clientY-start.y)<5) {
            const camera = cameraRefs.current[item.id];
            const model = modelRootRef.current;
            const host = hostRefs.current[item.id];
            if (camera && model && host) {
              const rect = host.getBoundingClientRect();
              const pointer = new THREE.Vector2(((e.clientX-rect.left)/rect.width)*2-1, -((e.clientY-rect.top)/rect.height)*2+1);
              const raycaster = new THREE.Raycaster();
              raycaster.setFromCamera(pointer, camera);
              const lockedIds = new Set(props.lockedObjectIds ?? []);
              const hits = raycaster.intersectObject(model, true);
              const firstVisibleHit = hits.find(hit => hit.object instanceof THREE.Mesh && hit.object.visible);
              const firstHit = firstVisibleHit && !lockedIds.has(String(firstVisibleHit.object.userData["fadilabId"] ?? firstVisibleHit.object.uuid)) ? firstVisibleHit : undefined;
              if (firstVisibleHit?.object instanceof THREE.Mesh && lockedIds.has(String(firstVisibleHit.object.userData["fadilabId"] ?? firstVisibleHit.object.uuid))) {
                const protectedMesh = firstVisibleHit.object;
                props.onBlockedSelectionAttempt?.({
                  id: String(protectedMesh.userData["fadilabId"] ?? protectedMesh.uuid),
                  name: protectedMesh.name || "Malla sin nombre",
                });
              }
              if (firstHit && firstHit.object instanceof THREE.Mesh) {
                const mesh = firstHit.object;
                selectedMeshesRef.current = e.shiftKey
                  ? (selectedMeshesRef.current.includes(mesh) ? selectedMeshesRef.current.filter(item => item !== mesh) : [...selectedMeshesRef.current, mesh])
                  : [mesh];
                if (selectionHelperRef.current && sceneRef.current) {
                  sceneRef.current.remove(selectionHelperRef.current);
                  selectionHelperRef.current.geometry.dispose();
                  const material = selectionHelperRef.current.material;
                  if (Array.isArray(material)) material.forEach(item => item.dispose()); else material.dispose();
                }
                const helperTarget = selectedMeshesRef.current[0];
                if (helperTarget) {
                  selectionHelperRef.current = new THREE.BoxHelper(helperTarget, 0xffcc66);
                  sceneRef.current?.add(selectionHelperRef.current);
                } else {
                  selectionHelperRef.current = null;
                }
                onSelectionChangeRef.current?.(selectedMeshesRef.current.map(item => ({ id: String(item.userData["fadilabId"] ?? item.uuid), name: item.name || "Malla sin nombre" })));
                Object.values(drawCallbacksRef.current).forEach(draw => draw());
              } else if (!e.shiftKey) {
                selectedMeshesRef.current = [];
                if (selectionHelperRef.current && sceneRef.current) {
                  sceneRef.current.remove(selectionHelperRef.current);
                  selectionHelperRef.current.geometry.dispose();
                  const material = selectionHelperRef.current.material;
                  if (Array.isArray(material)) material.forEach(item => item.dispose()); else material.dispose();
                  selectionHelperRef.current = null;
                }
                onSelectionChangeRef.current?.([]);
                Object.values(drawCallbacksRef.current).forEach(draw => draw());
              }
            }
          }
          if (controls && item.id === "Perspective") controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
          if (controls && item.id !== "Perspective") { controls.mouseButtons.RIGHT = THREE.MOUSE.PAN; controls.enableRotate = false; }
          if (!start || Math.abs(e.clientX-start.x)+Math.abs(e.clientY-start.y)<5) return; }} className="relative min-h-0 flex-1 bg-[#10161e]" style={{ touchAction: "none" }}>
        <div className="pointer-events-none absolute bottom-2 left-3 z-10 text-[10px] font-medium uppercase tracking-wider text-slate-500">{item.id === "Perspective" ? "PERSPECTIVE · ACTIVE CAMERA" : item.id.toUpperCase() + " · ORTHOGRAPHIC"}</div>
        {item.id === "Perspective" && <div className="pointer-events-none absolute right-2 top-2 z-10 rounded-md border border-white/10 bg-black/25 px-2 py-1 text-[9px] text-slate-400">Rhino · RMB orbit · Shift+RMB pan · Ctrl+RMB zoom · wheel zoom</div>}{modelLoadError && <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center"><div className="rounded-lg border border-red-400/30 bg-red-950/75 px-4 py-3 text-center text-xs text-red-200">No se pudo cargar o encuadrar el modelo 3D. Comprueba el archivo GLB.</div></div>}{props.demoAction && ((props.demoAction === "panTop" || props.demoAction === "zoomOrtho") ? item.id === "Top" : item.id === "Perspective") && <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center"><div className="rounded-full border border-amber-200/50 bg-[#c5a15a]/15 px-4 py-2 text-[10px] font-semibold uppercase tracking-[.16em] text-amber-100 backdrop-blur-sm">Demostración · observa el movimiento</div></div>}
      </div>
    </section>;
  };
  const visibleViews = props.singleView ? VIEWS.filter(v => v.id === props.singleView) : VIEWS.filter(v => !props.maximized || v.id === props.maximized);
  return <div className={"grid min-h-0 gap-2 " + (props.singleView ? "h-full min-h-[480px] grid-cols-1" : props.maximized ? "h-[min(84vh,calc(100dvh-150px))] min-h-[360px] grid-cols-1" : "grid-cols-1 md:grid-cols-2")}>{visibleViews.map(view)}</div>;
}
