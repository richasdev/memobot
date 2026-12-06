import { useEffect, useRef } from "react";
import * as THREE from "three";

function roundedRect(width: number, height: number, radius: number) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

function makePaper(width: number, height: number, color: string, depth = 0.1) {
  const geometry = new THREE.ExtrudeGeometry(roundedRect(width, height, 0.18), {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.035,
    bevelThickness: 0.035,
    curveSegments: 8,
  });
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.01 });
  return new THREE.Mesh(geometry, material);
}

export function ProductScene() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = host.current;
    if (!root) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      window.dispatchEvent(new Event("memobot:webgl-unavailable"));
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
    camera.position.set(0, 0.1, 9.2);

    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.setAttribute("role", "presentation");
    root.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xfff1d8, 0x183a2f, 2.3));
    const key = new THREE.DirectionalLight(0xffd4a2, 3.3);
    key.position.set(-3, 5, 7);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xa9c6a0, 2.1);
    rim.position.set(4, -2, -1);
    scene.add(rim);

    const group = new THREE.Group();
    scene.add(group);
    const backSheet = makePaper(3.0, 4.1, "#d9e3d2", 0.055);
    backSheet.position.set(-0.72, 0.42, -0.45);
    backSheet.rotation.z = -0.18;
    group.add(backSheet);

    const page = makePaper(3.05, 4.2, "#f8f0e2", 0.12);
    page.position.set(0.15, -0.02, 0.12);
    page.rotation.z = 0.045;
    group.add(page);

    const ink = new THREE.MeshStandardMaterial({ color: "#3d463b", roughness: 0.7 });
    const accent = new THREE.MeshStandardMaterial({ color: "#bd4b1a", roughness: 0.65 });
    const gold = new THREE.MeshStandardMaterial({ color: "#c9913d", roughness: 0.48, metalness: 0.12 });
    const details: THREE.Object3D[] = [];

    // Notebook ruling and a restrained red margin make the entire slab read as a page.
    for (let i = 0; i < 7; i++) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(2.15 - (i % 3) * 0.2, 0.018, 0.015), new THREE.MeshStandardMaterial({ color: "#c9c6b8", roughness: 0.9, transparent: true, opacity: 0.7 }));
      line.position.set(0.22, 0.62 - i * 0.43, 0.31);
      group.add(line);
      details.push(line);
    }
    const margin = new THREE.Mesh(new THREE.BoxGeometry(0.018, 3.05, 0.016), accent);
    margin.position.set(-0.88, -0.08, 0.31);
    group.add(margin);
    details.push(margin);

    // Memo's face and star are small accents within the notebook surface.
    const eyeGeometry = new THREE.SphereGeometry(0.075, 20, 16);
    for (const x of [-0.24, 0.31]) {
      const eye = new THREE.Mesh(eyeGeometry, ink);
      eye.position.set(x, -0.92, 0.34);
      group.add(eye);
      details.push(eye);
    }
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI * i) / 5 - Math.PI / 2;
      const radius = i % 2 === 0 ? 0.27 : 0.12;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) starShape.moveTo(px, py); else starShape.lineTo(px, py);
    }
    starShape.closePath();
    const star = new THREE.Mesh(new THREE.ShapeGeometry(starShape), gold);
    star.position.set(0.9, -0.89, 0.34);
    group.add(star);
    details.push(star);

    const coilGeometry = new THREE.TorusGeometry(0.105, 0.026, 8, 24, Math.PI * 1.55);
    const coilMaterial = new THREE.MeshStandardMaterial({ color: "#b97540", roughness: 0.42, metalness: 0.22 });
    for (let i = 0; i < 5; i++) {
      const coil = new THREE.Mesh(coilGeometry, coilMaterial);
      coil.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      coil.position.set(-0.82 + i * 0.42, 2.04, 0.16);
      group.add(coil);
      details.push(coil);
    }

    const orbiters: THREE.Mesh[] = [];
    const orbitSpecs = [
      { w: 1.12, h: 1.55, c: "#fffaf0", x: -2.05, y: -1.55, z: -0.6, rz: -0.28 },
      { w: 0.9, h: 1.22, c: "#d7dfcf", x: 1.95, y: 1.35, z: -0.9, rz: 0.3 },
      { w: 0.73, h: 0.9, c: "#c27b4c", x: 1.95, y: -1.75, z: -0.3, rz: -0.34 },
    ];
    for (const spec of orbitSpecs) {
      const sheet = makePaper(spec.w, spec.h, spec.c, 0.045);
      sheet.position.set(spec.x, spec.y, spec.z);
      sheet.rotation.z = spec.rz;
      group.add(sheet);
      orbiters.push(sheet);
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let raf = 0;
    let disposed = false;
    const startedAt = performance.now();

    const resize = () => {
      if (!root.clientWidth || !root.clientHeight) return;
      renderer.setSize(root.clientWidth, root.clientHeight, false);
      camera.aspect = root.clientWidth / root.clientHeight;
      camera.position.z = camera.aspect < 0.8 ? 10.8 : 9.2;
      camera.updateProjectionMatrix();
      if (!visible || reduceMotion.matches) renderer.render(scene, camera);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(root);
    resize();

    const render = (now: number) => {
      if (disposed || !visible) return;
      const rect = root.getBoundingClientRect();
      const viewportTravel = (rect.top + rect.height / 2 - window.innerHeight / 2) / (window.innerHeight + rect.height);
      const elapsed = (now - startedAt) / 1000;
      if (!reduceMotion.matches) {
        group.rotation.y = THREE.MathUtils.clamp(-viewportTravel * 0.7, -0.42, 0.42) + Math.sin(elapsed * 0.32) * 0.035;
        group.rotation.x = THREE.MathUtils.clamp(viewportTravel * 0.22, -0.16, 0.16) + Math.sin(elapsed * 0.24) * 0.018;
        group.position.y = -viewportTravel * 0.28 + Math.sin(elapsed * 0.55) * 0.055;
        group.rotation.z = Math.sin(elapsed * 0.22) * 0.012;
        orbiters.forEach((mesh, index) => { mesh.rotation.z += Math.sin(elapsed * 0.4 + index) * 0.0005; });
      } else {
        group.rotation.set(0.02, -0.14, 0);
        group.position.y = 0;
      }
      renderer.render(scene, camera);
      if (!reduceMotion.matches) raf = requestAnimationFrame(render);
    };
    const start = () => { if (!visible || reduceMotion.matches) return; cancelAnimationFrame(raf); raf = requestAnimationFrame(render); };
    const stop = () => { visible = false; cancelAnimationFrame(raf); };
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        if (reduceMotion.matches) { group.rotation.set(0.02, -0.14, 0); renderer.render(scene, camera); }
        else start();
      } else stop();
    }, { rootMargin: "120px 0px", threshold: 0.01 });
    visibilityObserver.observe(root);
    const motionChange = () => {
      cancelAnimationFrame(raf);
      if (visible) {
        if (reduceMotion.matches) { group.rotation.set(0.02, -0.14, 0); renderer.render(scene, camera); }
        else start();
      }
    };
    reduceMotion.addEventListener("change", motionChange);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      visibilityObserver.disconnect();
      resizeObserver.disconnect();
      reduceMotion.removeEventListener("change", motionChange);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      ink.dispose();
      accent.dispose();
      coilMaterial.dispose();
    };
  }, []);

  return <div ref={host} className="product-scene" aria-hidden="true" />;
}
