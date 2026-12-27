// Bola navigasi sumbu X-Y-Z seperti di aplikasi CAD. Z = atas.
import * as THREE from 'three';

const AXES = [['X', [1, 0, 0], '#c94a45'], ['Y', [0, 0, -1], '#5aa645'], ['Z', [0, 1, 0], '#4263d8']];

export function createGizmo(host, camera, controls, draw, home) {
  const wrap = document.createElement('div');
  wrap.id = 'gizmo';
  wrap.innerHTML = `<svg viewBox="-60 -60 120 120" role="img" aria-label="Putar tampilan"></svg>
<button type="button" class="home" title="Posisi awal" aria-label="Posisi awal"><svg viewBox="0 0 24 24"><path d="M3 11.5 12 4l9 7.5h-2.5V20h-4.5v-5h-4v5H5.5v-8.5z" fill="currentColor"/></svg></button>
<button type="button" class="turn" title="Putar 90°" aria-label="Putar 90 derajat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 20V10a6 6 0 0 1 12 0v7M14 14l4 4 4-4"/></svg></button>`;
  host.append(wrap);
  const svg = wrap.querySelector('svg');

  const offset = () => camera.position.clone().sub(controls.target);
  function place(dir) {
    const distance = offset().length();
    camera.position.copy(controls.target).addScaledVector(dir.clone().normalize(), distance);
    controls.update();
    draw();
  }
  function orbit(dTheta, dPhi) {
    const s = new THREE.Spherical().setFromVector3(offset());
    s.theta += dTheta;
    s.phi = Math.min(Math.PI - 0.001, Math.max(0.001, s.phi + dPhi));
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s));
    controls.update();
    draw();
  }
  wrap.querySelector('.home').onclick = home;
  wrap.querySelector('.turn').onclick = () => orbit(Math.PI / 2, 0);

  function update() {
    const inverse = camera.quaternion.clone().invert();
    const ends = AXES.flatMap(([name, v, color]) => [1, -1].map(sign => {
      const p = new THREE.Vector3(...v).multiplyScalar(sign).applyQuaternion(inverse);
      return { id: `${sign},${name}`, name: sign > 0 ? name : '', color, x: p.x * 34, y: -p.y * 34, depth: p.z };
    })).sort((a, b) => a.depth - b.depth);
    svg.innerHTML = '<circle r="58" class="ring"/>' + ends.map(e => `<g data-axis="${e.id}"><line x2="${e.x}" y2="${e.y}" stroke="${e.color}" stroke-width="4" opacity="${e.name ? 1 : 0.55}"/>
<circle cx="${e.x}" cy="${e.y}" r="${e.name ? 13 : 9}" fill="${e.name ? e.color : '#2f3541'}" stroke="${e.color}" stroke-width="3"/>
${e.name ? `<text x="${e.x}" y="${e.y}">${e.name}</text>` : ''}</g>`).join('');
  }

  let drag = null;
  svg.onpointerdown = e => {
    drag = { x: e.clientX, y: e.clientY, moved: false, axis: e.target.closest('[data-axis]')?.dataset.axis };
    svg.setPointerCapture(e.pointerId);
  };
  svg.onpointermove = e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true; drag.x = e.clientX; drag.y = e.clientY;
    orbit(-dx * 0.025, -dy * 0.025);
  };
  svg.onpointerup = () => {
    if (drag && !drag.moved && drag.axis) {
      const [sign, name] = drag.axis.split(',');
      const v = new THREE.Vector3(...AXES.find(a => a[0] === name)[1]).multiplyScalar(+sign);
      if (v.y !== 0) v.z = 0.001; // hindari titik singular saat melihat tegak lurus
      place(v);
    }
    drag = null;
  };
  return update;
}
