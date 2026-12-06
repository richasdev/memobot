import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** Cena 3D da história do topo: o Memo (o ícone "Pautado") vira um caderno de verdade.
 *  O progresso do scroll (0..1) conduz quatro capítulos:
 *  0) o caderno flutua e olha o ponteiro; 1) as páginas saem e abrem em leque;
 *  2) as páginas se empilham no "memobot.db", no seu Mac; 3) uma linha liga a pilha ao Claude (MCP). */

const INK = "#1c2330", RULE = "#a9c6ea", MARGIN = "#e5786f", STAR = "#d99a1e";
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d")!; draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const roundRect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

/** Folha pautada com margem vermelha: a face do caderno e as páginas soltas. */
function ruledPage(w: number, h: number, radius: number, title: boolean) {
  return canvasTexture(w, h, (g) => {
    roundRect(g, 0, 0, w, h, radius); g.save(); g.clip();
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
    g.strokeStyle = RULE; g.lineWidth = Math.max(2, w / 170);
    for (let y = h * 0.238; y < h; y += h * 0.0922) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = MARGIN; g.lineWidth = Math.max(2, w / 140); g.beginPath(); g.moveTo(w * 0.16, 0); g.lineTo(w * 0.16, h); g.stroke();
    if (title) { // um título e duas linhas de texto, para parecer uma nota escrita
      g.fillStyle = INK; roundRect(g, w * 0.22, h * 0.13, w * 0.5, h * 0.05, h * 0.025); g.fill();
      g.fillStyle = "#c9cfd8"; roundRect(g, w * 0.22, h * 0.29, w * 0.62, h * 0.025, h * 0.012); g.fill();
      roundRect(g, w * 0.22, h * 0.375, w * 0.44, h * 0.025, h * 0.012); g.fill();
    }
    g.restore();
  });
}
function label(text: string) {
  const font = "600 44px ui-sans-serif, -apple-system, system-ui, sans-serif";
  const probe = document.createElement("canvas").getContext("2d")!; probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + 56, h = 84;
  const tex = canvasTexture(w, h, (g) => {
    g.fillStyle = "rgba(255,255,255,.92)"; roundRect(g, 2, 2, w - 4, h - 4, 18); g.fill();
    g.strokeStyle = "rgba(28,35,48,.14)"; g.lineWidth = 2; g.stroke();
    g.fillStyle = INK; g.font = font; g.textBaseline = "middle"; g.fillText(text, 28, h / 2 + 2);
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set((w / h) * 0.24, 0.24, 1); return sprite;
}
function starShape(r = 1, inner = 0.45) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? r * inner : r; const x = Math.cos(a) * rr, y = -Math.sin(a) * rr; if (i) s.lineTo(x, y); else s.moveTo(x, y); }
  return s;
}

export type StoryScene = { setProgress(p: number): void; setLabels(db: string): void; setActive(on: boolean): void; dispose(): void };

