/**
 * Reserve: a balance scale for one claim's money. Six coins are the reserve;
 * the left pan holds what is still outstanding, the right pan what was paid.
 * The pointer's place along the beam sets how much is paid: coins lift off one
 * stack and arc to the other, one after another, and the beam tips on a
 * spring. The newest paid coin carries the bright stroke. The slider is the
 * beam's tilt at full imbalance, in degrees.
 */
const {
  Cam, clamp, facing, fit, hull, open, poly, prism, proj, rad, ringAt, rrect, circ, run, seg, unproj,
  spring, stepS, tween, tset, tval, tdone, mk, solid, put, pointer, register, disposer,
} = HL;

const N = 6, K0 = 2, L = 50, H = 66, HANG = 32, PR = 16, CR = 6.5, CT = 2.4, ARC = 40, STEP = 45;
const SQ = Math.SQRT1_2;

/** A ring turned into the beam's frame (a along the beam, b across it), centred on world (cx, cy). */
const turn = (ring, cx = 0, cy = 0) => ring.map((q) => ({
  u: cx + (q.u + q.v) * SQ, v: cy + (-q.u + q.v) * SQ, nu: (q.nu + q.nv) * SQ, nv: (-q.nu + q.nv) * SQ,
}));
/** The world point a units along the beam and b across it, at height z. */
const at = (a, b, z) => [(a + b) * SQ, (-a + b) * SQ, z];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.95);
  const T = rad(18), dz = Math.sin(T) * L;
  fit(C, [at(-L - PR, -20, -6), at(L + PR, 20, -6), at(-L - PR, 0, H + dz), at(L + PR, 0, H + dz), at(0, 0, H - dz - HANG + N * CT + ARC)], 200, 166);
  const P = proj(C), front = facing(C);
  let maxT = rad(value), k = K0;

  const g = mk("g", {}, svg);
  const base = solid(g), post = solid(g);
  put(base, prism(P, front, turn(rrect(-62, -18, 62, 18, 9, 4)), turn(rrect(-60, -16, 60, 16, 7, 4)), -6, 0));
  put(post, prism(P, front, circ(4.2, 4), circ(3.2, 4), 0, H - 2));

  // A pan: far strings, the dish, then (coins), then the near string, so the near string crosses in front of its stack.
  const pans = [-1, 1].map(() => ({ far: mk("path", { class: "nf lo" }, g), dish: solid(g), near: mk("path", { class: "nf lo" }, g) }));
  const beam = solid(g);
  const coins = [];
  for (let i = 0; i < N; i++) coins.push({ i, tw: tween(i >= N - K0 ? 1 : 0), el: solid(g) });
  const tilt = spring(maxT * (N - 2 * K0) / N, { eps: 0.0005 });

  const pivotZ = (a, th) => H + a * Math.sin(th);
  const panZ = (s, th) => pivotZ(s * L, th) - HANG;
  /** Where coin c sits on pan side s (-1 left, 1 right) at stack level lv. */
  const seat = (s, lv, th) => [s * L * Math.cos(th), panZ(s, th) + 2.6 + lv * CT];

  function draw(now) {
    const th = tilt.x, cth = Math.cos(th);
    // beam: a rounded bar, tilted about the pivot, drawn from two rings in its own frame
    const ring = rrect(-L - 3, -2.4, L + 3, 2.4, 2.4, 4), inner = rrect(-L - 2.2, -1.6, L + 2.2, 1.6, 1.6, 4);
    const bp = (q, w) => P(...at(q.u * cth, q.v, H + q.u * Math.sin(th) + w));
    beam.sil.setAttribute("d", poly(hull(ring.map((q) => bp(q, -1.6)).concat(ring.map((q) => bp(q, 1.6))))));
    beam.cr.setAttribute("d", open(run(inner, (q) => q.nv > 0).map((q) => bp(q, 1.6))));

    const order = [base.g, post.g];
    [-1, 1].forEach((s, pi) => {
      const pn = pans[pi], a = s * L * cth, z = panZ(s, th), [cx, cy] = at(a, 0, 0);
      put(pn.dish, prism(P, front, turn(circ(PR, 4), cx, cy), turn(circ(PR - 1.4, 4), cx, cy), z, z + 2.6));
      const hook = P(cx, cy, z + HANG - 2.4);
      const rim = (deg) => P(cx + PR * Math.cos(rad(deg)), cy + PR * Math.sin(rad(deg)), z + 2.6);
      pn.far.setAttribute("d", seg(hook, rim(-75)) + seg(hook, rim(165)));
      pn.near.setAttribute("d", seg(hook, rim(45)));
      order.push(pn.far, pn.dish.g);
      // the coins resting on this pan, bottom to top
      coins.filter((c) => Math.round(tval(c.tw, now)) === (s > 0 ? 1 : 0) && !moving(c, now))
        .sort((p, q) => (s < 0 ? p.i - q.i : q.i - p.i)).forEach((c) => order.push(c.el.g));
      order.push(pn.near);
    });
    order.push(beam.g);
    coins.forEach((c) => {
      const t = tval(c.tw, now), [a0, z0] = seat(-1, c.i, th), [a1, z1] = seat(1, N - 1 - c.i, th);
      const a = a0 + (a1 - a0) * t, z = z0 + (z1 - z0) * t + Math.sin(Math.PI * t) * ARC;
      const [cx, cy] = at(a, 0, 0);
      put(c.el, prism(P, front, turn(circ(CR, 4), cx, cy), turn(circ(CR - 0.9, 4), cx, cy), z, z + CT));
      if (moving(c, now)) order.push(c.el.g);
    });
    g.append(...order);
  }
  const moving = (c, now) => { const t = tval(c.tw, now); return t > 0.001 && t < 0.999; };

  /** The newest paid coin is bright; with nothing paid, the top of the reserve. */
  function mark() {
    const lit = k > 0 ? N - k : N - 1;
    coins.forEach((c) => c.el.sil.classList.toggle("hi", c.i === lit));
  }

  const B = register(stage, (dt, now) => {
    let paid = 0, m = false;
    coins.forEach((c) => { paid += tval(c.tw, now); if (!tdone(c.tw, now)) m = true; });
    tilt.t = maxT * (N - 2 * paid) / N;
    if (stepS(tilt, dt)) m = true;
    draw(now);
    return m;
  });
  bag.add(B.unregister);

  /** Pays out (or takes back) coins to reach `to` paid, one after another from the top of the giving stack. */
  function payTo(to) {
    if (to === k) return;
    const now = performance.now();
    coins.forEach((c) => {
      const want = c.i >= N - to ? 1 : 0;
      // order of the move: paying takes the left stack from its top (i falls), refunding the right from its top (i rises)
      const j = to > k ? N - k - 1 - c.i : c.i - (N - k);
      tset(c.tw, want, now, Math.max(0, j) * STEP);
    });
    k = to;
    mark();
    B.wake();
  }

  bag.add(pointer(stage, {
    // The ground plane never moves: only the point's place along the beam counts.
    move: (p) => {
      const [x, y] = unproj(C, p[0], p[1], 0), a = (x - y) * SQ;
      payTo(Math.round(clamp((a + L) / (2 * L), 0, 1) * N));
      read.textContent = `paid ${k}/${N}`;
    },
    leave: () => { payTo(K0); read.textContent = "rest"; },
  }));
  bag.add(() => svg.replaceChildren());
  mark();
  draw(performance.now());

  return {
    set: (v) => { maxT = rad(clamp(v, 0, 18)); B.wake(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "reserve",
  means: "A claim's reserve on a balance: coins move from the outstanding pan to the paid pan as the pointer moves right, and the beam tips.",
  rules: [1, 2, 4, 5],
  range: [6, 12, 18],
  tour: [[235, 180], [300, 180], [133, 180], null],
  mount,
});
