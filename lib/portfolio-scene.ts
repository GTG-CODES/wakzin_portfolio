import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export type SceneMode = 'headset' | 'showroom' | 'world';
export type SceneMotion = {yaw: number; pitch: number; paused: boolean; dragging: boolean; mode: SceneMode};

/** Original procedural studies; no external models, textures or tracking. */
export function createPortfolioScene(host: HTMLElement, state: SceneMotion, ready: () => void, failed: () => void) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 60);
  camera.position.set(0, 2.15, 10.8);
  camera.lookAt(0, .05, 0);
  const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'low-power'});
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.dataset.portfolioCanvas = 'true';
  host.appendChild(renderer.domElement);

  const materials = {
    pearl: new THREE.MeshStandardMaterial({color: 0xd9e0d4, metalness: .22, roughness: .27}),
    dark: new THREE.MeshStandardMaterial({color: 0x16211c, metalness: .3, roughness: .3}),
    black: new THREE.MeshStandardMaterial({color: 0x050b08, metalness: .12, roughness: .35}),
    green: new THREE.MeshStandardMaterial({color: 0xa6ff78, emissive: 0x569b27, emissiveIntensity: .18, roughness: .32, metalness: .15}),
    glow: new THREE.MeshBasicMaterial({color: 0xb0ff83}),
    gray: new THREE.MeshStandardMaterial({color: 0x50605a, metalness: .4, roughness: .4}),
    clay: new THREE.MeshStandardMaterial({color: 0xc88c68, roughness: .9}),
    leaf: new THREE.MeshStandardMaterial({color: 0x4b7851, roughness: .8, flatShading: true}),
  };
  scene.add(new THREE.HemisphereLight(0xe6f6dc, 0x123625, 2.4));
  const key = new THREE.DirectionalLight(0xffffff, 3.8);
  key.position.set(-3, 7, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xaaff75, 3.2);
  rim.position.set(4, 2, -4); scene.add(rim);
  const fill = new THREE.DirectionalLight(0x9acecf, 1.2);
  fill.position.set(-5, -1, 2); scene.add(fill);

  const mesh = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(x, y, z); parent.add(object); return object;
  };
  const box = (parent: THREE.Object3D, w: number, h: number, d: number, radius: number, material: THREE.Material, x = 0, y = 0, z = 0) => mesh(parent, new RoundedBoxGeometry(w, h, d, 3, radius), material, x, y, z);
  const ring = (parent: THREE.Object3D, radius: number, tube: number, material: THREE.Material, x = 0, y = 0, z = 0) => mesh(parent, new THREE.TorusGeometry(radius, tube, 8, 96), material, x, y, z);

  const platform = new THREE.Group(); scene.add(platform);
  mesh(platform, new THREE.CylinderGeometry(2.78, 2.85, .14, 96), materials.dark, 0, -1.6);
  ring(platform, 2.74, .012, materials.glow, 0, -1.52).rotation.x = -Math.PI / 2;
  ring(platform, 2.85, .008, new THREE.MeshBasicMaterial({color: 0x91e66e, transparent: true, opacity: .3}), 0, -1.67).rotation.x = -Math.PI / 2;
  const grid = new THREE.GridHelper(18, 36, 0x385d36, 0x233d2c);
  grid.position.y = -1.7;
  const gridMaterial = grid.material as THREE.Material;
  gridMaterial.transparent = true; gridMaterial.opacity = .24; scene.add(grid);
  const orbitMaterial = new THREE.MeshBasicMaterial({color: 0xaaff75, transparent: true, opacity: .21});
  const orbit = ring(scene, 3.4, .009, orbitMaterial, 0, .15, -.45);
  orbit.rotation.set(.5, -.3, .28);
  const secondOrbit = ring(scene, 3.05, .005, orbitMaterial, 0, .15, -.5);
  secondOrbit.rotation.set(1.15, -.4, -.5);
  const models = new THREE.Group(); scene.add(models);
  const headset = new THREE.Group(), showroom = new THREE.Group(), world = new THREE.Group();
  const groups: Record<SceneMode, THREE.Group> = {headset, showroom, world};
  Object.values(groups).forEach(group => models.add(group));

  const device = new THREE.Group(); device.position.y = .48; headset.add(device);
  box(device, 3.05, 1.26, 1.28, .28, materials.pearl);
  box(device, 2.88, 1.06, .16, .24, materials.dark, 0, 0, .69);
  box(device, 2.73, .9, .08, .2, materials.black, 0, 0, .79);
  [-.91, 0, .91].forEach((x, index) => {
    box(device, .27, index === 1 ? .48 : .58, .11, .12, materials.gray, x, 0, .86);
    const lens = mesh(device, new THREE.SphereGeometry(.075, 16, 12), materials.black, x, .095, .93);
    lens.scale.z = .35;
    mesh(device, new THREE.SphereGeometry(.023, 12, 8), materials.glow, x + .013, .109, .955);
  });
  box(device, .55, .035, .035, .01, materials.glow, 0, -.37, .85);
  const strap = ring(device, 1.15, .14, materials.gray, 0, .15, -.65);
  strap.rotation.x = Math.PI / 2; strap.scale.set(1.1, 1.35, 1);
  box(device, .33, .17, 1.9, .07, materials.pearl, 0, .68, -.43).rotation.x = -.13;
  [-1, 1].forEach(side => {
    box(device, .16, .35, .72, .06, materials.pearl, side * 1.53, 0, -.2);
    const control = new THREE.Group();
    control.position.set(side * 2.05, -.75, side < 0 ? .65 : -.1);
    control.rotation.set(-.3, side * -.35, side * -.42); headset.add(control);
    mesh(control, new THREE.CapsuleGeometry(.18, .66, 6, 14), materials.pearl, 0, -.22, 0);
    mesh(control, new THREE.CylinderGeometry(.32, .25, .16, 28), materials.dark, 0, .27, 0).rotation.x = .1;
    ring(control, .44, .065, materials.pearl, 0, .4, -.1).rotation.x = .35;
    mesh(control, new THREE.SphereGeometry(.07, 12, 8), materials.black, -.12, .39, .03);
    mesh(control, new THREE.SphereGeometry(.04, 12, 8), materials.glow, .12, .37, .07);
  });

  // A deliberately stylised product-visualisation concept.
  box(showroom, 4.4, .65, 1.86, .24, materials.pearl, 0, -.3, 0);
  box(showroom, 4.12, .17, 1.8, .05, materials.dark, 0, -.69, 0);
  box(showroom, 2.3, .78, 1.62, .27, materials.dark, -.25, .33, 0);
  box(showroom, 2.18, .04, 1.45, .02, materials.green, -.25, .74, 0);
  [-1, 1].forEach(side => {
    box(showroom, 1.85, .035, .035, .01, materials.glow, -.22, .48, side * .81);
    box(showroom, .38, .11, .23, .05, materials.pearl, .45, .22, side * 1.02);
    [-1.39, 1.35].forEach(x => {
      mesh(showroom, new THREE.CylinderGeometry(.46, .46, .29, 32), materials.black, x, -.63, side * .96).rotation.x = Math.PI / 2;
      mesh(showroom, new THREE.CylinderGeometry(.27, .27, .305, 24), materials.gray, x, -.63, side * .96).rotation.x = Math.PI / 2;
      ring(showroom, .3, .025, materials.green, x, -.63, side * 1.12);
      for (let spoke = 0; spoke < 5; spoke++) {
        const angle = spoke * Math.PI * 2 / 5;
        box(showroom, .04, .35, .018, .008, materials.pearl, x + Math.sin(angle) * .1, -.63 + Math.cos(angle) * .1, side * 1.125).rotation.z = -angle;
      }
    });
    box(showroom, .08, .12, .46, .035, materials.glow, 2.16, -.2, side * .59);
    box(showroom, .06, .1, .4, .025, new THREE.MeshBasicMaterial({color: 0xeaa375}), -2.17, -.2, side * .6);
  });
  showroom.position.y = -.08;

  // A miniature worldbuilding study; this is not documentary imagery.
  mesh(world, new THREE.CylinderGeometry(2.23, 2.01, .28, 9), materials.leaf, 0, -1.04);
  ring(world, 1, .15, materials.pearl, 0, .15, -.35).scale.y = 1.22;
  ring(world, .84, .025, materials.glow, 0, .15, -.31).scale.y = 1.22;
  mesh(world, new THREE.CircleGeometry(.82, 48), new THREE.MeshBasicMaterial({color: 0x92dabb, transparent: true, opacity: .17, side: THREE.DoubleSide}), 0, .15, -.36).scale.y = 1.22;
  box(world, 1.17, .16, .72, .03, materials.gray, 0, -.82, -.23);
  for (let step = 0; step < 4; step++) box(world, .64, .07, .29, .02, materials.pearl, .06 * Math.sin(step), -.855, .36 + step * .39);
  [[-1.45, -.3, .85], [1.5, -.5, 1.05], [-1.2, -1.2, .7], [1.22, -1.32, .8]].forEach(([x, z, size]) => {
    mesh(world, new THREE.CylinderGeometry(.065, .095, .64, 7), materials.clay, x, -.55, z);
    mesh(world, new THREE.IcosahedronGeometry(size * .52, 0), materials.leaf, x, -.05, z).scale.y = 1.35;
    mesh(world, new THREE.IcosahedronGeometry(size * .33, 0), materials.green, x + .08, .4, z);
  });
  [[-1.9, .5], [1.8, .9], [1.1, -1.7]].forEach(([x, z]) => mesh(world, new THREE.DodecahedronGeometry(.19, 0), materials.gray, x, -.77, z));

  const points = new Float32Array(60 * 3);
  for (let i = 0; i < 60; i++) {points[i * 3] = Math.sin(i * 12.9) * 5; points[i * 3 + 1] = Math.cos(i * 7.7) * 3 + .5; points[i * 3 + 2] = Math.sin(i * 3.4) * 3 - 2;}
  const pointGeometry = new THREE.BufferGeometry();
  pointGeometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  scene.add(new THREE.Points(pointGeometry, new THREE.PointsMaterial({color: 0xb7d9a2, size: .027, transparent: true, opacity: .55})));

  let disposed = false, visible = true, frame = 0, lastDraw = 0, phase = 0;
  let lastMode = state.mode;
  const fullScale = new THREE.Vector3(1, 1, 1);
  const resize = () => {const width = Math.max(host.clientWidth, 1), height = Math.max(host.clientHeight, 1); camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height);};
  const render = (now: number) => {
    frame = 0;
    if (disposed || !visible || document.hidden) return;
    const delta = Math.min((now - lastDraw) / 1000, .05);
    if (now - lastDraw > 1000 / 40) {
      lastDraw = now;
      if (!state.paused && !state.dragging) phase += delta;
      if (lastMode !== state.mode) {lastMode = state.mode; models.scale.setScalar(.92);}
      Object.entries(groups).forEach(([name, group]) => {group.visible = name === state.mode;});
      models.position.y = state.paused ? 0 : Math.sin(phase * 1.1) * .055;
      const yaw = state.yaw + (state.paused || state.dragging ? 0 : Math.sin(phase * .35) * .14);
      models.rotation.y += (yaw - models.rotation.y) * .1;
      models.rotation.x += (state.pitch - models.rotation.x) * .1;
      models.scale.lerp(fullScale, .09);
      renderer.render(scene, camera);
    }
    frame = requestAnimationFrame(render);
  };
  const resume = () => {if (!disposed && visible && !document.hidden && !frame) frame = requestAnimationFrame(render);};
  const observer = new ResizeObserver(resize); observer.observe(host);
  const intersection = new IntersectionObserver(entries => {visible = entries[0].isIntersecting; if (visible) resume(); else {cancelAnimationFrame(frame); frame = 0;}}, {rootMargin: '80px'});
  intersection.observe(host);
  document.addEventListener('visibilitychange', resume);
  const lost = (event: Event) => {event.preventDefault(); cancelAnimationFrame(frame); failed();};
  renderer.domElement.addEventListener('webglcontextlost', lost);
  models.rotation.set(state.pitch, state.yaw, 0);
  Object.entries(groups).forEach(([name, group]) => {group.visible = name === state.mode;});
  resize(); renderer.render(scene, camera); ready(); resume();

  return () => {
    disposed = true; cancelAnimationFrame(frame); observer.disconnect(); intersection.disconnect();
    document.removeEventListener('visibilitychange', resume);
    renderer.domElement.removeEventListener('webglcontextlost', lost);
    const geometries = new Set<THREE.BufferGeometry>(), resources = new Set<THREE.Material>();
    scene.traverse(object => {if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.LineSegments) {if (object.geometry) geometries.add(object.geometry); const material = object.material; (Array.isArray(material) ? material : [material]).forEach(item => resources.add(item));}});
    geometries.forEach(geometry => geometry.dispose()); resources.forEach(material => material.dispose());
    renderer.dispose(); renderer.domElement.remove();
  };
}