export function createStoryScene(canvas: HTMLCanvasElement, dbText: string): StoryScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100); camera.position.set(0, 0.2, 11);
  scene.add(new THREE.HemisphereLight("#ffffff", "#dfe5ee", 2.1));
  const key = new THREE.DirectionalLight("#ffffff", 1.6); key.position.set(-3, 5, 6); scene.add(key);

  const world = new THREE.Group(); scene.add(world);

  // Caderno: corpo arredondado, face pautada, espiral no topo, olhos e estrela.
  const book = new THREE.Group(); world.add(book);
  const W = 2.8, H = 2.7, D = 0.36;
  const body = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 6, 0.32), new THREE.MeshStandardMaterial({ color: "#f4f6f9", roughness: 0.75 }));
  book.add(body);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, H - 0.06), new THREE.MeshBasicMaterial({ map: ruledPage(1024, 988, 112, false), transparent: true }));
  face.position.z = D / 2 + 0.002; book.add(face);
  // Espiral: quatro cápsulas atravessando a borda de cima, nas mesmas posições do ícone.
  const coilMat = new THREE.MeshStandardMaterial({ color: INK, roughness: 0.4 });
  const coilGeo = new THREE.CapsuleGeometry(0.05, 0.3, 6, 16);
  [-0.61, -0.2, 0.2, 0.61].forEach((x) => {
    const coil = new THREE.Mesh(coilGeo, coilMat); coil.position.set(x, H / 2 - 0.05, D / 2 + 0.03); book.add(coil);
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: INK });
  const eyes = [-0.38, 0.38].map((x) => { const e = new THREE.Mesh(new THREE.CircleGeometry(0.17, 40), eyeMat); e.scale.set(1, 1.56, 1); e.position.set(x, -0.16, D / 2 + 0.006); book.add(e); return e; });
  const star = new THREE.Mesh(new THREE.ShapeGeometry(starShape(0.2)), new THREE.MeshBasicMaterial({ color: STAR }));
  star.position.set(0.78, 0.69, D / 2 + 0.006); book.add(star);

  // Páginas soltas: saem do caderno, abrem em leque e depois se empilham.
  const N = 14; const pageTex = ruledPage(512, 660, 36, true);
  const pageMat = new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.9, side: THREE.DoubleSide, transparent: true, emissive: "#ffffff", emissiveIntensity: 0.1 });
  const pageGeo = new THREE.PlaneGeometry(1.05, 1.36);
  const pileAt = new THREE.Vector3(1.35, -1.2, 0.3);
  const pages = Array.from({ length: N }, (_, i) => {
    const m = new THREE.Mesh(pageGeo, pageMat); world.add(m);
    const a = (i / N) * Math.PI * 2 + 0.3, ring = 2.45 + (i % 3) * 0.38;
    const fan = new THREE.Vector3(Math.cos(a) * ring * 0.8, Math.sin(a) * ring * 0.75, -0.4 - (i % 4) * 0.35);
    const fanRot = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(a) * 0.35, Math.cos(a) * -0.5, (Math.random() - 0.5) * 0.6));
    const pile = new THREE.Vector3(pileAt.x - i * 0.026, pileAt.y + i * 0.045, pileAt.z + i * 0.02);
    const pileRot = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.62, 0.38, 0.06 + (Math.random() - 0.5) * 0.08));
    return { m, fan, fanRot, pile, pileRot, seed: Math.random() * Math.PI * 2 };
  });
  const shadowTex = canvasTexture(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, "rgba(28,35,48,.28)"); r.addColorStop(1, "rgba(28,35,48,0)"); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.9), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.position.set(pileAt.x + 0.05, pileAt.y - 0.5, pileAt.z - 0.2); world.add(shadow);
  // Doca: deitado no mesmo ângulo da pilha, logo acima da última página (afastado pela normal, sem atravessá-la).
  const dockQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.62, 0.38, 0.06));
  const dockAt = new THREE.Vector3(pileAt.x - (N - 1) * 0.026, pileAt.y + (N - 1) * 0.045, pileAt.z + (N - 1) * 0.02)
    .add(new THREE.Vector3(0, 0, 1).applyQuaternion(dockQ).multiplyScalar(0.12));
  const dockN = new THREE.Vector3(0, 0, 1).applyQuaternion(dockQ);
  const dockVia = dockAt.clone().addScaledVector(dockN, 0.9).add(new THREE.Vector3(0, 0.3, 0)); // chega por cima, ao longo da normal
  const parked = new THREE.Vector3(-0.2, 0.95, 1.7); // à frente das folhas (mais perto da câmera) e acima da rota delas
  const dbLabel = label(dbText); dbLabel.position.set(pileAt.x, pileAt.y - 0.78, 0.9); world.add(dbLabel);

  // Ligação MCP: um arco tracejado da pilha até o nó do Claude, com pontos de dados correndo nele.
  const claudeAt = new THREE.Vector3(1.75, 1.6, 0.2);
  const curve = new THREE.QuadraticBezierCurve3(dockAt.clone().add(new THREE.Vector3(0.25, 0.3, 0)), new THREE.Vector3(2.85, 0.5, 0.6), claudeAt);
  const arcGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(80));
  const arc = new THREE.Line(arcGeo, new THREE.LineDashedMaterial({ color: INK, dashSize: 0.09, gapSize: 0.07, transparent: true }));
  arc.computeLineDistances(); world.add(arc);
  const node = new THREE.Group(); node.position.copy(claudeAt); world.add(node);
  const nodeCore = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 32), new THREE.MeshStandardMaterial({ color: STAR, roughness: 0.4, transparent: true }));
  const nodeRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.014, 8, 64), new THREE.MeshBasicMaterial({ color: INK, transparent: true }));
  node.add(nodeCore, nodeRing);
  const claudeLabel = label("Claude · MCP"); claudeLabel.position.set(0, 0.52, 0); node.add(claudeLabel);
  const packets = Array.from({ length: 6 }, () => { const p = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 12), new THREE.MeshBasicMaterial({ color: INK, transparent: true })); world.add(p); return p; });

  // Estado e laço de desenho.
  let progress = 0, shown = 0, active = true, raf = 0, last = performance.now(), time = 0;
  const pointer = new THREE.Vector2(), look = new THREE.Vector2();
  const onPointer = (e: PointerEvent) => { pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };
  addEventListener("pointermove", onPointer, { passive: true });

  // Celular: a cena cabe no espaço livre entre o cabeçalho e o card de texto (medido de tempos em tempos).
  let narrow = false, vw = 1, vh = 1, freeTop = 60, freeBottom = 400, lastMeasure = 0;
  const unitsPerPx = () => (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / vh;
  const measureFree = () => {
    const col = canvas.parentElement?.querySelector(".story-col"); const c = canvas.getBoundingClientRect();
    freeTop = 64; freeBottom = col ? col.getBoundingClientRect().top - c.top - 12 : vh * 0.5;
  };
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    vw = w; vh = h; narrow = w / h < 1; if (narrow) measureFree();
    if (!narrow) { world.scale.setScalar(1); world.position.set(1.85, 0, 0); }
  };
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

  const bookE = new THREE.Euler(), bookQ = new THREE.Quaternion(), bookP = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), inside = new THREE.Vector3(), insideQ = new THREE.Quaternion();
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
    shown += (progress - shown) * Math.min(1, dt * 7); // segue o scroll com um pouco de inércia
    const p = shown;
    const t1 = smooth(0.18, 0.44, p), t2 = smooth(0.48, 0.7, p), t3 = smooth(0.74, 0.92, p);
    look.lerp(pointer, Math.min(1, dt * 4));
    if (narrow) {
      if (now - lastMeasure > 250) { measureFree(); lastMeasure = now; }
      // Caixa do conteúdo (em unidades da cena): o caderno; depois a pilha com a legenda; por fim pilha + Claude.
      const L = THREE.MathUtils.lerp, cx = L(L(0, 1.2, t2), 1.5, t3), cy = L(L(0.15, -1.1, t2), -0.12, t3);
      const bw = L(L(3.2, 2.0, t2), 2.4, t3), bh = L(L(3.4, 2.4, t2), 4.7, t3);
      const u = unitsPerPx(), room = Math.max(80, freeBottom - freeTop) * u;
      const sc = Math.min(0.62, room / bh, (vw * u * 0.9) / bw);
      const centerY = (vh / 2 - (freeTop + freeBottom) / 2) * u;
      world.scale.setScalar(sc); world.position.set(-cx * sc, centerY - cy * sc, 0);
    }

    // Caderno, em três tempos para nunca cruzar as folhas:
    // (a) sai da frente: vem para perto da câmera, acima da rota das folhas; (b) as folhas se empilham por trás;
    // (c) só então ele desce e deita no topo da pilha.
    const kA = smooth(0, 0.3, t2), kB = smooth(0.74, 1, t2);
    const float = Math.sin(time * 1.1) * 0.06 * (1 - kB);
    bookP.set(0, float, -t1 * 0.6).lerp(parked, kA);
    if (kB > 0) { const a = 1 - kB; bookP.multiplyScalar(a * a).addScaledVector(dockVia, 2 * a * kB).addScaledVector(dockAt, kB * kB); }
    book.position.copy(bookP);
    bookE.set(-0.12 + look.y * 0.12 + t1 * 0.15, -0.35 + look.x * 0.25 + t1 * 0.12, 0.04 - t1 * 0.05);
    bookQ.setFromEuler(bookE).slerp(dockQ, kB); book.quaternion.copy(bookQ);
    book.scale.setScalar(THREE.MathUtils.lerp(THREE.MathUtils.lerp(1 - t1 * 0.22, 0.5, kA), 0.4, kB)); // menor no leque, para as páginas aparecerem
    eyes.forEach((e) => { e.position.x = Math.sign(e.position.x) * 0.38 + look.x * 0.05; e.position.y = -0.16 - look.y * 0.04; });
    const blink = (time % 4.2) < 0.12 ? 0.12 : 1; eyes.forEach((e) => { e.scale.y = 1.56 * blink; });
    const stack = smooth(0.22, 0.72, t2); // as folhas só se empilham com o caderno fora do caminho
    star.rotation.z = time * 0.6;

    // Páginas: dentro do caderno → leque → pilha.
    book.updateMatrixWorld(); inside.setFromMatrixPosition(book.matrixWorld).sub(world.position).divideScalar(world.scale.x); insideQ.setFromRotationMatrix(book.matrixWorld);
    pages.forEach((pg, i) => {
      const lagged1 = smooth(0, 1, t1 * 1.25 - (i / N) * 0.25), lagged2 = smooth(0, 1, stack * 1.3 - (1 - i / N) * 0.3);
      tmpV.copy(inside).lerp(pg.fan, lagged1);
      tmpV.y += Math.sin(time * 1.3 + pg.seed) * 0.05 * lagged1 * (1 - lagged2);
      tmpV.lerp(pg.pile, lagged2); pg.m.position.copy(tmpV);
      tmpQ.copy(insideQ).slerp(pg.fanRot, lagged1).slerp(pg.pileRot, lagged2); pg.m.quaternion.copy(tmpQ);
      pg.m.scale.setScalar(0.35 + 0.65 * lagged1 - 0.1 * lagged2);
      pg.m.visible = lagged1 > 0.01;
    });
    (dbLabel.material as THREE.SpriteMaterial).opacity = smooth(0.62, 0.72, p);
    (shadow.material as THREE.MeshBasicMaterial).opacity = smooth(0.55, 0.7, p);

    // MCP: o arco se desenha, o nó aparece e os pontos correm.
    arc.geometry.setDrawRange(0, Math.floor(81 * t3));
    node.scale.setScalar(0.001 + smooth(0.82, 0.95, p)); nodeRing.rotation.x = time * 0.8; nodeRing.rotation.y = time * 0.5;
    packets.forEach((pk, i) => { const u = (time * 0.22 + i / packets.length) % 1; curve.getPoint(i % 2 ? 1 - u : u, pk.position); (pk.material as THREE.MeshBasicMaterial).opacity = smooth(0.9, 0.98, p); pk.visible = p > 0.88; });

    renderer.render(scene, camera);
  };
  const start = () => { if (!raf && active) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  start();

  return {
    setProgress(p) { progress = clamp01(p); },
    setLabels(db) {
      const next = label(db); dbLabel.material.map?.dispose(); dbLabel.material.map = next.material.map; dbLabel.scale.copy(next.scale); dbLabel.material.needsUpdate = true;
    },
    setActive(on) { active = on; if (on) start(); else stop(); },
    dispose() {
      stop(); ro.disconnect(); removeEventListener("pointermove", onPointer);
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => { (x as THREE.MeshBasicMaterial).map?.dispose(); x.dispose(); }); });
      renderer.dispose();
    },
  };
}
