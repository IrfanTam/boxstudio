// Casing elektronik cetak 3D (alas + tutup). Z ke atas, satuan mm.
export const FACES = ['depan', 'belakang', 'kiri', 'kanan', 'tutup'];

export function enclosure(wasm, p) {
  const { Manifold } = wasm;
  const { L, W, H, t, gap = 0.3, holes = [], boss = false, bossH = 5, bossD = 2.5, bossInset = 4 } = p;
  const Lo = L + 2 * t, Wo = W + 2 * t, Ho = H + t, lipH = Math.min(3, H / 3), lipT = 1.5;
  const box = (x, y, z, sx, sy, sz) => Manifold.cube([sx, sy, sz]).translate([x, y, z]);
  const cyl = (h, d) => Manifold.cylinder(h, d / 2, d / 2, 48);
  const warnings = [];
  let base = box(0, 0, 0, Lo, Wo, Ho).subtract(box(t, t, t, L, W, H + 1));
  if (boss) {
    for (const x of [t + bossInset, t + L - bossInset]) for (const y of [t + bossInset, t + W - bossInset]) {
      base = base.add(cyl(bossH + 0.2, bossD + 3).translate([x, y, t - 0.2]))
        .subtract(cyl(bossH + 0.1, bossD).translate([x, y, t]));
    }
  }
  let lid = box(0, 0, 0, Lo, Wo, t).add(
    box(t + gap, t + gap, t - 0.2, L - 2 * gap, W - 2 * gap, lipH + 0.2)
      .subtract(box(t + gap + lipT, t + gap + lipT, t - 0.3, L - 2 * gap - 2 * lipT, W - 2 * gap - 2 * lipT, lipH + 1)));

  holes.forEach((h, i) => {
    const onX = h.face === 'depan' || h.face === 'belakang';
    const faceW = h.face === 'tutup' || onX ? L : W, faceH = h.face === 'tutup' ? W : H;
    const hw = h.w, hh = h.shape === 'bulat' ? h.w : h.h;
    if (h.x - hw / 2 < 0 || h.x + hw / 2 > faceW || h.y - hh / 2 < 0 || h.y + hh / 2 > faceH)
      warnings.push(`Lubang ${i + 1} keluar dari bidang ${h.face} (${faceW} x ${faceH} mm)`);
    const depth = t + 2;
    let c = h.shape === 'bulat' ? cyl(depth, hw).translate([0, 0, -depth / 2]) : Manifold.cube([hw, hh, depth], true);
    if (h.face === 'tutup') {
      // Dilihat dari atas saat terpasang; tutup dicetak terbalik sehingga Y dicerminkan.
      lid = lid.subtract(c.translate([t + h.x, Wo - (t + h.y), t / 2]));
      return;
    }
    c = c.rotate([90, 0, onX ? 0 : 90]);
    const z = t + h.y;
    const pos = {
      depan: [t + h.x, t / 2, z], belakang: [Lo - t - h.x, Wo - t / 2, z],
      kiri: [t / 2, Wo - t - h.x, z], kanan: [Lo - t / 2, t + h.x, z],
    }[h.face];
    base = base.subtract(c.translate(pos));
  });
  return { base, lid, outer: { L: Lo, W: Wo, H: Ho + t }, warnings };
}
