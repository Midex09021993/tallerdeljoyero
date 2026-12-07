import { Reflector } from "three/examples/jsm/objects/Reflector.js";

export interface AurumGroundController {
  mesh: any;
  hdriGround?: any;
  setVisible: (visible: boolean) => void;
  setBakedShadowVisible: (visible: boolean) => void;
  setMaterial: (config: { color?: number; roughness?: number; metalness?: number }) => void;
  setShadowIntensity: (intensity: number) => void;
  setReflectionEnabled: (enabled: boolean) => void;
  setReflectionQuality: (quality: "interactive" | "settled") => void;
  getReflectionDiagnostics: () => { enabled: boolean; quality: "interactive" | "settled"; resolution: number; strength: number };
  setSurfacePreset: (preset: "matte" | "porcelain" | "satin" | "mirror" | "obsidian", strength?: number) => void;
  setHdriGroundTexture: (texture:any) => void;
  setHdriGroundEnabled: (enabled:boolean) => void;
  updateFromPreset: (preset: any) => void;
  positionUnderModel: (box: any) => void;
  positionBakedShadow: (box:any) => void;
  dispose: () => void;
}

export function createAurumGround(THREE: any, scene: any): AurumGroundController {
  // Seamless studio floor: on the standard white presentation backdrop the
  // finite plane must not reveal a hard polygon edge. Reflection presets can
  // explicitly restore their authored floor appearance below.
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 1,
    clearcoat: 0,
    clearcoatRoughness: 1,
    envMapIntensity: 0.75,
    transparent: true,
    opacity: .06,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -.02;
  mesh.renderOrder = -1;
  mesh.receiveShadow = true;
  scene.add(mesh);

  let hdriGround:any = null;
  let mirrorSurface:any = null;
  const textureLoader = new THREE.TextureLoader();
  const porcelainBaseColor = textureLoader.load('/aurum/textures/ground/porcelain/porcelanato_basecolor.png');
  const porcelainRoughness = textureLoader.load('/aurum/textures/ground/porcelain/porcelanato_roughness.png');
  const porcelainNormal = textureLoader.load('/aurum/textures/ground/porcelain/porcelanato_normal.png');
  porcelainBaseColor.colorSpace = THREE.SRGBColorSpace;
  porcelainRoughness.colorSpace = THREE.NoColorSpace;
  porcelainNormal.colorSpace = THREE.NoColorSpace;
  for (const texture of [porcelainBaseColor, porcelainRoughness, porcelainNormal]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    // Keep the ceramic grain extremely fine across the studio floor; the
    // previous 3x3 tiling made the surface read as a tiled bathroom floor.
    texture.repeat.set(1.15, 1.15);
    texture.anisotropy = 8;
  }
  let mirrorStrength = 0.26;
  const activeReflectionTint = new THREE.Color(0xffffff);
  let settledReflectionBlur = 0.35;
  let activeSurfacePreset: "matte" | "porcelain" | "satin" | "mirror" | "obsidian" = "matte";
  const SURFACE_REFLECTION_PROFILES = {
    matte: { enabled: false, strength: 0, tint: 0xffffff, blur: 0.35 },
    obsidian: { enabled: true, strength: 0.24, tint: 0xd8d2c5, blur: 0.72 },
    porcelain: { enabled: true, strength: 0.28, tint: 0xfffcf4, blur: 0.62 },
    satin: { enabled: true, strength: 0.22, tint: 0xf1efeb, blur: 0.82 },
    mirror: { enabled: true, strength: 0.5, tint: 0xffffff, blur: 0.12 },
  } as const;
  const applySurfaceReflectionProfile = (preset: keyof typeof SURFACE_REFLECTION_PROFILES, strengthOverride?: number) => {
    const profile = SURFACE_REFLECTION_PROFILES[preset];
    mirrorStrength = Math.max(0, Math.min(1, strengthOverride ?? profile.strength));
    activeReflectionTint.setHex(profile.tint);
    settledReflectionBlur = profile.blur;
    reflectionShader.uniforms.color.value.copy(activeReflectionTint);
    reflectionShader.uniforms.strength.value = mirrorStrength;
    reflectionShader.uniforms.blurRadius.value = reflectionQuality === "interactive" ? settledReflectionBlur * 1.6 : settledReflectionBlur;
  };
  let presetReflectionRequested = false;
  let reflectionEnabledOverride: boolean | null = null;
  let reflectionQuality: "interactive" | "settled" = "settled";
  let reflectionResolution = 1280;
  const SIGNATURE_PORCELAIN_COLOR = 0xfffdf7;
  const SIGNATURE_PORCELAIN_ROUGHNESS = 0.3;
  const SIGNATURE_PORCELAIN_CLEARCOAT = 0.58;
  const reflectionShader = {
    name: "AurumSoftPlanarReflection",
    uniforms: {
      color: { value: new THREE.Color(0xffffff) },
      tDiffuse: { value: null },
      textureMatrix: { value: new THREE.Matrix4() },
      resolution: { value: new THREE.Vector2(reflectionResolution, reflectionResolution) },
      strength: { value: mirrorStrength },
      blurRadius: { value: 0.55 },
    },
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      void main() {
        vUv = textureMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform vec2 resolution;
      uniform float strength;
      uniform float blurRadius;
      varying vec4 vUv;
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        vec2 uv = vUv.xy / max(vUv.w, 0.00001);
        vec2 texel = blurRadius / max(resolution, vec2(1.0));
        vec3 reflected = texture2D(tDiffuse, uv).rgb * 0.40;
        reflected += texture2D(tDiffuse, uv + vec2(texel.x, 0.0)).rgb * 0.15;
        reflected += texture2D(tDiffuse, uv - vec2(texel.x, 0.0)).rgb * 0.15;
        reflected += texture2D(tDiffuse, uv + vec2(0.0, texel.y)).rgb * 0.15;
        reflected += texture2D(tDiffuse, uv - vec2(0.0, texel.y)).rgb * 0.15;
        float edgeFade = smoothstep(0.02, 0.12, uv.y) * (1.0 - smoothstep(0.58, 0.96, uv.y));
        float alpha = clamp(strength * edgeFade, 0.0, 0.85);
        gl_FragColor = vec4(reflected * color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  };
  const removeMirror = () => {
    if (!mirrorSurface) return;
    scene.remove(mirrorSurface);
    mirrorSurface.geometry?.dispose?.();
    mirrorSurface.dispose?.();
    mirrorSurface = null;
  };
  const createMirror = () => {
    if (mirrorSurface) return;
    mirrorSurface = new Reflector(new THREE.PlaneGeometry(200, 200), {
      clipBias: 0.003,
      textureWidth: reflectionResolution,
      textureHeight: reflectionResolution,
      multisample: 0,
      color: 0xffffff,
      shader: reflectionShader,
    });
    mirrorSurface.rotation.x = -Math.PI / 2;
    mirrorSurface.position.y = mesh.position.y + 0.003;
    mirrorSurface.renderOrder = -0.25;
    mirrorSurface.visible = mesh.visible;
    const reflectionMaterial = mirrorSurface.material;
    reflectionMaterial.transparent = true;
    reflectionMaterial.depthWrite = false;
    reflectionMaterial.uniforms.strength.value = mirrorStrength;
    reflectionMaterial.uniforms.color.value.copy(activeReflectionTint);
    reflectionMaterial.uniforms.resolution.value.set(reflectionResolution, reflectionResolution);
    reflectionMaterial.uniforms.blurRadius.value = reflectionQuality === "interactive" ? settledReflectionBlur * 1.6 : settledReflectionBlur;
    reflectionMaterial.needsUpdate = true;
    scene.add(mirrorSurface);
  };
  const syncReflection = () => {
    const enabled = SURFACE_REFLECTION_PROFILES[activeSurfacePreset].enabled && (reflectionEnabledOverride ?? (presetReflectionRequested || activeSurfacePreset !== "matte")) && mesh.visible;
    if (!enabled) {
      removeMirror();
      return;
    }
    createMirror();
    if (mirrorSurface) {
      mirrorSurface.visible = true;
      const reflectionMaterial = mirrorSurface.material;
      reflectionMaterial.uniforms.strength.value = mirrorStrength;
      reflectionMaterial.uniforms.color.value.copy(activeReflectionTint);
      reflectionMaterial.uniforms.blurRadius.value = reflectionQuality === "interactive" ? settledReflectionBlur * 1.6 : settledReflectionBlur;
    }
  };
  let hdriGroundTexture:any = null;
  let bakedShadowUserVisible = true;
  let bakedShadowPositioned = false;
  let presetGroundVisible = true;
  let presetShadowVisible = false;
  // The floor control starts enabled in the UI; keep it visible even when a scene preset hides its floor.
  let groundVisibilityOverride: boolean | null = true;
  let hdriGroundEnabled = false;
  // Start with a neutral matte surface. Scene presets own the initial floor
  // appearance; Obsidian is opt-in and must never override a white studio scene.
  material.map = null;
  material.roughnessMap = null;
  material.normalMap = null;
  material.normalScale?.set?.(1, 1);
  material.roughness = 1;
  material.metalness = 0;
  material.clearcoat = 0;
  material.clearcoatRoughness = 1;
  material.color.setHex(0xffffff);
  material.transparent = false;
  material.opacity = 1;
  material.depthWrite = true;
  const syncGroundVisibility = () => {
    const visible = groundVisibilityOverride ?? presetGroundVisible;
    mesh.visible = visible;
    // Never reveal the procedural shadow until it has been positioned against real model bounds.
    bakedShadow.visible = visible && bakedShadowPositioned && bakedShadowUserVisible && presetShadowVisible;
    // The HDRI studio floor is a separate mesh; keep it under the same user toggle.
    if (hdriGround) hdriGround.visible = visible;
    if (mirrorSurface) mirrorSurface.visible = visible;
    if (!visible) removeMirror();
    else syncReflection();
  };
  const shadowSize=128;
  const shadowData=new Uint8Array(shadowSize*shadowSize*4);
  for(let sy=0;sy<shadowSize;sy++) for(let sx=0;sx<shadowSize;sx++){
    const dx=(sx/(shadowSize-1))*.5-.25, dy=(sy/(shadowSize-1))-.5;
    const radial=Math.max(0,1-Math.sqrt((dx/.25)*(dx/.25)+(dy/.5)*(dy/.5)));
    const alpha=Math.pow(radial,1.8)*255;
    const i=(sy*shadowSize+sx)*4; shadowData[i]=0; shadowData[i+1]=0; shadowData[i+2]=0; shadowData[i+3]=Math.round(alpha);
  }
  const bakedShadowTexture=new THREE.DataTexture(shadowData,shadowSize,shadowSize,THREE.RGBAFormat,THREE.UnsignedByteType);
  bakedShadowTexture.colorSpace=THREE.NoColorSpace; bakedShadowTexture.minFilter=THREE.LinearFilter; bakedShadowTexture.magFilter=THREE.LinearFilter; bakedShadowTexture.needsUpdate=true;
  // Map the normalized UI/preset intensity to a photographic opacity curve.
  // Unlike the previous hard minimum, this reaches true zero without a visible
  // opacity jump; the default 0.22 preset retains approximately its prior look.
  const getBakedShadowOpacity = (intensity: unknown) => {
    const value = Number(intensity);
    if (!Number.isFinite(value)) return 0;
    const strength = Math.max(0, Math.min(1, value));
    const curve = 5.5;
    return 0.32 * (1 - Math.exp(-curve * strength)) / (1 - Math.exp(-curve));
  };
  const bakedShadowMaterial = new THREE.MeshBasicMaterial({map:bakedShadowTexture,color:0x000000,transparent:true,opacity:.26,depthWrite:false,depthTest:true,toneMapped:false});
  const bakedShadow = new THREE.Mesh(new THREE.PlaneGeometry(1,1),bakedShadowMaterial);
  bakedShadow.rotation.x = -Math.PI / 2;
  bakedShadow.renderOrder = -0.5;
  bakedShadow.visible = false;
  scene.add(bakedShadow);

  const updateHdriGround = () => {
    if (hdriGround) {
      scene.remove(hdriGround);
      hdriGround.geometry?.dispose?.();
      hdriGround.material?.dispose?.();
      hdriGround = null;
    }
    if (!hdriGroundEnabled || !hdriGroundTexture) return;
    const radius = 20;
    const geometry = new THREE.SphereGeometry(radius, 64, 32, 0, Math.PI * 2, 0, Math.PI * .5);
    const materialHdri = new THREE.MeshBasicMaterial({
      map: hdriGroundTexture,
      side: THREE.BackSide,
      transparent: true,
      opacity: .9,
      depthWrite: false
    });
    hdriGround = new THREE.Mesh(geometry, materialHdri);
    hdriGround.rotation.x = Math.PI;
    hdriGround.renderOrder = -10;
    scene.add(hdriGround);
    syncGroundVisibility();
  };

  return {
    mesh,
    get hdriGround() { return hdriGround; },
    setVisible(visible) {
      groundVisibilityOverride = visible;
      syncGroundVisibility();
    },
    setBakedShadowVisible(visible) {
      bakedShadowUserVisible = visible;
      syncGroundVisibility();
    },
    setMaterial(config) {
      if (config.color !== undefined) mesh.material.color.setHex(config.color);
      if (config.roughness !== undefined) mesh.material.roughness = Math.max(0, Math.min(1, config.roughness));
      if (config.metalness !== undefined) mesh.material.metalness = Math.max(0, Math.min(1, config.metalness));
      mesh.material.needsUpdate = true;
    },
    setSurfacePreset(preset, strength) {
      activeSurfacePreset = preset;
      applySurfaceReflectionProfile(preset, strength);
      // Keep the reflector alive across reflective finish changes. Recreating
      // its GPU target on every selection caused some finishes to lose output.
      mesh.material.map = null;
      mesh.material.roughnessMap = null;
      mesh.material.normalMap = null;
      mesh.material.normalScale?.set?.(1, 1);
      mesh.material.transparent = false;
      mesh.material.opacity = 1;
      mesh.material.depthWrite = true;
      if (preset === "matte") {
        // Matte is a fully visible studio floor; it intentionally has no planar reflection.
        mesh.material.color.setHex(0xf3f2ef);
        mesh.material.roughness = 1;
        mesh.material.metalness = 0;
        mesh.material.clearcoat = 0;
        mesh.material.clearcoatRoughness = 1;
      } else if (preset === "mirror") {
        mesh.material.color.setHex(0xffffff);
        mesh.material.roughness = 0;
        mesh.material.metalness = 0;
        mesh.material.clearcoat = 0;
        mesh.material.clearcoatRoughness = 1;
        createMirror();
      } else if (preset === "obsidian") {
        mesh.material.color.setHex(0x101216);
        mesh.material.roughness = 0.18;
        mesh.material.metalness = 0.08;
        mesh.material.clearcoat = 0.92;
        mesh.material.clearcoatRoughness = 0.12;
      } else if (preset === "porcelain") {
        mesh.material.color.setHex(SIGNATURE_PORCELAIN_COLOR);
        mesh.material.map = porcelainBaseColor;
        mesh.material.roughnessMap = porcelainRoughness;
        mesh.material.normalMap = porcelainNormal;
        mesh.material.normalScale?.set?.(0.045, 0.045);
        mesh.material.roughness = SIGNATURE_PORCELAIN_ROUGHNESS;
        mesh.material.metalness = 0;
        mesh.material.clearcoat = SIGNATURE_PORCELAIN_CLEARCOAT;
        mesh.material.clearcoatRoughness = 0.2;
        // Porcelain stays on its PBR + clearcoat finish; no planar reflector.
      } else if (preset === "satin") {
        mesh.material.color.setHex(0xecebe8);
        mesh.material.roughness = 0.42;
        mesh.material.metalness = 0;
        mesh.material.clearcoat = 0.16;
        mesh.material.clearcoatRoughness = 0.38;
      } else {
        mesh.material.color.setHex(0xffffff);
        mesh.material.roughness = 1;
        mesh.material.metalness = 0;
        mesh.material.clearcoat = 0;
        mesh.material.clearcoatRoughness = 1;
      }
      mesh.material.needsUpdate = true;
      syncGroundVisibility();
      // Apply the selected finish's planar reflection immediately.
      // Previously only the mirror preset created a reflector here.
      syncReflection();
    },
    setShadowIntensity(intensity) {
      bakedShadowMaterial.opacity = getBakedShadowOpacity(intensity);
    },
    setReflectionEnabled(enabled) {
      reflectionEnabledOverride = enabled;
      syncReflection();
    },
    setReflectionQuality(quality) {
      reflectionQuality = quality;
      // Full 2K sampling when settled; retain 1280px while the camera moves.
      reflectionResolution = quality === "interactive" ? 1280 : 2048;
      if (mirrorSurface) {
        const target = mirrorSurface.getRenderTarget?.();
        target?.setSize?.(reflectionResolution, reflectionResolution);
        const uniforms = mirrorSurface.material?.uniforms;
        uniforms?.resolution?.value?.set?.(reflectionResolution, reflectionResolution);
        if (uniforms?.blurRadius) uniforms.blurRadius.value = quality === "interactive" ? settledReflectionBlur * 1.6 : settledReflectionBlur;
      }
    },
    getReflectionDiagnostics() {
      return {
        enabled: Boolean(mirrorSurface?.visible),
        quality: reflectionQuality,
        resolution: reflectionResolution,
        strength: mirrorStrength,
      };
    },
    setHdriGroundTexture(texture) {
      hdriGroundTexture = texture;
      updateHdriGround();
    },
    setHdriGroundEnabled(enabled) {
      hdriGroundEnabled = enabled;
      updateHdriGround();
    },
    positionBakedShadow(box) {
      if (!box) return;
      const size = new THREE.Vector3();
      box.getSize(size);
      const center = new THREE.Vector3();
      box.getCenter(center);
      bakedShadow.position.set(center.x, mesh.position.y + .002, center.z);
      const sx=Math.max(size.x*1.12,.12), sz=Math.max(size.z*1.12,.12);
      bakedShadow.scale.set(sx,sz,1);
      bakedShadowPositioned = size.x > .001 && size.z > .001;
      syncGroundVisibility();
    },
    updateFromPreset(preset) {
      if (!preset) return;
      presetGroundVisible = preset.groundVisible !== false;
      presetReflectionRequested = preset.groundReflection === true;
      mesh.userData.aurumGroundReflectionRequested = presetReflectionRequested;
      const groundSize = Number(preset.groundSize);
      mesh.scale.setScalar(Number.isFinite(groundSize) && groundSize > 0 ? groundSize / 40 : 1);
      const shadowStrength = Number.isFinite(Number(preset.shadowIntensity)) ? Number(preset.shadowIntensity) : .22;
      bakedShadowMaterial.opacity = getBakedShadowOpacity(shadowStrength);
      presetShadowVisible = shadowStrength > 0;
      // Apply the scene base color first, then preserve the user's selected
      // photographic surface. Scene changes must never silently reset textures.
      mesh.material.color.setHex(preset.ground ?? 0xffffff);
      mesh.material.roughness = preset.groundRoughness ?? .82;
      mesh.material.metalness = preset.groundMetalness ?? 0;
      mesh.material.clearcoat = 0;
      mesh.material.clearcoatRoughness = 1;
      mesh.material.map = null;
      mesh.material.roughnessMap = null;
      mesh.material.normalMap = null;
      mesh.material.transparent = false;
      mesh.material.opacity = 1;
      mesh.material.depthWrite = true;
      applySurfaceReflectionProfile(activeSurfacePreset);
      if (activeSurfacePreset === "matte") {
        // Keep the exact color/roughness/metalness authored by the scene preset.
      } else if (activeSurfacePreset === "obsidian") {
        mesh.material.color.setHex(0x101216);
        mesh.material.roughness = 0.18;
        mesh.material.metalness = 0.08;
        mesh.material.clearcoat = 0.92;
        mesh.material.clearcoatRoughness = 0.12;
      } else if (activeSurfacePreset === "porcelain") {
        mesh.material.color.setHex(SIGNATURE_PORCELAIN_COLOR);
        mesh.material.map = porcelainBaseColor;
        mesh.material.roughnessMap = porcelainRoughness;
        mesh.material.normalMap = porcelainNormal;
        mesh.material.normalScale?.set?.(0.045, 0.045);
        mesh.material.roughness = SIGNATURE_PORCELAIN_ROUGHNESS;
        mesh.material.metalness = 0;
        mesh.material.clearcoat = SIGNATURE_PORCELAIN_CLEARCOAT;
        mesh.material.clearcoatRoughness = .2;
        // Porcelain remains PBR + clearcoat with its soft planar reflection profile.
      } else if (activeSurfacePreset === "mirror") {
        mesh.material.color.setHex(0xffffff);
        mesh.material.roughness = 0;
        mesh.material.metalness = 0;
        createMirror();
      } else if (activeSurfacePreset === "satin") {
        mesh.material.color.setHex(0xecebe8);
        mesh.material.roughness = .58;
        mesh.material.metalness = 0;
      } else if (activeSurfacePreset === "matte") {
        // Preserve the scene-authored matte floor color and PBR values, but never fade it out.
        mesh.material.opacity = 1;
        mesh.material.transparent = false;
        mesh.material.depthWrite = true;
        mesh.material.metalness = preset.groundMetalness ?? 0;
        mesh.material.clearcoat = 0;
        mesh.material.clearcoatRoughness = 1;
      }
      mesh.material.needsUpdate = true;
      syncGroundVisibility();
      syncReflection();
    },
    positionUnderModel(box) {
      if (!box) return;
      const size = new THREE.Vector3();
      box.getSize(size);
      // Place the top face directly at the model's lowest bound. The former
      // negative offset visibly floated the jewelry above its photographic floor.
      mesh.position.y = box.min.y + 0.001;
      if (mirrorSurface) mirrorSurface.position.y=mesh.position.y+0.003;
      syncReflection();
    },
    dispose() {
      removeMirror();
      scene.remove(mesh);
      mesh.geometry?.dispose?.();
      mesh.material?.dispose?.();
      porcelainBaseColor.dispose?.();
      porcelainRoughness.dispose?.();
      porcelainNormal.dispose?.();
      scene.remove(bakedShadow);
      bakedShadow.geometry?.dispose?.();
      bakedShadow.material?.dispose?.();
      bakedShadowTexture.dispose?.();
      if (hdriGround) {
        scene.remove(hdriGround);
        hdriGround.geometry?.dispose?.();
        hdriGround.material?.dispose?.();
        hdriGround = null;
      }
      hdriGroundTexture?.dispose?.();
      hdriGroundTexture = null;
    }
  };
}
