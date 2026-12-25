/**
 * The opening: Dawn's dorm room folds up under her, she falls, and lands on the cube.
 *
 * Everything is drawn on one 2D canvas by `draw(ctx, w, h, t, state)`, a pure function of time, so any
 * frame can be rendered on its own (also outside a browser). It needs no WebGL and loads no images.
 *
 *   0.0  the room      warm, ordinary, a 3x3 floor nobody notices yet
 *   3.8  the fold      the floor turns into tiles and gives way under the bed
 *   6.6  the fall      seen from below: her room is a square of light that folds shut
 *   9.6  the cube      she lands on the exact tile where L01 starts
 *  12.1  the talk      captions, and the first click in the game: light the tile next to her
 *   end  the turn      the camera rolls over into L01's own camera angle, then hands over
 */
(function () {
    const T = { fold: 3.8, fall: 6.6, cube: 9.6, land: 11.2, talk: 12.1 };
    const TURN_SECONDS = 1.7;
    const GREEN = [0, 255, 136];
    const CYAN = [120, 235, 255];
    const WARM = [255, 190, 110];

    const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    const span = (t, a, b) => clamp((t - a) / (b - a));
    const smooth = k => k * k * (3 - 2 * k);
    const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
    const mix = (a, b, k) => a.map((v, i) => Math.round(lerp(v, b[i], k)));
    const noise = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

    // A pinhole camera, the same maths as three.js uses for the real cube. `roll` turns the picture.
    function camera({ pos, target, up = [0, 1, 0], fov = 45, roll = 0, w, h, shift = 0, fit = 1 }) {
        const f = unit(sub(target, pos));
        const r = unit(cross(f, up));
        const u = cross(r, f);
        // Portrait screens keep the subject's width instead of its height; three.js always keeps the height.
        const focal = lerp(h, Math.min(h, w * 1.05), fit) / 2 / Math.tan(fov * Math.PI / 360);
        const c = Math.cos(roll);
        const s = Math.sin(roll);
        return p => {
            const d = sub(p, pos);
            const z = Math.max(0.05, dot(d, f));
            const x = dot(d, r) * focal / z;
            const y = -dot(d, u) * focal / z;
            return [w / 2 + x * c - y * s, h / 2 + shift * h + x * s + y * c, focal / z];
        };
    }

    function path(ctx, points, close = true) {
        ctx.beginPath();
        points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        if (close) ctx.closePath();
    }

    function fillPoly(ctx, points, fill) {
        path(ctx, points);
        ctx.fillStyle = fill;
        ctx.fill();
    }

    function neon(ctx, points, color, alpha, width, close = true) {
        if (alpha <= 0.004) return;
        path(ctx, points, close);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = rgba(color, alpha * 0.14);
        ctx.lineWidth = width * 7;
        ctx.stroke();
        ctx.strokeStyle = rgba(color, alpha * 0.3);
        ctx.lineWidth = width * 3;
        ctx.stroke();
        ctx.strokeStyle = rgba(mix(color, [255, 255, 255], 0.35), alpha);
        ctx.lineWidth = width;
        ctx.stroke();
    }

    function glow(ctx, x, y, r, color, alpha) {
        if (alpha <= 0.004 || r <= 0) return;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rgba(color, alpha));
        g.addColorStop(0.35, rgba(color, alpha * 0.42));
        g.addColorStop(1, rgba(color, 0));
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
        ctx.restore();
    }

    function limb(ctx, points, width, color) {
        path(ctx, points, false);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.stroke();
    }

    // ---- Dawn. A figure of light without a face on purpose: she has no official portrait yet. ----

    // A tapering limb along a curve a -> b (bending towards m), from radius r0 to r1.
    function taper(ctx, a, m, b, r0, r1) {
        const left = [];
        const right = [];
        for (let i = 0; i <= 14; i++) {
            const k = i / 14;
            const j = 1 - k;
            const x = j * j * a[0] + 2 * j * k * m[0] + k * k * b[0];
            const y = j * j * a[1] + 2 * j * k * m[1] + k * k * b[1];
            const dx = j * (m[0] - a[0]) + k * (b[0] - m[0]);
            const dy = j * (m[1] - a[1]) + k * (b[1] - m[1]);
            const l = Math.hypot(dx, dy) || 1;
            const r = lerp(r0, r1, k);
            left.push([x - dy / l * r, y + dx / l * r]);
            right.unshift([x + dy / l * r, y - dx / l * r]);
        }
        path(ctx, left.concat(right));
        ctx.fill();
        [[a, r0], [b, r1]].forEach(([p, r]) => {
            ctx.beginPath();
            ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    // Falling back first: hips lead, and everything loose trails up behind her.
    function drawFalling(ctx, x, y, size, rot, t, ink, hairInk, phone) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.scale(size, size);
        const a = Math.sin(t * 3.1) * 0.018;
        const b = Math.sin(t * 2.3 + 1) * 0.022;
        ctx.fillStyle = hairInk;
        for (let i = 0; i < 7; i++) {
            const k = i / 6;
            const from = [lerp(-0.43, -0.3, k), lerp(-0.02, -0.09, k)];
            const len = 0.26 + Math.sin(k * Math.PI) * 0.12;
            const sway = Math.sin(t * 3 + i * 0.6) * 0.03;
            taper(ctx, from, [from[0] - 0.05 + sway * 0.4, from[1] - len * 0.6], [from[0] + 0.03 + k * 0.05 + sway, from[1] - len], 0.036, 0.004);
        }
        ctx.fillStyle = ink;
        // far arm and leg
        taper(ctx, [-0.19, 0.02], [-0.07, -0.02], [-0.05 + a, -0.17], 0.03, 0.022);
        taper(ctx, [-0.05 + a, -0.17], [-0.04 + a, -0.24], [-0.075 + b, -0.31], 0.022, 0.015);
        taper(ctx, [0.02, 0.17], [0.13, 0.1], [0.2 - a, -0.02], 0.052, 0.036);
        taper(ctx, [0.2 - a, -0.02], [0.28, -0.06], [0.37 + b, -0.05], 0.035, 0.02);
        taper(ctx, [0.37 + b, -0.05], [0.39 + b, -0.07], [0.4 + b, -0.115], 0.02, 0.011);
        // body and the loose sleep shirt
        taper(ctx, [-0.21, 0.02], [-0.13, 0.15], [0.02, 0.165], 0.066, 0.074);
        ctx.beginPath();
        ctx.moveTo(-0.25, 0.06);
        ctx.quadraticCurveTo(-0.12, 0.25, 0.06, 0.245);
        ctx.quadraticCurveTo(0.12, 0.22 + b, 0.175, 0.15 + a);
        ctx.quadraticCurveTo(0.12, 0.13, 0.115 + a, 0.04 + b);
        ctx.quadraticCurveTo(0.03, 0.11, -0.04, 0.07);
        ctx.quadraticCurveTo(-0.12, 0.05, -0.17, -0.03);
        ctx.closePath();
        ctx.fill();
        // neck and head, chin up
        taper(ctx, [-0.23, 0.0], [-0.27, -0.02], [-0.32, -0.04], 0.03, 0.028);
        ctx.beginPath();
        ctx.ellipse(-0.365, -0.045, 0.082, 0.07, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hairInk;
        ctx.beginPath();
        ctx.ellipse(-0.392, -0.03, 0.07, 0.076, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ink;
        // near leg, near arm with the phone still in hand
        taper(ctx, [0.03, 0.18], [0.15, 0.17], [0.25 + a, 0.075], 0.056, 0.038);
        taper(ctx, [0.25 + a, 0.075], [0.3 + a, -0.02], [0.3 - b, -0.13], 0.037, 0.02);
        taper(ctx, [0.3 - b, -0.13], [0.305 - b, -0.16], [0.335 - b, -0.19], 0.02, 0.011);
        taper(ctx, [-0.21, 0.03], [-0.15, -0.07], [-0.175 + b, -0.18], 0.034, 0.024);
        taper(ctx, [-0.175 + b, -0.18], [-0.19 + b, -0.25], [-0.165 + a, -0.33], 0.023, 0.016);
        ctx.save();
        ctx.translate(-0.16 + a, -0.365);
        ctx.rotate(0.3);
        ctx.fillStyle = rgba(mix(GREEN, [255, 255, 255], 0.6), phone);
        ctx.fillRect(-0.02, -0.038, 0.04, 0.076);
        ctx.restore();
        ctx.restore();
    }

    // Sitting on the tile, hugging her knees. `up` 0 = face hidden, 1 = looking up at the tile.
    function drawSitting(ctx, x, y, size, up, t, alpha) {
        ctx.save();
        ctx.globalAlpha *= alpha;
        ctx.translate(x, y);
        ctx.scale(size, size);
        const breath = Math.sin(t * 2.2) * 0.005;
        const skin = '#cfeee1';
        const hx = lerp(0.085, 0.03, up);
        const hy = lerp(-0.425, -0.525, up) - breath;
        const tilt = lerp(0.75, -0.12, up);
        // contact shadow
        ctx.fillStyle = 'rgba(2,4,8,0.55)';
        ctx.beginPath(); ctx.ellipse(0.04, -0.005, 0.27, 0.05, 0, 0, Math.PI * 2); ctx.fill();
        // far leg
        ctx.fillStyle = '#5f9c8c';
        taper(ctx, [-0.02, -0.08], [0.12, -0.17], [0.235, -0.29], 0.055, 0.044);
        taper(ctx, [0.235, -0.29], [0.285, -0.17], [0.29, -0.05], 0.042, 0.026);
        taper(ctx, [0.29, -0.035], [0.32, -0.03], [0.355, -0.024], 0.026, 0.016);
        // shirt over a curved back
        const g = ctx.createLinearGradient(-0.24, -0.1, 0.12, -0.3);
        g.addColorStop(0, '#3f9c83');
        g.addColorStop(0.45, '#9fe6cb');
        g.addColorStop(1, '#ecfff7');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0.02, -0.435 - breath);
        ctx.bezierCurveTo(-0.13, -0.44 - breath, -0.225, -0.27, -0.215, -0.1);
        ctx.quadraticCurveTo(-0.215, -0.015, -0.14, -0.012);
        ctx.lineTo(0.02, -0.012);
        ctx.quadraticCurveTo(0.12, -0.09, 0.12, -0.2);
        ctx.quadraticCurveTo(0.12, -0.34, 0.075, -0.41 - breath);
        ctx.closePath();
        ctx.fill();
        // near leg
        ctx.fillStyle = skin;
        taper(ctx, [-0.01, -0.07], [0.1, -0.15], [0.2, -0.285], 0.058, 0.046);
        taper(ctx, [0.2, -0.285], [0.24, -0.17], [0.235, -0.05], 0.044, 0.027);
        taper(ctx, [0.235, -0.033], [0.27, -0.03], [0.305, -0.02], 0.027, 0.016);
        // hem of the shirt over her thigh
        ctx.fillStyle = g;
        taper(ctx, [-0.09, -0.08], [-0.02, -0.1], [0.045, -0.15], 0.072, 0.062);
        // head
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(tilt);
        ctx.fillStyle = skin;
        taper(ctx, [-0.02, 0.06], [-0.025, 0.09], [-0.035, 0.12], 0.034, 0.036);
        ctx.beginPath();
        ctx.moveTo(-0.02, -0.09);
        ctx.quadraticCurveTo(0.085, -0.09, 0.088, -0.015);
        ctx.quadraticCurveTo(0.09, 0.004, 0.106, 0.022);
        ctx.quadraticCurveTo(0.09, 0.032, 0.088, 0.045);
        ctx.quadraticCurveTo(0.082, 0.088, 0.03, 0.092);
        ctx.quadraticCurveTo(-0.05, 0.08, -0.06, 0);
        ctx.closePath();
        ctx.fill();
        const hairG = ctx.createLinearGradient(-0.12, 0.1, 0.05, -0.13);
        hairG.addColorStop(0, '#0b2228');
        hairG.addColorStop(1, '#2a6660');
        ctx.fillStyle = hairG;
        ctx.beginPath();
        ctx.moveTo(0.094, -0.03);
        ctx.quadraticCurveTo(0.1, -0.125, -0.005, -0.13);
        ctx.quadraticCurveTo(-0.125, -0.125, -0.128, 0.0);
        ctx.quadraticCurveTo(-0.13, 0.09, -0.105, 0.15);
        ctx.quadraticCurveTo(-0.04, 0.165, 0.012, 0.125);
        ctx.quadraticCurveTo(0.03, 0.06, 0.022, 0.0);
        ctx.quadraticCurveTo(0.06, -0.01, 0.094, -0.03);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(120,255,205,0.75)';
        ctx.lineWidth = 0.008;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0.088, -0.075);
        ctx.quadraticCurveTo(0.06, -0.13, -0.005, -0.13);
        ctx.quadraticCurveTo(-0.125, -0.125, -0.128, 0.0);
        ctx.stroke();
        ctx.restore();
        // sleeve and arm round her knees
        ctx.fillStyle = 'rgba(30,96,82,0.35)';
        taper(ctx, [-0.05, -0.325 - breath], [0.03, -0.14], [0.13, -0.175], 0.058, 0.04);
        ctx.fillStyle = '#e4fff4';
        taper(ctx, [-0.045, -0.335 - breath], [0.02, -0.17], [0.12, -0.19], 0.053, 0.036);
        ctx.fillStyle = skin;
        taper(ctx, [0.13, -0.19], [0.18, -0.2], [0.245, -0.205], 0.026, 0.018);
        ctx.restore();
    }

    // ---- The room ----

    const box = (x0, y0, z0, x1, y1, z1) => ({
        top: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]],
        right: [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]],
        front: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]
    });

    function drawBox(ctx, view, b, color, light, move = p => p) {
        [['right', 0.72], ['front', 0.5], ['top', 1]].forEach(([side, k]) => {
            fillPoly(ctx, b[side].map(p => view(move(p))), rgba(color.map(v => Math.round(v * k * light)), 1));
        });
    }

    // When each floor tile lets go. The bed stands over column 0, so it goes first.
    const tileDrop = (col, row) => T.fold + 1.15 + [[0, 0.12, 0.34], [0.5, 0.62, 0.8], [0.95, 1.05, 1.2]][col][row];

    function drawRoom(ctx, w, h, t) {
        const fold = span(t, T.fold, T.fall);
        const lampFlicker = t < T.fold ? 1 : clamp(1 - span(t, T.fold, T.fold + 1.5) * 0.75 - (noise(Math.floor(t * 18)) > 0.72 ? 0.35 : 0), 0.08, 1);
        const warm = lampFlicker;
        const drift = smooth(span(t, 0, T.fold));
        const dive = Math.pow(span(t, T.fold + 1.5, T.fall), 1.7);
        const view = camera({
            pos: [lerp(8.9, 8.1, drift), 6.6 - dive * 1.5, lerp(9.7, 8.9, drift)],
            target: [1.45, 1.15 - dive * 3.4, 1.45],
            fov: 25.5, w, h, shift: 0.015
        });
        const P = (...p) => view(p);

        // the lamp's reach on the dark around the room
        const [cx, cy, unitPx] = P(1.5, 1.2, 1.5);
        glow(ctx, cx, cy, unitPx * 4.2, [92, 62, 120], 0.3 * warm);

        // walls
        const wall = (points, near, gx, gy, gr) => {
            const pts = points.map(view);
            fillPoly(ctx, pts, rgba(mix([11, 14, 30], near, 0.35 + 0.65 * warm), 1));
            ctx.save();
            path(ctx, pts);
            ctx.clip();
            const [x, y, s] = P(gx, gy, 0.05);
            glow(ctx, x, y, s * gr, WARM, 0.5 * warm);
            ctx.restore();
        };
        wall([[0, 0, 0], [0, 0, 3], [0, 3, 3], [0, 3, 0]], [40, 38, 74], 0.6, 1.1, 2.6);
        wall([[0, 0, 0], [3, 0, 0], [3, 3, 0], [0, 3, 0]], [52, 46, 86], 2.35, 1.35, 3.1);

        // window: night, a moon, a few lit windows far away
        const win = [[0.95, 1.25, 0], [1.95, 1.25, 0], [1.95, 2.45, 0], [0.95, 2.45, 0]].map(view);
        fillPoly(ctx, win, '#0b1838');
        ctx.save();
        path(ctx, win);
        ctx.clip();
        const [mx, my, ms] = P(1.62, 2.12, 0);
        glow(ctx, mx, my, ms * 0.7, [170, 200, 255], 0.55);
        ctx.beginPath();
        ctx.arc(mx, my, ms * 0.12, 0, Math.PI * 2);
        ctx.fillStyle = '#eef4ff';
        ctx.fill();
        for (let i = 0; i < 9; i++) {
            const x = 0.98 + i * 0.11;
            const top = 1.3 + noise(i + 3) * 0.34;
            fillPoly(ctx, [[x, 1.25, 0], [x + 0.11, 1.25, 0], [x + 0.11, top, 0], [x, top, 0]].map(view), '#070d20');
            if (noise(i + 9) > 0.35) {
                const [lx, ly, ls] = P(x + 0.05, lerp(1.28, top - 0.04, noise(i + 21)), 0);
                ctx.fillStyle = 'rgba(255,206,130,0.85)';
                ctx.fillRect(lx, ly, ls * 0.025, ls * 0.03);
            }
        }
        ctx.restore();
        limb(ctx, [P(1.45, 1.25, 0), P(1.45, 2.45, 0)], unitPx * 0.03, '#8b86b8');
        limb(ctx, [P(0.95, 1.85, 0), P(1.95, 1.85, 0)], unitPx * 0.02, '#8b86b8');
        limb(ctx, [...win, win[0]], unitPx * 0.045, '#a9a3d2');

        // two posters over the bed: a planet, and day meeting night
        const poster = (z0, z1, y0, y1, base) => {
            const pts = [[0, y0, z0], [0, y0, z1], [0, y1, z1], [0, y1, z0]].map(view);
            fillPoly(ctx, pts, base);
            return pts;
        };
        const dim = 0.45 + 0.55 * warm;
        ctx.save();
        ctx.globalAlpha = dim;
        path(ctx, poster(1.55, 2.2, 1.35, 2.2, '#22305e'));
        ctx.clip();
        let [px, py, ps] = P(0, 1.8, 1.88);
        ctx.fillStyle = '#f0a35c';
        ctx.beginPath(); ctx.ellipse(px, py, ps * 0.16, ps * 0.19, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffe1b0';
        ctx.lineWidth = ps * 0.025;
        ctx.beginPath(); ctx.ellipse(px, py, ps * 0.27, ps * 0.07, 0.5, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = dim;
        path(ctx, poster(2.35, 2.75, 1.6, 2.15, '#141a3c'));
        ctx.clip();
        fillPoly(ctx, [[0, 1.6, 2.35], [0, 1.6, 2.75], [0, 2.15, 2.75]].map(view), '#e98f6a');
        ctx.restore();

        // fairy lights along both walls
        const bulbs = [];
        for (let i = 0; i <= 16; i++) {
            const k = i / 16;
            const sag = Math.sin((k * 4 % 1) * Math.PI) * 0.16;
            bulbs.push(k < 0.5 ? [0.02, 2.78 - sag, lerp(2.9, 0.05, k * 2)] : [lerp(0.05, 2.9, k * 2 - 1), 2.78 - sag, 0.02]);
        }
        limb(ctx, bulbs.map(view), unitPx * 0.008, 'rgba(20,18,36,0.9)');
        bulbs.forEach((p, i) => {
            const [x, y, s] = view(p);
            const on = warm * (0.75 + 0.25 * Math.sin(t * 2 + i * 1.7));
            glow(ctx, x, y, s * 0.16, WARM, 0.55 * on);
            ctx.fillStyle = rgba([255, 226, 170], 0.35 + 0.65 * on);
            ctx.beginPath(); ctx.arc(x, y, s * 0.022, 0, Math.PI * 2); ctx.fill();
        });

        // floor: nine tiles that swing down one after another
        const lines = span(t, T.fold - 0.2, T.fold + 1);
        const tiles = [];
        for (let col = 0; col < 3; col++) for (let row = 0; row < 3; row++) tiles.push([col, row]);
        tiles.forEach(([col, row]) => {
            const k = span(t, tileDrop(col, row), tileDrop(col, row) + 0.75);
            const angle = k * k * 1.95;
            // hinge on the side nearest a wall
            const q = [[col, 0], [col + 1, 0], [col + 1, 1], [col, 1]].map(([x, s]) => {
                const reach = x - col;
                return [col + Math.cos(angle) * reach, -Math.sin(angle) * reach - k * k * 0.6, row + s];
            });
            const pts = q.map(view);
            const wood = mix([24, 22, 44], [104, 74, 78], 0.25 + 0.75 * warm * (0.7 + 0.1 * col));
            const alpha = 1 - span(k, 0.75, 1);
            if (alpha <= 0) return;
            ctx.save();
            ctx.globalAlpha = alpha;
            fillPoly(ctx, pts, rgba(mix(wood, [10, 14, 26], k), 1));
            for (let i = 1; i < 4; i++) {
                const a = view([lerp(q[0][0], q[1][0], i / 4), lerp(q[0][1], q[1][1], i / 4), row]);
                const b = view([lerp(q[0][0], q[1][0], i / 4), lerp(q[0][1], q[1][1], i / 4), row + 1]);
                limb(ctx, [a, b], unitPx * 0.006, `rgba(20,14,30,${0.45 * (1 - lines)})`);
            }
            neon(ctx, pts, CYAN, lines * (0.55 + 0.45 * noise(Math.floor(t * 14) + col * 3 + row)), unitPx * 0.012);
            ctx.restore();
        });
        // grid creeps up the walls too: the room was always a cube
        if (lines > 0) {
            const a = 0.42 * lines * (1 - dive * 0.6);
            for (let i = 1; i < 3; i++) {
                neon(ctx, [P(0, 0, i), P(0, 3 * lines, i)], CYAN, a, unitPx * 0.008, false);
                neon(ctx, [P(i, 0, 0), P(i, 3 * lines, 0)], CYAN, a, unitPx * 0.008, false);
                if (lines * 3 > i) {
                    neon(ctx, [P(0, i, 0), P(0, i, 3)], CYAN, a, unitPx * 0.008, false);
                    neon(ctx, [P(0, i, 0), P(3, i, 0)], CYAN, a, unitPx * 0.008, false);
                }
            }
        }

        // things that stand on the floor fall with their tile
        const drop = (col, row, spin = 0) => {
            const at = tileDrop(col, row) + 0.12;
            const dt = Math.max(0, t - at);
            const fallen = 5.2 * dt * dt;
            const ang = spin * dt;
            return px0 => p => {
                const dx = p[0] - px0;
                const dy = p[1];
                return [px0 + dx * Math.cos(ang) - dy * Math.sin(ang), dx * Math.sin(ang) + dy * Math.cos(ang) - fallen, p[2]];
            };
        };
        const lit = 0.32 + 0.68 * warm;

        // desk, lamp, books, a plant
        const desk = drop(2, 0, 0.5)(2.3);
        if (t < tileDrop(2, 0) + 1.4) {
            [[1.62, 0.1], [2.86, 0.1], [1.62, 0.7], [2.86, 0.7]].forEach(([x, z]) => {
                drawBox(ctx, view, box(x - 0.03, 0, z - 0.03, x + 0.03, 0.82, z + 0.03), [120, 84, 82], lit, desk);
            });
            drawBox(ctx, view, box(1.55, 0.82, 0.03, 2.93, 0.9, 0.78), [186, 128, 104], lit, desk);
            [[2.62, 0.13, [226, 104, 96]], [2.7, 0.18, [96, 170, 190]], [2.79, 0.12, [236, 190, 110]]].forEach(([x, dh, c]) => {
                drawBox(ctx, view, box(x, 0.9, 0.08, x + 0.07, 1.1 + dh, 0.3), c, lit, desk);
            });
            drawBox(ctx, view, box(1.68, 0.9, 0.14, 1.84, 1.03, 0.3), [206, 120, 92], lit, desk);
            const leaf = view(desk([1.76, 1.03, 0.22]));
            [[-0.5, 0.2], [-0.15, 0.27], [0.2, 0.25], [0.52, 0.18]].forEach(([dx, len]) => {
                limb(ctx, [leaf, [leaf[0] + dx * leaf[2] * 0.28, leaf[1] - len * leaf[2]]], leaf[2] * 0.045, rgba([72, 150, 110].map(v => Math.round(v * lit)), 1));
            });
            const foot = view(desk([2.28, 0.9, 0.36]));
            const neck = view(desk([2.2, 1.22, 0.3]));
            const head = view(desk([2.36, 1.38, 0.36]));
            limb(ctx, [foot, neck, head], foot[2] * 0.03, '#d8cfe8');
            const shade = [[2.24, 1.34], [2.52, 1.34], [2.44, 1.5], [2.32, 1.5]].map(([x, y]) => view(desk([x, y, 0.36])));
            fillPoly(ctx, shade, rgba(mix([92, 70, 74], [255, 214, 150], warm), 1));
            glow(ctx, head[0], head[1] + head[2] * 0.08, head[2] * 1.35, WARM, 0.75 * warm);
            const pool = view(desk([2.35, 0.91, 0.42]));
            glow(ctx, pool[0], pool[1], pool[2] * 0.5, [255, 226, 170], 0.5 * warm);
        }

        // rug and slippers
        if (t < tileDrop(1, 1) + 0.1) {
            const ring = [];
            for (let i = 0; i < 40; i++) ring.push(P(1.95 + Math.cos(i / 40 * 6.2832) * 0.62, 0.005, 1.9 + Math.sin(i / 40 * 6.2832) * 0.62));
            ctx.save();
            ctx.globalAlpha = 1 - span(t, tileDrop(1, 1) - 0.25, tileDrop(1, 1));
            fillPoly(ctx, ring, rgba([126, 96, 168].map(v => Math.round(v * lit)), 0.9));
            neon(ctx, ring, [200, 170, 240], 0.18 * lit, unitPx * 0.012);
            ctx.restore();
        }
        [[1.36, 1.35], [1.36, 1.55]].forEach(([x, z]) => {
            if (t < tileDrop(1, 1) + 0.9) drawBox(ctx, view, box(x, 0, z, x + 0.24, 0.07, z + 0.12), [236, 150, 150], lit, drop(1, 1, -1.4)(1.4));
        });

        // the bed folds in the middle, like paper, and goes down with her
        const give = smooth(span(t, T.fold + 0.55, T.fold + 1.45));
        const gone = Math.max(0, t - (T.fold + 1.42));
        const bedMove = p => {
            const along = p[2] - 1.35;
            const bend = give * 0.62;
            const y = p[1] - 0.36;
            const s = Math.sign(along) || 1;
            return [
                p[0] + give * 0.05,
                0.36 + y * Math.cos(bend) + Math.abs(along) * Math.sin(bend) - give * 0.72 - 5.6 * gone * gone,
                1.35 + along * Math.cos(bend) - s * y * Math.sin(bend)
            ];
        };
        if (gone < 1.3) {
            const halves = [[0.12, 1.35], [1.35, 2.6]];
            halves.forEach(([z0, z1]) => drawBox(ctx, view, box(0.08, 0.16, z0, 1.2, 0.3, z1), [150, 104, 96], lit, bedMove));
            drawBox(ctx, view, box(0.08, 0.16, 0.06, 1.2, 0.95, 0.14), [168, 116, 102], lit, bedMove);
            halves.forEach(([z0, z1]) => drawBox(ctx, view, box(0.1, 0.3, z0, 1.18, 0.5, z1), [214, 208, 232], lit, bedMove));
            drawBox(ctx, view, box(0.24, 0.5, 0.2, 1.04, 0.62, 0.62), [244, 240, 252], lit, bedMove);
            const B = (...p) => view(bedMove(p));
            const phoneOn = 0.8 + 0.2 * Math.sin(t * 5);
            const face = B(0.62, 0.72, 0.52);
            // hair spread on the pillow, face lit by the phone, blanket with her under it, arms and phone
            const lay = (points, color) => fillPoly(ctx, points.map(([x, z]) => B(x, 0.635 + 0.05 * Math.sin((z - 0.2) * 5), z)), color);
            const oval = (cx0, cz0, rx, rz, wob = 0) => Array.from({ length: 28 }, (_, i) => {
                const g = i / 28 * 6.2832;
                const r = 1 + wob * Math.sin(g * 5 + 1);
                return [cx0 + Math.cos(g) * rx * r, cz0 + Math.sin(g) * rz * r];
            });
            lay(oval(0.63, 0.43, 0.235, 0.2, 0.07), '#15172a');
            lay(oval(0.63, 0.9, 0.075, 0.12), rgba(mix([120, 100, 116], [170, 226, 204], 0.7 * phoneOn), 1));
            lay(oval(0.63, 0.6, 0.115, 0.185), rgba(mix([130, 108, 120], [214, 250, 234], 0.75 * phoneOn), 1));
            // fringe
            lay([[0.5, 0.46], [0.63, 0.4], [0.76, 0.46], [0.745, 0.56], [0.68, 0.515], [0.6, 0.545], [0.52, 0.56]], '#15172a');
            const quilt = [[0.98, 0.56, 0.12], [1.25, 0.72, 0.2], [1.6, 0.68, 0.17], [2.0, 0.78, 0.13], [2.5, 0.56, 0.06]];
            for (let i = 0; i < quilt.length - 1; i++) {
                const [za, ya] = quilt[i];
                const [zb, yb] = quilt[i + 1];
                const top = [B(0.3, ya, za), B(0.95, ya, za), B(0.95, yb, zb), B(0.3, yb, zb)];
                fillPoly(ctx, top, rgba([92, 108, 190].map(v => Math.round(v * (0.82 + 0.1 * (i % 2)) * lit)), 1));
                fillPoly(ctx, [B(0.95, ya, za), B(1.22, 0.36, za), B(1.22, 0.36, zb), B(0.95, yb, zb)], rgba([70, 82, 156].map(v => Math.round(v * (0.8 + 0.12 * (i % 2)) * lit)), 1));
            }
            fillPoly(ctx, [B(0.28, 0.6, 0.94), B(0.97, 0.6, 0.94), B(0.97, 0.6, 1.12), B(0.28, 0.6, 1.12)], rgba([214, 220, 250].map(v => Math.round(v * lit)), 1));
            fillPoly(ctx, [B(0.95, 0.56, 2.5), B(1.22, 0.36, 2.5), B(0.12, 0.36, 2.5), B(0.3, 0.56, 2.5)], rgba([54, 64, 128].map(v => Math.round(v * lit)), 1));
            const phone = B(0.64, 1.02, 0.86);
            ctx.fillStyle = rgba(mix([140, 118, 132], [200, 244, 224], 0.6 * phoneOn), 1);
            [[0.42, 0.3, -0.05], [0.86, 0.98, 0.05]].forEach(([x, elbow, side]) => {
                taper(ctx, B(x, 0.6, 0.94), B(elbow, 0.78, 1.02), [phone[0] + side * phone[2], phone[1] + phone[2] * 0.07], face[2] * 0.062, face[2] * 0.03);
            });
            glow(ctx, face[0], face[1], face[2] * 0.75, GREEN, 0.42 * phoneOn);
            fillPoly(ctx, [B(0.53, 0.95, 0.83), B(0.75, 0.95, 0.83), B(0.75, 1.1, 0.9), B(0.53, 1.1, 0.9)], '#0c1220');
            glow(ctx, phone[0], phone[1], phone[2] * 0.42, GREEN, 0.5 * phoneOn);
        }
        // the last of the room's light goes out as we follow her down
        if (dive > 0) {
            ctx.fillStyle = `rgba(3,5,10,${smooth(span(t, T.fall - 0.3, T.fall))})`;
            ctx.fillRect(0, 0, w, h);
        }
    }

    // ---- The fall: looking up at a square of light that folds shut ----

    function drawFall(ctx, w, h, t) {
        const k = span(t, T.fall, T.cube);
        const size = Math.min(w, h);
        const cx = w / 2;
        const cy = h * 0.44;
        const half = size * lerp(0.46, 0.055, 1 - Math.pow(1 - k, 2.1));
        const spin = lerp(-0.1, 0.5, k);
        const cos = Math.cos(spin);
        const sin = Math.sin(spin);
        const at = (x, y) => [cx + (x * cos - y * sin) * half, cy + (x * sin + y * cos) * half];

        glow(ctx, cx, cy, half * 3.4, WARM, 0.3 * (1 - k * 0.8));
        // tiles close in a spiral; the middle one is last
        const order = [0, 1, 2, 5, 8, 7, 6, 3, 4];
        for (let i = 0; i < 9; i++) {
            const col = i % 3;
            const row = Math.floor(i / 3);
            const n = order.indexOf(i);
            const shut = smooth(span(k, 0.16 + n * 0.075, 0.27 + n * 0.075));
            const x0 = -1 + col * 2 / 3;
            const y0 = -1 + row * 2 / 3;
            const s = 2 / 3;
            const open = [at(x0, y0), at(x0 + s, y0), at(x0 + s, y0 + s), at(x0, y0 + s)];
            const g = ctx.createLinearGradient(open[0][0], open[0][1], open[2][0], open[2][1]);
            g.addColorStop(0, '#ffe7bf');
            g.addColorStop(1, '#f2a765');
            fillPoly(ctx, open, g);
            if (shut > 0) {
                const lid = [open[0], at(x0 + s * shut, y0), at(x0 + s * shut, y0 + s), open[3]];
                fillPoly(ctx, lid, '#0a1020');
                neon(ctx, lid, CYAN, (1 - span(shut, 0.85, 1) * 0.72) * (1 - k * 0.5), Math.max(0.8, half * 0.008));
            }
        }

        // sheets of folded space rushing past
        for (let i = 0; i < 16; i++) {
            const speed = 0.55 + noise(i) * 0.7;
            const p = (noise(i + 40) + (t - T.fall) * speed * (0.35 + k * 0.75)) % 1;
            const ang = noise(i + 80) * 6.2832;
            const depth = Math.pow(1 - p, 2.2);
            const r = size * lerp(0.12, 1.25, depth);
            const s = size * lerp(0.012, 0.17, depth) * (0.6 + noise(i + 7));
            const x = cx + Math.cos(ang) * r;
            const y = cy + Math.sin(ang) * r;
            const flat = Math.abs(Math.cos(t * 1.6 + i * 2)) * 0.85 + 0.12;
            const a = ang + t * (noise(i + 5) - 0.5);
            const quad = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
                const qx = u * s;
                const qy = v * s * flat;
                return [x + qx * Math.cos(a) - qy * Math.sin(a), y + qx * Math.sin(a) + qy * Math.cos(a)];
            });
            const vis = Math.sin(p * Math.PI) * 0.5;
            fillPoly(ctx, quad, rgba([10, 16, 34], vis));
            neon(ctx, quad, [CYAN, [189, 0, 255], [255, 0, 85], CYAN][i % 4], vis * 0.8, Math.max(0.7, size * 0.0014));
        }

        const wob = Math.sin(t * 1.3) * 0.12;
        const body = size * lerp(0.78, 0.42, smooth(k));
        const by = h * lerp(0.47, 0.54, k);
        // once the square has closed, her phone is the only light left on her
        const dark = smooth(span(k, 0.45, 0.85));
        const a = wob + k * 0.35;
        glow(ctx, cx, by, body * 0.95, GREEN, 0.2 * dark);
        drawFalling(ctx, cx, by, body, a, t, rgba(mix([7, 10, 20], [120, 214, 182], dark), 1), rgba(mix([7, 10, 20], [34, 92, 84], dark), 1), 1);
        glow(ctx, cx + body * (-0.16 * Math.cos(a) + 0.365 * Math.sin(a)), by + body * (-0.16 * Math.sin(a) - 0.365 * Math.cos(a)), body * 0.42, GREEN, 0.42);

        ctx.fillStyle = `rgba(3,5,10,${Math.max(1 - span(t, T.fall, T.fall + 0.25), span(t, T.cube - 0.3, T.cube))})`;
        ctx.fillRect(0, 0, w, h);
    }

    // ---- The cube, in the game's own coordinates, seen through the game's own L01 camera ----

    const FACES = [
        { color: [0, 255, 136], at: (u, v) => [u, v, 3] },      // green
        { color: [255, 0, 85], at: (u, v) => [3, v, -u] },      // red
        { color: [189, 0, 255], at: (u, v) => [u, -3, v] }      // purple, where L01 starts
    ];
    const NEXT = [0, -3, 2]; // the tile above Dawn's in L01

    const L01_VIEW = { pos: [9.193, -18.386, 11.399], target: [0, -0.916, 0] };

    function cubeCamera(w, h, t, turn, end = L01_VIEW) {
        const k = smooth(turn);
        const near = lerp(9, 0.5, 1 - Math.pow(1 - span(t, T.cube, T.land + 0.5), 3));
        const dist = lerp(near, 1, k);
        const target = L01_VIEW.target.map((v, i) => lerp(v, end.target[i], k));
        const offset = L01_VIEW.pos.map((v, i) => lerp(v - L01_VIEW.target[i], end.pos[i] - end.target[i], k));
        // For her, purple is the ground. The turn at the end shows how it hangs in L01.
        return camera({
            pos: target.map((v, i) => v + offset[i] * dist),
            target, fov: 45, w, h, fit: 1 - k,
            roll: Math.PI * (1 - k) + (1 - span(t, T.cube, T.land)) * 0.7,
            shift: lerp(0.1, 0, k)
        });
    }

    function drawCube(ctx, w, h, t, state) {
        const turn = state.turnAt === null ? 0 : span(t, state.turnAt, state.turnAt + TURN_SECONDS);
        const view = cubeCamera(w, h, t, turn, state.end || L01_VIEW);
        const hit = t - T.land;
        const lit = state.litAt === null ? 0 : span(t, state.litAt, state.litAt + 0.5);
        const [ox, oy, px] = view([0, -3, 0]);

        for (let i = 0; i < 90; i++) {
            const a = noise(i) * 6.2832;
            const r = Math.sqrt(noise(i + 200)) * Math.max(w, h) * 0.75;
            const tw = 0.25 + 0.3 * Math.sin(t * (0.5 + noise(i + 3)) + i);
            ctx.fillStyle = rgba(i % 3 ? CYAN : [189, 120, 255], Math.max(0, tw) * 0.55);
            const s = Math.max(1, Math.min(w, h) * 0.0018);
            ctx.fillRect(w / 2 + Math.cos(a + t * 0.004) * r, h / 2 + Math.sin(a + t * 0.004) * r, s, s);
        }
        glow(ctx, ox, oy, px * 7, [120, 40, 200], 0.22);

        FACES.forEach((face, f) => {
            for (let u = -2; u <= 2; u += 2) for (let v = -2; v <= 2; v += 2) {
                const e = 0.93;
                const pts = [[u - e, v - e], [u + e, v - e], [u + e, v + e], [u - e, v + e]].map(([a, b]) => view(face.at(a, b)));
                const c = face.at(u, v);
                const far = Math.hypot(c[0], c[1] + 3, c[2]);
                const wave = hit > 0 ? Math.exp(-Math.pow((far - hit * 6.5) * 1.1, 2)) * Math.exp(-hit * 0.7) : 0;
                const isNext = f === 2 && u === 0 && v === 2;
                const g = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]);
                g.addColorStop(0, rgba(mix([9, 12, 24], face.color, 0.13 + wave * 0.5), 1));
                g.addColorStop(1, rgba(mix([5, 7, 15], face.color, 0.05 + wave * 0.35), 1));
                fillPoly(ctx, pts, g);
                const inner = [[u - 0.78, v - 0.78], [u + 0.78, v - 0.78], [u + 0.78, v + 0.78], [u - 0.78, v + 0.78]].map(([a, b]) => view(face.at(a, b)));
                neon(ctx, inner, face.color, 0.62 + wave * 0.38, Math.max(0.8, px * 0.035));
                // the faint circuit print of the real tiles
                const seed = f * 9 + u * 1.5 + v / 2 + 4;
                for (let i = 0; i < 3; i++) {
                    const a = lerp(-0.6, 0.6, noise(seed + i * 3.1));
                    const b = lerp(-0.6, 0.6, noise(seed + i * 5.7 + 1));
                    const c1 = lerp(-0.6, 0.6, noise(seed + i * 7.3 + 2));
                    const line = [[u + a, v - 0.66], [u + a, v + b], [u + c1, v + b]].map(([m, n]) => view(face.at(m, n)));
                    limb(ctx, line, Math.max(0.6, px * 0.012), rgba(face.color, 0.2 + wave * 0.5));
                    ctx.fillStyle = rgba(face.color, 0.38 + wave * 0.5);
                    ctx.beginPath(); ctx.arc(line[2][0], line[2][1], Math.max(0.8, px * 0.035), 0, Math.PI * 2); ctx.fill();
                }
                if (isNext && state.askAt !== null) {
                    const ask = span(t, state.askAt, state.askAt + 0.4) * (1 - lit);
                    const beat = 0.5 + 0.5 * Math.sin((t - state.askAt) * 4.2);
                    neon(ctx, pts, [255, 255, 255], ask * (0.35 + 0.65 * beat), Math.max(1, px * 0.05));
                    if (state.hover) fillPoly(ctx, pts, rgba([255, 255, 255], 0.12 * ask));
                }
                if (isNext && lit > 0) {
                    fillPoly(ctx, pts, rgba(CYAN, 0.42 * lit));
                    neon(ctx, pts, CYAN, lit, Math.max(1, px * 0.06));
                    const mid = view([0, -3, 2]);
                    glow(ctx, mid[0], mid[1], px * 3.2, CYAN, 0.55 * lit + 0.5 * (lit < 1 ? 1 - lit : 0));
                    [0.32, 0.55].forEach(r => {
                        const ring = [];
                        for (let i = 0; i < 28; i++) ring.push(view([Math.cos(i / 28 * 6.2832) * r, -3.02, 2 + Math.sin(i / 28 * 6.2832) * r]));
                        neon(ctx, ring, [230, 250, 255], 0.7 * lit, Math.max(0.8, px * 0.025));
                    });
                }
            }
        });

        // Dawn: down she comes, then she sits
        const roll = Math.PI * smooth(turn);
        const figure = 1 - span(turn, 0.12, 0.5);
        if (hit < 0) {
            const k = span(t, T.cube, T.land);
            const from = view([0, -3 - Math.pow(1 - k, 1.35) * 34, 0]);
            const size = Math.max(Math.min(w, h) * 0.05, px * 1.75) * lerp(2.3, 1, smooth(k));
            const fx = lerp(w / 2, from[0], smooth(k));
            const fy = lerp(-h * 0.18, oy - size * 0.35, k * k);
            limb(ctx, [[fx, fy - size * 2.6], [fx, fy]], size * 0.012, rgba(GREEN, 0.35));
            limb(ctx, [[fx + size * 0.12, fy - size * 1.7], [fx + size * 0.12, fy]], size * 0.008, rgba(GREEN, 0.25));
            drawFalling(ctx, fx, fy, size, 0.3 - k * 0.5, t, '#bff5df', '#2a6660', 1);
            glow(ctx, fx, fy, size * 0.8, GREEN, 0.35);
        } else {
            if (hit < 0.9) {
                const ring = [];
                const r = hit * 5;
                for (let i = 0; i < 48; i++) ring.push(view([Math.cos(i / 48 * 6.2832) * r, -3, Math.sin(i / 48 * 6.2832) * r]));
                neon(ctx, ring, GREEN, 1 - hit / 0.9, Math.max(1, px * 0.05));
                glow(ctx, ox, oy, px * 5, GREEN, 0.8 * (1 - hit / 0.9));
            }
            glow(ctx, ox, oy, px * 2.3, GREEN, 0.34);
            const ring = [];
            for (let i = 0; i < 40; i++) ring.push(view([Math.cos(i / 40 * 6.2832) * 0.62, -3.01, Math.sin(i / 40 * 6.2832) * 0.62]));
            neon(ctx, ring, GREEN, 0.75, Math.max(0.8, px * 0.03));
            if (figure > 0) {
                const squash = 1 - Math.exp(-hit * 9) * 0.35;
                ctx.save();
                ctx.translate(ox, oy + px * 0.12);
                ctx.rotate(roll);
                ctx.scale(1, squash);
                const lookUp = state.lookAt === null ? 0 : smooth(span(t, state.lookAt, state.lookAt + 0.7));
                drawSitting(ctx, -px * 0.05, 0, px * 2.9, lookUp, t, figure * span(hit, 0, 0.12));
                ctx.restore();
            }
            if (turn > 0.3) {
                const s = view([0, -3.6, 0]);
                glow(ctx, s[0], s[1], px * 1.6, GREEN, 0.9 * span(turn, 0.3, 0.8));
            }
        }
        const flash = hit > 0 ? Math.exp(-hit * 7) * 0.5 : 0;
        if (flash > 0.01) {
            ctx.fillStyle = `rgba(190,255,225,${flash})`;
            ctx.fillRect(0, 0, w, h);
        }
        ctx.fillStyle = `rgba(3,5,10,${1 - span(t, T.cube, T.cube + 0.5)})`;
        ctx.fillRect(0, 0, w, h);
    }

    function draw(ctx, w, h, t, state) {
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#03050a';
        ctx.fillRect(0, 0, w, h);
        if (t < T.fall) drawRoom(ctx, w, h, t);
        else if (t < T.cube) drawFall(ctx, w, h, t);
        else drawCube(ctx, w, h, t, state);
        // soft edges, and up from black at the start
        const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.hypot(w, h) * 0.58);
        v.addColorStop(0, 'rgba(2,3,8,0)');
        v.addColorStop(1, 'rgba(2,3,8,0.72)');
        ctx.fillStyle = v;
        ctx.fillRect(0, 0, w, h);
        if (t < 0.9) {
            ctx.fillStyle = `rgba(3,5,10,${1 - smooth(span(t, 0, 0.9))})`;
            ctx.fillRect(0, 0, w, h);
        }
        ctx.restore();
    }

    // The outline of the tile the player is asked to light, for hit testing.
    function nextTile(w, h, t) {
        const view = cubeCamera(w, h, t, 0);
        const e = 1.15;
        return [[-e, -e], [e, -e], [e, e], [-e, e]].map(([a, b]) => view([NEXT[0] + a, NEXT[1], NEXT[2] + b]));
    }

    const newState = () => ({ lookAt: null, askAt: null, litAt: null, turnAt: null, end: null, hover: false });

    // ---- Playing it: clock, captions, the one click, and the hand-over to the level ----

    const CUES = [
        [0.3, 'openingRoom'], [1.9, 'openingPhone'], [3.0, 'openingPhone'],
        [T.fold - 0.1, 'openingCrease'], [T.fold + 0.7, 'openingBed'],
        ...[0, 1, 2, 3, 4, 5].map(i => [T.fold + 1.2 + i * 0.22, 'openingTile', { index: i }]),
        [T.fall, 'openingWind'], [T.fall + 0.95, 'openingWind'], [T.fall + 1.9, 'openingWind'],
        ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => [T.fall + 3 * (0.27 + i * 0.075), 'openingTile', { index: i + 4 }]),
        [T.land, 'openingLand']
    ];
    const STOPPED = Symbol('opening stopped');

    /**
     * `overlay` holds a canvas, a caption, an ask button, a choice row and a skip button (see index.html).
     * `text(key)` gives the lines, `sound(name, detail)` plays a cue.
     * Returns { ready, turn(view), close() }: `ready` resolves when the talk is over or skipped; then the
     * caller builds the level under the overlay and awaits `turn(view)` with that level's camera.
     */
    function play({ overlay, text, sound = () => {}, reducedMotion = false }) {
        const canvas = overlay.querySelector('canvas');
        const ctx = canvas.getContext('2d');
        const caption = overlay.querySelector('.opening-caption');
        const askBtn = overlay.querySelector('.opening-ask');
        const choices = overlay.querySelector('.opening-choices');
        const skipBtn = overlay.querySelector('.opening-skip');
        const state = newState();
        let t = reducedMotion ? T.talk : 0;
        let last = null;
        let w = 0;
        let h = 0;
        let scale = 1;
        let cue = 0;
        let running = true;
        let stopped = false;
        let waiting = null;
        let typing = null;

        const cleanups = [];
        const on = (target, type, fn, options) => {
            target.addEventListener(type, fn, options);
            cleanups.push(() => target.removeEventListener(type, fn, options));
        };

        function resize() {
            w = window.innerWidth;
            h = window.innerHeight;
            scale = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(w * scale);
            canvas.height = Math.round(h * scale);
        }

        function settle(value) {
            const done = waiting;
            waiting = null;
            done?.resolve(value);
        }

        // Waits on the drawing clock, so a hidden tab pauses the story instead of running it blind.
        function wait(seconds, options = {}) {
            if (stopped) return Promise.reject(STOPPED);
            return new Promise((resolve, reject) => { waiting = { until: t + seconds, resolve, reject, ...options }; });
        }

        function renderCaption() {
            const shown = typing ? Math.min(typing.text.length, Math.floor((t - typing.at) * typing.speed)) : 0;
            if (!typing || shown === typing.shown) return;
            typing.shown = shown;
            typing.said.textContent = typing.text.slice(0, shown);
            typing.rest.textContent = typing.text.slice(shown);
        }

        async function say(key, { hold = false } = {}) {
            const line = text(key);
            const wide = /[\u3400-\u9fff]/.test(line);
            const said = document.createElement('span');
            const rest = document.createElement('span');
            rest.className = 'opening-caption-rest';
            caption.replaceChildren(said, rest);
            typing = { text: line, at: t, speed: wide ? 17 : 38, shown: -1, said, rest };
            renderCaption();
            const typed = line.length / typing.speed;
            await wait(typed, { click: true });
            typing.at = -1e6;
            renderCaption();
            await wait(hold ? 0.25 : 0.9 + line.length * (wide ? 0.075 : 0.032), { click: !hold });
        }

        function lightTile() {
            if (state.askAt === null || state.litAt !== null) return;
            state.litAt = t;
            state.hover = false;
            canvas.classList.remove('is-hot');
            askBtn.classList.remove('is-visible');
            sound('openingLight');
            settle();
        }

        function overTile(event) {
            if (state.askAt === null || state.litAt !== null) return false;
            const box = nextTile(w, h, t);
            const { clientX: x, clientY: y } = event;
            let inside = false;
            for (let i = 0, j = 3; i < 4; j = i, i += 1) {
                const [xi, yi] = box[i];
                const [xj, yj] = box[j];
                if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
            }
            return inside;
        }

        async function story() {
            await wait(T.talk + 0.5 - t);
            state.lookAt = t;
            await say('opening.wake');
            await say('opening.bed');
            state.askAt = t;
            askBtn.classList.add('is-visible');
            await wait(Infinity);
            await wait(0.45);
            await say('opening.tile');
            await say('opening.home', { hold: true });
            choices.classList.add('is-visible');
            const tone = await wait(Infinity, { choice: true });
            choices.classList.remove('is-visible');
            await say(`opening.answer.${tone}`);
        }

        function frame(now) {
            if (!running) return;
            if (last !== null) t += Math.min(0.1, Math.max(0, (now - last) / 1000));
            last = now;
            while (cue < CUES.length && CUES[cue][0] <= t) {
                if (t - CUES[cue][0] < 0.3) sound(CUES[cue][1], CUES[cue][2]);
                cue += 1;
            }
            renderCaption();
            ctx.setTransform(scale, 0, 0, scale, 0, 0);
            draw(ctx, w, h, t, state);
            if (waiting && t >= waiting.until) settle();
            window.requestAnimationFrame(frame);
        }

        function stop() {
            if (stopped) return;
            stopped = true;
            const pending = waiting;
            waiting = null;
            pending?.reject(STOPPED);
        }

        function close() {
            stopped = true;
            overlay.classList.remove('active');
            overlay.setAttribute('aria-hidden', 'true');
            cleanups.splice(0).forEach(fn => fn());
            // keep drawing while the overlay fades
            window.setTimeout(() => { running = false; }, 600);
        }

        caption.replaceChildren();
        askBtn.classList.remove('is-visible');
        choices.classList.remove('is-visible');
        overlay.classList.add('active');
        overlay.setAttribute('aria-hidden', 'false');
        resize();
        on(window, 'resize', resize);
        on(askBtn, 'click', lightTile);
        on(skipBtn, 'click', stop);
        on(choices, 'click', event => {
            const btn = event.target.closest('[data-opening-reply]');
            if (btn && waiting?.choice) settle(btn.dataset.openingReply);
        });
        on(canvas, 'pointermove', event => {
            state.hover = overTile(event);
            canvas.classList.toggle('is-hot', state.hover);
        });
        on(canvas, 'click', event => {
            if (overTile(event)) lightTile();
            else if (waiting?.click) settle();
        });
        // The game's own shortcuts must not fire behind the opening.
        on(document, 'keydown', event => {
            if (event.key === 'Tab') return;
            event.stopPropagation();
            if (event.key === 'Escape') {
                event.preventDefault();
                stop();
            } else if ((event.key === ' ' || event.key === 'Enter') && event.target.tagName !== 'BUTTON') {
                event.preventDefault();
                if (state.askAt !== null && state.litAt === null) lightTile();
                else if (waiting?.click) settle();
            }
        }, true);
        window.requestAnimationFrame(frame);

        const ready = story().catch(reason => {
            if (reason !== STOPPED) throw reason;
        });

        return {
            ready,
            close,
            async turn(view) {
                if (!stopped && !reducedMotion) {
                    caption.replaceChildren();
                    typing = null;
                    skipBtn.classList.add('is-hidden');
                    state.end = view || null;
                    state.turnAt = t;
                    sound('openingTurn');
                    await wait(TURN_SECONDS + 0.05).catch(() => {});
                }
                skipBtn.classList.remove('is-hidden');
                close();
            }
        };
    }

    window.DawnOpening = { play, draw, nextTile, newState, times: T, turnSeconds: TURN_SECONDS };
})();
