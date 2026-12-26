/* Satat Electric: scroll-driven exploded view of the motor.
   Uses the global THREE (r128). Geometry comes from geom.json (lamination outlines in mm).
   The motor's axis is world Z; the drive end points to +Z. */
(function () {
  'use strict';
  var canvas = document.getElementById('stage');
  var labelBox = document.getElementById('labels');
  if (!window.THREE) { canvas.style.display = 'none'; return; }
  var T = THREE, renderer;
  try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true }); }
  catch (e) { canvas.style.display = 'none'; return; }
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  var scene = new T.Scene();
  var cam = new T.PerspectiveCamera(34, 1, 10, 8000);
  var small = Math.min(window.innerWidth, window.innerHeight) < 600;   // phones: lighter shadows and resolution
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- photo-studio environment: a grey room lit by bright softboxes, so metal gets real highlights
  (function () {
    var env = new T.Scene();
    env.add(new T.Mesh(new T.BoxGeometry(2400, 1400, 2400), new T.MeshBasicMaterial({ color: 0xaab1bc, side: T.BackSide })));
    var box = function (w, h, hex, power, x, y, z, rx, ry) {
      var m = new T.MeshBasicMaterial({ side: T.DoubleSide }); m.color.set(hex).multiplyScalar(power);
      var p = new T.Mesh(new T.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx || 0, ry || 0, 0); env.add(p);
    };
    box(1500, 700, 0xffffff, 7, 0, 690, 150, Math.PI / 2, 0);        // overhead softbox
    box(420, 1100, 0xffffff, 9, -1150, 150, 500, 0, Math.PI / 2.6);  // tall strip, front left
    box(300, 900, 0xdfe8ff, 6, 1150, 100, 300, 0, -Math.PI / 2.4);   // cool strip, right
    box(900, 260, 0x2f5cff, 3.5, -600, -120, -1150, 0, 0);           // blue kicker behind
    box(520, 220, 0xff8a3c, 4, 900, -260, -900, 0, -0.6);            // warm kicker behind
    box(2400, 2400, 0xe6eaf0, 1.8, 0, -690, 0, -Math.PI / 2, 0);     // pale floor bounce
    box(1500, 900, 0xffffff, 3.2, 700, 220, 1150, 0, Math.PI + 0.55);   // broad fill from the camera side
    var pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.02).texture;
  })();
  scene.add(new T.HemisphereLight(0xffffff, 0xc4ccd8, 0.4));
  var key = new T.DirectionalLight(0xffffff, 1.35); scene.add(key); scene.add(key.target);
  key.castShadow = true; key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.8; key.shadow.radius = 4;
  var sc = key.shadow.camera; sc.left = -640; sc.right = 640; sc.top = 320; sc.bottom = -320; sc.near = 50; sc.far = 2200; sc.updateProjectionMatrix();

  // ---- small procedural textures
  function tex(w, h, draw, rx, ry) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t;
  }
  // fine parallel lines across v: lamination edges on a stack, wire turns on a coil
  var lines = function (period, dark) {
    return tex(8, 32, function (x, w, h) {
      var g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff'); g.addColorStop(0.72, '#f2f2f2'); g.addColorStop(0.86, dark); g.addColorStop(1, '#fff');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    }, 0.02, 1 / period);
  };
  // speckle for cast and machined surfaces
  var grain = function (scale) {
    return tex(128, 128, function (x, w, h) {
      var d = x.createImageData(w, h);
      for (var i = 0; i < d.data.length; i += 4) { var v = 150 + Math.random() * 105; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
      x.putImageData(d, 0, 0);
    }, scale, scale);
  };
  var lamTex = lines(1.5, '#8a8a8a'), wireTex = lines(1.15, '#7a5a48'), castTex = grain(0.05), fineTex = grain(0.11);

  // ---- materials
  var std = function (o) { return new T.MeshStandardMaterial(o); };
  var phys = function (o) { return new T.MeshPhysicalMaterial(o); };
  var M = {
    anod: phys({ color: 0x1b1e23, metalness: 0.8, roughness: 0.36, clearcoat: 0.35, clearcoatRoughness: 0.35, bumpMap: castTex, bumpScale: 0.12, roughnessMap: castTex }),
    anodFace: phys({ color: 0x1f2227, metalness: 0.85, roughness: 0.28, clearcoat: 0.3, clearcoatRoughness: 0.3, roughnessMap: fineTex }),
    seal: std({ color: 0x0b0c0e, metalness: 0.1, roughness: 0.7 }),
    lamSide: std({ color: 0xd2d8df, metalness: 0.82, roughness: 0.44, map: lamTex, bumpMap: lamTex, bumpScale: 0.25 }),
    lamFace: std({ color: 0xd6dbe1, metalness: 0.82, roughness: 0.36, roughnessMap: fineTex }),
    chrome: std({ color: 0xdfe3e8, metalness: 1.0, roughness: 0.14 }),
    ground: std({ color: 0xe2e6ea, metalness: 0.9, roughness: 0.24, roughnessMap: fineTex }),
    copper: std({ color: 0xe07a3a, metalness: 0.9, roughness: 0.32, map: wireTex, bumpMap: wireTex, bumpScale: 0.5 }),
    ferrite: std({ color: 0x0d0e10, metalness: 0.0, roughness: 0.55, bumpMap: fineTex, bumpScale: 0.15 }),
    neo: std({ color: 0xc8cdd4, metalness: 1.0, roughness: 0.2 }),
    orange: phys({ color: 0xe2702a, metalness: 0.7, roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
    zinc: std({ color: 0xb8bcc2, metalness: 1.0, roughness: 0.34, roughnessMap: fineTex })
  };

  // ---- geometry helpers
  var P = function (a) { return a.map(function (p) { return new T.Vector2(p[0], p[1]); }); };
  var shade = function (m) { m.castShadow = true; m.receiveShadow = true; return m; };
  // extrude along Z from z0; bevel > 0 rounds the edges so they catch light
  var ext = function (shape, depth, z0, m, bevel) {
    var b = bevel || 0;
    var g = new T.ExtrudeGeometry(shape, { depth: depth - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 56 });
    var mesh = shade(new T.Mesh(g, m)); mesh.position.z = z0 + b; return mesh;
  };
  var ring = function (ro, ri) { var s = new T.Shape(); s.absarc(0, 0, ro, 0, Math.PI * 2, false); if (ri > 0) { var h = new T.Path(); h.absarc(0, 0, ri, 0, Math.PI * 2, true); s.holes.push(h); } return s; };
  // turned part from a list of [radius, z] corners; corners stay sharp because each is doubled
  var lathe = function (prof, m) {
    var pts = []; prof.forEach(function (p) { pts.push(new T.Vector2(p[0], p[1]), new T.Vector2(p[0], p[1])); });
    var mesh = shade(new T.Mesh(new T.LatheGeometry(pts, 72), m)); mesh.rotation.x = Math.PI / 2; return mesh;
  };
  var hex = function (af, h, m) { var mesh = shade(new T.Mesh(new T.CylinderGeometry(af / 1.732, af / 1.732, h, 6), m)); mesh.rotation.x = Math.PI / 2; return mesh; };

  var root = new T.Group(); scene.add(root);
  var spin = new T.Group(); root.add(spin);
  var parts = {};
  var part = function (name, radius, zc, spinning) { var g = new T.Group(); (spinning ? spin : root).add(g); parts[name] = { g: g, r: radius, zc: zc || 0, z: 0 }; return g; };
  var N = ['housing', 'fbell', 'bbell', 'bearF', 'bearB', 'stator', 'coils', 'rotor', 'magnets', 'shaft', 'fplate', 'bplate'];
  var eachMat = function (o, fn) { if (Array.isArray(o.material)) o.material.forEach(fn); else fn(o.material); };

  var rotorKind = 'fe', rotorSets = {}, magSets = {}, magMeshes = { fe: [], nd: [] };

  function build(G) {
    // housing: finned shell with rounded fin tips
    var hs = new T.Shape(), nf = 28, r0 = 81, r1 = 92, half = 0.026;
    for (var i = 0; i < nf; i++) {
      var a = i / nf * Math.PI * 2, b = (i + 1) / nf * Math.PI * 2;
      [[r1, a - half], [r1, a + half], [r0, a + half + 0.014], [r0, b - half - 0.014]].forEach(function (p, j) {
        hs[(i === 0 && j === 0) ? 'moveTo' : 'lineTo'](p[0] * Math.cos(p[1]), p[0] * Math.sin(p[1]));
      });
    }
    var hh = new T.Path(); hh.absarc(0, 0, 75, 0, Math.PI * 2, true); hs.holes.push(hh);
    var hg = part('housing', 92, 0);
    hg.add(ext(hs, 96, -48, M.anod, 0.9));
    // cable gland on top, near the back
    var gl = new T.Group(); gl.position.set(0, 86, -26); gl.rotation.x = -Math.PI / 2;
    gl.add(hex(24, 7, M.zinc)); var gb = lathe([[0, 3], [9.5, 3], [9.5, 13], [8, 15], [5, 15], [5, 22], [0, 22]], M.seal); gb.rotation.x = Math.PI / 2; gl.add(gb);
    var pad = shade(new T.Mesh(new T.BoxGeometry(34, 30, 14), M.anod)); pad.position.set(0, 0, -6); gl.add(pad); hg.add(gl);

    // end bells: turned discs with a step, chamfers and cap screws
    var fb = part('fbell', 81, 54);
    fb.add(lathe([[23.6, 48], [80, 48], [81, 49], [81, 58.5], [79.5, 60], [57, 60], [55, 62], [55, 63], [26, 63], [23.6, 61.5], [23.6, 48]], M.anodFace));
    fb.add(ext(ring(80.2, 77.4), 1.4, 59.4, M.orange, 0.3));
    var bb = part('bbell', 81, -54);
    bb.add(lathe([[0, -48], [80, -48], [81, -49], [81, -58.5], [79.5, -60], [36, -60], [34, -62], [34, -64], [0, -64]], M.anodFace));
    for (var q = 0; q < 4; q++) {
      var an = q * Math.PI / 2 + Math.PI / 4, x = 68 * Math.cos(an), y = 68 * Math.sin(an);
      var s1 = lathe([[0, 60], [5, 60], [5, 65.2], [4.4, 66], [3, 66], [3, 63], [0, 63]], M.zinc); s1.position.set(x, y, 0); fb.add(s1);
      var s2 = lathe([[0, -60], [5, -60], [5, -65.2], [4.4, -66], [3, -66], [3, -63], [0, -63]], M.zinc); s2.position.set(x, y, 0); bb.add(s2);
    }

    // bearings: ground races, dark seal between them
    var bearing = function (name, ro, ri, w, zc) {
      var g = part(name, ro, zc), z0 = zc - w / 2, t = (ro - ri) * 0.3;
      g.add(ext(ring(ro, ro - t), w, z0, M.chrome, 0.5)); g.add(ext(ring(ri + t, ri), w, z0, M.chrome, 0.5)); g.add(ext(ring(ro - t, ri + t), w - 1.6, z0 + 0.8, M.seal, 0));
    };
    bearing('bearF', 23.5, 10, 14, 45); bearing('bearB', 26, 12.5, 15, -45);

    // stator stack: lamination lines on the outside, punched faces on the ends
    var ss = new T.Shape(P(G.statorOuter)); ss.holes.push(new T.Path(P(G.statorInner)));
    part('stator', 75, 0).add(ext(ss, 60, -30, [M.lamFace, M.lamSide], 0));

    // coils: a rounded loop of wire around each tooth, with visible turns
    var rr = function (hw, hl, r) { var s = new T.Shape(); s.moveTo(-hw + r, -hl); s.lineTo(hw - r, -hl); s.absarc(hw - r, -hl + r, r, -Math.PI / 2, 0, false); s.lineTo(hw, hl - r); s.absarc(hw - r, hl - r, r, 0, Math.PI / 2, false); s.lineTo(-hw + r, hl); s.absarc(-hw + r, hl - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-hw, -hl + r); s.absarc(-hw + r, -hl + r, r, Math.PI, Math.PI * 1.5, false); return s; };
    var cs = rr(10.0, 35.5, 4.5), ci = rr(6.0, 30.4, 0.6); cs.holes.push(new T.Path(ci.getPoints(4).reverse()));
    var cg = new T.ExtrudeGeometry(cs, { depth: 12, bevelEnabled: true, bevelSize: 1.6, bevelThickness: 1.6, bevelSegments: 4, curveSegments: 10 });
    var basis = new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0));
    var coils = part('coils', 66, 0);
    for (var k = 0; k < 12; k++) { var m = shade(new T.Mesh(cg, M.copper)); m.quaternion.setFromRotationMatrix(basis); m.position.x = 51; var h = new T.Group(); h.rotation.z = k * Math.PI / 6; h.add(m); coils.add(h); }

    // rotor cores and magnets, both versions
    var rg = part('rotor', 44.3, 0, true), mg = part('magnets', 44.3, 0, true);
    ['fe', 'nd'].forEach(function (kind) {
      var D = G[kind], rs = new T.Shape(); rs.absarc(0, 0, 44.3, 0, Math.PI * 2, false);
      D.pockets.forEach(function (p) { rs.holes.push(new T.Path(P(p))); }); rs.holes.push(new T.Path(P(D.shaftHole)));
      var core = ext(rs, 60, -30, [M.lamFace, M.lamSide], 0); rg.add(core); rotorSets[kind] = core;
      var set = new T.Group(); mg.add(set); magSets[kind] = set;
      D.pockets.forEach(function (p) {
        var cx = 0, cy = 0; p.forEach(function (q) { cx += q[0]; cy += q[1]; });
        var sz = kind === 'fe' ? [26.4, 8.8] : [4, 20], bs = new T.Shape(), c = 0.5;
        bs.moveTo(-sz[0] / 2 + c, -sz[1] / 2 + c); bs.lineTo(sz[0] / 2 - c, -sz[1] / 2 + c); bs.lineTo(sz[0] / 2 - c, sz[1] / 2 - c); bs.lineTo(-sz[0] / 2 + c, sz[1] / 2 - c);
        var m = ext(bs, 60, -30, (kind === 'fe' ? M.ferrite : M.neo).clone(), c);
        m.position.x = D.magR; var h = new T.Group(); h.rotation.z = Math.atan2(cy, cx); h.add(m); set.add(h); magMeshes[kind].push(m);
      });
    });

    // shaft: turned, with chamfers, a collar and a keyway flat
    var sh = part('shaft', 12.5, 10, true);
    sh.add(lathe([[0, -60], [11.3, -60], [12.5, -58.8], [12.5, -36], [16, -36], [16, -32], [12.5, -32], [12.5, 41], [11.5, 42], [10, 42], [10, 78.8], [8.8, 80], [0, 80]], M.ground));
    var kw = shade(new T.Mesh(new T.BoxGeometry(6, 2.4, 26), M.seal)); kw.position.set(0, 9.0, 62); sh.add(kw);
    var fp = part('fplate', 43.8, 34, true);
    fp.add(ext(ring(43.8, 12.55), 2, 30, M.ground, 0.4));
    var nut = lathe([[12.5, 32.2], [18, 32.2], [19, 33.2], [19, 38.2], [18, 39.2], [12.5, 39.2], [12.5, 32.2]], M.zinc); fp.add(nut);
    for (var n = 0; n < 4; n++) { var nb = shade(new T.Mesh(new T.BoxGeometry(4, 3, 7.4), M.seal)); nb.position.set(19 * Math.cos(n * Math.PI / 2), 19 * Math.sin(n * Math.PI / 2), 35.7); nb.rotation.z = n * Math.PI / 2 + Math.PI / 2; fp.add(nb); }
    fp.add(ext(ring(21.6, 19.2), 1.2, 32.05, M.orange, 0.3));
    part('bplate', 43.8, -31, true).add(ext(ring(43.8, 12.55), 2, -32, M.ground, 0.4));

    // every part gets its own materials, so fading one part never fades another
    N.forEach(function (name) { parts[name].g.traverse(function (o) { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(function (x) { return x.clone(); }) : o.material.clone(); }); });
    setRotor('fe');
  }

  function setRotor(kind) {
    rotorKind = kind;
    ['fe', 'nd'].forEach(function (k) { if (rotorSets[k]) { rotorSets[k].visible = k === kind; magSets[k].visible = k === kind; } });
    var a = document.getElementById('btn-fe'), b = document.getElementById('btn-nd');
    if (a && b) { a.setAttribute('aria-pressed', String(kind === 'fe')); b.setAttribute('aria-pressed', String(kind === 'nd')); }
  }
  ['fe', 'nd'].forEach(function (k) { var el = document.getElementById('btn-' + k); if (el) el.addEventListener('click', function () { setRotor(k); }); });

  // ---- floor: a soft contact blob plus the real cast shadow
  var blob = (function () {
    var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d');
    var g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(30,40,66,0.34)'); g.addColorStop(0.55, 'rgba(30,40,66,0.11)'); g.addColorStop(1, 'rgba(30,40,66,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    var m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = -127; scene.add(m); return m;
  })();
  var floor = new T.Mesh(new T.PlaneGeometry(4000, 4000), new T.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -128; floor.receiveShadow = true; scene.add(floor);

  // ---- chapter states: axial offset z (mm) and opacity per part
  var row = function (o) { var r = {}; N.forEach(function (n) { r[n] = o[n] || [0, 1]; }); return r; };
  var gone = { housing: [-360, 0], fbell: [420, 0], bbell: [-440, 0], bearF: [420, 0], bearB: [-440, 0] };
  var ext2 = function (a, b) { var r = {}; for (var k in a) r[k] = a[k]; for (k in b) r[k] = b[k]; return r; };
  var ST = [
    row({}),
    row({ fbell: [150, 1], bearF: [150, 1], bbell: [-150, 1], bearB: [-150, 1] }),
    row(gone),
    row(ext2(gone, { stator: [-300, 0], coils: [-300, 0], magnets: [150, 1], shaft: [-280, 0], fplate: [300, 0], bplate: [-260, 0] })),
    row(ext2(gone, { stator: [-300, 0], coils: [-300, 0], shaft: [-280, 0], fplate: [300, 0], bplate: [-260, 0] })),
    row(ext2(gone, { stator: [-300, 0], coils: [-300, 0], bearF: [0, 1], bearB: [0, 1] })),
    row({ fbell: [380, 1], bearF: [318, 1], fplate: [262, 1], magnets: [196, 1], rotor: [112, 1], bplate: [66, 1], shaft: [0, 1], bearB: [-78, 1], coils: [-150, 1], stator: [-238, 1], housing: [-356, 1], bbell: [-452, 1] }),
    row({})
  ];
  //           azimuth elev  dist  targetZ spin(rad/s)
  var CAM = [[0.80, 0.26, 740, 4, 0.9], [1.00, 0.22, 780, 0, 0.5], [0.52, 0.24, 540, 0, 0.35], [0.42, 0.28, 400, 40, 0],
             [0.66, 0.32, 385, 0, 0], [1.04, 0.2, 490, 6, 0.25], [1.20, 0.17, 1200, -36, 0], [0.78, 0.24, 590, 4, 3.2]];
  //            azimuth elev dist targetZ   (phones, held upright)
  var CAMP = [[0.70, 0.26, 900, 4], [0.78, 0.24, 1280, 0], [0.45, 0.22, 860, 0], [0.50, 0.28, 900, 72], [0.6, 0.32, 620, 0], [0.78, 0.22, 780, 6], [0.98, 0.2, 1820, -20], [0.7, 0.24, 900, 4]];
  var SPREAD = 0.56;   // on phones the exploded view is drawn closer together
  // third item: also shown on phones, where there is room for fewer labels
  var LABELS = [['fbell', 'End bell', 1], ['bearF', 'Bearing 6204', 0], ['fplate', 'End plate, locknut', 0], ['magnets', 'Magnets × 10', 1], ['rotor', 'Rotor core', 1], ['shaft', 'Shaft', 0],
                ['bearB', 'Bearing 6205', 0], ['coils', 'Coils × 12', 1], ['stator', 'Stator core', 1], ['housing', 'Housing', 1], ['bbell', 'End bell', 0]];
  var labelEls = LABELS.map(function (l) { var d = document.createElement('div'); d.className = 'lab'; d.textContent = l[1]; labelBox.appendChild(d); return d; });

  var sm = function (x) { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
  var L = function (a, b, k) { return a + (b - a) * k; };

  // ---- scroll position -> chapter progress
  var secs = [].slice.call(document.querySelectorAll('[data-ch]')), centres = [], storyEnd = 0, W = 1, H = 1, portrait = false;
  // shrink any giant word that is wider than its section
  var words = [].slice.call(document.querySelectorAll('.big'));
  function fitWords() {
    words.forEach(function (el) {
      el.style.fontSize = '';
      // measure the drawn text itself, so this works whatever font or text zoom the device applies
      var r = document.createRange(); r.selectNodeContents(el);
      var cs = getComputedStyle(el.parentNode);
      var room = el.parentNode.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      var over = r.getBoundingClientRect().width / (room * 0.96);
      if (over > 1) el.style.fontSize = (parseFloat(getComputedStyle(el).fontSize) / over).toFixed(1) + 'px';
    });
  }
  function locate() {
    var sy = window.scrollY || window.pageYOffset;
    centres = secs.map(function (s) { var r = s.getBoundingClientRect(); return r.top + sy + r.height / 2; });
    storyEnd = secs[secs.length - 1].getBoundingClientRect().bottom + sy;
  }
  function measure(force) {
    var w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    if (force !== true && w === W && Math.abs(h - H) < 140 && centres.length) { fitWords(); locate(); return; }   // ignore the address bar sliding away
    W = w; H = h; portrait = W / H < 0.9;
    fitWords(); locate();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.6 : 2)); renderer.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix();
  }
  function progress() {
    var vc = (window.scrollY || window.pageYOffset) + window.innerHeight / 2;
    if (vc <= centres[0]) return 0;
    for (var i = 0; i < centres.length - 1; i++) if (vc < centres[i + 1]) return i + sm(((vc - centres[i]) / (centres[i + 1] - centres[i]) - 0.2) / 0.6);
    return centres.length - 1;
  }

  var pShown = 0, angle = 0, tPrev = 0, v = new T.Vector3(), ready = false;
  function applyOpacity(g, op) {
    g.visible = op > 0.015;
    g.traverse(function (o) {
      if (!o.isMesh) return;
      o.castShadow = op > 0.6;
      eachMat(o, function (m) { var tr = op < 0.995; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = op; m.depthWrite = op > 0.5; });
    });
  }
  function frame(t) {
    requestAnimationFrame(frame);
    if (!ready) return;
    var sy = window.scrollY || window.pageYOffset;
    if (sy > storyEnd + 40) return;                       // the solid sections cover the stage
    var dt = Math.min(0.05, (t - tPrev) / 1000 || 0); tPrev = t;
    var target = progress();
    pShown = reduce ? target : pShown + (target - pShown) * Math.min(1, dt * 7);
    var i = Math.min(ST.length - 2, Math.floor(pShown)), f = pShown - i, a = ST[i], b = ST[i + 1];
    var zmin = 0, zmax = 0;
    N.forEach(function (n) {
      var z = L(a[n][0], b[n][0], f), op = L(a[n][1], b[n][1], f), p = parts[n];
      if (portrait) z *= L(i === 6 ? SPREAD : 1, i + 1 === 6 ? SPREAD : 1, f);
      if (n === 'magnets' && i === 3) z = 0;             // magnets slide in one by one, below
      p.g.position.z = z; p.z = z; applyOpacity(p.g, op);
      if (op > 0.3) { zmin = Math.min(zmin, z + p.zc - 50); zmax = Math.max(zmax, z + p.zc + 50); }
    });
    magMeshes[rotorKind].forEach(function (m, j) { m.position.z = -29.5 + ((i === 3) ? L(150, 0, sm((f - j * 0.045) / 0.5)) : 0); });

    var c0 = CAM[i], c1 = CAM[i + 1], p0 = CAMP[i], p1 = CAMP[i + 1];
    var az = portrait ? L(p0[0], p1[0], f) : L(c0[0], c1[0], f), el = portrait ? L(p0[1], p1[1], f) : L(c0[1], c1[1], f);
    var dist = portrait ? L(p0[2], p1[2], f) * 1.13 * Math.max(1, 0.5 / (W / H)) : L(c0[2], c1[2], f) * Math.max(1, 1.55 / (W / H));
    var tz = portrait ? L(p0[3], p1[3], f) : L(c0[3], c1[3], f);
    if (!reduce) { az += 0.07 * Math.sin(t / 2600); el += 0.02 * Math.sin(t / 3400); angle += dt * L(c0[4], c1[4], f); }
    spin.rotation.z = angle;
    cam.position.set(dist * Math.cos(el) * Math.sin(az), dist * Math.sin(el), tz + dist * Math.cos(el) * Math.cos(az));
    cam.lookAt(0, 0, tz);
    // keep the motor clear of the text: nudge it up on phones, a touch right on desktop
    var hero = 1 - Math.min(1, pShown);   // the opening screen has centred text, so the motor sits centred and higher
    if (portrait) cam.setViewOffset(W, H, 0, Math.round(H * (0.17 - 0.14 * hero)), W, H); else cam.setViewOffset(W, H, Math.round(-W * (0.10 - 0.02 * hero)), Math.round(H * (0.02 - 0.17 * hero)), W, H);

    var mid = (zmin + zmax) / 2;
    key.position.set(260, 620, mid + 420); key.target.position.set(0, 0, mid);
    blob.position.z = mid; blob.scale.set(380, (zmax - zmin) + 280, 1);
    renderer.render(scene, cam);

    var lo = Math.max(0, 1 - Math.abs(pShown - 6) * 2.6);
    LABELS.forEach(function (l, j) {
      var e = labelEls[j]; if (lo < 0.02 || (portrait && !l[2])) { e.style.opacity = 0; return; }
      var p = parts[l[0]], up = portrait ? (l[0] === 'magnets' || l[0] === 'coils' || l[0] === 'housing') : j % 2 === 0;
      v.set(0, (up ? 1 : -1) * (p.r + 26), p.z + p.zc).project(cam);
      e.style.left = ((v.x * 0.5 + 0.5) * W).toFixed(1) + 'px'; e.style.top = ((-v.y * 0.5 + 0.5) * H).toFixed(1) + 'px'; e.style.opacity = lo.toFixed(3);
    });
  }

  fetch('geom.json').then(function (r) { return r.json(); }).then(function (G) {
    build(G); measure(); pShown = progress(); ready = true;
  }).catch(function (e) { if (window.console) console.error(e); canvas.style.display = 'none'; });
  window.addEventListener('resize', measure);
  window.addEventListener('load', function () { measure(true); });
  [300, 1200, 3000, 6000].forEach(function (ms) { setTimeout(function () { measure(true); }, ms); });   // late web fonts change the word widths
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { measure(true); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(true); });
  requestAnimationFrame(frame);
})();
