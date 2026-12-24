/* Built-in copy of canvas-confetti 1.6.0, so celebrations work offline.

ISC License

Copyright (c) 2020, Kiril Vatev

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
*/
// canvas-confetti v1.6.0 built on 2022-10-24T21:26:41.619Z
!(function (window, module) {
// source content
(function main(global, module, isWorker, workerSize) {
  var canUseWorker = !!(
    global.Worker &&
    global.Blob &&
    global.Promise &&
    global.OffscreenCanvas &&
    global.OffscreenCanvasRenderingContext2D &&
    global.HTMLCanvasElement &&
    global.HTMLCanvasElement.prototype.transferControlToOffscreen &&
    global.URL &&
    global.URL.createObjectURL);

  function noop() {}

  // create a promise if it exists, otherwise, just
  // call the function directly
  function promise(func) {
    var ModulePromise = module.exports.Promise;
    var Prom = ModulePromise !== void 0 ? ModulePromise : global.Promise;

    if (typeof Prom === 'function') {
      return new Prom(func);
    }

    func(noop, noop);

    return null;
  }

  var raf = (function () {
    var TIME = Math.floor(1000 / 60);
    var frame, cancel;
    var frames = {};
    var lastFrameTime = 0;

    if (typeof requestAnimationFrame === 'function' && typeof cancelAnimationFrame === 'function') {
      frame = function (cb) {
        var id = Math.random();

        frames[id] = requestAnimationFrame(function onFrame(time) {
          if (lastFrameTime === time || lastFrameTime + TIME - 1 < time) {
            lastFrameTime = time;
            delete frames[id];

            cb();
          } else {
            frames[id] = requestAnimationFrame(onFrame);
          }
        });

        return id;
      };
      cancel = function (id) {
        if (frames[id]) {
          cancelAnimationFrame(frames[id]);
        }
      };
    } else {
      frame = function (cb) {
        return setTimeout(cb, TIME);
      };
      cancel = function (timer) {
        return clearTimeout(timer);
      };
    }

    return { frame: frame, cancel: cancel };
  }());

  var getWorker = (function () {
    var worker;
    var prom;
    var resolves = {};

    function decorate(worker) {
      function execute(options, callback) {
        worker.postMessage({ options: options || {}, callback: callback });
      }
      worker.init = function initWorker(canvas) {
        var offscreen = canvas.transferControlToOffscreen();
        worker.postMessage({ canvas: offscreen }, [offscreen]);
      };

      worker.fire = function fireWorker(options, size, done) {
        if (prom) {
          execute(options, null);
          return prom;
        }

        var id = Math.random().toString(36).slice(2);

        prom = promise(function (resolve) {
          function workerDone(msg) {
            if (msg.data.callback !== id) {
              return;
            }

            delete resolves[id];
            worker.removeEventListener('message', workerDone);

            prom = null;
            done();
            resolve();
          }

          worker.addEventListener('message', workerDone);
          execute(options, id);

          resolves[id] = workerDone.bind(null, { data: { callback: id }});
        });

        return prom;
      };

      worker.reset = function resetWorker() {
        worker.postMessage({ reset: true });

        for (var id in resolves) {
          resolves[id]();
          delete resolves[id];
        }
      };
    }

    return function () {
      if (worker) {
        return worker;
      }

      if (!isWorker && canUseWorker) {
        var code = [
          'var CONFETTI, SIZE = {}, module = {};',
          '(' + main.toString() + ')(this, module, true, SIZE);',
          'onmessage = function(msg) {',
          '  if (msg.data.options) {',
          '    CONFETTI(msg.data.options).then(function () {',
          '      if (msg.data.callback) {',
          '        postMessage({ callback: msg.data.callback });',
          '      }',
          '    });',
          '  } else if (msg.data.reset) {',
          '    CONFETTI && CONFETTI.reset();',
          '  } else if (msg.data.resize) {',
          '    SIZE.width = msg.data.resize.width;',
          '    SIZE.height = msg.data.resize.height;',
          '  } else if (msg.data.canvas) {',
          '    SIZE.width = msg.data.canvas.width;',
          '    SIZE.height = msg.data.canvas.height;',
          '    CONFETTI = module.exports.create(msg.data.canvas);',
          '  }',
          '}',
        ].join('\n');
        try {
          worker = new Worker(URL.createObjectURL(new Blob([code])));
        } catch (e) {
          // eslint-disable-next-line no-console
          typeof console !== undefined && typeof console.warn === 'function' ? console.warn('🎊 Could not load worker', e) : null;

          return null;
        }

        decorate(worker);
      }

      return worker;
    };
  })();

  var defaults = {
    particleCount: 50,
    angle: 90,
    spread: 45,
    startVelocity: 45,
    decay: 0.9,
    gravity: 1,
    drift: 0,
    ticks: 200,
    x: 0.5,
    y: 0.5,
    shapes: ['square', 'circle'],
    zIndex: 100,
    colors: [
      '#26ccff',
      '#a25afd',
      '#ff5e7e',
      '#88ff5a',
      '#fcff42',
      '#ffa62d',
      '#ff36ff'
    ],
    // probably should be true, but back-compat
    disableForReducedMotion: false,
    scalar: 1
  };

  function convert(val, transform) {
    return transform ? transform(val) : val;
  }

  function isOk(val) {
    return !(val === null || val === undefined);
  }

  function prop(options, name, transform) {
    return convert(
      options && isOk(options[name]) ? options[name] : defaults[name],
      transform
    );
  }

  function onlyPositiveInt(number){
    return number < 0 ? 0 : Math.floor(number);
  }

  function randomInt(min, max) {
    // [min, max)
    return Math.floor(Math.random() * (max - min)) + min;
  }

  function toDecimal(str) {
    return parseInt(str, 16);
  }

  function colorsToRgb(colors) {
    return colors.map(hexToRgb);
  }

  function hexToRgb(str) {
    var val = String(str).replace(/[^0-9a-f]/gi, '');

    if (val.length < 6) {
        val = val[0]+val[0]+val[1]+val[1]+val[2]+val[2];
    }

    return {
      r: toDecimal(val.substring(0,2)),
      g: toDecimal(val.substring(2,4)),
      b: toDecimal(val.substring(4,6))
    };
  }

  function getOrigin(options) {
    var origin = prop(options, 'origin', Object);
    origin.x = prop(origin, 'x', Number);
    origin.y = prop(origin, 'y', Number);

    return origin;
  }

  function setCanvasWindowSize(canvas) {
    canvas.width = document.documentElement.clientWidth;
    canvas.height = document.documentElement.clientHeight;
  }

  function setCanvasRectSize(canvas) {
    var rect = canvas.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
  }

  function getCanvas(zIndex) {
    var canvas = document.createElement('canvas');

    canvas.style.position = 'fixed';
    canvas.style.top = '0px';
    canvas.style.left = '0px';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = zIndex;

    return canvas;
  }

  function ellipse(context, x, y, radiusX, radiusY, rotation, startAngle, endAngle, antiClockwise) {
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    context.scale(radiusX, radiusY);
    context.arc(0, 0, 1, startAngle, endAngle, antiClockwise);
    context.restore();
  }

  function randomPhysics(opts) {
    var radAngle = opts.angle * (Math.PI / 180);
    var radSpread = opts.spread * (Math.PI / 180);

    return {
      x: opts.x,
      y: opts.y,
      wobble: Math.random() * 10,
      wobbleSpeed: Math.min(0.11, Math.random() * 0.1 + 0.05),
      velocity: (opts.startVelocity * 0.5) + (Math.random() * opts.startVelocity),
      angle2D: -radAngle + ((0.5 * radSpread) - (Math.random() * radSpread)),
      tiltAngle: (Math.random() * (0.75 - 0.25) + 0.25) * Math.PI,
      color: opts.color,
      shape: opts.shape,
      tick: 0,
      totalTicks: opts.ticks,
      decay: opts.decay,
      drift: opts.drift,
      random: Math.random() + 2,
      tiltSin: 0,
      tiltCos: 0,
      wobbleX: 0,
      wobbleY: 0,
      gravity: opts.gravity * 3,
      ovalScalar: 0.6,
      scalar: opts.scalar
    };
  }

  function updateFetti(context, fetti) {
    fetti.x += Math.cos(fetti.angle2D) * fetti.velocity + fetti.drift;
    fetti.y += Math.sin(fetti.angle2D) * fetti.velocity + fetti.gravity;
    fetti.wobble += fetti.wobbleSpeed;
    fetti.velocity *= fetti.decay;
    fetti.tiltAngle += 0.1;
    fetti.tiltSin = Math.sin(fetti.tiltAngle);
    fetti.tiltCos = Math.cos(fetti.tiltAngle);
    fetti.random = Math.random() + 2;
    fetti.wobbleX = fetti.x + ((10 * fetti.scalar) * Math.cos(fetti.wobble));
    fetti.wobbleY = fetti.y + ((10 * fetti.scalar) * Math.sin(fetti.wobble));

    var progress = (fetti.tick++) / fetti.totalTicks;

    var x1 = fetti.x + (fetti.random * fetti.tiltCos);
    var y1 = fetti.y + (fetti.random * fetti.tiltSin);
    var x2 = fetti.wobbleX + (fetti.random * fetti.tiltCos);
    var y2 = fetti.wobbleY + (fetti.random * fetti.tiltSin);

    context.fillStyle = 'rgba(' + fetti.color.r + ', ' + fetti.color.g + ', ' + fetti.color.b + ', ' + (1 - progress) + ')';
    context.beginPath();

    if (fetti.shape === 'circle') {
      context.ellipse ?
        context.ellipse(fetti.x, fetti.y, Math.abs(x2 - x1) * fetti.ovalScalar, Math.abs(y2 - y1) * fetti.ovalScalar, Math.PI / 10 * fetti.wobble, 0, 2 * Math.PI) :
        ellipse(context, fetti.x, fetti.y, Math.abs(x2 - x1) * fetti.ovalScalar, Math.abs(y2 - y1) * fetti.ovalScalar, Math.PI / 10 * fetti.wobble, 0, 2 * Math.PI);
    } else if (fetti.shape === 'star') {
      var rot = Math.PI / 2 * 3;
      var innerRadius = 4 * fetti.scalar;
      var outerRadius = 8 * fetti.scalar;
      var x = fetti.x;
      var y = fetti.y;
      var spikes = 5;
      var step = Math.PI / spikes;

      while (spikes--) {
        x = fetti.x + Math.cos(rot) * outerRadius;
        y = fetti.y + Math.sin(rot) * outerRadius;
        context.lineTo(x, y);
        rot += step;

        x = fetti.x + Math.cos(rot) * innerRadius;
        y = fetti.y + Math.sin(rot) * innerRadius;
        context.lineTo(x, y);
        rot += step;
      }
    } else {
      context.moveTo(Math.floor(fetti.x), Math.floor(fetti.y));
      context.lineTo(Math.floor(fetti.wobbleX), Math.floor(y1));
      context.lineTo(Math.floor(x2), Math.floor(y2));
      context.lineTo(Math.floor(x1), Math.floor(fetti.wobbleY));
    }

    context.closePath();
    context.fill();

    return fetti.tick < fetti.totalTicks;
  }

  function animate(canvas, fettis, resizer, size, done) {
    var animatingFettis = fettis.slice();
    var context = canvas.getContext('2d');
    var animationFrame;
    var destroy;

    var prom = promise(function (resolve) {
      function onDone() {
        animationFrame = destroy = null;

        context.clearRect(0, 0, size.width, size.height);

        done();
        resolve();
      }

      function update() {
        if (isWorker && !(size.width === workerSize.width && size.height === workerSize.height)) {
          size.width = canvas.width = workerSize.width;
          size.height = canvas.height = workerSize.height;
        }

        if (!size.width && !size.height) {
          resizer(canvas);
          size.width = canvas.width;
          size.height = canvas.height;
        }

        context.clearRect(0, 0, size.width, size.height);

        animatingFettis = animatingFettis.filter(function (fetti) {
          return updateFetti(context, fetti);
        });

        if (animatingFettis.length) {
          animationFrame = raf.frame(update);
        } else {
          onDone();
        }
      }

      animationFrame = raf.frame(update);
      destroy = onDone;
    });

    return {
      addFettis: function (fettis) {
        animatingFettis = animatingFettis.concat(fettis);

        return prom;
      },
      canvas: canvas,
      promise: prom,
      reset: function () {
        if (animationFrame) {
          raf.cancel(animationFrame);
        }

        if (destroy) {
          destroy();
        }
      }
    };
  }

  function confettiCannon(canvas, globalOpts) {
    var isLibCanvas = !canvas;
    var allowResize = !!prop(globalOpts || {}, 'resize');
    var globalDisableForReducedMotion = prop(globalOpts, 'disableForReducedMotion', Boolean);
    var shouldUseWorker = canUseWorker && !!prop(globalOpts || {}, 'useWorker');
    var worker = shouldUseWorker ? getWorker() : null;
    var resizer = isLibCanvas ? setCanvasWindowSize : setCanvasRectSize;
    var initialized = (canvas && worker) ? !!canvas.__confetti_initialized : false;
    var preferLessMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion)').matches;
    var animationObj;

    function fireLocal(options, size, done) {
      var particleCount = prop(options, 'particleCount', onlyPositiveInt);
      var angle = prop(options, 'angle', Number);
      var spread = prop(options, 'spread', Number);
      var startVelocity = prop(options, 'startVelocity', Number);
      var decay = prop(options, 'decay', Number);
      var gravity = prop(options, 'gravity', Number);
      var drift = prop(options, 'drift', Number);
      var colors = prop(options, 'colors', colorsToRgb);
      var ticks = prop(options, 'ticks', Number);
      var shapes = prop(options, 'shapes');
      var scalar = prop(options, 'scalar');
      var origin = getOrigin(options);

      var temp = particleCount;
      var fettis = [];

      var startX = canvas.width * origin.x;
      var startY = canvas.height * origin.y;

      while (temp--) {
        fettis.push(
          randomPhysics({
            x: startX,
            y: startY,
            angle: angle,
            spread: spread,
            startVelocity: startVelocity,
            color: colors[temp % colors.length],
            shape: shapes[randomInt(0, shapes.length)],
            ticks: ticks,
            decay: decay,
            gravity: gravity,
            drift: drift,
            scalar: scalar
          })
        );
      }

      // if we have a previous canvas already animating,
      // add to it
      if (animationObj) {
        return animationObj.addFettis(fettis);
      }

      animationObj = animate(canvas, fettis, resizer, size , done);

      return animationObj.promise;
    }

    function fire(options) {
      var disableForReducedMotion = globalDisableForReducedMotion || prop(options, 'disableForReducedMotion', Boolean);
      var zIndex = prop(options, 'zIndex', Number);

      if (disableForReducedMotion && preferLessMotion) {
        return promise(function (resolve) {
          resolve();
        });
      }

      if (isLibCanvas && animationObj) {
        // use existing canvas from in-progress animation
        canvas = animationObj.canvas;
      } else if (isLibCanvas && !canvas) {
        // create and initialize a new canvas
        canvas = getCanvas(zIndex);
        document.body.appendChild(canvas);
      }

      if (allowResize && !initialized) {
        // initialize the size of a user-supplied canvas
        resizer(canvas);
      }

      var size = {
        width: canvas.width,
        height: canvas.height
      };

      if (worker && !initialized) {
        worker.init(canvas);
      }

      initialized = true;

      if (worker) {
        canvas.__confetti_initialized = true;
      }

      function onResize() {
        if (worker) {
          // TODO this really shouldn't be immediate, because it is expensive
          var obj = {
            getBoundingClientRect: function () {
              if (!isLibCanvas) {
                return canvas.getBoundingClientRect();
              }
            }
          };

          resizer(obj);

          worker.postMessage({
            resize: {
              width: obj.width,
              height: obj.height
            }
          });
          return;
        }

        // don't actually query the size here, since this
        // can execute frequently and rapidly
        size.width = size.height = null;
      }

      function done() {
        animationObj = null;

        if (allowResize) {
          global.removeEventListener('resize', onResize);
        }

        if (isLibCanvas && canvas) {
          document.body.removeChild(canvas);
          canvas = null;
          initialized = false;
        }
      }

      if (allowResize) {
        global.addEventListener('resize', onResize, false);
      }

      if (worker) {
        return worker.fire(options, size, done);
      }

      return fireLocal(options, size, done);
    }

    fire.reset = function () {
      if (worker) {
        worker.reset();
      }

      if (animationObj) {
        animationObj.reset();
      }
    };

    return fire;
  }

  // Make default export lazy to defer worker creation until called.
  var defaultFire;
  function getDefaultFire() {
    if (!defaultFire) {
      defaultFire = confettiCannon(null, { useWorker: true, resize: true });
    }
    return defaultFire;
  }

  module.exports = function() {
    return getDefaultFire().apply(this, arguments);
  };
  module.exports.reset = function() {
    getDefaultFire().reset();
  };
  module.exports.create = confettiCannon;
}((function () {
  if (typeof window !== 'undefined') {
    return window;
  }

  if (typeof self !== 'undefined') {
    return self;
  }

  return this || {};
})(), module, false));

// end source content

  window.confetti = module.exports;
}(window, {}));;

// ==================== USER ACCOUNT & PROFILE STORAGE ENGINE ====================
const QU0X_DATA_KEYS = [
  "qu0xMain_lockedDays",
  "qu0xMain_bestScores",
  "qu0xMain_QjuiceLevels",
  "qu0xLockedReverseDays",
  "qu0xLockedEliteDays",
  "qu0xBestEliteScores",
  "qu0xLockedDailyGolfDays",
  "qu0xTimedRecords",
  "qu0xCountdownRecords",
  "qu0xCampaignStars",
  "qu0xSandboxSolved",
  "qu0xGolfStats",
  "qu0xGolfInProgress",
  "qu0xGolfHolesSolved",
  "qu0xWeekly100Data",
  "qu0x9ClearedV2",
  "qu0x9CurrentLevelV2",
  "qu0xUnlockedAchievements",
  "qu0xAchCounters",
  "qu0xAchProgress",
  "qu0xLastActiveDate",
  "qu0xLastSolveDay"
];
// Saves made before achievements were stored per profile don't have these keys
const QU0X_ACH_KEYS = QU0X_DATA_KEYS.slice(-5);

let currentUserProfile = JSON.parse(localStorage.getItem("qu0xCurrentUser") || "null");
let allUserAccounts = JSON.parse(localStorage.getItem("qu0xUserAccounts") || "{}");

function captureCurrentProgressSnapshot() {
  const snapshot = {};
  QU0X_DATA_KEYS.forEach(k => {
    const val = localStorage.getItem(k);
    if (val !== null) snapshot[k] = val;
  });
  return snapshot;
}

function applyProgressSnapshot(snapshot) {
  QU0X_DATA_KEYS.forEach(k => {
    if (snapshot && snapshot[k] !== undefined && snapshot[k] !== null) {
      localStorage.setItem(k, snapshot[k]);
    } else if (!QU0X_ACH_KEYS.includes(k) || !snapshot || Object.keys(snapshot).length === 0) {
      localStorage.removeItem(k);
    }
  });
}

function syncActiveProfileToStorage() {
  if (!currentUserProfile || !currentUserProfile.username) return;
  const unameKey = currentUserProfile.username.toLowerCase();
  if (!allUserAccounts[unameKey]) {
    allUserAccounts[unameKey] = {
      username: currentUserProfile.username,
      pin: currentUserProfile.pin || "",
      updatedAt: Date.now(),
      data: {}
    };
  }
  allUserAccounts[unameKey].data = captureCurrentProgressSnapshot();
  allUserAccounts[unameKey].updatedAt = Date.now();
  localStorage.setItem("qu0xUserAccounts", JSON.stringify(allUserAccounts));
}

// Intercept localStorage.setItem for game progress keys so every save automatically syncs to the logged-in user's account
const _origSetItem = localStorage.setItem.bind(localStorage);
localStorage.setItem = function(key, value) {
  _origSetItem(key, value);
  if (QU0X_DATA_KEYS.includes(key) && currentUserProfile) {
    const unameKey = currentUserProfile.username.toLowerCase();
    if (allUserAccounts[unameKey]) {
      allUserAccounts[unameKey].data[key] = value;
      allUserAccounts[unameKey].updatedAt = Date.now();
      _origSetItem("qu0xUserAccounts", JSON.stringify(allUserAccounts));
    }
  }
};

const expressionBox = document.getElementById("expressionBox");
const evaluationBox = document.getElementById("evaluationBox");
const buttonGrid = document.getElementById("buttonGrid");
const diceContainer = document.getElementById("diceContainer");
const targetBox = document.getElementById("targetBox");
const dropdown = document.getElementById("gameDropdown");
const qu0xAnimation = document.getElementById("qu0xAnimation");


// ==================== WEEKLY QU0X! 100 ENGINE ====================
let weekly100Data = JSON.parse(localStorage.getItem("qu0xWeekly100Data") || "{}");
let currentWeekIdx = 0;
let maxWeekIdx = 0;
let lastWeekly100SolvedNum = null;

// Seeded random 5-die roll per week (1–6, repeats allowed)

function getWeekIndex(date) {
  const start = new Date(2026, 10, 29); // Sunday, Nov 29, 2026 (aligned to Sun–Sat Heatmap)
  const localMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((localMidnight - start) / 86400000);
  return Math.max(0, Math.floor(diffDays / 7));
}

function getWeekDateRangeLabel(weekIdx) {
  const sun = new Date(2026, 10, 29 + weekIdx * 7);
  const sat = new Date(2026, 10, 29 + weekIdx * 7 + 6);
  const fmt = d => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return `${fmt(sun)} – ${fmt(sat)}`;
}

function getWeekly100Dice(weekIdx) {
  const rand = mulberry32((weekIdx + 1) * 91573 + 100);
  return Array.from({ length: 5 }, () => Math.floor(rand() * 6) + 1);
}

function getWeekly100SolvedMap(weekIdx) {
  if (!weekly100Data[weekIdx]) weekly100Data[weekIdx] = {};
  return weekly100Data[weekIdx];
}

function getWeekly100SolvedCount(weekIdx) {
  return Object.keys(getWeekly100SolvedMap(weekIdx)).length;
}

function getWeekly100CompletedWeeksCount() {
  return Object.keys(weekly100Data).filter(k => Object.keys(weekly100Data[k] || {}).length >= 100).length;
}

function playThunderCrash() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Synthesize roaring thunder rumble from filtered white noise
    const duration = 2.6;
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.95));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.9, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    // Sharp electric crack overtone
    const crackOsc = ctx.createOscillator();
    const crackGain = ctx.createGain();
    crackOsc.type = "sawtooth";
    crackOsc.frequency.setValueAtTime(520, now);
    crackOsc.frequency.exponentialRampToValueAtTime(45, now + 0.25);
    crackGain.gain.setValueAtTime(0.35, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    crackOsc.connect(crackGain);
    crackGain.connect(ctx.destination);
    crackOsc.start(now);
    crackOsc.stop(now + 0.26);
  } catch (e) {}
}

function triggerElectricStormCelebration() {
  playThunderCrash();
  const existing = document.getElementById("electricStormOverlay");
  if (existing) existing.remove();
  const overlay = document.createElement("div");
  overlay.id = "electricStormOverlay";
  overlay.className = "electric-storm-overlay";
  overlay.innerHTML = `
    <div class="electric-storm-bolts">⚡🌩️⚡🌩️⚡</div>
    <div class="electric-storm-title">QU0X! 100 COMPLETE!</div>
  `;
  document.body.appendChild(overlay);
  setTimeout(() => {
    overlay.remove();
  }, 3700);
}

function playElectricZap(intensity = 1) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(360 + intensity * 60, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.18 + intensity * 0.04);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22 + intensity * 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24 + intensity * 0.04);
  } catch (e) {}
}

function triggerElectricMilestone(count) {
  const tier = Math.floor(count / 10);
  playElectricZap(Math.min(5, tier * 0.6));
  const existing = document.getElementById("electricMilestoneOverlay");
  if (existing) existing.remove();
  const overlay = document.createElement("div");
  overlay.id = "electricMilestoneOverlay";
  overlay.className = "electric-milestone-overlay";
  const bolts = count >= 70 ? "⚡⚡🌩️⚡⚡" : (count >= 40 ? "⚡🌩️⚡" : "⚡✨⚡");
  overlay.innerHTML = `
    <div class="electric-milestone-bolts">${bolts}</div>
    <div class="electric-milestone-title">${count} / 100 — CHARGING UP!</div>
  `;
  document.body.appendChild(overlay);
  setTimeout(() => {
    overlay.remove();
  }, 1500);
}

function renderWeekly100UI() {
  maxWeekIdx = getWeekIndex(new Date());
  if (currentWeekIdx > maxWeekIdx) currentWeekIdx = maxWeekIdx;
  if (currentWeekIdx < 0) currentWeekIdx = 0;

  const solvedMap = getWeekly100SolvedMap(currentWeekIdx);
  const solvedCount = Object.keys(solvedMap).length;

  const bannerEl = document.getElementById("weekly100Banner");
  const rangeEl = document.getElementById("weekly100DateRange");
  const progTxt = document.getElementById("weekly100ProgressText");
  const progFill = document.getElementById("weekly100ProgressFill");
  const prevBtn = document.getElementById("prevWeekBtn");
  const nextBtn = document.getElementById("nextWeekBtn");
  const grid = document.getElementById("weekly100Grid");

  if (bannerEl) bannerEl.innerText = `⚡ Qu0x! 100 (Weekly) — Week #${currentWeekIdx + 1}`;
  if (rangeEl) rangeEl.innerText = getWeekDateRangeLabel(currentWeekIdx);
  if (progTxt) progTxt.innerText = `${solvedCount} / 100 Solved`;
  if (progFill) progFill.style.width = `${solvedCount}%`;
  if (prevBtn) prevBtn.disabled = currentWeekIdx <= 0;
  if (nextBtn) nextBtn.disabled = currentWeekIdx >= maxWeekIdx;

  const sbSolved = document.getElementById("weekly100SbSolved");
  const sbRem = document.getElementById("weekly100SbRemaining");
  const sbWeeks = document.getElementById("weekly100SbWeeksDone");
  if (sbSolved) sbSolved.innerText = `${solvedCount} / 100`;
  if (sbRem) sbRem.innerText = `${100 - solvedCount}`;
  if (sbWeeks) sbWeeks.innerText = `${getWeekly100CompletedWeeksCount()}`;

  if (grid) {
    grid.innerHTML = "";
    for (let n = 1; n <= 100; n++) {
      const cell = document.createElement("div");
      const expr = solvedMap[n];
      cell.className = "w100-cell" + (expr ? " solved" : "") + (n === lastWeekly100SolvedNum ? " just-solved" : "");
      cell.innerText = n;
      cell.title = expr ? `${n} = ${expr}` : `Target ${n} — Unsolved`;
      if (expr) {
        cell.onclick = () => {
          alert(`#${n} solved with:
${expr}`);
        };
      }
      grid.appendChild(cell);
    }
  }
  updateDailyModeTabStyles();
}


// ==================== QU0X9 MODE (200 LEVELS, DICE 1–9) ====================
const TOTAL_QU0X9_LEVELS = 200;
const QU0X9_LEVELS_PER_WORLD = 50;
let qu0x9ClearedLevels = JSON.parse(localStorage.getItem("qu0x9ClearedV2") || "{}");
for (const k of Object.keys(qu0x9ClearedLevels)) if (Number(k) >= TOTAL_QU0X9_LEVELS) delete qu0x9ClearedLevels[k];
let currentQu0x9LevelIdx = (() => {
  const savedRaw = localStorage.getItem("qu0x9CurrentLevelV2");
  if (savedRaw !== null && savedRaw !== "") {
    const parsed = parseInt(savedRaw, 10);
    if (!Number.isNaN(parsed)) {
      return Math.max(0, Math.min(TOTAL_QU0X9_LEVELS - 1, parsed));
    }
  }
  for (let i = 0; i < TOTAL_QU0X9_LEVELS; i++) {
    if (!qu0x9ClearedLevels[i]) return i;
  }
  return TOTAL_QU0X9_LEVELS - 1;
})(); // 0..999

function getQu0x9LevelConfig(levelIdx) {
  const worldIdx = Math.floor(levelIdx / QU0X9_LEVELS_PER_WORLD);
  const posInWorld = levelIdx % QU0X9_LEVELS_PER_WORLD;
  // Rotate affixes from across all 20 Campaign worlds throughout every 50-level set
  // so adjacent levels have distinct rules instead of repeating the same affix 50 times!
  const affixWorldIdx = (worldIdx * 3 + posInWorld * 7) % 20;
  const affixCfg = getCampaignLevelConfig(affixWorldIdx * QU0X9_LEVELS_PER_WORLD);
  return {
    levelIdx,
    worldIdx,
    // Keep the icon and the rule, drop the campaign place name ("Zero-Plus Dunes:")
    rule: affixCfg.rule
      ? { ...affixCfg.rule, label: affixCfg.rule.label.replace(/^(\S+ )[^:]*: /, "$1").replace("4 Dice & ", "") }
      : { label: "Standard Rules", minTarget: 1, maxTarget: 100 },
    isBoss: (levelIdx + 1) % QU0X9_LEVELS_PER_WORLD === 0
  };
}

function populateQu0x9WorldSelect() {
  const sel = document.getElementById("qu0x9WorldSelect");
  if (!sel || sel.options.length === TOTAL_QU0X9_LEVELS / QU0X9_LEVELS_PER_WORLD) {
    if (sel) sel.value = String(Math.floor(currentQu0x9LevelIdx / QU0X9_LEVELS_PER_WORLD));
    return;
  }
  sel.innerHTML = "";
  for (let w = 0; w < TOTAL_QU0X9_LEVELS / QU0X9_LEVELS_PER_WORLD; w++) {
    const startIdx = w * QU0X9_LEVELS_PER_WORLD;
    const opt = document.createElement("option");
    opt.value = String(w);
    opt.text = `Levels ${startIdx + 1}–${startIdx + QU0X9_LEVELS_PER_WORLD}`;
    sel.appendChild(opt);
  }
  sel.value = String(Math.floor(currentQu0x9LevelIdx / QU0X9_LEVELS_PER_WORLD));
}

function startQu0x9Level(levelIdx) {
  currentQu0x9LevelIdx = Math.max(0, Math.min(TOTAL_QU0X9_LEVELS - 1, levelIdx));
  localStorage.setItem("qu0x9CurrentLevelV2", String(currentQu0x9LevelIdx));
  renderGame(currentDay);
}

function buildQu0x9Board() {
  const cfg = getQu0x9LevelConfig(currentQu0x9LevelIdx);
  const rule = cfg.rule;
  const seed = (currentQu0x9LevelIdx + 1) * 81919 + 421;
  const rand = mulberry32(seed);

  activeConstraints = {
    blockedOps: rule.blockedOps || [],
    requiredOps: rule.requiredOps || [],
    maxOps: rule.maxOps || {},
    diceOrderLocked: Boolean(rule.diceOrderLocked),
    maxDistinctOps: typeof rule.maxDistinctOps === "number" ? rule.maxDistinctOps : null,
    mustRepeatOp: Boolean(rule.mustRepeatOp),
    maxTotalOps: typeof rule.maxTotalOps === "number" ? rule.maxTotalOps : null,
    requireNestedParens: Boolean(rule.requireNestedParens),
    alternateParityDice: Boolean(rule.alternateParityDice)
  };

  // 5 dice rolled strictly from 1–9
  diceValues = Array.from({ length: 5 }, () => 1 + Math.floor(rand() * 9));
  requiredDiceCount = diceValues.length;

  const diffBoost = Math.floor((currentQu0x9LevelIdx / TOTAL_QU0X9_LEVELS) * 180);
  const minT = cfg.isBoss ? (40 + Math.floor(diffBoost * 0.3)) : 1;
  const maxT = cfg.isBoss ? (160 + diffBoost) : (100 + Math.floor(diffBoost * 0.5));

  let puz = generateSolvablePuzzle({
    seed: seed + 99,
    diceCount: diceValues.length,
    fixedDice: diceValues, // the target must be makeable from the dice on screen
    minTarget: minT,
    maxTarget: maxT,
    blockedOps: activeConstraints.blockedOps,
    requiredOps: activeConstraints.requiredOps,
    maxOps: activeConstraints.maxOps,
    diceOrderLocked: activeConstraints.diceOrderLocked,
    maxDistinctOps: activeConstraints.maxDistinctOps,
    mustRepeatOp: activeConstraints.mustRepeatOp,
    maxTotalOps: activeConstraints.maxTotalOps,
    requireNestedParens: activeConstraints.requireNestedParens,
    alternateParityDice: activeConstraints.alternateParityDice,
    allowFact: true,
    allowPow: true
  });
  // a few rolls have no answer under the level rule (e.g. "must use !" with no 3, 4 or 5), so roll again
  for (let reroll = 0; puz.isFallback && reroll < 20; reroll++) {
    diceValues = Array.from({ length: 5 }, () => 1 + Math.floor(rand() * 9));
    puz = generateSolvablePuzzle({
      seed: seed + 99,
      diceCount: diceValues.length,
      fixedDice: diceValues, // the target must be makeable from the dice on screen
      minTarget: minT,
      maxTarget: maxT,
      blockedOps: activeConstraints.blockedOps,
      requiredOps: activeConstraints.requiredOps,
      maxOps: activeConstraints.maxOps,
      diceOrderLocked: activeConstraints.diceOrderLocked,
      maxDistinctOps: activeConstraints.maxDistinctOps,
      mustRepeatOp: activeConstraints.mustRepeatOp,
      maxTotalOps: activeConstraints.maxTotalOps,
      requireNestedParens: activeConstraints.requireNestedParens,
      alternateParityDice: activeConstraints.alternateParityDice,
      allowFact: true,
      allowPow: true
    });
  }

  target = puz.target;
}

// One rule for both the checkmarks and every "Cleared" number, so they always agree
function countQu0x9Cleared() {
  let n = 0;
  for (let i = 0; i < TOTAL_QU0X9_LEVELS; i++) if (qu0x9ClearedLevels[i]) n++;
  return n;
}
function updateQu0x9ClearedLabels() {
  for (const id of ["qu0x9SbCompleted", "statQu0x9Cleared"]) {
    const el = document.getElementById(id);
    if (el) el.innerText = `${countQu0x9Cleared()} / ${TOTAL_QU0X9_LEVELS}`;
  }
}

function renderQu0x9LevelGrid(worldIdxOverride) {
  updateQu0x9ClearedLabels();
  const grid = document.getElementById("qu0x9LevelGrid");
  if (!grid) return;
  const wIdx = typeof worldIdxOverride === "number"
    ? worldIdxOverride
    : Math.floor(currentQu0x9LevelIdx / QU0X9_LEVELS_PER_WORLD);
  const start = wIdx * QU0X9_LEVELS_PER_WORLD;
  const end = Math.min(TOTAL_QU0X9_LEVELS, start + QU0X9_LEVELS_PER_WORLD);

  grid.innerHTML = "";
  for (let i = start; i < end; i++) {
    const btn = document.createElement("button");
    const isCleared = Boolean(qu0x9ClearedLevels[i]);
    btn.className = "level-tile" + (i === currentQu0x9LevelIdx ? " active-tile" : "") + (isCleared ? " cleared-tile" : "");
    btn.innerHTML = `<span class="tile-num">${i + 1}</span>${isCleared ? '<span class="tile-stars">✅</span>' : ''}`;
    btn.title = `Qu0x9 Level ${i + 1}`;
    btn.onclick = () => {
      startQu0x9Level(i);
      const browser = document.getElementById("qu0x9Browser");
      if (browser) browser.classList.add("hidden");
    };
    grid.appendChild(btn);
  }
}

function renderQu0x9UI() {
  populateQu0x9WorldSelect();
  const cfg = getQu0x9LevelConfig(currentQu0x9LevelIdx);
  const clearedCount = countQu0x9Cleared();

  const worldBadge = document.getElementById("qu0x9WorldBadge");
  const stageTitle = document.getElementById("qu0x9StageTitle");
  const ruleBadge = document.getElementById("qu0x9RuleBadge");
  const sbLevel = document.getElementById("qu0x9SbLevel");
  const sbDone = document.getElementById("qu0x9SbCompleted");
  const prevBtn = document.getElementById("prevQu0x9LvlBtn");
  const nextBtn = document.getElementById("nextQu0x9LvlBtn");

  if (worldBadge) {
    worldBadge.innerText = "Qu0x9";
  }
  if (stageTitle) {
    stageTitle.innerText = `Level ${currentQu0x9LevelIdx + 1} / ${TOTAL_QU0X9_LEVELS}`;
  }
  if (ruleBadge) ruleBadge.innerText = cfg.rule.label || "Standard Rules";
  if (sbLevel) sbLevel.innerText = `${currentQu0x9LevelIdx + 1} / ${TOTAL_QU0X9_LEVELS}`;
  if (sbDone) sbDone.innerText = `${clearedCount} / ${TOTAL_QU0X9_LEVELS}`;
  if (prevBtn) prevBtn.disabled = currentQu0x9LevelIdx <= 0;
  if (nextBtn) nextBtn.disabled = currentQu0x9LevelIdx >= TOTAL_QU0X9_LEVELS - 1;

  renderQu0x9LevelGrid(cfg.worldIdx);
}

// ==================== GLOBAL STATE ====================
// Modes: 'daily' | 'reverse' | 'elite' | 'campaign' | 'timed' | 'golf' | 'sandbox'
let currentMode = "daily";
let diceRolledOnce = false;
let currentDate = new Date();
let currentDay = getDayIndex(currentDate);
let maxDay = getDayIndex(new Date());
let visitStartDay = null;
let usedDice = [];
let diceValues = [];
let requiredDiceCount = 5;
let target = null;
let activeConstraints = null;

// Daily Qu0x! Storage
let lockedDays = JSON.parse(localStorage.getItem("qu0xMain_lockedDays") || "{}");
let bestScores = JSON.parse(localStorage.getItem("qu0xMain_bestScores") || "{}");
let juiceLevels = JSON.parse(localStorage.getItem("qu0xMain_QjuiceLevels") || "{}");
let lastValidJuiceFill = 0;

// Daily !x0uQ Storage & State
let lockedReverseDays = JSON.parse(localStorage.getItem("qu0xLockedReverseDays") || "{}");
let reverseTokens = [];
let activeSlotIdx = -1;

// Daily Elite (Mutator) Storage
let lockedEliteDays = JSON.parse(
  localStorage.getItem("qu0xLockedEliteDays") || localStorage.getItem("qu0xLockedHardDays") || "{}"
);
let bestEliteScores = JSON.parse(
  localStorage.getItem("qu0xBestEliteScores") || localStorage.getItem("qu0xBestHardScores") || "{}"
);

// Daily Golf Storage & State
let lockedDailyGolfDays = JSON.parse(localStorage.getItem("qu0xLockedDailyGolfDays") || "{}");
let dailyGolfPar = 5;
let dailyGolfReplayingDay = null;
const dailyGolfCache = new Map();

function isDailyGolfBeaten(entry) {
  return Boolean(
    entry &&
    typeof entry.strokes === "number" &&
    typeof entry.par === "number" &&
    entry.strokes <= entry.par
  );
}

function isSavedDailyGolfValidForBoard(entry, dice, expectedTarget, blockedOps) {
  if (!entry || !entry.expression) return false;
  const cleaned = entry.expression.replace(/\s+/g, "");
  const digits = (cleaned.match(/[1-9]/g) || []).map(Number);
  if (digits.length !== dice.length) return false;
  const avail = dice.slice();
  for (const d of digits) {
    const idx = avail.indexOf(d);
    if (idx === -1) return false;
    avail.splice(idx, 1);
  }
  if (Array.isArray(blockedOps) && blockedOps.some(op => cleaned.includes(op))) {
    return false;
  }
  try {
    const val = evaluateExpressionSafe(cleaned);
    return Number.isFinite(val) && Math.abs(val - expectedTarget) < 1e-6;
  } catch (e) {
    return false;
  }
}

function loadDailyGolfExpressionOntoBoard(exprStr) {
  if (!exprStr) return;
  renderDice();
  expressionBox.innerText = "";
  const cleaned = exprStr.replace(/\s+/g, "");
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (/^[1-9]$/.test(ch)) {
      const digit = Number(ch);
      const availIdx = diceValues.findIndex((v, idx) => v === digit && !usedDice.includes(idx));
      if (availIdx !== -1) {
        usedDice.push(availIdx);
        const dieEl = diceContainer.querySelector(`.die[data-index="${availIdx}"]`);
        if (dieEl) dieEl.classList.add("faded");
      }
      expressionBox.innerText += ch;
    } else {
      expressionBox.innerText += ch;
    }
  }
  evaluateExpression();
  if (typeof updateConstraintButtonStates === "function") {
    updateConstraintButtonStates();
  }
}

function updateDailyGolfSolvedUI(day) {
  const banner = document.getElementById("dailyGolfSolvedBanner");
  const replayBtn = document.getElementById("replayDailyGolfBtn");
  const bestBtn = document.getElementById("showBestDailyGolfBtn");
  if (!banner || !replayBtn || !bestBtn) return;

  if (currentMode !== "dailygolf") {
    banner.classList.add("hidden");
    replayBtn.classList.add("hidden");
    bestBtn.classList.add("hidden");
    return;
  }

  const entry = lockedDailyGolfDays[day];
  if (entry) {
    const tier = getGolfScoreTier(entry.strokes, entry.par);
    const beaten = isDailyGolfBeaten(entry);
    const isReplaying = dailyGolfReplayingDay === day;
    const exprPreview = entry.expression ? ` (${entry.expression})` : "";
    if (beaten) {
      banner.innerText = isReplaying
        ? `🏌️ Replaying Game #${day + 1} • Current Best to Beat: ${entry.strokes} strokes — ${tier.label}${exprPreview}`
        : `✅ Cleared! Best: ${entry.strokes} strokes — ${tier.label}${exprPreview} • Click 🔁 Replay to beat your score!`;
    } else {
      banner.innerText = isReplaying
        ? `🏌️ Replaying Game #${day + 1} • Need ≤ ${entry.par} strokes (Par) to beat • Best so far: ${entry.strokes} strokes (${tier.label})`
        : `⚠️ Over Par: ${entry.strokes} strokes (${tier.label})${exprPreview} — Hit Par (≤ ${entry.par} strokes) to beat today's hole!`;
    }
    banner.classList.remove("hidden");
    replayBtn.classList.remove("hidden");
    bestBtn.classList.toggle("hidden", !entry.expression);
  } else {
    banner.classList.add("hidden");
    replayBtn.classList.add("hidden");
    bestBtn.classList.add("hidden");
  }
}

// Timed Mode State & Storage (5, 10, 15, 25, 50)
let timedRecords = JSON.parse(
  localStorage.getItem("qu0xTimedRecords") || '{"5":null,"10":null,"15":null,"25":null,"50":null}'
);
["5", "10", "15", "25", "50"].forEach(k => {
  if (timedRecords[k] === undefined) timedRecords[k] = null;
});
let timedActive = false;
let timedFormat = "5";
let timedSolvedCount = 0;
let timedStartTime = 0;
let timedPenaltyMs = 0;
let timedInterval = null;

// Countdown Mode State & Storage (60s start, +30s per solve, -5s per skip)
let countdownRecords = JSON.parse(
  localStorage.getItem("qu0xCountdownRecords") || '{"bestSolves":0,"mostTimeLeftMs":0}'
);
if (typeof countdownRecords.bestSolves !== "number") countdownRecords.bestSolves = 0;
if (typeof countdownRecords.mostTimeLeftMs !== "number") countdownRecords.mostTimeLeftMs = 0;
let countdownActive = false;
let countdownSolves = 0;
let countdownEndTime = 0;
let countdownInterval = null;

// Campaign Mode (1,000 Levels - levels)
const TOTAL_CAMPAIGN_LEVELS = 1000;
const LEVELS_PER_WORLD = 50;
let campaignStars = JSON.parse(localStorage.getItem("qu0xCampaignStars") || "{}");
let currentCampaignIdx = 0;
let browserWorldIdx = 0;

// Sandbox Mode State & Storage
let achCounters = JSON.parse(localStorage.getItem("qu0xAchCounters") || "{}");
let sandboxSolvedCount = Number(localStorage.getItem("qu0xSandboxSolved") || 0);

// ==================== 20 GOLF COURSES x 18 HOLES (EVERY COURSE HAS AN AFFIX!) ====================
// Hand-checked holes for the newer courses: [dice, target, par]
const GOLF_FIXED_HOLES = {"windmill":[[[2,5,5],22,9],[[3,5,3],33,9],[[4,4,3],11,5],[[4,1,2],10,8],[[1,2,1],4,5],[[5,4,2],58,11],[[3,1,3],19,9],[[6,5,6],41,6],[[6,3,4],26,9],[[3,1,2],37,10],[[1,2,3],14,11],[[3,5,4],39,9],[[3,4,4],18,10],[[1,4,5],40,11],[[4,6,2],12,5],[[5,4,2],56,9],[[4,6,1],31,8],[[5,3,6],9,6]],"groundhog":[[[6,6,1,3,5],76,11],[[2,6,2,3,6],26,10],[[5,6,3,2,6],28,9],[[6,1,1,3,5],51,10],[[2,2,4,6,2],17,9],[[6,5,1,6,3],93,11],[[5,4,4,2,2],99,16],[[5,3,3,5,4],108,10],[[4,5,3,2,2],49,11],[[1,6,1,4,1],35,10],[[1,4,6,6,5],48,10],[[6,4,1,1,5],91,11],[[1,1,6,2,5],15,7],[[2,2,4,2,6],39,12],[[6,4,5,5,1],24,9],[[3,4,3,4,4],37,10],[[1,6,5,4,4],67,12],[[2,3,4,5,4],25,8]],"eightmile":[[[3,2,5,2,6],38,9],[[1,2,4,5,1],73,14],[[5,2,4,1,1],42,9],[[6,1,6,2,3],26,9],[[3,2,3,5,4],29,9],[[6,2,3,2,6],14,10],[[6,2,3,5,6],105,11],[[2,1,6,1,2],63,13],[[1,4,4,6,4],56,11],[[5,3,6,2,4],113,11],[[2,2,4,4,4],20,10],[[4,3,4,2,4],10,12],[[5,2,5,5,5],117,10],[[6,1,4,2,4],48,11],[[1,2,5,2,5],77,11],[[5,6,4,4,3],109,11],[[5,2,5,5,6],27,11],[[1,2,5,4,5],24,11]],"avalanche":[[[1,4,5,1,3],44,13],[[5,6,4,4,4],45,11],[[6,3,6,6,3],108,10],[[5,2,4,5,4],82,11],[[5,1,6,3,4],133,11],[[1,4,5,6,4],116,10],[[2,1,1,5,6],129,11],[[1,4,2,2,3],117,13],[[4,4,4,5,3],93,11],[[2,6,5,6,3],30,8],[[2,5,1,2,6],19,8],[[4,5,3,4,1],128,11],[[1,6,3,5,2],71,11],[[6,3,5,4,3],118,13],[[6,4,6,5,4],61,11],[[6,3,3,3,2],25,9],[[4,4,6,6,6],146,9],[[3,6,2,1,1],31,11]],"moonshot":[[[4,1,5,4,2],740,15],[[5,3,5,4,2],537,13],[[1,5,4,5,1],595,12],[[1,4,2,1,1],578,13],[[5,2,3,1,6],882,16],[[1,4,1,6,6],852,14],[[5,3,6,1,5],765,14],[[1,5,5,2,4],610,12],[[2,4,3,2,6],901,14],[[6,4,4,4,4],928,13],[[4,4,5,3,3],855,13],[[4,1,2,3,3],580,14],[[1,4,5,5,4],665,15],[[3,5,2,3,2],512,11],[[5,6,2,4,1],845,14],[[2,4,5,5,2],600,11],[[2,2,3,4,1],534,14],[[4,4,5,3,1],864,14]]};
const golfCourses = [
  { id: "windmill", name: "🎡 1. Windmill Putt-Putt", desc: "Beginner Green • Just 3 dice per hole, every operator open (targets 4–60).", ruleTag: "🎲 3 Dice", seedBase: 0, diceCount: 3, minTarget: 4, maxTarget: 60, blockedOps: [], requiredOps: [], maxOps: {}, parOffset: 3, holes: GOLF_FIXED_HOLES.windmill },
  { id: "zen", name: "🎋 2. Bamboo Gardens", desc: "Pure Arithmetic • No ^, !, or ( ) allowed — just +, -, *, and / (targets 10–85).", ruleTag: "🚫 No ^ ! ( )", seedBase: 90947, diceCount: 5, minTarget: 10, maxTarget: 85, blockedOps: ["^", "!", "(", ")"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "alchemist", name: "🧪 3. Alchemist Lab", desc: "Potion Synthesis • Only !, /, and + allowed (No *, -, ^, or ( )) on targets 10–110!", ruleTag: "⚗️ Only !, /, + Allowed", seedBase: 25693, diceCount: 5, minTarget: 10, maxTarget: 110, blockedOps: ["*", "-", "^", "(", ")"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "meadows", name: "🌿 4. Emerald Meadows", desc: "Two-Club Challenge • Use at most 2 distinct operator types (+, -, *, /, ^, !, ( )) per hole (targets 15–95).", ruleTag: "🏌️ Two-Club (Max 2 Distinct Ops)", seedBase: 10177, diceCount: 5, minTarget: 15, maxTarget: 95, blockedOps: [], requiredOps: [], maxOps: {}, maxDistinctOps: 2, parOffset: 3 },
  { id: "atoll", name: "🏝️ 5. Four-Die Atoll", desc: "Island Sprint • 4 dice per hole & Max 1 Subtraction (-) for crisp precision (targets 8–72).", ruleTag: "🎲 4 Dice • ⚠️ Max 1 -", seedBase: 50581, diceCount: 4, minTarget: 8, maxTarget: 72, blockedOps: [], requiredOps: [], maxOps: { "-": 1 }, parOffset: 3 },
  { id: "links", name: "🌬️ 6. Pebble Links", desc: "Coastal Winds • Must Use Parentheses ( ) on every hole — grouped shots required!", ruleTag: "⭐ Must Use ( )", seedBase: 20233, diceCount: 5, minTarget: 15, maxTarget: 105, blockedOps: [], requiredOps: ["("], maxOps: {}, parOffset: 3 },
  { id: "oasis", name: "🌴 7. Mirage Oasis", desc: "Exact Ratios • Must Use Division (/) on every hole (targets 10–95).", ruleTag: "⭐ Must Use /", seedBase: 16579, diceCount: 5, minTarget: 10, maxTarget: 95, blockedOps: [], requiredOps: ["/"], maxOps: {}, parOffset: 3 },
  { id: "volcano", name: "🌋 8. Caldera Crest", desc: "Magma Vents • Must Use Factorial (!) on every hole (targets 24–160).", ruleTag: "⭐ Must Use !", seedBase: 80831, diceCount: 5, minTarget: 24, maxTarget: 160, blockedOps: [], requiredOps: ["!"], maxOps: {}, parOffset: 3 },
  { id: "redwood", name: "🌲 9. Sequoia Grove", desc: "Timber Trail • Left-to-Right Dice Order Lock: play all 5 dice in exact left-to-right order (targets 12–110).", ruleTag: "🔒 Left-to-Right Dice Order", seedBase: 15601, diceCount: 5, minTarget: 12, maxTarget: 110, blockedOps: [], requiredOps: [], maxOps: {}, diceOrderLocked: true, parOffset: 3 },
  { id: "skyline", name: "🏙️ 10. Metro Skyline", desc: "Double-Tap Towers • Must repeat at least one operator 2+ times per hole (targets 20–135).", ruleTag: "🔁 Double-Tap (Repeat an Op)", seedBase: 11131, diceCount: 5, minTarget: 20, maxTarget: 135, blockedOps: [], requiredOps: [], maxOps: {}, mustRepeatOp: true, parOffset: 3 },
  { id: "fjord", name: "🧲 11. Magnetic Poles", desc: "Polarity Shift • Must alternate Even & Odd dice values in order (Even→Odd→Even… or Odd→Even→Odd…) on targets 15–115!", ruleTag: "🧲 Alternating Even/Odd Dice", seedBase: 13367, diceCount: 5, minTarget: 15, maxTarget: 115, blockedOps: [], requiredOps: [], maxOps: {}, alternateParityDice: true, parOffset: 3 },
  { id: "cosmos", name: "🪐 12. Astral Observatory", desc: "Dual-Op Orbit • 5 dice & Must Use BOTH Multiplication (*) and Division (/) on every hole (targets 20–135).", ruleTag: "⚖️ Must Use Both * & /", seedBase: 19961, diceCount: 5, minTarget: 20, maxTarget: 135, blockedOps: [], requiredOps: ["*", "/"], maxOps: {}, parOffset: 3 },
  { id: "citadel", name: "🏰 13. Obsidian Citadel", desc: "Strict Rationing • Max 1 Addition (+), Max 1 Multiplication (*) & No ( ) (targets 15–110).", ruleTag: "🚫 No ( ) • ⚠️ Max 1 + & *", seedBase: 20983, diceCount: 5, minTarget: 15, maxTarget: 110, blockedOps: ["(", ")"], requiredOps: [], maxOps: { "+": 1, "*": 1 }, parOffset: 3 },
  { id: "bayou", name: "🐊 14. Cypress Bayou", desc: "Swiss-Army Swamp • Unique Ops Only: use +, -, *, /, ^, and ! at most ONCE each per hole (targets 15–115).", ruleTag: "⚠️ Max 1 of Each Op (+ - * / ^ !)", seedBase: 60779, diceCount: 5, minTarget: 15, maxTarget: 115, blockedOps: [], requiredOps: [], maxOps: { "+": 1, "-": 1, "*": 1, "/": 1, "^": 1, "!": 1 }, parOffset: 3 },
  { id: "eightmile", name: "🎤 15. 8 Mile Municipal", desc: "Rhyme Scheme • Use exactly 4 operators: the 1st and 2nd must match, and so must the 3rd and 4th. ! and ( ) are free (targets 10–120).", ruleTag: "🎤 Rhyme Scheme (AABB)", seedBase: 0, diceCount: 5, minTarget: 10, maxTarget: 120, blockedOps: [], requiredOps: [], maxOps: {}, parOffset: 3, holes: GOLF_FIXED_HOLES.eightmile, rhymeOps: true },
  { id: "glacier", name: "❄️ 16. Frostbite Ridge", desc: "Frozen Bunker • Multiplication (*) is blocked — rely on +, -, /, and ^ (targets 12–95).", ruleTag: "🚫 No *", seedBase: 40459, diceCount: 5, minTarget: 12, maxTarget: 95, blockedOps: ["*"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "tundra", name: "🧊 17. Permafrost Peak", desc: "Sub-Zero Grouping • No Exponents (^) & Max 1 Multiplication (*) (targets 20–145).", ruleTag: "🚫 No ^ • ⚠️ Max 1 *", seedBase: 17681, diceCount: 5, minTarget: 20, maxTarget: 145, blockedOps: ["^"], requiredOps: [], maxOps: { "*": 1 }, parOffset: 3 },
  { id: "harbor", name: "⚓ 18. Ironclad Harbor", desc: "6-Die Gauntlet • 6 dice with No Parentheses ( ) allowed (targets 30–210).", ruleTag: "🎲 6 Dice • 🚫 No ( )", seedBase: 18797, diceCount: 6, minTarget: 30, maxTarget: 210, blockedOps: ["(", ")"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "highlands", name: "⛰️ 19. Highland Heather", desc: "High Country • The dice go all the way up to 9, with every operator open (targets 18–150).", ruleTag: "🎲 Dice 1–9", seedBase: 70713, diceCount: 5, dieMax: 9, minTarget: 18, maxTarget: 150, blockedOps: [], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "skeleton", name: "🏴‍☠️ 20. Skeleton Cove", desc: "Cursed Waters • No +, *, or ( ) allowed — survive using only -, /, ^, and ! (targets 15–120).", ruleTag: "☠️ No +, *, or ( )", seedBase: 26813, diceCount: 5, minTarget: 15, maxTarget: 120, blockedOps: ["+", "*", "(", ")"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "avalanche", name: "🎿 21. Avalanche Alley", desc: "Downhill Run • Use your dice from highest to lowest (targets 10–150).", ruleTag: "⛷️ Dice High → Low", seedBase: 0, diceCount: 5, minTarget: 10, maxTarget: 150, blockedOps: [], requiredOps: [], maxOps: {}, parOffset: 3, holes: GOLF_FIXED_HOLES.avalanche, descDice: true },
  { id: "canyon", name: "🏜️ 22. Red Rock Canyon", desc: "Power Shot Mesa • Must Use Exponent (^) on every hole (targets 60–210).", ruleTag: "⭐ Must Use ^", seedBase: 30347, diceCount: 5, minTarget: 60, maxTarget: 210, blockedOps: [], requiredOps: ["^"], maxOps: {}, parOffset: 3 },
  { id: "nebula", name: "🌌 23. Nebula Observatory", desc: "Deep-Space Reactor • 6 dice & Must Use BOTH Factorial (!) and Division (/) on every hole (targets 30–180).", ruleTag: "🌠 6 Dice • ⭐ Must Use ! & /", seedBase: 24571, diceCount: 6, minTarget: 30, maxTarget: 180, blockedOps: [], requiredOps: ["!", "/"], maxOps: {}, parOffset: 3 },
  { id: "savanna", name: "🦁 24. Serengeti Plains", desc: "6-Die Safari • Six dice per hole with Max 1 Division (/) & wide targets (40–190).", ruleTag: "🎲 6 Dice • ⚠️ Max 1 /", seedBase: 12163, diceCount: 6, minTarget: 40, maxTarget: 190, blockedOps: [], requiredOps: [], maxOps: { "/": 1 }, parOffset: 3 },
  { id: "groundhog", name: "🦫 25. Punxsutawney Pines", desc: "Same Day Again • Your first and last dice must have the same value (targets 10–110).", ruleTag: "🔁 First Die = Last Die", seedBase: 0, diceCount: 5, minTarget: 10, maxTarget: 110, blockedOps: [], requiredOps: [], maxOps: {}, parOffset: 3, holes: GOLF_FIXED_HOLES.groundhog, matchEnds: true },
  { id: "graveyard", name: "💀 26. Reaper's Graveyard", desc: "Cursed Catacombs • Every target is below zero (-130 to -18). Dig deep!", ruleTag: "⚰️ Negative Targets", seedBase: 23417, diceCount: 5, minTarget: -130, maxTarget: -18, blockedOps: [], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "dunes", name: "🐪 27. Sahara Dunes", desc: "Product Quota • Max 1 Multiplication (*) on giant desert targets (80–240).", ruleTag: "⚠️ Max 1 *", seedBase: 14387, diceCount: 5, minTarget: 80, maxTarget: 240, blockedOps: [], requiredOps: [], maxOps: { "*": 1 }, parOffset: 3 },
  { id: "casino", name: "🎰 28. Royal Casino", desc: "High-Stakes Sevens • Every target is a clean multiple of 7 (21–210) AND Addition (+) is blocked — hit sevens without nudging!", ruleTag: "🃏 Multiples of 7 (21–210) • 🚫 No +", seedBase: 20297, diceCount: 5, minTarget: 21, maxTarget: 210, blockedOps: ["+"], requiredOps: [], maxOps: {}, targetMultipleOf: 7, parOffset: 3 },
  { id: "moonshot", name: "🚀 29. Moonshot Links", desc: "Big Air • Every target is between 500 and 999.", ruleTag: "🚀 Targets 500–999", seedBase: 0, diceCount: 5, minTarget: 500, maxTarget: 999, blockedOps: [], requiredOps: [], maxOps: {}, parOffset: 3, holes: GOLF_FIXED_HOLES.moonshot },
  { id: "championship", name: "👑 30. Qu0x! National Championship", desc: "Tour Major Finale • 6 dice, No ( ), Must Use BOTH ^ & /, Max 1 +, Max 1 *, Tight Major Par (+1) & targets 150–380!", ruleTag: "👑 6 Dice • 🚫 No ( ) • ⭐ Must ^ & / • ⚠️ Max 1 + & 1 * • Tight Par", seedBase: 22307, diceCount: 6, minTarget: 150, maxTarget: 380, blockedOps: ["(", ")"], requiredOps: ["^", "/"], maxOps: { "+": 1, "*": 1 }, parOffset: 1 }
];

let golfStats = JSON.parse(
  localStorage.getItem("qu0xGolfStats") || '{"rounds":0,"underPar":0,"albatrosses":0,"eagles":0,"birdies":0,"courseBests":{}}'
);
if (!golfStats.courseBests) golfStats.courseBests = {};
if (!golfStats.courseUnderPar) golfStats.courseUnderPar = {};
if (golfStats.albatrosses === undefined) golfStats.albatrosses = 0;
if (golfStats.eagles === undefined) golfStats.eagles = 0;
if (golfStats.birdies === undefined) golfStats.birdies = 0;
let golfHoleScoredThisRound = Array(18).fill(false);

// Sound FX Toggle (Web Audio API)
let soundEnabled = localStorage.getItem("qu0xSoundEnabled") !== "false";
let audioCtx = null;

// Recorded small-crowd applause (CC0, SFX Kit by Wyzowl), stored here so the game needs no extra files
const GOLF_APPLAUSE_MP3 = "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";
let golfApplauseBuffer = null;

function playGolfApplause(startAt) {
  const play = () => {
    const src = audioCtx.createBufferSource();
    src.buffer = golfApplauseBuffer;
    src.connect(audioCtx.destination);
    src.start(Math.max(startAt, audioCtx.currentTime));
  };
  if (golfApplauseBuffer) return play();
  const bytes = Uint8Array.from(atob(GOLF_APPLAUSE_MP3), c => c.charCodeAt(0));
  audioCtx.decodeAudioData(bytes.buffer, buf => { golfApplauseBuffer = buf; play(); }, () => {});
}

function playSoundFX(type) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();

    // Golf waits for the ball to reach the cup in the animation
    const now = audioCtx.currentTime + ((type === "win_golf" || type === "golfwin") && currentMode === "dailygolf" ? 0.6 : type === "win_reverse" ? 0.8 : 0);

    // One sharp metal click, used for the safe dial and the bolts
    const metalClick = (at, freq, vol, ring) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "square";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + ring);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(at);
      osc.stop(at + ring + 0.01);
    };
    if (type === "die" && currentMode === "reverse") {
      [0, 0.045, 0.09, 0.15].forEach((d, i) => metalClick(now + d, i === 3 ? 900 : 2100, i === 3 ? 0.09 : 0.045, i === 3 ? 0.06 : 0.018));
      return;
    }
    if (type === "win_reverse") {
      const t = audioCtx.currentTime;
      for (let i = 0; i < 9; i++) metalClick(t + i * 0.06, 2000 + i * 70, 0.04, 0.018); // wheel spinning
      metalClick(t + 0.66, 160, 0.16, 0.16); // bolts clunk back
    }

    if (type === "die") {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.065);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === "op") {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(390, now + 0.05);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    } else if (type === "back") {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(310, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.07);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.085);
    } else if (type === "error") {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.linearRampToValueAtTime(135, now + 0.14);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (type === "win_daily" || type === "win") {
      // 🔥 REALISTIC ROARING CAMPFIRE & SHARP WOOD CRACKLES (Daily Qu0x!)
      const dur = 2.2;
      const sr = audioCtx.sampleRate;
      const buf = audioCtx.createBuffer(1, Math.floor(sr * dur), sr);
      const data = buf.getChannelData(0);

      let lastOut = 0;
      let crackleEnv = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        // Warm low-mid fire roar (Brownian-ish filtered noise)
        lastOut = (lastOut + 0.04 * white) / 1.04;
        const roar = lastOut * 3.2;

        // Sharp organic wood pops & crackles
        if (Math.random() < 0.0045) {
          crackleEnv = 0.7 + Math.random() * 0.5;
        }
        const snap = white * crackleEnv;
        crackleEnv *= 0.94;

        // Overall fade-in and natural die-down envelope
        const t = i / sr;
        const env = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / (dur - 0.15));
        data[i] = (roar * 0.55 + snap * 0.85) * env;
      }

      const src = audioCtx.createBufferSource();
      src.buffer = buf;

      const hp = audioCtx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(140, now);

      const masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(0.42, now);

      src.connect(hp);
      hp.connect(masterGain);
      masterGain.connect(audioCtx.destination);
      src.start(now);
      src.stop(now + dur);
    } else if (type === "win_reverse") {
      // ❄️ ICE CRACKING, SHATTERING & FROSTY SHIMMER (!x0uQ)
      const dur = 2.0;
      const sr = audioCtx.sampleRate;
      const buf = audioCtx.createBuffer(1, Math.floor(sr * dur), sr);
      const data = buf.getChannelData(0);

      // Fracture impulse timestamps (glacier stress cracks + ice shard tinkle)
      const crackTimes = [0.02, 0.14, 0.23, 0.41, 0.58, 0.79, 1.05, 1.32];
      let env = 0;
      for (let i = 0; i < data.length; i++) {
        const t = i / sr;
        for (let c = 0; c < crackTimes.length; c++) {
          if (Math.abs(t - crackTimes[c]) < 0.0005) {
            env = 1.0 - c * 0.08;
          }
        }
        const white = Math.random() * 2 - 1;
        data[i] = white * env;
        env *= 0.965;
      }

      const noiseSrc = audioCtx.createBufferSource();
      noiseSrc.buffer = buf;

      const bp = audioCtx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(3400, now);
      bp.Q.setValueAtTime(2.8, now);

      const iceGain = audioCtx.createGain();
      iceGain.gain.setValueAtTime(0.48, now);

      noiseSrc.connect(bp);
      bp.connect(iceGain);
      iceGain.connect(audioCtx.destination);
      noiseSrc.start(now);
      noiseSrc.stop(now + dur);

      // High-frequency brittle crystalline stress pings (ice sheet snapping)
      [2850, 3620, 4180, 3190, 4690].forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        const t0 = now + idx * 0.16 + 0.03;
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t0 + 0.09);
        g.gain.setValueAtTime(0.11, t0);
        g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.11);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.12);
      });
    } else if (type === "win_elite") {
      // ☢️ RADIOACTIVE WARNING: GEIGER COUNTER CLICKS + NUCLEAR HAZARD SIREN (Mutator)
      // 1. Rapid Geiger counter radiation clicks
      const clickTimes = [0.02, 0.06, 0.09, 0.15, 0.18, 0.21, 0.27, 0.31, 0.39, 0.45, 0.54, 0.68, 0.85, 1.08, 1.35, 1.65];
      clickTimes.forEach(offset => {
        const clickOsc = audioCtx.createOscillator();
        const clickGain = audioCtx.createGain();
        clickOsc.type = "square";
        clickOsc.frequency.setValueAtTime(2200, now + offset);
        clickOsc.frequency.exponentialRampToValueAtTime(420, now + offset + 0.012);
        clickGain.gain.setValueAtTime(0.18, now + offset);
        clickGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.015);
        clickOsc.connect(clickGain);
        clickGain.connect(audioCtx.destination);
        clickOsc.start(now + offset);
        clickOsc.stop(now + offset + 0.018);
      });

      // 2. Two-pulse nuclear containment warning alarm ("WEE-OOH  WEE-OOH")
      [0.12, 0.98].forEach(startOffset => {
        const siren = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        const sGain = audioCtx.createGain();

        siren.type = "sawtooth";
        siren.frequency.setValueAtTime(580, now + startOffset);
        siren.frequency.exponentialRampToValueAtTime(940, now + startOffset + 0.32);
        siren.frequency.exponentialRampToValueAtTime(540, now + startOffset + 0.72);

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(1800, now + startOffset);

        sGain.gain.setValueAtTime(0.001, now + startOffset);
        sGain.gain.linearRampToValueAtTime(0.16, now + startOffset + 0.06);
        sGain.gain.setValueAtTime(0.16, now + startOffset + 0.62);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + 0.76);

        siren.connect(filter);
        filter.connect(sGain);
        sGain.connect(audioCtx.destination);

        siren.start(now + startOffset);
        siren.stop(now + startOffset + 0.78);
      });
    } else if (type === "win_golf" || type === "golfwin") {
      // ⛳ BALL RATTLING INTO THE CUP, THEN APPLAUSE (Golf & Daily Golf)
      // Each bounce is a hard click plus the cup ringing; bounces get faster and softer.
      const sr = audioCtx.sampleRate;
      const clickBuf = audioCtx.createBuffer(1, Math.floor(sr * 0.012), sr);
      const click = clickBuf.getChannelData(0);
      for (let i = 0; i < click.length; i++) click[i] = (Math.random() * 2 - 1) * Math.exp(-i / sr * 550);

      // [seconds, loudness, pitch]
      [[0, 1, 1], [0.13, 0.8, 1.09], [0.235, 0.66, 0.95], [0.32, 0.54, 1.12], [0.39, 0.43, 1.0],
       [0.447, 0.34, 1.15], [0.493, 0.27, 1.04], [0.53, 0.21, 1.18], [0.56, 0.16, 1.08], [0.585, 0.12, 1.2]
      ].forEach(([at, vol, pitch]) => {
        const t = now + at;
        const src = audioCtx.createBufferSource();
        src.buffer = clickBuf;
        const hp = audioCtx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 1200;
        const cg = audioCtx.createGain();
        cg.gain.value = 0.22 * vol;
        src.connect(hp); hp.connect(cg); cg.connect(audioCtx.destination);
        src.start(t);

        // [frequency, level, ring time]
        [[590, 0.11, 0.09], [1370, 0.08, 0.065], [2240, 0.045, 0.04]].forEach(([f, level, ring]) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.frequency.value = f * pitch;
          g.gain.setValueAtTime(level * vol, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + ring);
          osc.connect(g); g.connect(audioCtx.destination);
          osc.start(t);
          osc.stop(t + ring + 0.01);
        });
      });

      // The ball settling at the bottom of the cup
      const thud = audioCtx.createOscillator();
      const tg = audioCtx.createGain();
      thud.frequency.setValueAtTime(230, now + 0.62);
      thud.frequency.exponentialRampToValueAtTime(130, now + 0.72);
      tg.gain.setValueAtTime(0.16, now + 0.62);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.74);
      thud.connect(tg); tg.connect(audioCtx.destination);
      thud.start(now + 0.62);
      thud.stop(now + 0.75);

      // ⛳ Recorded applause, right after the ball settles
      playGolfApplause(now + 0.75);
    }
  } catch (e) {}
}

// Heatmap Month Navigation State
let heatmapViewYear = currentDate.getFullYear();
let heatmapViewMonth = currentDate.getMonth();
let activeGolfCourseIdx = 0;
let activeGolfHoleIdx = 0; // 0..17
let golfRoundStrokes = Array(18).fill(null);
let golfRoundPars = Array(18).fill(5);
let golfHolePar = 5;
const golfHoleCache = new Map();

// Mid-Round 18-Hole Golf Persistence
let golfRoundExpressions = Array(18).fill(null);
let savedGolfRounds = { activeCourseIdx: 0, courses: {} };
try {
  const parsedGolf = JSON.parse(localStorage.getItem("qu0xGolfInProgress") || '{"activeCourseIdx":0,"courses":{}}');
  if (!localStorage.getItem("qu0xGolfSchemaV55")) {
    // Five courses were added: shift the old course number to its new spot (0-based slots 0, 9, 16, 22, 28 are new)
    if (typeof parsedGolf.activeCourseIdx === "number" && localStorage.getItem("qu0xGolfInProgress")) {
      const oldSlots = Array.from({ length: 30 }, (_, i) => i).filter(i => ![0, 9, 16, 22, 28].includes(i));
      parsedGolf.activeCourseIdx = oldSlots[parsedGolf.activeCourseIdx] ?? 0;
      localStorage.setItem("qu0xGolfInProgress", JSON.stringify(parsedGolf));
    }
    localStorage.setItem("qu0xGolfSchemaV55", "1");
  }
  if (!localStorage.getItem("qu0xGolfSchemaV56")) {
    // Courses were reordered by difficulty: keep the same course selected
    const before = ["windmill", "zen", "meadows", "casino", "links", "highlands", "canyon", "volcano", "skyline", "groundhog", "atoll", "oasis", "glacier", "graveyard", "savanna", "dunes", "eightmile", "tundra", "cosmos", "bayou", "harbor", "nebula", "avalanche", "citadel", "redwood", "alchemist", "skeleton", "fjord", "moonshot", "championship"];
    if (typeof parsedGolf.activeCourseIdx === "number" && localStorage.getItem("qu0xGolfInProgress")) {
      parsedGolf.activeCourseIdx = Math.max(0, golfCourses.findIndex(c => c.id === before[parsedGolf.activeCourseIdx]));
      localStorage.setItem("qu0xGolfInProgress", JSON.stringify(parsedGolf));
    }
    localStorage.setItem("qu0xGolfSchemaV56", "1");
  }
  if (parsedGolf && typeof parsedGolf === "object") {
    savedGolfRounds.activeCourseIdx = typeof parsedGolf.activeCourseIdx === "number" ? parsedGolf.activeCourseIdx : 0;
    savedGolfRounds.courses = (parsedGolf.courses && typeof parsedGolf.courses === "object") ? parsedGolf.courses : {};
  }
} catch (e) {
  savedGolfRounds = { activeCourseIdx: 0, courses: {} };
}

// Holes are played in order: you can replay finished ones or play the next open one
function canPlayGolfHole(idx) {
  const firstOpen = golfRoundStrokes.findIndex(s => s === null);
  return firstOpen === -1 || idx <= firstOpen || golfRoundStrokes[idx] !== null;
}

function updateGolfHoleNav() {
  const prev = document.getElementById("golfPrevHoleBtn");
  const next = document.getElementById("golfNextHoleBtn");
  if (prev) prev.disabled = activeGolfHoleIdx <= 0;
  if (next) next.disabled = activeGolfHoleIdx >= 17 || !canPlayGolfHole(activeGolfHoleIdx + 1);
}

function getNextUnplayedGolfHole(fromIdx = activeGolfHoleIdx) {
  const after = golfRoundStrokes.findIndex((s, i) => i > fromIdx && s === null);
  if (after !== -1) return after;
  return golfRoundStrokes.findIndex(s => s === null);
}

function saveGolfRoundProgress() {
  const course = golfCourses[activeGolfCourseIdx];
  if (!course) return;
  const completedHoles = golfRoundStrokes.filter(s => s !== null).length;
  savedGolfRounds.activeCourseIdx = activeGolfCourseIdx;
  if (completedHoles > 0 && completedHoles < 18) {
    const nextUnplayed = getNextUnplayedGolfHole(activeGolfHoleIdx);
    savedGolfRounds.courses[course.id] = {
      activeHoleIdx: nextUnplayed !== -1 ? nextUnplayed : activeGolfHoleIdx,
      strokes: golfRoundStrokes.slice(),
      pars: golfRoundPars.slice(),
      expressions: golfRoundExpressions.slice(),
      scoredFlags: golfHoleScoredThisRound.slice(),
      updatedAt: Date.now()
    };
  } else {
    delete savedGolfRounds.courses[course.id];
  }
  localStorage.setItem("qu0xGolfInProgress", JSON.stringify(savedGolfRounds));
  updateGolfSaveBadge();
}

function clearSavedGolfCourseProgress(courseIdx) {
  const course = golfCourses[courseIdx];
  if (!course) return;
  delete savedGolfRounds.courses[course.id];
  localStorage.setItem("qu0xGolfInProgress", JSON.stringify(savedGolfRounds));
  updateGolfSaveBadge();
}

function updateGolfSaveBadge() {
  const row = document.getElementById("golfSaveStatusRow");
  const txt = document.getElementById("golfSaveStatusText");
  const resumeBtn = document.getElementById("golfResumeSavedBtn");
  if (!row || !txt) return;
  const completedHoles = golfRoundStrokes.filter(s => s !== null).length;
  if (completedHoles > 0 && completedHoles < 18) {
    row.classList.remove("hidden");
    const nextHole = getNextUnplayedGolfHole(-1);
    txt.innerText = `💾 Saved Round: ${completedHoles}/18 holes played`;
    if (resumeBtn) {
      if (nextHole !== -1 && nextHole !== activeGolfHoleIdx) {
        resumeBtn.innerText = `▶ Jump to Hole ${nextHole + 1}`;
        resumeBtn.dataset.targetHole = String(nextHole);
        resumeBtn.classList.remove("hidden");
      } else {
        resumeBtn.classList.add("hidden");
      }
    }
  } else {
    row.classList.add("hidden");
    if (resumeBtn) resumeBtn.classList.add("hidden");
  }
}

const colorBoxes = {
  "1": "🟥",
  "2": "⬜",
  "3": "🟦",
  "4": "🟨",
  "5": "🟩",
  "6": "⬛",
};

function expressionToShareable(expr) {
  return expr.replace(/\d/g, d => colorBoxes[d] || d);
}

function getDayIndex(date) {
  const start = new Date(2026, 11, 1); // Dec 1, 2026 local midnight
  const localMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = Math.round((localMidnight - start) / 86400000);
  return Math.max(0, diff);
}

function getDateFromDayIndex(index) {
  const d = new Date(2026, 11, 1 + index);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

const celebrationEmojis = [
  '🎉','🎊','💥','✨','🔥','🌟','🎯','🏆','💫','🧨',
  '👏','🙌','👍','🤝','💪','🙏','👐','✌️','🤘','🤩',
  '🥳','😄','😁','😸','😺','😻','😹','😊','😃','😆',
  '💖','💙','💛','💜','🧡','💚','🖤','🤍','❤️‍🔥','❤️',
  '🌈','🌠','🌌','🔮','🕹️','🎮','🎲','🧩','🎼','🎹',
  '🥁','🎸','🚀','🛸','🏎️','🏁','💡','🧠','🎁','🎈'
];

function mulberry32(seed) {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const staticPuzzles = [
  { dice: [3, 2, 5, 1, 1], target: 82 },
  { dice: [6, 3, 2, 4, 3], target: 46 },
  { dice: [2, 6, 2, 5, 4], target: 93 },
  { dice: [1, 6, 6, 3, 3], target: 44 },
  { dice: [1, 5, 4, 3, 2], target: 76 },
  { dice: [4, 2, 6, 3, 5], target: 4 },
  { dice: [1, 6, 4, 4, 3], target: 4 },
  { dice: [6, 3, 1, 6, 1], target: 19 },
  { dice: [3, 1, 1, 3, 5], target: 73 },
  { dice: [3, 1, 3, 2, 6], target: 31 },
  { dice: [4, 5, 5, 3, 2], target: 52 },
];

// ==================== ELITE & CAMPAIGN MUTATOR POOL ====================
const mutatorPool = [
  { label: "🚫 No Multiplication (*)", blockedOps: ["*"], minTarget: 15, maxTarget: 95 },
  { label: "🚫 No Addition (+)", blockedOps: ["+"], minTarget: 15, maxTarget: 100 },
  { label: "🚫 No Subtraction (-)", blockedOps: ["-"], minTarget: 20, maxTarget: 115 },
  { label: "🚫 No Division (/)", blockedOps: ["/"], minTarget: 15, maxTarget: 110 },
  { label: "🚫 No Parentheses ( )", blockedOps: ["(", ")"], minTarget: 15, maxTarget: 105 },
  { label: "🚫 Pure Arithmetic (No ^ or !)", blockedOps: ["^", "!"], minTarget: 15, maxTarget: 100 },
  { label: "⚠️ Max 1 Addition (+)", maxOps: { "+": 1 }, minTarget: 20, maxTarget: 110 },
  { label: "⚠️ Max 1 Multiplication (*)", maxOps: { "*": 1 }, minTarget: 20, maxTarget: 105 },
  { label: "⚠️ Max 1 Subtraction (-)", maxOps: { "-": 1 }, minTarget: 20, maxTarget: 110 },
  { label: "⚠️ Max 1 Parentheses Pair", maxOps: { "(": 1, ")": 1 }, minTarget: 20, maxTarget: 115 },
  { label: "⭐ Must Use Exponent (^)", requiredOps: ["^"], minTarget: 25, maxTarget: 150 },
  { label: "⭐ Must Use Factorial (!)", requiredOps: ["!"], minTarget: 20, maxTarget: 140 },
  { label: "⭐ Must Use Division (/)", requiredOps: ["/"], minTarget: 10, maxTarget: 90 },
  { label: "🔥 Big Target (150–320)", minTarget: 150, maxTarget: 320 },
  { label: "🎲 4-Dice Tightrope", diceCount: 4, minTarget: 10, maxTarget: 75 },
  { label: "🎲 6-Dice Overload", diceCount: 6, minTarget: 60, maxTarget: 260 },
  { label: "⚡ No * & No Parentheses", blockedOps: ["*", "(", ")"], minTarget: 15, maxTarget: 85 },
  { label: "⚡ Must Use ^ & Max 1 +", requiredOps: ["^"], maxOps: { "+": 1 }, minTarget: 30, maxTarget: 150 },
  { label: "⚡ No + and No -", blockedOps: ["+", "-"], minTarget: 12, maxTarget: 120 },
  { label: "⚡ 4 Dice & Must Use !", diceCount: 4, requiredOps: ["!"], minTarget: 15, maxTarget: 110 }
];

// ==================== GOLF STROKE CALCULATOR & EXACT DP PAR SOLVER ====================
function getOpStrokeCost(op) {
  if (op === "+" || op === "-" || op === "(" || op === ")") return 1;
  if (op === "*" || op === "/") return 2;
  if (op === "^" || op === "!") return 3;
  return 0;
}

function getGolfScoreTier(strokes, par) {
  const diff = strokes - par;
  if (diff <= -3) return { key: "albatross", label: "🦢 Albatross", short: "🦢 Albatross (-3)", cls: "score-albatross" };
  if (diff === -2) return { key: "eagle", label: "🦅 Eagle", short: "🦅 Eagle (-2)", cls: "score-eagle" };
  if (diff === -1) return { key: "birdie", label: "🐦 Birdie", short: "🐦 Birdie (-1)", cls: "score-birdie" };
  if (diff === 0) return { key: "par", label: "⛳ Par", short: "⛳ Par (E)", cls: "score-par" };
  if (diff === 1) return { key: "bogey", label: "Bogey (+1)", short: "Bogey (+1)", cls: "score-bogey" };
  return { key: "over", label: `+${diff} Over Par`, short: `+${diff} Over Par`, cls: "score-bogey" };
}

function renderGolfTierStrip(containerId, par, currentStrokes) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const alb = Math.max(1, par - 3);
  const eag = Math.max(1, par - 2);
  const bir = Math.max(1, par - 1);

  let activeKey = "";
  if (currentStrokes > 0) {
    if (currentStrokes <= alb) activeKey = "albatross";
    else if (currentStrokes === eag) activeKey = "eagle";
    else if (currentStrokes === bir) activeKey = "birdie";
    else if (currentStrokes === par) activeKey = "par";
  }

  el.innerHTML = `
    <span class="tier-pill tier-albatross ${activeKey === "albatross" ? "active-pace" : ""}">🦢 Albatross: ≤${alb}</span>
    <span class="tier-pill tier-eagle ${activeKey === "eagle" ? "active-pace" : ""}">🦅 Eagle: ${eag}</span>
    <span class="tier-pill tier-birdie ${activeKey === "birdie" ? "active-pace" : ""}">🐦 Birdie: ${bir}</span>
    <span class="tier-pill tier-par ${activeKey === "par" ? "active-pace" : ""}">⛳ Par: ${par}</span>
  `;
}

function calculateGolfStrokes(expr) {
  const clean = expr.replace(/\s+/g, "");
  let strokes = 0;
  for (const ch of clean) {
    strokes += getOpStrokeCost(ch);
  }
  return strokes;
}

function computeExactGolfReachableMap(dice, blockedOps = [], minTarget = 1, maxTarget = 300) {
  const n = dice.length;
  const fullMask = (1 << n) - 1;
  const allowAdd = !blockedOps.includes("+");
  const allowSub = !blockedOps.includes("-");
  const allowMul = !blockedOps.includes("*");
  const allowDiv = !blockedOps.includes("/");
  const allowPow = !blockedOps.includes("^");
  const allowFact = !blockedOps.includes("!");
  const allowParens = !blockedOps.includes("(") && !blockedOps.includes(")");

  const dp = Array.from({ length: 1 << n }, () => new Map());

  function recordState(map, val, prec, cost) {
    if (!Number.isFinite(val) || Math.abs(val) > 5000) return;
    const rounded = Math.round(val);
    if (Math.abs(val - rounded) < 1e-9) {
      val = rounded;
    } else {
      // Only retain simple fractional intermediates needed for exact division/multiplication
      const scaled = val * 2520;
      if (Math.abs(scaled - Math.round(scaled)) > 1e-7) return;
      val = Number(val.toFixed(5));
    }

    let arr = map.get(val);
    if (!arr) {
      arr = [Infinity, Infinity, Infinity, Infinity, Infinity];
      map.set(val, arr);
    }
    if (cost < arr[prec]) arr[prec] = cost;

    if (allowParens && prec > 0 && cost + 2 < arr[0]) {
      arr[0] = cost + 2;
    }
    if (allowFact && cost <= 24 && (prec === 0 || prec === 1) && Number.isInteger(val) && val >= 3 && val <= 6) {
      const fVal = val === 3 ? 6 : (val === 4 ? 24 : (val === 5 ? 120 : 720));
      if (fVal !== val) {
        recordState(map, fVal, 1, cost + 3);
      }
      // Double factorial (!!) costs 6 strokes (two '!' at 3 strokes each); skip 3!! = 3 to avoid self-loop
      const dfVal = val === 3 ? 3 : (val === 4 ? 8 : (val === 5 ? 15 : 48));
      if (dfVal !== val) {
        recordState(map, dfVal, 1, cost + 6);
      }
    }
  }

  for (let i = 0; i < n; i++) {
    recordState(dp[1 << i], dice[i], 0, 0);
  }

  for (let mask = 1; mask <= fullMask; mask++) {
    const curMap = dp[mask];
    const isFinalMask = mask === fullMask;

    for (let s1 = (mask - 1) & mask; s1 > 0; s1 = (s1 - 1) & mask) {
      const s2 = mask ^ s1;
      const map1 = dp[s1];
      const map2 = dp[s2];
      if (map1.size === 0 || map2.size === 0) continue;

      for (const [v1, arr1] of map1.entries()) {
        const min1All = Math.min(arr1[0], arr1[1], arr1[2], arr1[3], arr1[4]);
        if (min1All === Infinity) continue;
        const min1Mul = Math.min(arr1[0], arr1[1], arr1[2], arr1[3]);
        const min1Pow = Math.min(arr1[0], arr1[1]);

        for (const [v2, arr2] of map2.entries()) {
          const min2All = Math.min(arr2[0], arr2[1], arr2[2], arr2[3], arr2[4]);
          if (min2All === Infinity) continue;
          const min2Mul = Math.min(arr2[0], arr2[1], arr2[2]);
          const min2Pow = min2Mul;

          if (allowAdd) {
            const res = v1 + v2;
            if (!isFinalMask || (Number.isInteger(res) && res >= minTarget && res <= maxTarget)) {
              recordState(curMap, res, 4, min1All + min2All + 1);
            }
          }
          if (allowSub && min2Mul < Infinity) {
            const res = v1 - v2;
            if (!isFinalMask || (Number.isInteger(res) && res >= minTarget && res <= maxTarget)) {
              recordState(curMap, res, 4, min1All + min2Mul + 1);
            }
          }
          if (allowMul && min1Mul < Infinity && min2Mul < Infinity) {
            const res = v1 * v2;
            if (!isFinalMask || (Number.isInteger(res) && res >= minTarget && res <= maxTarget)) {
              recordState(curMap, res, 3, min1Mul + min2Mul + 2);
            }
          }
          if (allowDiv && Math.abs(v2) > 1e-9 && min1Mul < Infinity && min2Mul < Infinity) {
            const res = v1 / v2;
            if (!isFinalMask || (Number.isInteger(res) && res >= minTarget && res <= maxTarget)) {
              recordState(curMap, res, 3, min1Mul + min2Mul + 2);
            }
          }
          if (allowPow && min1Pow < Infinity && min2Pow < Infinity) {
            if (Number.isInteger(v2) && v2 >= 0 && v2 <= 6 && Math.abs(v1) <= 10) {
              const res = Math.pow(v1, v2);
              if (!isFinalMask || (Number.isInteger(res) && res >= minTarget && res <= maxTarget)) {
                recordState(curMap, res, 2, min1Pow + min2Pow + 3);
              }
            }
          }
        }
      }
    }
  }

  const finalMap = new Map();
  for (const [val, arr] of dp[fullMask].entries()) {
    if (Number.isInteger(val) && val >= minTarget && val <= maxTarget) {
      const best = Math.min(...arr);
      if (best < Infinity) finalMap.set(val, best);
    }
  }
  return finalMap;
}

// ==================== GUARANTEED-SOLVABLE PUZZLE ENGINE ====================
function getParenPairsWithDepth(expr) {
  const stack = [];
  const pairs = [];
  for (let i = 0; i < expr.length; i++) {
    if (expr[i] === "(") {
      stack.push({ openIdx: i, depth: stack.length + 1 });
    } else if (expr[i] === ")") {
      if (stack.length > 0) {
        const top = stack.pop();
        pairs.push({ openIdx: top.openIdx, closeIdx: i, depth: top.depth });
      }
    }
  }
  return pairs;
}

function isParenPairEssential(expr, openIdx, closeIdx) {
  const inner = expr.slice(openIdx + 1, closeIdx);
  // Must enclose at least one binary operator (+, -, *, /, ^)
  if (!/[+\-*/^]/.test(inner)) return false;
  try {
    const baseVal = evaluateExpressionSafe(expr);
    if (!Number.isFinite(baseVal)) return false;
    const withoutPair = expr.slice(0, openIdx) + inner + expr.slice(closeIdx + 1);
    const strippedVal = evaluateExpressionSafe(withoutPair);
    if (!Number.isFinite(strippedVal)) return true;
    return Math.abs(baseVal - strippedVal) > 1e-9;
  } catch (e) {
    // If removing the parentheses breaks syntax/concatenation (e.g. `2(3+4)` -> `23+4`), they were essential
    return true;
  }
}

function hasMeaningfulParentheses(expr) {
  const pairs = getParenPairsWithDepth(expr);
  return pairs.some(p => isParenPairEssential(expr, p.openIdx, p.closeIdx));
}

function hasNestedParentheses(expr) {
  const pairs = getParenPairsWithDepth(expr);
  const essentialPairs = pairs.filter(p => isParenPairEssential(expr, p.openIdx, p.closeIdx));
  if (essentialPairs.length < 2) return false;
  // At least one essential pair must be strictly nested inside another essential pair
  return essentialPairs.some(inner =>
    essentialPairs.some(outer => outer.openIdx < inner.openIdx && inner.closeIdx < outer.closeIdx)
  );
}

function isValidAlternatingParitySequence(digits) {
  for (let i = 1; i < digits.length; i++) {
    if ((digits[i] % 2) === (digits[i - 1] % 2)) return false;
  }
  return true;
}

function canDiceFormAlternatingParity(dice) {
  const evens = dice.filter(d => d % 2 === 0).length;
  const odds = dice.length - evens;
  return Math.abs(evens - odds) <= 1;
}

function generateSolvablePuzzle(options = {}) {
  const {
    seed = null,
    diceCount = 5,
    minTarget = 1,
    maxTarget = 100,
    blockedOps = [],
    requiredOps = [],
    maxOps = {},
    diceOrderLocked = false,
    maxDistinctOps = null,
    mustRepeatOp = false,
    maxTotalOps = null,
    targetMultipleOf = null,
    requireNestedParens = false,
    alternateParityDice = false,
    allowFact = true,
    allowPow = true,
    fixedDice = null,
    dieMax = 6
  } = options;

  const rand = seed !== null ? mulberry32(seed) : Math.random;
  const binaryOps = ["+", "-", "*", "/"].filter(op => !blockedOps.includes(op));
  if (allowPow && !blockedOps.includes("^")) binaryOps.push("^");
  const canUseFact = allowFact && !blockedOps.includes("!");
  const canUseParens = !blockedOps.includes("(") && !blockedOps.includes(")");

  function findReachableTargets(dice) {
    const targetMap = new Map();
    const isTightRule = binaryOps.length <= 3 || (maxTarget >= 0 && maxTarget <= 15) || requiredOps.length >= 2 || Object.keys(maxOps).length >= 2 || typeof targetMultipleOf === "number";
    const attempts = diceCount >= 6 ? 3400 : (isTightRule ? 3200 : 950);
    const weightedOps = binaryOps.slice();
    if (maxTarget >= 0 && maxTarget <= 15 && weightedOps.includes("/")) {
      weightedOps.push("/", "/");
    }

    for (let a = 0; a < attempts; a++) {
      let pool = dice.slice();
      if (alternateParityDice) {
        const evens = pool.filter(d => d % 2 === 0);
        const odds = pool.filter(d => d % 2 !== 0);
        for (let i = evens.length - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          [evens[i], evens[j]] = [evens[j], evens[i]];
        }
        for (let i = odds.length - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          [odds[i], odds[j]] = [odds[j], odds[i]];
        }
        const startEven = evens.length > odds.length ? true : (odds.length > evens.length ? false : rand() < 0.5);
        pool = [];
        let ei = 0, oi = 0;
        for (let k = 0; k < dice.length; k++) {
          const wantEven = (k % 2 === 0) ? startEven : !startEven;
          if (wantEven && ei < evens.length) pool.push(evens[ei++]);
          else if (!wantEven && oi < odds.length) pool.push(odds[oi++]);
        }
      } else if (!diceOrderLocked) {
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(rand() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
      }

      function buildNode(nums) {
        if (nums.length === 1) {
          let val = nums[0];
          let str = String(val);
          if (canUseFact && (val === 3 || val === 4 || val === 5) && rand() < (val === 5 ? 0.14 : 0.24)) {
            str = `${val}!`;
          }
          return str;
        }
        const split = 1 + Math.floor(rand() * (nums.length - 1));
        const leftStr = buildNode(nums.slice(0, split));
        const rightStr = buildNode(nums.slice(split));
        const op = weightedOps[Math.floor(rand() * weightedOps.length)];
        const raw = `${leftStr}${op}${rightStr}`;
        if (canUseParens && nums.length < dice.length && rand() < (requireNestedParens ? 0.78 : 0.48)) {
          return `(${raw})`;
        }
        return raw;
      }

      let expr;
      if (!canUseParens && rand() < 0.65) {
        const parts = [];
        for (let idx = 0; idx < pool.length; idx++) {
          let val = pool[idx];
          let tok = String(val);
          if (canUseFact && (val === 3 || val === 4 || val === 5) && rand() < (val === 5 ? 0.14 : 0.24)) {
            tok = `${val}!`;
          }
          parts.push(tok);
          if (idx < pool.length - 1) {
            parts.push(weightedOps[Math.floor(rand() * weightedOps.length)]);
          }
        }
        expr = parts.join("");
      } else {
        expr = buildNode(pool);
      }

      if (requiredOps.some(req => !expr.includes(req))) continue;
      if (requiredOps.includes("(") && !hasMeaningfulParentheses(expr)) continue;
      if (requireNestedParens && !hasNestedParentheses(expr)) continue;

      let violatesMax = false;
      for (const [op, limit] of Object.entries(maxOps)) {
        const count = expr.split(op).length - 1;
        if (count > limit) {
          violatesMax = true;
          break;
        }
      }
      if (violatesMax) continue;

      if (maxDistinctOps !== null || mustRepeatOp || maxTotalOps !== null) {
        const opStats = analyzeExpressionOps(expr);
        if (maxDistinctOps !== null && opStats.distinctOps.length > maxDistinctOps) continue;
        if (mustRepeatOp && !opStats.hasRepeatedOp) continue;
        if (maxTotalOps !== null && opStats.totalOps > maxTotalOps) continue;
      }

      // Reject chained/nested exponents (more than one '^') so generated targets stay human-solvable
      const powCount = (expr.match(/\^/g) || []).length;
      if (powCount > 1) continue;

      try {
        const res = evaluateExpressionSafe(expr);
        if (Number.isInteger(res) && res >= minTarget && res <= maxTarget && (targetMultipleOf === null || res % targetMultipleOf === 0)) {
          const cleanLen = expr.replace(/\s+/g, "").length;
          const prev = targetMap.get(res);
          if (!prev || cleanLen < prev.parLength) {
            targetMap.set(res, { expr, parLength: cleanLen });
          }
        }
      } catch (e) {}
    }
    return targetMap;
  }

  for (let rollAttempt = 0; rollAttempt < 120; rollAttempt++) {
    const rolledDice = fixedDice ? fixedDice.slice() : Array.from({ length: diceCount }, () => Math.floor(rand() * dieMax) + 1);
    if (alternateParityDice && !canDiceFormAlternatingParity(rolledDice)) continue;
    const targetMap = findReachableTargets(rolledDice);
    if (targetMap.size > 0) {
      const entries = Array.from(targetMap.entries());
      const [chosenTarget, info] = entries[Math.floor(rand() * entries.length)];
      return {
        dice: rolledDice,
        target: chosenTarget,
        sampleExpr: info.expr,
        parLength: info.parLength
      };
    }
  }

  const safeMid = Math.max(minTarget, Math.min(maxTarget, Math.round((minTarget + maxTarget) / 2)));
  return {
    dice: [2, 3, 4, 5, 6, 1].slice(0, diceCount),
    target: safeMid,
    sampleExpr: "",
    parLength: diceCount + 3,
    isFallback: true
  };
}

// ==================== DAILY !x0uQ GENERATOR (TARGET 1-100) ====================
function buildDailyReversePuzzle(day) {
  const seed = (day + 1) * 73939 + 53;
  const puzzle = generateSolvablePuzzle({
    seed,
    diceCount: 5,
    minTarget: 1,
    maxTarget: 120,
    allowFact: true
  });

  const rawChars = puzzle.sampleExpr.replace(/\s+/g, "").split("");
  const tokens = rawChars.map(ch => {
    if (/\d/.test(ch)) {
      return { type: "blank", kind: "die", userVal: null, dieIdx: null };
    }
    return { type: "fixed", val: ch };
  });

  // Deterministically shuffle the 5 rolled dice so their board order doesn't give away the formula order
  const pool = puzzle.dice.slice(0, 5);
  const shuffleRand = mulberry32(seed + 911);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(shuffleRand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return {
    target: puzzle.target,
    dicePool: pool,
    tokens
  };
}

// ==================== 1,000-LEVEL PROCEDURAL CAMPAIGN CONFIG ====================
const worldNames = [
  "Foundations", "Operator Locks", "Resource Limits", "Exponent Peaks", "Factorial Forge",
  "Four-Die Valley", "Parentheses Maze", "High Altitude", "Division Canyons", "Six-Die Chaos",
  "Dual Constraints", "Minimalist Citadel", "Power Core", "Zero-Plus Desert", "No-Star Void",
  "Titan Numbers", "Tightrope Ridge", "Combo Crucible", "Grandmaster Ascent", "Qu0x! Infinity"
];

const worldThemeRules = [
  // World 1: Foundations
  [
    { label: "🌱 Foundations: Standard Rules", minTarget: 10, maxTarget: 85 },
    { label: "📘 Foundations: Grouping & Powers", minTarget: 25, maxTarget: 95 }
  ],
  // World 2: Operator Locks
  [
    { label: "🚫 No Multiplication (*)", blockedOps: ["*"], minTarget: 15, maxTarget: 95 },
    { label: "🚫 No Addition (+)", blockedOps: ["+"], minTarget: 15, maxTarget: 100 },
    { label: "🚫 No Subtraction (-)", blockedOps: ["-"], minTarget: 20, maxTarget: 115 },
    { label: "🚫 No Division (/)", blockedOps: ["/"], minTarget: 15, maxTarget: 110 }
  ],
  // World 3: Resource Limits
  [
    { label: "⚠️ Max 1 Addition (+)", maxOps: { "+": 1 }, minTarget: 20, maxTarget: 110 },
    { label: "⚠️ Max 1 Multiplication (*)", maxOps: { "*": 1 }, minTarget: 20, maxTarget: 105 },
    { label: "⚠️ Max 1 Subtraction (-)", maxOps: { "-": 1 }, minTarget: 20, maxTarget: 110 },
    { label: "⚠️ Max 1 Parentheses Pair", maxOps: { "(": 1, ")": 1 }, minTarget: 20, maxTarget: 115 }
  ],
  // World 4: Exponent Peaks
  [
    { label: "⭐ Must Use Exponent (^)", requiredOps: ["^"], minTarget: 30, maxTarget: 165 },
    { label: "⭐ Peak: Must Use ^ & Max 1 +", requiredOps: ["^"], maxOps: { "+": 1 }, minTarget: 40, maxTarget: 185 }
  ],
  // World 5: Factorial Forge
  [
    { label: "⭐ Must Use Factorial (!)", requiredOps: ["!"], minTarget: 24, maxTarget: 155 },
    { label: "⭐ Forge: Must Use ! & No *", requiredOps: ["!"], blockedOps: ["*"], minTarget: 24, maxTarget: 145 }
  ],
  // World 6: Four-Die Valley
  [
    { label: "🎲 4-Die Valley: Standard Ops", diceCount: 4, minTarget: 10, maxTarget: 80 },
    { label: "🎲 4-Die Valley: Max 1 -", diceCount: 4, maxOps: { "-": 1 }, minTarget: 10, maxTarget: 75 },
    { label: "🎲 4-Die Valley: Must Use ( )", diceCount: 4, requiredOps: ["("], minTarget: 12, maxTarget: 80 }
  ],
  // World 7: Parentheses Maze
  [
    { label: "⭐ Must Use Parentheses ( )", requiredOps: ["("], minTarget: 18, maxTarget: 115 },
    { label: "⚰️ Deep Maze: Nested Parentheses ((...))", requiredOps: ["("], requireNestedParens: true, minTarget: 20, maxTarget: 130 }
  ],
  // World 8: High Altitude
  [
    { label: "🏔️ High Altitude (140–280)", minTarget: 140, maxTarget: 280 },
    { label: "🏔️ Summit Air (175–330)", minTarget: 175, maxTarget: 330 }
  ],
  // World 9: Division Canyons
  [
    { label: "⭐ Must Use Division (/)", requiredOps: ["/"], minTarget: 12, maxTarget: 95 },
    { label: "⭐ Canyon: Must Use / & No +", requiredOps: ["/"], blockedOps: ["+"], minTarget: 12, maxTarget: 90 }
  ],
  // World 10: Six-Die Chaos
  [
    { label: "🎲 6-Die Chaos: All Ops", diceCount: 6, minTarget: 45, maxTarget: 220 },
    { label: "🎲 6-Die Chaos: Max 1 /", diceCount: 6, maxOps: { "/": 1 }, minTarget: 45, maxTarget: 210 },
    { label: "🎲 6-Die Chaos: No ( )", diceCount: 6, blockedOps: ["(", ")"], minTarget: 40, maxTarget: 210 }
  ],
  // World 11: Dual Constraints
  [
    { label: "⚖️ Dual Lock: No + & Max 1 *", blockedOps: ["+"], maxOps: { "*": 1 }, minTarget: 18, maxTarget: 115 },
    { label: "⚖️ Dual Lock: Must Use * & /", requiredOps: ["*", "/"], minTarget: 20, maxTarget: 130 },
    { label: "⚖️ Dual Lock: No - & Must Use ( )", blockedOps: ["-"], requiredOps: ["("], minTarget: 24, maxTarget: 135 }
  ],
  // World 12: Minimalist Citadel
  [
    { label: "🏛️ Minimalist: Max 2 Distinct Ops", maxDistinctOps: 2, minTarget: 18, maxTarget: 105 },
    { label: "🏛️ Minimalist: Pure Arithmetic (No ^ ! ( ))", blockedOps: ["^", "!", "(", ")"], minTarget: 15, maxTarget: 95 }
  ],
  // World 13: Power Core
  [
    { label: "⚡ Power Core: Must Use Both ^ & !", requiredOps: ["^", "!"], minTarget: 36, maxTarget: 260 },
    { label: "⚡ Power Core: Must Use ^ & /", requiredOps: ["^", "/"], minTarget: 25, maxTarget: 185 }
  ],
  // World 14: Zero-Plus Desert
  [
    { label: "🏜️ Zero-Plus Desert: No +", blockedOps: ["+"], minTarget: 20, maxTarget: 135 },
    { label: "🏜️ Zero-Plus Dunes: No + & No ( )", blockedOps: ["+", "(", ")"], minTarget: 18, maxTarget: 120 }
  ],
  // World 15: No-Star Void
  [
    { label: "🌑 No-Star Void: No *", blockedOps: ["*"], minTarget: 20, maxTarget: 125 },
    { label: "🌑 Deep Void: No * & No ( )", blockedOps: ["*", "(", ")"], minTarget: 18, maxTarget: 105 }
  ],
  // World 16: Titan Numbers
  [
    { label: "🗿 Titan Numbers (220–450)", minTarget: 220, maxTarget: 450 },
    { label: "🗿 Titan 6-Die Colossi (260–520)", diceCount: 6, minTarget: 260, maxTarget: 520 }
  ],
  // World 17: Tightrope Ridge
  [
    { label: "🪢 Tightrope: Left-to-Right Dice Order", diceOrderLocked: true, minTarget: 15, maxTarget: 115 },
    { label: "🪢 Tightrope: Alternating Even/Odd Dice", alternateParityDice: true, minTarget: 18, maxTarget: 120 }
  ],
  // World 18: Combo Crucible
  [
    { label: "🔁 Combo Crucible: Repeat an Op 2+ Times", mustRepeatOp: true, minTarget: 25, maxTarget: 155 },
    { label: "🧪 Combo Crucible: Max 1 of Each Op", maxOps: { "+": 1, "-": 1, "*": 1, "/": 1, "^": 1, "!": 1 }, minTarget: 20, maxTarget: 130 }
  ],
  // World 19: Grandmaster Ascent
  [
    { label: "👑 Grandmaster: No ( ) & Must Use ^", blockedOps: ["(", ")"], requiredOps: ["^"], minTarget: 45, maxTarget: 240 },
    { label: "👑 Grandmaster: 4 Dice & Must Use !", diceCount: 4, requiredOps: ["!"], minTarget: 20, maxTarget: 135 },
    { label: "👑 Grandmaster: No + & No -", blockedOps: ["+", "-"], minTarget: 16, maxTarget: 145 }
  ],
  // World 20: Qu0x! Infinity
  [
    { label: "♾️ Infinity Trial: 6 Dice • No ( ) • Must ^", diceCount: 6, blockedOps: ["(", ")"], requiredOps: ["^"], minTarget: 90, maxTarget: 380 },
    { label: "♾️ Infinity Trial: Nested ( ) & Must /", requiredOps: ["(", "/"], requireNestedParens: true, minTarget: 25, maxTarget: 165 },
    { label: "♾️ Infinity Apex: Max 1 + & Max 1 * • Must ^", requiredOps: ["^"], maxOps: { "+": 1, "*": 1 }, minTarget: 50, maxTarget: 260 }
  ]
];

function getCampaignLevelConfig(levelIdx) {
  const worldIdx = Math.floor(levelIdx / LEVELS_PER_WORLD);
  const stageInWorld = (levelIdx % LEVELS_PER_WORLD) + 1;
  const worldName = worldNames[worldIdx] || `World ${worldIdx + 1}`;
  const isBoss = stageInWorld % 5 === 0;
  const stageRatio = (stageInWorld - 1) / (LEVELS_PER_WORLD - 1);
  const rand = mulberry32((levelIdx + 1) * 7919);

  let rule;
  if (levelIdx < 5) {
    rule = { label: "🌱 Foundations: Warmup", minTarget: 5 + levelIdx * 4, maxTarget: 25 + levelIdx * 6 };
  } else {
    const themePool = worldThemeRules[worldIdx] || mutatorPool;
    const base = themePool[Math.floor(rand() * themePool.length)];
    const baseMin = base.minTarget || 15;
    const baseMax = base.maxTarget || 100;
    const span = Math.max(15, baseMax - baseMin);
    const localBoost = Math.floor(stageRatio * Math.min(45, span * 0.35));
    rule = {
      ...base,
      minTarget: baseMin + Math.floor(localBoost * 0.4),
      maxTarget: baseMax + localBoost
    };
  }

  return { levelIdx, worldIdx, worldName, stageInWorld, isBoss, rule };
}

function analyzeExpressionOps(expr) {
  const opMatches = (expr || "").match(/[+\-*/^!()]/g) || [];
  const counts = {};
  for (const ch of opMatches) {
    counts[ch] = (counts[ch] || 0) + 1;
  }
  const distinctOps = Object.keys(counts);
  const totalOps = opMatches.length;
  const hasRepeatedOp = Object.values(counts).some(c => c >= 2);
  return { counts, distinctOps, totalOps, hasRepeatedOp };
}

function hasCleanIntegerSolution(dice, targetVal, blockedOps = []) {
  const allowAdd = !blockedOps.includes("+");
  const allowSub = !blockedOps.includes("-");
  const allowMul = !blockedOps.includes("*");
  const allowDiv = !blockedOps.includes("/");
  const allowPow = !blockedOps.includes("^");
  const allowFact = !blockedOps.includes("!");
  const allowParens = !blockedOps.includes("(") && !blockedOps.includes(")");

  const seen = new Set();
  function search(arr) {
    if (arr.length === 1) {
      return arr[0] === targetVal;
    }
    const key = arr.slice().sort((a, b) => a - b).join(",");
    if (seen.has(key)) return false;
    seen.add(key);

    for (let i = 0; i < arr.length; i++) {
      for (let j = 0; j < arr.length; j++) {
        if (i === j) continue;
        const a = arr[i];
        const b = arr[j];
        const rest = [];
        for (let k = 0; k < arr.length; k++) {
          if (k !== i && k !== j) rest.push(arr[k]);
        }

        const nextVals = [];
        if (allowAdd) nextVals.push(a + b);
        if (allowSub) nextVals.push(a - b);
        if (allowMul) nextVals.push(a * b);
        if (allowDiv && b !== 0 && Number.isInteger(a / b)) nextVals.push(a / b);
        if (allowPow && Number.isInteger(b) && b >= 0 && b <= 4 && Math.abs(a) <= 12) {
          nextVals.push(Math.pow(a, b));
        }

        for (const nv of nextVals) {
          if (!Number.isFinite(nv) || Math.abs(nv) > 2000) continue;
          if (search([...rest, nv])) return true;
        }
      }
    }
    return false;
  }

  if (!allowParens) return true;
  if (search(dice)) return true;
  if (allowFact) {
    for (let i = 0; i < dice.length; i++) {
      if (dice[i] === 3 || dice[i] === 4) {
        const copy = dice.slice();
        copy[i] = dice[i] === 3 ? 6 : 24;
        if (search(copy)) return true;
      }
    }
  }
  return false;
}

// ==================== DEDICATED SOLVERS FOR GLACIER GORGE & SKELETON COVE ====================
function buildGlacierGorgeHole(course, holeIdx, usedTargets) {
  const holeSeed = course.seedBase + (holeIdx + 1) * 1999;
  const rand = mulberry32(holeSeed);
  const parOffset = typeof course.parOffset === "number" ? course.parOffset : 3;

  for (let attempt = 0; attempt < 80; attempt++) {
    const dice = Array.from({ length: 5 }, () => Math.floor(rand() * 6) + 1);
    const exactMap = computeExactGolfReachableMap(dice, ["-"], 1, 12);
    if (exactMap.size === 0) continue;

    const allTargets = Array.from(exactMap.keys());
    const freshTargets = allTargets.filter(t => !usedTargets.has(t));
    const pool = freshTargets.length > 0 ? freshTargets : allTargets;
    const chosenTarget = pool[Math.floor(rand() * pool.length)];
    const optimalStrokes = exactMap.get(chosenTarget);

    return {
      course,
      dice,
      target: chosenTarget,
      par: Math.max(course.diceCount, optimalStrokes + parOffset)
    };
  }

  const verifiedBank = [
    { dice: [2, 5, 2, 3, 5], target: 12, par: 9 },
    { dice: [6, 5, 4, 1, 1], target: 7, par: 9 },
    { dice: [3, 3, 4, 3, 2], target: 4, par: 9 },
    { dice: [2, 6, 6, 3, 2], target: 1, par: 9 },
    { dice: [2, 5, 5, 6, 1], target: 11, par: 9 },
    { dice: [3, 6, 4, 6, 5], target: 2, par: 9 },
    { dice: [4, 4, 2, 6, 2], target: 5, par: 9 },
    { dice: [6, 3, 2, 5, 1], target: 8, par: 9 },
    { dice: [6, 6, 3, 2, 1], target: 3, par: 9 },
    { dice: [5, 4, 3, 2, 1], target: 6, par: 9 },
    { dice: [6, 4, 4, 2, 1], target: 9, par: 9 },
    { dice: [6, 5, 4, 3, 2], target: 10, par: 9 }
  ];
  const pick = verifiedBank[holeIdx % verifiedBank.length];
  return {
    course,
    dice: pick.dice.slice(),
    target: pick.target,
    par: pick.par
  };
}

function solveSkeletonCoveReachable(dice, minT, maxT) {
  // Exhaustive permutation + operator-chain PEMDAS solver for { '-', '/', '^' } with optional single-die '!'
  const reachable = new Map(); // target -> minStrokes
  const opsList = ["-", "/", "^"];

  function getPermutations(arr) {
    const results = [];
    const seen = new Set();
    function permute(cur, rem) {
      if (rem.length === 0) {
        const k = cur.join(",");
        if (!seen.has(k)) {
          seen.add(k);
          results.push(cur);
        }
        return;
      }
      for (let i = 0; i < rem.length; i++) {
        permute([...cur, rem[i]], [...rem.slice(0, i), ...rem.slice(i + 1)]);
      }
    }
    permute([], arr);
    return results;
  }

  function evalChain(vals, ops) {
    // Stage 1: '^' (right-to-left or left-to-right; only allow <= 1 exponent per chain for clean solutions)
    const n1 = [vals[0]];
    const o1 = [];
    let powCount = 0;
    for (let i = 0; i < ops.length; i++) {
      if (ops[i] === "^") {
        powCount++;
        if (powCount > 1) return null;
        const base = n1[n1.length - 1];
        const exp = vals[i + 1];
        if (!Number.isInteger(exp) || exp < 0 || exp > 6 || Math.abs(base) > 12) return null;
        n1[n1.length - 1] = Math.pow(base, exp);
      } else {
        n1.push(vals[i + 1]);
        o1.push(ops[i]);
      }
    }
    // Stage 2: '/'
    const n2 = [n1[0]];
    const o2 = [];
    for (let i = 0; i < o1.length; i++) {
      if (o1[i] === "/") {
        if (Math.abs(n1[i + 1]) < 1e-9) return null;
        n2[n2.length - 1] = n2[n2.length - 1] / n1[i + 1];
      } else {
        n2.push(n1[i + 1]);
        o2.push(o1[i]);
      }
    }
    // Stage 3: '-'
    let res = n2[0];
    for (let i = 0; i < o2.length; i++) {
      res = res - n2[i + 1];
    }
    if (!Number.isFinite(res)) return null;
    const rounded = Math.round(res);
    if (Math.abs(res - rounded) < 1e-9 && rounded >= minT && rounded <= maxT) {
      return rounded;
    }
    return null;
  }

  const perms = getPermutations(dice);
  for (const p of perms) {
    const variants = [{ vals: p, extraStrokes: 0 }];
    for (let idx = 0; idx < p.length; idx++) {
      if (p[idx] === 3 || p[idx] === 4 || p[idx] === 5) {
        const copy = p.slice();
        copy[idx] = p[idx] === 3 ? 6 : (p[idx] === 4 ? 24 : 120);
        variants.push({ vals: copy, extraStrokes: 3 });
      }
    }

    for (const v of variants) {
      for (let a = 0; a < 3; a++) {
        for (let b = 0; b < 3; b++) {
          for (let c = 0; c < 3; c++) {
            for (let d = 0; d < 3; d++) {
              const ops = [opsList[a], opsList[b], opsList[c], opsList[d]];
              const val = evalChain(v.vals, ops);
              if (val !== null) {
                const strokes =
                  v.extraStrokes +
                  getOpStrokeCost(ops[0]) +
                  getOpStrokeCost(ops[1]) +
                  getOpStrokeCost(ops[2]) +
                  getOpStrokeCost(ops[3]);
                const prev = reachable.get(val);
                if (prev === undefined || strokes < prev) {
                  reachable.set(val, strokes);
                }
              }
            }
          }
        }
      }
    }
  }
  return reachable;
}

function buildSkeletonCoveHole(course, holeIdx, usedTargets) {
  const holeSeed = course.seedBase + (holeIdx + 1) * 1999;
  const rand = mulberry32(holeSeed);
  const parOffset = typeof course.parOffset === "number" ? course.parOffset : 3;

  for (let attempt = 0; attempt < 45; attempt++) {
    const dice = Array.from({ length: 5 }, () => Math.floor(rand() * 6) + 1);
    const reachable = solveSkeletonCoveReachable(dice, course.minTarget, course.maxTarget);
    if (reachable.size === 0) continue;

    const allTargets = Array.from(reachable.keys());
    const freshTargets = allTargets.filter(t => !usedTargets.has(t));
    const pool = freshTargets.length > 0 ? freshTargets : allTargets;
    const chosenTarget = pool[Math.floor(rand() * pool.length)];
    const optimalStrokes = reachable.get(chosenTarget);

    return {
      course,
      dice,
      target: chosenTarget,
      par: Math.max(course.diceCount, optimalStrokes + parOffset)
    };
  }

  return {
    course,
    dice: [3, 2, 2, 2, 2],
    target: 34,
    par: 10
  };
}

// ==================== GOLF COURSE HOLE GENERATOR (WITH EXACT DP PAR & COURSE RULES) ====================
function getGolfHolePuzzle(courseIdx, holeIdx) {
  const cacheKey = `${courseIdx}-${holeIdx}`;
  if (golfHoleCache.has(cacheKey)) return golfHoleCache.get(cacheKey);

  const course = golfCourses[courseIdx];
  const parOffset = typeof course.parOffset === "number" ? course.parOffset : 3;
  const reqOps = course.requiredOps || [];
  const maxOps = course.maxOps || {};
  const hasExtraConstraints =
    reqOps.length > 0 ||
    Object.keys(maxOps).length > 0 ||
    Boolean(course.diceOrderLocked) ||
    typeof course.maxDistinctOps === "number" ||
    Boolean(course.mustRepeatOp) ||
    typeof course.maxTotalOps === "number" ||
    typeof course.targetMultipleOf === "number" ||
    Boolean(course.requireNestedParens) ||
    Boolean(course.alternateParityDice);

  // Avoid repeating targets already generated on the same 18-hole course
  const usedTargets = new Set();
  for (let h = 0; h < 18; h++) {
    if (h !== holeIdx && golfHoleCache.has(`${courseIdx}-${h}`)) {
      usedTargets.add(golfHoleCache.get(`${courseIdx}-${h}`).target);
    }
  }

  if (course.holes) {
    const [dice, holeTarget, par] = course.holes[holeIdx];
    const result = { course, dice: dice.slice(), target: holeTarget, par };
    golfHoleCache.set(cacheKey, result);
    return result;
  }
  if (course.id === "gorge") {
    const result = buildGlacierGorgeHole(course, holeIdx, usedTargets);
    golfHoleCache.set(cacheKey, result);
    return result;
  }
  if (course.id === "skeleton") {
    const result = buildSkeletonCoveHole(course, holeIdx, usedTargets);
    golfHoleCache.set(cacheKey, result);
    return result;
  }

  const holeSeed = course.seedBase + (holeIdx + 1) * 1999;
  const rand = mulberry32(holeSeed);

  for (let attempt = 0; attempt < 32; attempt++) {
    const puz = generateSolvablePuzzle({
      seed: holeSeed + attempt * 7919,
      diceCount: course.diceCount,
      dieMax: course.dieMax,
      minTarget: course.minTarget,
      maxTarget: course.maxTarget,
      blockedOps: course.blockedOps || [],
      requiredOps: reqOps,
      maxOps: maxOps,
      diceOrderLocked: Boolean(course.diceOrderLocked),
      maxDistinctOps: typeof course.maxDistinctOps === "number" ? course.maxDistinctOps : null,
      mustRepeatOp: Boolean(course.mustRepeatOp),
      maxTotalOps: typeof course.maxTotalOps === "number" ? course.maxTotalOps : null,
      targetMultipleOf: typeof course.targetMultipleOf === "number" ? course.targetMultipleOf : null,
      requireNestedParens: Boolean(course.requireNestedParens),
      alternateParityDice: Boolean(course.alternateParityDice)
    });
    if (puz && puz.dice && puz.target !== undefined && !puz.isFallback) {
      if (usedTargets.has(puz.target) && attempt < 26) continue;
      const needsCleanCheck = (course.blockedOps || []).length > 0 && !reqOps.includes("!") && course.diceCount <= 5;
      if (needsCleanCheck && attempt < 28 && !hasCleanIntegerSolution(puz.dice, puz.target, course.blockedOps || [])) {
        continue;
      }
      let computedPar = null;
      if (!hasExtraConstraints && course.diceCount <= 5) {
        const exactMap = computeExactGolfReachableMap(
          puz.dice,
          course.blockedOps || [],
          puz.target,
          puz.target
        );
        if (exactMap.has(puz.target)) {
          computedPar = exactMap.get(puz.target) + parOffset;
        }
      }
      if (computedPar === null) {
        const sampleStrokes = puz.sampleExpr ? calculateGolfStrokes(puz.sampleExpr) : (course.diceCount + 2);
        computedPar = Math.max(course.diceCount, sampleStrokes + Math.max(1, parOffset - 1));
      }
      const result = {
        course,
        dice: puz.dice,
        target: puz.target,
        par: computedPar
      };
      golfHoleCache.set(cacheKey, result);
      return result;
    }
  }

  // Verified constraint-safe fallback (respects blockedOps, requiredOps, maxOps, and target range!)
  const emergencyPuz = generateSolvablePuzzle({
    seed: holeSeed + 99991,
    diceCount: course.diceCount,
    dieMax: course.dieMax,
    minTarget: course.minTarget,
    maxTarget: course.maxTarget,
    blockedOps: course.blockedOps || [],
    requiredOps: reqOps,
    maxOps: maxOps,
    diceOrderLocked: Boolean(course.diceOrderLocked),
    maxDistinctOps: typeof course.maxDistinctOps === "number" ? course.maxDistinctOps : null,
    mustRepeatOp: Boolean(course.mustRepeatOp),
    maxTotalOps: typeof course.maxTotalOps === "number" ? course.maxTotalOps : null,
    targetMultipleOf: typeof course.targetMultipleOf === "number" ? course.targetMultipleOf : null,
    requireNestedParens: Boolean(course.requireNestedParens),
    alternateParityDice: Boolean(course.alternateParityDice)
  });
  const fallback = {
    course,
    dice: emergencyPuz.dice,
    target: emergencyPuz.target,
    par: Math.max(course.diceCount, calculateGolfStrokes(emergencyPuz.sampleExpr || "") + parOffset)
  };
  golfHoleCache.set(cacheKey, fallback);
  return fallback;
}

function initGolfCourseRound(courseIdx, forceReset = false) {
  if (!localStorage.getItem("qu0xGolfSchemaV52")) {
    if (savedGolfRounds && savedGolfRounds.courses) {
      delete savedGolfRounds.courses.gorge;
      delete savedGolfRounds.courses.fjord;
      localStorage.setItem("qu0xGolfInProgress", JSON.stringify(savedGolfRounds));
    }
    localStorage.setItem("qu0xGolfSchemaV52", "1");
  }
  if (!localStorage.getItem("qu0xGolfSchemaV53")) {
    // Reaper's Graveyard switched to negative targets: discard half-finished rounds from the old board
    const old = savedGolfRounds?.courses?.graveyard;
    if (old) {
      delete savedGolfRounds.courses.graveyard;
      localStorage.setItem("qu0xGolfInProgress", JSON.stringify(savedGolfRounds));
    }
    localStorage.setItem("qu0xGolfSchemaV53", "1");
  }
  if (!localStorage.getItem("qu0xGolfSchemaV54")) {
    // Highland Heather switched to dice 1-9: discard a half-finished round from the old board
    if (savedGolfRounds?.courses?.highlands) {
      delete savedGolfRounds.courses.highlands;
      localStorage.setItem("qu0xGolfInProgress", JSON.stringify(savedGolfRounds));
    }
    localStorage.setItem("qu0xGolfSchemaV54", "1");
  }
  if (typeof courseIdx !== "number" || courseIdx < 0 || courseIdx >= golfCourses.length) {
    courseIdx = 0;
  }
  activeGolfCourseIdx = courseIdx;
  const course = golfCourses[courseIdx];
  const saved = !forceReset && course ? savedGolfRounds.courses[course.id] : null;
  const hasRealProgress = saved && Array.isArray(saved.strokes) && saved.strokes.length === 18 && saved.strokes.some(s => s !== null);

  if (hasRealProgress) {
    activeGolfHoleIdx = (typeof saved.activeHoleIdx === "number" && saved.activeHoleIdx >= 0 && saved.activeHoleIdx < 18)
      ? saved.activeHoleIdx
      : 0;
    golfRoundStrokes = saved.strokes.slice();
    golfRoundPars = Array.isArray(saved.pars) && saved.pars.length === 18 ? saved.pars.slice() : Array(18).fill(null);
    golfRoundExpressions = Array.isArray(saved.expressions) && saved.expressions.length === 18
      ? saved.expressions.slice()
      : Array(18).fill(null);
    golfHoleScoredThisRound = Array.isArray(saved.scoredFlags) && saved.scoredFlags.length === 18
      ? saved.scoredFlags.slice()
      : saved.strokes.map(s => s !== null);
    if (!canPlayGolfHole(activeGolfHoleIdx)) activeGolfHoleIdx = golfRoundStrokes.findIndex(s => s === null);
  } else {
    activeGolfHoleIdx = 0;
    golfRoundStrokes = Array(18).fill(null);
    golfRoundPars = Array(18).fill(null);
    golfRoundExpressions = Array(18).fill(null);
    golfHoleScoredThisRound = Array(18).fill(false);
    if (course) delete savedGolfRounds.courses[course.id];
  }

  savedGolfRounds.activeCourseIdx = activeGolfCourseIdx;
  localStorage.setItem("qu0xGolfInProgress", JSON.stringify(savedGolfRounds));
  updateGolfSaveBadge();

  const toast = document.getElementById("golfHoleToast");
  if (toast) toast.classList.add("hidden");
}

// ==================== SANDBOX BOARD GENERATOR ====================
let pendingSharedSandbox = null;

function encodeSandboxShareURL() {
  const params = new URLSearchParams();
  params.set("sb", "1");
  params.set("d", diceValues.join(","));
  params.set("t", String(target));
  const blocked = (activeConstraints && activeConstraints.blockedOps) ? activeConstraints.blockedOps.join("") : "";
  if (blocked) params.set("b", blocked);
  const required = (activeConstraints && activeConstraints.requiredOps) ? activeConstraints.requiredOps.join("") : "";
  if (required) params.set("r", required);
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
}

function parseSharedSandboxFromURL() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("sb") !== "1") return null;
    const rawDice = (params.get("d") || "").split(",").map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 9);
    const rawTarget = Number(params.get("t"));
    if (rawDice.length < 2 || rawDice.length > 8 || !Number.isInteger(rawTarget) || rawTarget < 1) return null;
    const blockedStr = params.get("b") || "";
    const blockedOps = blockedStr.split("").filter(ch => ["+", "-", "*", "/", "^", "!", "(", ")"].includes(ch));
    const requiredOps = (params.get("r") || "").split("").filter(ch => ["+", "-", "*", "/", "^", "!", "("].includes(ch));
    return { dice: rawDice, target: rawTarget, blockedOps, requiredOps };
  } catch (e) {
    return null;
  }
}

let sandboxBoardSolved = false;

function generateSandboxBoard() {
  sandboxBoardSolved = false;
  if (pendingSharedSandbox) {
    const shared = pendingSharedSandbox;
    pendingSharedSandbox = null;
    requiredDiceCount = shared.dice.length;
    activeConstraints = { blockedOps: shared.blockedOps, requiredOps: shared.requiredOps || [], maxOps: {} };
    document.querySelectorAll(".sb-req-chk input").forEach(chk => {
      chk.checked = (shared.requiredOps || []).includes(chk.value);
    });
    diceValues = shared.dice.slice();
    target = shared.target;
    window.sharedBoardKey = diceValues.join() + ":" + target;

    const sbDiceSel = document.getElementById("sbDiceCount");
    if (sbDiceSel && ["3", "4", "5", "6"].includes(String(requiredDiceCount))) {
      sbDiceSel.value = String(requiredDiceCount);
    }
    document.querySelectorAll(".sb-op-chk input").forEach(chk => {
      chk.checked = !shared.blockedOps.includes(chk.value);
    });
    document.getElementById("sbDiceInfo").innerText = `Shared Challenge (${requiredDiceCount} Dice • Target ${target})`;
    return;
  }

  const diceCount = Number(document.getElementById("sbDiceCount").value) || 5;
  let minT = Math.max(1, Number(document.getElementById("sbMinTarget").value) || 1);
  let maxT = Math.max(minT + 1, Number(document.getElementById("sbMaxTarget").value) || 100);

  const allOps = ["+", "-", "*", "/", "^", "!", "("];
  const checkedOps = Array.from(document.querySelectorAll(".sb-op-chk input:checked")).map(el => el.value);
  let blockedOps = allOps.filter(op => !checkedOps.includes(op));
  if (blockedOps.includes("(")) blockedOps.push(")");

  if (!checkedOps.some(op => ["+", "-", "*", "/", "^"].includes(op))) {
    blockedOps = blockedOps.filter(op => op !== "+");
    const plusBox = document.querySelector('.sb-op-chk input[value="+"]');
    if (plusBox) plusBox.checked = true;
  }

  const manualInputs = Array.from(document.querySelectorAll(".sb-manual-die-input"));
  const manualDice = manualInputs
    .map(inp => parseInt(inp.value, 10))
    .filter(n => !Number.isNaN(n) && n >= 1 && n <= 9);
  const useManualDice = manualDice.length === diceCount;
  window.manualDiceKey = useManualDice ? manualDice.join() : "";

  let requiredOps = Array.from(document.querySelectorAll(".sb-req-chk input:checked"))
    .map(el => el.value)
    .filter(op => !blockedOps.includes(op));
  const opNames = list => list.map(op => (op === "(" ? "( )" : op)).join(" ");
  const dropRequired = why => {
    showNotice(why);
    requiredOps = [];
    document.querySelectorAll(".sb-req-chk input").forEach(chk => { chk.checked = false; });
  };
  const binaryRequired = requiredOps.filter(op => ["+", "-", "*", "/", "^"].includes(op)).length;
  if (binaryRequired > diceCount - 1) {
    dropRequired(`${diceCount} dice only have room for ${diceCount - 1} of + - * / ^. Required ops were cleared for this board.`);
  }

  const options = { diceCount, minTarget: minT, maxTarget: maxT, blockedOps };
  if (useManualDice) options.fixedDice = manualDice;
  let puzzle = generateSolvablePuzzle({ ...options, requiredOps });
  if (puzzle.isFallback && requiredOps.length) {
    dropRequired(`Couldn't build a board that requires ${opNames(requiredOps)} with those settings. Required ops were cleared for this board.`);
    puzzle = generateSolvablePuzzle(options);
  }
  if (puzzle.isFallback && !useManualDice) {
    // Nothing reaches that range with these operators, so widen it rather than deal an unsolvable board
    showNotice(`These operators can't reach ${minT} to ${maxT}, so this board's target is outside that range.`);
    puzzle = generateSolvablePuzzle({ ...options, minTarget: 1, maxTarget: 100000 });
  }

  requiredDiceCount = diceCount;
  activeConstraints = { blockedOps, requiredOps, maxOps: {} };
  diceValues = puzzle.dice;
  target = puzzle.target;

  // Custom dice: the exhaustive solver finds targets the random search can miss
  if (useManualDice && !requiredOps.length) {
    diceValues = manualDice;
    const makeable = [...computeExactGolfReachableMap(manualDice, blockedOps, minT, maxT).keys()]
      .filter(t => Number.isInteger(t) && t >= minT && t <= maxT);
    if (makeable.length) target = makeable[Math.floor(Math.random() * makeable.length)];
    else showNotice(`Those dice can't make any target from ${minT} to ${maxT} with these operators. Try other dice or a wider range.`);
  }

  const must = requiredOps.length ? ` • Must use ${opNames(requiredOps)}` : "";
  document.getElementById("sbDiceInfo").innerText = useManualDice
    ? `${diceCount} Custom Dice (Target ${minT}–${maxT})${must}`
    : `${diceCount} Dice (Target ${minT}–${maxT})${must}`;
}

// Keep "Required" and "Allowed" ticks consistent
document.querySelectorAll(".sb-req-chk input").forEach(req => {
  req.addEventListener("change", () => {
    const allow = document.querySelector(`.sb-op-chk input[value="${req.value}"]`);
    if (req.checked && allow) allow.checked = true;
  });
});
document.querySelectorAll(".sb-op-chk input").forEach(allow => {
  allow.addEventListener("change", () => {
    const req = document.querySelector(`.sb-req-chk input[value="${allow.value}"]`);
    if (!allow.checked && req) req.checked = false;
  });
});

// ==================== PUZZLE LOADING BY MODE ====================

function generatePuzzle(day) {
  activeConstraints = null;
  requiredDiceCount = 5;
  reverseTokens = [];
  activeSlotIdx = -1;

  if (currentMode === "daily") {
    if (day < 11) {
      diceValues = staticPuzzles[day].dice.slice();
      target = staticPuzzles[day].target;
    } else {
      const rand = mulberry32(day + 1);
      diceValues = Array.from({ length: 5 }, () => Math.floor(rand() * 6) + 1);
      target = Math.floor(rand() * 100) + 1;
      // Future days whose random target could only be made with !! get the nearest easier one
      target = ({ 62: 84, 206: 94, 227: 92 })[day] || target;
    }
  } else if (currentMode === "reverse") {
    const rev = buildDailyReversePuzzle(day);
    target = rev.target;
    diceValues = rev.dicePool;
    reverseTokens = rev.tokens;
    activeSlotIdx = reverseTokens.findIndex(t => t.type === "blank");
  } else if (currentMode === "elite") {
    const eliteSeed = (day + 1) * 104729 + 31337;
    const rand = mulberry32(eliteSeed);

    const eliteRestrictionPool = [
      { label: "🚫 No *", blockedOps: ["*"], minTarget: 35, maxTarget: 180 },
      { label: "🚫 No +", blockedOps: ["+"], minTarget: 35, maxTarget: 190 },
      { label: "🚫 No -", blockedOps: ["-"], minTarget: 40, maxTarget: 210 },
      { label: "🚫 No /", blockedOps: ["/"], minTarget: 40, maxTarget: 200 },
      { label: "🚫 No ( )", blockedOps: ["(", ")"], minTarget: 35, maxTarget: 185 },
      { label: "🚫 No ^ or !", blockedOps: ["^", "!"], minTarget: 30, maxTarget: 160 },
      { label: "⚠️ Max 1 +", maxOps: { "+": 1 }, minTarget: 45, maxTarget: 210 },
      { label: "⚠️ Max 1 *", maxOps: { "*": 1 }, minTarget: 45, maxTarget: 195 },
      { label: "⚠️ Max 1 -", maxOps: { "-": 1 }, minTarget: 45, maxTarget: 205 },
      { label: "⚠️ Max 1 ( )", maxOps: { "(": 1, ")": 1 }, minTarget: 45, maxTarget: 210 },
      { label: "⭐ Must Use ^", requiredOps: ["^"], minTarget: 60, maxTarget: 260 },
      { label: "⭐ Must Use !", requiredOps: ["!"], minTarget: 50, maxTarget: 240 },
      { label: "⭐ Must Use /", requiredOps: ["/"], minTarget: 25, maxTarget: 160 },
      { label: "🔥 High Target", minTarget: 160, maxTarget: 360 }
    ];

    function areMutatorsCompatible(m1, m2) {
      const b1 = m1.blockedOps || [];
      const b2 = m2.blockedOps || [];
      const r1 = m1.requiredOps || [];
      const r2 = m2.requiredOps || [];
      const x1 = Object.keys(m1.maxOps || {});
      const x2 = Object.keys(m2.maxOps || {});
      if (r1.some(op => b2.includes(op)) || r2.some(op => b1.includes(op))) return false;
      if (x1.some(op => b2.includes(op)) || x2.some(op => b1.includes(op))) return false;
      const allBlocked = new Set([...b1, ...b2]);
      if (allBlocked.has("+") && allBlocked.has("-") && allBlocked.has("*")) return false;
      return true;
    }

    const idx1 = Math.floor(rand() * eliteRestrictionPool.length);
    let idx2 = Math.floor(rand() * eliteRestrictionPool.length);
    let attempts = 0;
    while ((idx2 === idx1 || !areMutatorsCompatible(eliteRestrictionPool[idx1], eliteRestrictionPool[idx2])) && attempts < 25) {
      idx2 = Math.floor(rand() * eliteRestrictionPool.length);
      attempts++;
    }

    const m1 = eliteRestrictionPool[idx1];
    const m2 = eliteRestrictionPool[idx2];
    const chosenMutators = idx1 !== idx2 && areMutatorsCompatible(m1, m2) ? [m1, m2] : [m1];

    // 35% chance for a 3rd restriction (e.g., 4-dice or 6-dice pressure or a 3rd compatible rule)
    if (rand() < 0.35) {
      const idx3 = Math.floor(rand() * eliteRestrictionPool.length);
      const m3 = eliteRestrictionPool[idx3];
      if (!chosenMutators.includes(m3) && chosenMutators.every(cm => areMutatorsCompatible(cm, m3))) {
        chosenMutators.push(m3);
      }
    }

    const mergedBlocked = Array.from(new Set(chosenMutators.flatMap(m => m.blockedOps || [])));
    const mergedRequired = Array.from(new Set(chosenMutators.flatMap(m => m.requiredOps || [])));
    const mergedMax = {};
    chosenMutators.forEach(m => {
      if (m.maxOps) {
        for (const [op, lim] of Object.entries(m.maxOps)) {
          mergedMax[op] = mergedMax[op] !== undefined ? Math.min(mergedMax[op], lim) : lim;
        }
      }
    });

    requiredDiceCount = day % 4 === 0 ? 4 : 5;
    let minT = Math.max(...chosenMutators.map(m => m.minTarget || 35));
    let maxT = Math.max(minT + 40, ...chosenMutators.map(m => m.maxTarget || 180));
    if (requiredDiceCount === 4) {
      minT = Math.min(minT, 65);
      maxT = Math.min(maxT, 120);
    }

    activeConstraints = {
      blockedOps: mergedBlocked,
      requiredOps: mergedRequired,
      maxOps: mergedMax
    };

    let puzzle = generateSolvablePuzzle({
      seed: eliteSeed + 7,
      diceCount: requiredDiceCount,
      minTarget: minT,
      maxTarget: maxT,
      blockedOps: activeConstraints.blockedOps,
      requiredOps: activeConstraints.requiredOps,
      maxOps: activeConstraints.maxOps
    });
    if (puzzle.isFallback && requiredDiceCount === 4) {
      // Relax target range so 4-die Mutator always finds a genuinely solvable 4-die board
      puzzle = generateSolvablePuzzle({
        seed: eliteSeed + 991,
        diceCount: 4,
        minTarget: 12,
        maxTarget: 95,
        blockedOps: activeConstraints.blockedOps,
        requiredOps: activeConstraints.requiredOps,
        maxOps: activeConstraints.maxOps
      });
    }
    if (puzzle.isFallback) {
      // Some stacked rules (e.g. only + and -) can't reach the usual big targets, so allow small ones
      puzzle = generateSolvablePuzzle({
        seed: eliteSeed + 1777,
        diceCount: requiredDiceCount,
        minTarget: 1,
        maxTarget: maxT,
        blockedOps: activeConstraints.blockedOps,
        requiredOps: activeConstraints.requiredOps,
        maxOps: activeConstraints.maxOps
      });
    }
    diceValues = puzzle.dice.slice(0, requiredDiceCount);
    requiredDiceCount = diceValues.length;
    target = puzzle.target;
    const diceTag = requiredDiceCount === 4 ? " • 🎲 4-Dice" : "";
    document.getElementById("eliteRuleBadge").innerText =
      chosenMutators.map(m => m.label).join("  +  ") + diceTag;
  } else if (currentMode === "dailygolf") {
    let cached = dailyGolfCache.get(day);
    if (!cached) {
      const dgSeed = (day + 1) * 58921 + 17;
      const rand = mulberry32(dgSeed);

      const dgSchedule = [
        { diceCount: 5, ops: [], label: "All Ops Unlocked", minT: 15, maxT: 110 },
        { diceCount: 5, ops: ["(", ")"], label: "🚫 No ( )", minT: 15, maxT: 100 },
        { diceCount: 5, ops: ["^"], label: "🚫 No ^", minT: 15, maxT: 95 },
        { diceCount: 5, ops: ["!"], label: "🚫 No !", minT: 15, maxT: 105 },
        { diceCount: 4, ops: [], label: "4-Die Sprint • All Ops", minT: 10, maxT: 72 },
        { diceCount: 5, ops: ["*"], label: "🚫 No *", minT: 12, maxT: 85 },
        { diceCount: 5, ops: ["/"], label: "🚫 No /", minT: 15, maxT: 110 }
      ];
      const pickedRule = dgSchedule[day % dgSchedule.length];
      const dgDiceCount = pickedRule.diceCount;
      const blockedOps = pickedRule.ops.slice();

      // Scratch-built, zero-recursion solvable board builder for Daily Golf
      const puz = generateSolvablePuzzle({
        seed: dgSeed + 313,
        diceCount: dgDiceCount,
        minTarget: pickedRule.minT,
        maxTarget: pickedRule.maxT,
        blockedOps
      });

      let chosenDice = puz.dice.slice();
      let chosenTarget = puz.target;
      let sampleStrokes = puz.sampleExpr ? calculateGolfStrokes(puz.sampleExpr) : (dgDiceCount + 3);

      // Compute exact optimal strokes safely (now guarded against 3!! recursion)
      let optStrokes = sampleStrokes;
      try {
        const exactMap = computeExactGolfReachableMap(chosenDice, blockedOps, chosenTarget, chosenTarget);
        if (exactMap.has(chosenTarget)) {
          optStrokes = exactMap.get(chosenTarget);
        }
      } catch (e) {
        optStrokes = sampleStrokes;
      }

      cached = {
        diceCount: chosenDice.length,
        blockedOps,
        ruleLabel: pickedRule.label,
        dice: chosenDice,
        target: chosenTarget,
        par: Math.max(chosenDice.length, optStrokes + 3)
      };
      dailyGolfCache.set(day, cached);
    }

    requiredDiceCount = cached.dice.length;
    activeConstraints = { blockedOps: cached.blockedOps.slice(), requiredOps: [], maxOps: {} };
    diceValues = cached.dice.slice();
    target = cached.target;
    dailyGolfPar = cached.par;
    document.getElementById("dailyGolfParBadge").innerText = `⛳ Par: ${dailyGolfPar}`;
    document.getElementById("dailyGolfStrokeBadge").innerText = `Current: 0 strokes`;
    const dgRuleEl = document.getElementById("dailyGolfRuleBadge");
    if (dgRuleEl) {
      dgRuleEl.innerText = `🎲 ${diceValues.length} Dice • ${cached.ruleLabel}`;
    }
    renderGolfTierStrip("dailyGolfTierStrip", dailyGolfPar, 0);
  } else if (currentMode === "timed") {
    const puzzle = generateSolvablePuzzle({ minTarget: 1, maxTarget: 100 });
    diceValues = puzzle.dice;
    target = puzzle.target;
  } else if (currentMode === "countdown") {
    const puzzle = generateSolvablePuzzle({ minTarget: 1, maxTarget: 100 });
    diceValues = puzzle.dice;
    target = puzzle.target;
  } else if (currentMode === "campaign") {
    const cfg = getCampaignLevelConfig(currentCampaignIdx);
    const rule = cfg.rule;
    requiredDiceCount = rule.diceCount || 5;
    activeConstraints = {
      blockedOps: rule.blockedOps || [],
      requiredOps: rule.requiredOps || [],
      maxOps: rule.maxOps || {},
      diceOrderLocked: Boolean(rule.diceOrderLocked),
      maxDistinctOps: typeof rule.maxDistinctOps === "number" ? rule.maxDistinctOps : null,
      mustRepeatOp: Boolean(rule.mustRepeatOp),
      maxTotalOps: typeof rule.maxTotalOps === "number" ? rule.maxTotalOps : null,
      requireNestedParens: Boolean(rule.requireNestedParens),
      alternateParityDice: Boolean(rule.alternateParityDice)
    };
    const puzzle = generateSolvablePuzzle({
      seed: (currentCampaignIdx + 1) * 48611,
      diceCount: requiredDiceCount,
      minTarget: rule.minTarget,
      maxTarget: rule.maxTarget,
      blockedOps: activeConstraints.blockedOps,
      requiredOps: activeConstraints.requiredOps,
      maxOps: activeConstraints.maxOps,
      diceOrderLocked: activeConstraints.diceOrderLocked,
      maxDistinctOps: activeConstraints.maxDistinctOps,
      mustRepeatOp: activeConstraints.mustRepeatOp,
      maxTotalOps: activeConstraints.maxTotalOps,
      requireNestedParens: activeConstraints.requireNestedParens,
      alternateParityDice: activeConstraints.alternateParityDice
    });
    diceValues = puzzle.dice.slice(0, requiredDiceCount);
    requiredDiceCount = diceValues.length;
    target = puzzle.target;
  } else if (currentMode === "golf") {
    const holeData = getGolfHolePuzzle(activeGolfCourseIdx, activeGolfHoleIdx);
    requiredDiceCount = holeData.course.diceCount;
    activeConstraints = {
      blockedOps: holeData.course.blockedOps || [],
      requiredOps: holeData.course.requiredOps || [],
      maxOps: holeData.course.maxOps || {},
      diceOrderLocked: Boolean(holeData.course.diceOrderLocked),
      maxDistinctOps: typeof holeData.course.maxDistinctOps === "number" ? holeData.course.maxDistinctOps : null,
      mustRepeatOp: Boolean(holeData.course.mustRepeatOp),
      maxTotalOps: typeof holeData.course.maxTotalOps === "number" ? holeData.course.maxTotalOps : null,
      requireNestedParens: Boolean(holeData.course.requireNestedParens),
      alternateParityDice: Boolean(holeData.course.alternateParityDice)
    };
    diceValues = holeData.dice;
    target = holeData.target;
    golfHolePar = holeData.par;
    golfRoundPars[activeGolfHoleIdx] = golfHolePar;
  } else if (currentMode === "weekly100") {
    maxWeekIdx = getWeekIndex(new Date());
    if (currentWeekIdx > maxWeekIdx) currentWeekIdx = maxWeekIdx;
    diceValues = getWeekly100Dice(currentWeekIdx);
    requiredDiceCount = 5;
    target = null;
    activeConstraints = null;
  } else if (currentMode === "qu0x9") {
    buildQu0x9Board();
  } else if (currentMode === "sandbox") {
    generateSandboxBoard();
  }
}

// ==================== DICE RENDERING ====================
function isCurrentPuzzleLocked() {
  if (currentMode === "daily") return lockedDays[currentDay]?.score === 0;
  if (currentMode === "reverse") return lockedReverseDays[currentDay]?.score === 0;
  if (currentMode === "elite") return lockedEliteDays[currentDay]?.score === 0;
  // Daily Golf remains unlocked so players can retry for a better stroke tier!
  return false;
}

// Mutator: the dice blast out of a toxic waste barrel, which stays to their left
let toxicLaunchKey = null;
let toxicLaunchAt = 0;

function renderToxicBarrel() {
  if (currentMode !== "elite") {
    toxicLaunchKey = null;
    return;
  }
  const barrel = document.createElement("div");
  barrel.id = "toxicBarrel";
  barrel.setAttribute("aria-hidden", "true");
  barrel.innerHTML = `<svg viewBox="0 0 48 64">
    <path d="M5 12Q1 34 5 56Q24 66 43 56Q47 34 43 12Z" fill="#f2c500" stroke="#222" stroke-width="2.5"/>
    <path d="M4 22Q24 29 44 22M4 47Q24 54 44 47" fill="none" stroke="#222" stroke-width="3"/>
    <ellipse cx="24" cy="12" rx="19" ry="7" fill="#7CFC00" stroke="#222" stroke-width="2.5"/>
    <path d="M9 14Q9 30 13 30Q17 30 16 17M33 17Q33 25 36 25Q39 25 38 15" fill="#7CFC00" stroke="#1f6f00" stroke-width="1"/>
    <circle class="ooze-bubble" cx="18" cy="10" r="3" fill="#c8ff8a"/>
    <circle class="ooze-bubble" cx="30" cy="11" r="2" fill="#c8ff8a"/>
    <text x="24" y="44" text-anchor="middle" font-size="18" fill="#111">☣</text>
  </svg>`;
  barrel.addEventListener("click", () => unlockAchievement("mode_vat_steve"));
  diceContainer.prepend(barrel);

  if (isCurrentPuzzleLocked()) return;
  const key = String(currentDay);
  if (key !== toxicLaunchKey) {
    toxicLaunchKey = key;
    toxicLaunchAt = Date.now();
  }
  const elapsed = Date.now() - toxicLaunchAt; // a redraw mid-flight picks up where it left off
  if (elapsed > 1600 || !barrel.animate) return;

  barrel.animate(
    [0, -9, 9, -9, 7, 0].map(deg => ({ transform: `rotate(${deg}deg)` })),
    { duration: 450, delay: -elapsed }
  );
  const from = barrel.getBoundingClientRect();
  diceContainer.querySelectorAll(".die").forEach((die, i) => {
    const to = die.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top - (to.top + to.height / 2);
    die.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(0.2) rotate(-360deg)`, opacity: 0 },
      { transform: `translate(${dx * 0.9}px, ${dy - 30}px) scale(0.55) rotate(-270deg)`, opacity: 1, offset: 0.15 },
      { transform: `translate(${dx * 0.4}px, -75px) scale(1.15) rotate(-130deg)`, offset: 0.6 },
      { transform: "translate(0, 0) scale(1) rotate(0deg)", opacity: 1 }
    ], { duration: 650, delay: 350 + i * 120 - elapsed, easing: "ease-out", fill: "backwards" });
  });
}

// Sprint and Countdown show nothing until the run starts
function isAwaitingStart() {
  return (currentMode === "timed" && !timedActive) || (currentMode === "countdown" && !countdownActive);
}

function renderDice() {
  const waiting = isAwaitingStart();
  document.body.classList.toggle("awaiting-start", waiting);
  if (waiting) {
    diceContainer.innerHTML = '<p class="start-hint">Press ▶ Start to roll the dice</p>';
    usedDice = [];
    return;
  }
  renderDiceFaces();
  renderToxicBarrel();
}

function renderDiceFaces() {
  diceContainer.innerHTML = "";
  usedDice = [];
  const locked = isCurrentPuzzleLocked();

  if (locked) {
    diceValues.forEach((val, idx) => {
      const die = document.createElement("div");
      die.className = "die faded";
      die.dataset.index = idx;
      die.innerText = val;
      styleDie(die, val);
      diceContainer.appendChild(die);
    });
    return;
  }

  if ((currentMode === "daily" || currentMode === "elite") && !diceRolledOnce) {
    const dieFaces = [1, 2, 3, 4, 5, 6];
    const flickerMax = 10;
    let flickerCount = 0;

    diceValues.forEach((val, idx) => {
      const die = document.createElement("div");
      die.className = "die";
      die.dataset.index = idx;
      diceContainer.appendChild(die);
      die.addEventListener("click", () => handleDieClick(idx, die));
    });

    const flickerInterval = setInterval(() => {
      flickerCount++;
      const diceDivs = diceContainer.querySelectorAll(".die");
      diceDivs.forEach((die) => {
        if (flickerCount < flickerMax) {
          const randomVal = dieFaces[Math.floor(Math.random() * dieFaces.length)];
          die.innerText = randomVal;
          styleDie(die, randomVal);
        } else {
          die.innerText = diceValues[die.dataset.index];
          styleDie(die, diceValues[die.dataset.index]);
        }
      });

      if (flickerCount >= flickerMax) {
        clearInterval(flickerInterval);
        diceRolledOnce = true;
      }
    }, 85);
  } else {
    diceValues.forEach((val, idx) => {
      const die = document.createElement("div");
      die.className = "die";
      die.dataset.index = idx;
      die.innerText = val;
      styleDie(die, val);
      die.addEventListener("click", () => handleDieClick(idx, die));
      diceContainer.appendChild(die);
    });
  }
}

function updateDiceOrderLockUI() {
  const diceEls = diceContainer.querySelectorAll(".die");
  setTimeout(() => diceContainer.querySelectorAll(".die").forEach((die, i) => { if (golfDieBlocked(i)) die.classList.add("die-order-wait"); }), 0);
  const isOrderLocked = Boolean(activeConstraints && activeConstraints.diceOrderLocked && !isCurrentPuzzleLocked());
  const isParityLocked = Boolean(activeConstraints && activeConstraints.alternateParityDice && !isCurrentPuzzleLocked());
  const hasPrev = usedDice.length > 0;
  const lastParity = hasPrev ? (diceValues[usedDice[usedDice.length - 1]] % 2) : null;

  diceEls.forEach((die, idx) => {
    die.classList.remove("die-order-next", "die-order-wait");
    if (usedDice.includes(idx)) return;
    if (isOrderLocked) {
      if (idx === usedDice.length) {
        die.classList.add("die-order-next");
      } else {
        die.classList.add("die-order-wait");
      }
    } else if (isParityLocked) {
      if (!hasPrev || (diceValues[idx] % 2) !== lastParity) {
        die.classList.add("die-order-next");
      } else {
        die.classList.add("die-order-wait");
      }
    }
  });
}

function styleDie(die, val) {
  // Standard North American thoroughbred racing saddlecloth silk colors (1–19)
  const styles = {
    1:  { bg: "red",     fg: "white" },
    2:  { bg: "white",   fg: "black" },
    3:  { bg: "blue",    fg: "white" },
    4:  { bg: "yellow",  fg: "black" },
    5:  { bg: "green",   fg: "white" },
    6:  { bg: "black",   fg: "yellow" },
    7:  { bg: "#f97316", fg: "#111111" }, // Orange w/ black
    8:  { bg: "#f472b6", fg: "#111111" }, // Pink w/ black
    9:  { bg: "#06b6d4", fg: "#111111" }, // Turquoise w/ black
    10: { bg: "#7c3aed", fg: "#ffffff" }, // Purple w/ white
    11: { bg: "#9ca3af", fg: "#dc2626" }, // Gray w/ red
    12: { bg: "#84cc16", fg: "#111111" }, // Lime w/ black
    13: { bg: "#78350f", fg: "#ffffff" }, // Brown w/ white
    14: { bg: "#7f1d1d", fg: "#facc15" }, // Maroon w/ yellow
    15: { bg: "#c4a484", fg: "#111111" }, // Khaki w/ black
    16: { bg: "#93c5fd", fg: "#dc2626" }, // Copen/Light Blue w/ red
    17: { bg: "#1e3a8a", fg: "#ffffff" }, // Navy w/ white
    18: { bg: "#14532d", fg: "#facc15" }, // Forest Green w/ yellow
    19: { bg: "#1d4ed8", fg: "#dc2626" }, // Royal Blue w/ red
    20: { bg: "#facc15", fg: "#111111" }  // Gold w/ black
  };
  const style = styles[val] || { bg: "#334155", fg: "#f8fafc" };
  die.style.backgroundColor = style.bg;
  die.style.color = style.fg;
  if (val > 6) {
    die.classList.add("silk-die");
  } else {
    die.classList.remove("silk-die");
  }
}

// ==================== SLOT-BASED EXPRESSION RENDERING (!x0uQ) ====================
function isSlotMode() {
  return currentMode === "reverse";
}

function formatPrettyOperator(op) {
  if (op === "*") return "*";
  if (op === "/") return "/";
  if (op === "-") return "-";
  return op;
}

// Keep the whole !x0uQ formula on one line by shrinking it until it fits
function fitSlotExpression() {
  if (!expressionBox.classList.contains("reverse-formula-flow")) return;
  expressionBox.style.fontSize = "";
  let size = parseFloat(getComputedStyle(expressionBox).fontSize) || 16;
  while (expressionBox.scrollWidth > expressionBox.clientWidth + 1 && size > 10) {
    size -= 0.5;
    expressionBox.style.fontSize = `${size}px`;
  }
}
window.addEventListener("resize", () => fitSlotExpression());

let dialsShown = new Set();

// Wrong combination: the vault rattles and flashes red
function shakeVault() {
  expressionBox.classList.remove("vault-denied");
  void expressionBox.offsetWidth;
  expressionBox.classList.add("vault-denied");
}

// Right combination: the wheel spins and the door swings open
// Achievement popups wait for the safe to finish opening
let vaultDoneAt = 0;
function showVaultOpen() {
  vaultDoneAt = Date.now() + 2700;
  document.getElementById("vaultOpen")?.remove();
  const el = document.createElement("div");
  el.id = "vaultOpen";
  el.setAttribute("aria-hidden", "true");
  const spokes = [0, 60, 120, 180, 240, 300]
    .map(a => `<g transform="rotate(${a} 60 60)"><rect x="57" y="14" width="6" height="42" rx="3" fill="#d9dde3"/><circle cx="60" cy="15" r="7" fill="#eef1f4" stroke="#555b66" stroke-width="2"/></g>`)
    .join("");
  el.innerHTML = `<div class="vault-frame">
    <div class="vault-inside"><div class="vault-loot">💰💎💰</div><div class="vault-word">CRACKED!</div></div>
    <div class="vault-door"><svg class="vault-wheel" viewBox="0 0 120 120">${spokes}<circle cx="60" cy="60" r="17" fill="#c0c5cd" stroke="#4a505a" stroke-width="3"/></svg></div>
  </div>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2700);
}

function renderSlotExpressionBox() {
  expressionBox.innerHTML = "";
  expressionBox.classList.add("reverse-formula-flow");
  expressionBox.classList.toggle("vault-open", Boolean(isCurrentPuzzleLocked()));

  let depth = 0;
  reverseTokens.forEach((tok, idx) => {
    if (tok.type === "fixed") {
      const span = document.createElement("span");
      const isParen = tok.val === "(" || tok.val === ")";
      span.className = isParen ? "fixed-token paren-token" : "fixed-token op-token";
      span.innerText = formatPrettyOperator(tok.val);
      if (tok.val === "(") span.classList.add(`depth-${depth++ % 3}`);
      if (tok.val === ")") span.classList.add(`depth-${--depth % 3}`);
      if (tok.val === "!") span.classList.add("fact-token");
      expressionBox.appendChild(span);
    } else {
      const slot = document.createElement("span");
      slot.className = "blank-slot";
      if (idx === activeSlotIdx) slot.classList.add("active-slot");
      if (tok.userVal !== null) {
        slot.classList.add("filled-slot");
        slot.innerText = tok.userVal;
        styleDie(slot, Number(tok.userVal));
        if (!dialsShown.has(idx) && !isCurrentPuzzleLocked()) slot.classList.add("dial-turn");
      } else {
        slot.innerText = "?";
        slot.title = "Click to select this slot, then click a die (1–6)";
      }
      slot.onclick = () => {
        if (isCurrentPuzzleLocked()) return;
        if (tok.userVal !== null) {
          if (typeof tok.dieIdx === "number") {
            usedDice = usedDice.filter(i => i !== tok.dieIdx);
            const dieEl = diceContainer.querySelector(`.die[data-index="${tok.dieIdx}"]`);
            if (dieEl) dieEl.classList.remove("faded");
          }
          tok.userVal = null;
          tok.dieIdx = null;
          activeSlotIdx = idx;
          playSoundFX("back");
          renderSlotExpressionBox();
          evaluateExpression();
          return;
        }
        activeSlotIdx = idx;
        renderSlotExpressionBox();
      };
      expressionBox.appendChild(slot);
    }
  });
  dialsShown = new Set(reverseTokens.map((t, i) => (t.type !== "fixed" && t.userVal !== null ? i : -1)));
  requestAnimationFrame(() => fitSlotExpression());
  setTimeout(fitSlotExpression, 400); // again once the dial has stopped turning
}

function buildStringFromSlotTokens() {
  return reverseTokens.map(t => (t.type === "fixed" ? t.val : (t.userVal !== null ? t.userVal : "?"))).join("");
}

function advanceToNextBlankSlot() {
  for (let i = activeSlotIdx + 1; i < reverseTokens.length; i++) {
    if (reverseTokens[i].type === "blank" && reverseTokens[i].userVal === null) {
      activeSlotIdx = i;
      return;
    }
  }
  for (let i = 0; i < reverseTokens.length; i++) {
    if (reverseTokens[i].type === "blank" && reverseTokens[i].userVal === null) {
      activeSlotIdx = i;
      return;
    }
  }
  for (let i = activeSlotIdx + 1; i < reverseTokens.length; i++) {
    if (reverseTokens[i].type === "blank") {
      activeSlotIdx = i;
      return;
    }
  }
}

function fillActiveSlot(dieIdx) {
  if (activeSlotIdx < 0 || activeSlotIdx >= reverseTokens.length || reverseTokens[activeSlotIdx].type !== "blank") {
    activeSlotIdx = reverseTokens.findIndex(t => t.type === "blank" && t.userVal === null);
  }
  if (activeSlotIdx === -1) return;

  const targetTok = reverseTokens[activeSlotIdx];
  // If overwriting a slot that already held a die, release that previous die first
  if (typeof targetTok.dieIdx === "number") {
    usedDice = usedDice.filter(i => i !== targetTok.dieIdx);
    const prevDieEl = diceContainer.querySelector(`.die[data-index="${targetTok.dieIdx}"]`);
    if (prevDieEl) prevDieEl.classList.remove("faded");
  }

  targetTok.userVal = String(diceValues[dieIdx]);
  targetTok.dieIdx = dieIdx;
  if (!usedDice.includes(dieIdx)) {
    usedDice.push(dieIdx);
  }
  const newDieEl = diceContainer.querySelector(`.die[data-index="${dieIdx}"]`);
  if (newDieEl) newDieEl.classList.add("faded");

  advanceToNextBlankSlot();
  renderSlotExpressionBox();
  evaluateExpression();
}

// ==================== DIE & OPERATOR INPUT HANDLERS ====================
let dieTapRun = { key: "", count: 0 };
function handleDieClick(idx, dieElement) {
  if (isCurrentPuzzleLocked()) return;
  if (isAwaitingStart()) return;

  const tapKey = `${getCurrentPuzzleAchKey()}|${idx}`;
  dieTapRun = { key: tapKey, count: dieTapRun.key === tapKey ? dieTapRun.count + 1 : 1 };
  if (dieTapRun.count === 9) unlockAchievement("new_knights_ni");

  if (currentMode === "reverse") {
    if (usedDice.includes(idx)) {
      // Clicking an already-placed die returns it from its slot back to the hand
      const slotIdx = reverseTokens.findIndex(t => t.type === "blank" && t.dieIdx === idx);
      if (slotIdx !== -1) {
        playSoundFX("back");
        reverseTokens[slotIdx].userVal = null;
        reverseTokens[slotIdx].dieIdx = null;
        usedDice = usedDice.filter(i => i !== idx);
        dieElement.classList.remove("faded");
        activeSlotIdx = slotIdx;
        renderSlotExpressionBox();
        evaluateExpression();
      }
      return;
    }
    playSoundFX("die");
    fillActiveSlot(idx);
    return;
  }

  // Fix #5: Clicking an already-used (faded) die removes its last occurrence from the expression!
  if (usedDice.includes(idx)) {
    if (activeConstraints && activeConstraints.diceOrderLocked) return;
    const digitStr = diceValues[idx].toString();
    const expr = expressionBox.innerText;
    const tokenRe = new RegExp(`(?<!\\d)${digitStr}(?!\\d)`, "g");
    let lastMatch = null;
    let m;
    while ((m = tokenRe.exec(expr)) !== null) {
      lastMatch = m;
    }
    if (lastMatch !== null) {
      playSoundFX("back");
      const updated = (expr.slice(0, lastMatch.index) + expr.slice(lastMatch.index + digitStr.length)).replace(/\s{2,}/g, " ").trim();
      expressionBox.innerText = updated;
      usedDice = usedDice.filter(i => i !== idx);
      dieElement.classList.remove("faded");
      evaluateExpression();
      updateConstraintButtonStates();
      updateDiceOrderLockUI();
    }
    return;
  }

  if (!usedDice.includes(idx)) {
    if (activeConstraints && activeConstraints.diceOrderLocked) {
      const expectedIdx = usedDice.length;
      if (idx !== expectedIdx) {
        return;
      }
    }
    if (activeConstraints && activeConstraints.alternateParityDice && usedDice.length > 0) {
      const lastVal = diceValues[usedDice[usedDice.length - 1]];
      if ((diceValues[idx] % 2) === (lastVal % 2)) {
        return;
      }
    }
    if (golfDieBlocked(idx)) return;
    playSoundFX("die");
    usedDice.push(idx);
    dieElement.classList.add("faded");
    addToExpression(diceValues[idx].toString());
    updateDiceOrderLockUI();
  }
}

function addToExpression(char) {
  if (isCurrentPuzzleLocked()) return;
  if (isAwaitingStart()) return;

  if (isSlotMode()) return;
  if (golfOpBlocked(char)) return;

  if (activeConstraints) {
    if (activeConstraints.blockedOps && activeConstraints.blockedOps.includes(char)) return;
    if (activeConstraints.maxOps && char in activeConstraints.maxOps) {
      const currentCount = expressionBox.innerText.split(char).length - 1;
      if (currentCount >= activeConstraints.maxOps[char]) return;
    }
    const isOpChar = ["+", "-", "*", "/", "^", "!", "(", ")"].includes(char);
    if (isOpChar) {
      const opStats = analyzeExpressionOps(expressionBox.innerText);
      if (typeof activeConstraints.maxTotalOps === "number" && opStats.totalOps >= activeConstraints.maxTotalOps) {
        return;
      }
      if (
        typeof activeConstraints.maxDistinctOps === "number" &&
        !opStats.distinctOps.includes(char) &&
        opStats.distinctOps.length >= activeConstraints.maxDistinctOps
      ) {
        return;
      }
    }
  }

  if ("+-*/^!".includes(char)) {
    syncPuzzleSessionKey();
    if (achSession.opsKey !== achSession.puzzleKey) { achSession.opsKey = achSession.puzzleKey; achSession.opsTapped = new Set(); }
    if (achSession.opsTapped.add(char).size === 6) unlockAchievement("tv_sb_mayonnaise");
  }

  const expr = expressionBox.innerText;
  const lastChar = expr.slice(-1);
  const isDigit = c => /^\d+$/.test(c);

  if (isDigit(char)) {
    if (isDigit(lastChar)) {
      expressionBox.innerText += " " + char;
    } else {
      expressionBox.innerText += char;
    }
  } else {
    playSoundFX("op");
    expressionBox.innerText += char;
  }

  evaluateExpression();
  updateConstraintButtonStates();
  updateDiceOrderLockUI();
}

// ==================== MATH FACTORIALS & SAFE EVALUATOR ====================
function multiFactorial(n, step) {
  if (n < 0 || !Number.isInteger(n) || step < 1) throw "Invalid factorial";
  if (n > 12) throw "Factorial too large";
  if (n === 0 || n === 1) return 1;
  let product = 1;
  for (let i = n; i > 1; i -= step) {
    product *= i;
    if (!Number.isFinite(product)) throw "Factorial overflow";
  }
  return product;
}

function evaluateExpressionSafe(expr) {
  expr = expr.replace(/\s+/g, '');
  const tokenPattern = /(\d+|\^|\+|\-|\*|\/|\(|\)|!+)/g;
  const rawTokens = expr.match(tokenPattern);
  if (!rawTokens) throw "Invalid expression";
  // Allow multi-digit dice values (e.g. 7–20 in Chain mode) when they exist in `diceValues`
  if (rawTokens.some(t => /^\d{2,}$/.test(t) && !diceValues.includes(Number(t)))) {
    throw "Cannot concatenate dice digits";
  }

  // Insert implicit multiplication tokens for e.g. `2(3+4)`, `(2+3)(4+5)`, `3!(2+1)`
  const tokens = [];
  for (let i = 0; i < rawTokens.length; i++) {
    const cur = rawTokens[i];
    tokens.push(cur);
    const next = rawTokens[i + 1];
    if (!next) continue;
    const curEndsValue = /^\d+$/.test(cur) || cur === ')' || /^!+$/.test(cur);
    const nextStartsValue = next === '('; // only brackets multiply implicitly: 3!3 and (2+1)3 are invalid
    if (curEndsValue && nextStartsValue) {
      tokens.push('*');
    }
  }

  let pos = 0;
  function peek() { return tokens[pos]; }
  function expect(t) {
    if (tokens[pos] === t) pos++;
    else throw `Expected ${t} but found ${tokens[pos]}`;
  }

  function parseExpression() {
    let value = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = tokens[pos++];
      let right = parseTerm();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  }

  function parseTerm() {
    let value = parseUnary();
    while (peek() === '*' || peek() === '/') {
      const op = tokens[pos++];
      let right = parseUnary();
      if (op === '*') value *= right;
      else {
        if (right === 0) throw "Division by zero";
        value /= right;
        if (Math.abs(value - Math.round(value)) > 1e-9) window.sawFraction = true;
      }
    }
    return value;
  }

  function parseUnary() {
    if (peek() === '+') {
      pos++;
      return parseUnary();
    }
    if (peek() === '-') {
      pos++;
      return -parseUnary();
    }
    return parsePower();
  }

  function parsePower() {
    let base = parsePostfix();
    if (peek() === '^') {
      pos++;
      // Right-associative exponentiation: 2^3^2 === 2^(3^2) === 512
      const exponent = parseUnary();
      // Short-circuit mathematical identities even if a huge exponent overflows to Infinity!
      if (base === 1) return 1;
      if (base === 0 && exponent > 0) return 0;
      if (exponent === 0) return 1;
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parsePostfix() {
    let value = parsePrimary();
    while (peek() && /^!+$/.test(peek())) {
      const factToken = tokens[pos++];
      const n = value;
      if (!Number.isInteger(n) || n < 0) throw "Invalid factorial argument";
      value = multiFactorial(n, factToken.length);
    }
    return value;
  }

  function parsePrimary() {
    const current = peek();
    if (!current) throw "Unexpected end of expression";
    if (current === '(') {
      pos++;
      const val = parseExpression();
      expect(')');
      return val;
    }
    if (/^\d+$/.test(current)) {
      pos++;
      return Number(current);
    }
    throw `Unexpected token: ${current}`;
  }

  const result = parseExpression();
  if (pos !== tokens.length) throw "Unexpected input after expression end";
  return result;
}

function evaluateExpression() {
  const boardFull = usedDice.length > 0 && usedDice.length === requiredDiceCount;
  if (!boardFull) window.boardFullAt = 0;
  else if (!window.boardFullAt) window.boardFullAt = Date.now();
  const expr = isSlotMode() ? buildStringFromSlotTokens() : expressionBox.innerText.trim();
  const juiceBar = document.getElementById("juiceMeter");

  if (currentMode === "golf") {
    const strokes = calculateGolfStrokes(expr);
    const pace = strokes > 0 ? ` (${getGolfScoreTier(strokes, golfHolePar).label} pace)` : "";
    document.getElementById("golfStrokeBadge").innerText = `Current: ${strokes} strokes${pace}`;
    renderGolfTierStrip("golfTierStrip", golfHolePar, strokes);
  } else if (currentMode === "dailygolf") {
    const strokes = calculateGolfStrokes(expr);
    const pace = strokes > 0 ? ` (${getGolfScoreTier(strokes, dailyGolfPar).label} pace)` : "";
    document.getElementById("dailyGolfStrokeBadge").innerText = `Current: ${strokes} strokes${pace}`;
    renderGolfTierStrip("dailyGolfTierStrip", dailyGolfPar, strokes);
  }

  if (expr.length === 0 || expr.includes("?")) {
    evaluationBox.innerText = "?";
    return;
  }

  try {
    const result = evaluateExpressionSafe(expr);
    evaluationBox.innerText = Number.isFinite(result)
      ? (Number.isInteger(result) ? result : Number(result.toFixed(4)))
      : "?";

    if (!isNaN(result) && typeof target === "number") {
      const score = Math.abs(Number(result) - target);
      const proximity = 1 - (score / Math.max(Math.abs(target), 1));
      const fill = Math.round(100 * Math.max(0, proximity));
      juiceBar.style.width = fill + "%";
      lastValidJuiceFill = fill;

      if (currentMode === "daily") {
        juiceLevels[currentDay] = fill;
        localStorage.setItem("qu0xMain_QjuiceLevels", JSON.stringify(juiceLevels));
      }
    } else {
      juiceBar.style.width = lastValidJuiceFill + "%";
    }
  } catch (e) {
    evaluationBox.innerText = "?";
    juiceBar.style.width = lastValidJuiceFill + "%";
  }
}

// ==================== BUTTON GRID & KEYBOARD SUPPORT ====================
function handleBackspace() {
  if (isCurrentPuzzleLocked()) return;
  if (typeof recordAchEditAction === "function") recordAchEditAction(false);
  playSoundFX("back");

  if (isSlotMode()) {
    let targetIdx = -1;
    if (activeSlotIdx >= 0 && reverseTokens[activeSlotIdx]?.type === "blank" && reverseTokens[activeSlotIdx].userVal !== null) {
      targetIdx = activeSlotIdx;
    } else {
      for (let i = reverseTokens.length - 1; i >= 0; i--) {
        if (reverseTokens[i].type === "blank" && reverseTokens[i].userVal !== null) {
          targetIdx = i;
          activeSlotIdx = i;
          break;
        }
      }
    }
    if (targetIdx !== -1) {
      const tok = reverseTokens[targetIdx];
      if (typeof tok.dieIdx === "number") {
        usedDice = usedDice.filter(i => i !== tok.dieIdx);
        const dieEl = diceContainer.querySelector(`.die[data-index="${tok.dieIdx}"]`);
        if (dieEl) dieEl.classList.remove("faded");
      }
      tok.userVal = null;
      tok.dieIdx = null;
    }
    renderSlotExpressionBox();
    evaluateExpression();
    return;
  }

  let expr = expressionBox.innerText.trimEnd();
  if (expr.length === 0) return;
  const trailingNumMatch = expr.match(/(\d+)$/);
  if (trailingNumMatch) {
    refUnlockKind("putback");
    const numStr = trailingNumMatch[1];
    const idx = usedDice.findLast(i => diceValues[i].toString() === numStr);
    if (idx !== undefined) {
      usedDice = usedDice.filter(i => i !== idx);
      const dieEl = document.querySelector(`.die[data-index="${idx}"]`);
      if (dieEl) dieEl.classList.remove("faded");
    }
    expressionBox.innerText = expr.slice(0, -numStr.length).trimEnd();
  } else {
    expressionBox.innerText = expr.slice(0, -1).trimEnd();
  }
  evaluateExpression();
  updateConstraintButtonStates();
  updateDiceOrderLockUI();
}

function handleClear() {
  if (isCurrentPuzzleLocked()) return;
  if (diceValues.length && usedDice.length === diceValues.length) unlockAchievement("new_dont_feel_good");
  if (typeof recordAchEditAction === "function") recordAchEditAction(true);
  if (currentMode === "countdown" && countdownActive && getCountdownRemainingMs() < 5000) window.selfDestructKey = diceValues.join() + ":" + target;
  if (!isSlotMode() && usedDice.length === requiredDiceCount && Number(evaluationBox.innerText) === target) {
    achSession.clearedCorrectKey = achSession.puzzleKey;
  }
  playSoundFX("back");

  if (isSlotMode()) {
    reverseTokens.forEach(t => {
      if (t.type === "blank") {
        t.userVal = null;
        t.dieIdx = null;
      }
    });
    usedDice = [];
    renderDice();
    activeSlotIdx = reverseTokens.findIndex(t => t.type === "blank");
    renderSlotExpressionBox();
    evaluateExpression();
    return;
  }

  expressionBox.innerText = "";
  usedDice = [];
  renderDice();
  document.getElementById("juiceMeter").style.width = "0%";
  lastValidJuiceFill = 0;
  evaluateExpression();
  updateConstraintButtonStates();
  updateDiceOrderLockUI();
}

function buildButtons() {
  const ops = ["+", "-", "*", "/", "^", "!", "(", ")", "Back", "Clear"];
  buttonGrid.innerHTML = "";
  // Blocked keys are disabled, so they never fire a click; check where the tap landed instead
  buttonGrid.onpointerdown = e => {
    const hit = [...buttonGrid.querySelectorAll("button.op-blocked")].some(b => {
      const r = b.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
    if (hit) unlockAchievement("new_blocked_by_james");
  };

  ops.forEach(op => {
    const btn = document.createElement("button");
    btn.dataset.op = op;
    btn.innerText = op;
    btn.onclick = () => {
      if (isCurrentPuzzleLocked()) return;
      if (op === "Back") handleBackspace();
      else if (op === "Clear") handleClear();
      else addToExpression(op);
    };
    buttonGrid.appendChild(btn);
  });

  const submitBtn = document.createElement("button");
  submitBtn.id = "submitBtn";
  submitBtn.classList.add("submit", "grid-span-2");
  submitBtn.innerText = "Submit";
  submitBtn.onclick = submit;
  buttonGrid.appendChild(submitBtn);

  updateConstraintButtonStates();
}

document.addEventListener("keydown", (e) => {
  if (!document.getElementById("statsModal").classList.contains("hidden")) {
    if (e.key === "Escape") toggleStatsModal(false);
    return;
  }
  if (e.target.tagName === "SELECT" || e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

  if (["daily", "reverse", "elite", "dailygolf"].includes(currentMode)) {
    if (e.key === "[" || (e.altKey && e.key === "ArrowLeft")) {
      e.preventDefault();
      document.getElementById("prevDay").click();
      return;
    }
    if (e.key === "]" || (e.altKey && e.key === "ArrowRight")) {
      e.preventDefault();
      document.getElementById("nextDay").click();
      return;
    }
  }

  if (isCurrentPuzzleLocked()) return;

  if (/^[1-9]$/.test(e.key)) {
    const digit = Number(e.key);
    let availableIdx = -1;
    if (activeConstraints && activeConstraints.diceOrderLocked) {
      const nextIdx = usedDice.length;
      if (nextIdx < diceValues.length && diceValues[nextIdx] === digit) {
        availableIdx = nextIdx;
      }
    } else if (activeConstraints && activeConstraints.alternateParityDice && usedDice.length > 0) {
      const lastVal = diceValues[usedDice[usedDice.length - 1]];
      availableIdx = diceValues.findIndex(
        (val, idx) => val === digit && !usedDice.includes(idx) && (val % 2) !== (lastVal % 2)
      );
    } else {
      availableIdx = diceValues.findIndex((val, idx) => val === digit && !usedDice.includes(idx));
    }
    if (availableIdx !== -1) {
      const dieEl = document.querySelector(`.die[data-index="${availableIdx}"]`);
      if (dieEl) handleDieClick(availableIdx, dieEl);
    }
  } else if (["+", "-", "*", "/", "^", "!", "(", ")"].includes(e.key)) {
    e.preventDefault();
    addToExpression(e.key);
  } else if (e.key === "Backspace") {
    e.preventDefault();
    handleBackspace();
  } else if (e.key === "Escape") {
    e.preventDefault();
    handleClear();
  } else if (e.key === "Enter") {
    e.preventDefault();
    submit();
  }
});

function updateConstraintButtonStates() {
  const locked = isCurrentPuzzleLocked();
  const expr = isSlotMode() ? buildStringFromSlotTokens() : expressionBox.innerText;

  buttonGrid.querySelectorAll("button").forEach(btn => {
    const op = btn.dataset.op;
    if (!op) {
      btn.disabled = locked;
      return;
    }

    btn.classList.remove("op-blocked", "op-required");
    const oldBadge = btn.querySelector(".op-badge");
    if (oldBadge) oldBadge.remove();
    const oldGolf = btn.querySelector(".golf-cost-tag");
    if (oldGolf) oldGolf.remove();

    if (locked) {
      btn.disabled = true;
      return;
    }

    if (currentMode === "reverse") {
      btn.disabled = !["Back", "Clear"].includes(op);
      return;
    }


    btn.disabled = false;

    if ((currentMode === "golf" || currentMode === "dailygolf") && op !== "Back" && op !== "Clear") {
      const cost = getOpStrokeCost(op);
      const tag = document.createElement("span");
      tag.className = "golf-cost-tag";
      tag.innerText = `+${cost}`;
      btn.appendChild(tag);
    }

    if (activeConstraints) {
      const isOpBtn = ["+", "-", "*", "/", "^", "!", "(", ")"].includes(op);
      const opStats = isOpBtn ? analyzeExpressionOps(expr) : null;

      if (activeConstraints.blockedOps && activeConstraints.blockedOps.includes(op)) {
        btn.disabled = true;
        btn.classList.add("op-blocked");
        return;
      }
      if (activeConstraints.requiredOps) {
        const isReq = activeConstraints.requiredOps.includes(op) || (op === ")" && activeConstraints.requiredOps.includes("("));
        if (isReq && !expr.includes(op)) {
          btn.classList.add("op-required");
        }
      }
      if (activeConstraints.maxOps && op in activeConstraints.maxOps) {
        const limit = activeConstraints.maxOps[op];
        const used = expr.split(op).length - 1;
        const remaining = Math.max(0, limit - used);
        const badge = document.createElement("span");
        badge.className = "op-badge";
        badge.innerText = remaining;
        btn.appendChild(badge);
        if (remaining === 0) btn.disabled = true;
      }
      if (isOpBtn && typeof activeConstraints.maxTotalOps === "number") {
        const remTotal = Math.max(0, activeConstraints.maxTotalOps - opStats.totalOps);
        if (remTotal === 0) {
          btn.disabled = true;
        }
      }
      if (isOpBtn && typeof activeConstraints.maxDistinctOps === "number") {
        if (!opStats.distinctOps.includes(op) && opStats.distinctOps.length >= activeConstraints.maxDistinctOps) {
          btn.disabled = true;
        }
      }
      if (isOpBtn && activeConstraints.mustRepeatOp && !opStats.hasRepeatedOp && (opStats.counts[op] || 0) === 1) {
        btn.classList.add("op-required");
      }
    }
    if (golfOpBlocked(op)) btn.disabled = true;
  });
  updateDiceOrderLockUI();
  document.body.dataset.mode = currentMode;
  paintGolfCourse();
}

// ==================== SUBMIT LOGIC (ALL 7 MODES) ====================
// ==================== GOLF: RULE HINTS, COURSE LOOKS, COURSE GRID, SCORECARD ====================
function activeRuleCourse() {
  return currentMode === "golf" && !isCurrentPuzzleLocked() ? golfCourses[activeGolfCourseIdx] : null;
}
// True when using this die next would make the course rule impossible
function golfDieBlocked(idx) {
  const c = activeRuleCourse();
  if (!c || usedDice.includes(idx)) return false;
  const v = diceValues[idx];
  const free = diceValues.filter((_, i) => !usedDice.includes(i));
  if (c.descDice) return v < Math.max(...free);
  if (c.matchEnds) {
    if (!usedDice.length) return diceValues.filter(d => d === v).length < 2;
    const first = diceValues[usedDice[0]];
    if (usedDice.length === requiredDiceCount - 1) return v !== first;
    return v === first && free.filter(d => d === first).length === 1;
  }
  return false;
}
function golfOpBlocked(op) {
  const c = activeRuleCourse();
  if (!c || !c.rhymeOps || !"+-*/^".includes(op) || op.length !== 1) return false;
  const ops = expressionBox.innerText.match(/[+*/^-]/g) || [];
  if (ops.length >= 4) return true;
  return ops.length % 2 === 1 && op !== ops[ops.length - 1];
}

// Each course's colors: [top, bottom]; a third value of 1 means a dark course with light text
const GOLF_COLORS = {
  windmill: ["#bfe6ff", "#c9f2b0"], zen: ["#d8efc0", "#7fb069"], meadows: ["#b7eb8f", "#3fa34d"], casino: ["#7a0c1e", "#0b4d2c", 1],
  links: ["#cfe8f5", "#e8d9ac"], highlands: ["#d9c6ea", "#7d9471"], canyon: ["#f4a261", "#b23a1e"], volcano: ["#2b0a05", "#c2410c", 1],
  skyline: ["#1e2a47", "#4b5d85", 1], groundhog: ["#dfe9f3", "#a98b6b"], atoll: ["#a5eef0", "#f5dfa0"], oasis: ["#ffd89b", "#2ec4b6"],
  glacier: ["#eaf8ff", "#8ecae6"], graveyard: ["#0a0a0c", "#4b4b52", 1], savanna: ["#ffd166", "#c9772f"], dunes: ["#f7e1a8", "#d49a4a"],
  eightmile: ["#141414", "#565656", 1], tundra: ["#f4fbff", "#b4c9d9"], cosmos: ["#0b0c2a", "#3b2a78", 1], bayou: ["#1f3b25", "#5b6b2f", 1],
  harbor: ["#16324f", "#5f6f7e", 1], nebula: ["#1a0536", "#8e2a8b", 1], avalanche: ["#ffffff", "#a9cbee"], citadel: ["#111018", "#3d3552", 1],
  redwood: ["#2f4f2f", "#7a3e22", 1], alchemist: ["#2a0f4a", "#1f7a5c", 1], skeleton: ["#06222b", "#35524a", 1], fjord: ["#d62f3f", "#1f4fb5", 1],
  moonshot: ["#05060f", "#2c3350", 1], championship: ["#ffe89a", "#c9981f"]
};
function golfCourseEmoji(c) { return c.name.split(" ")[0]; }
function golfCourseColors(c) { return GOLF_COLORS[c.id] || ["#d8f3c8", "#6fbf73"]; }
// Pixel-art scenery for each course: [picture, sky colour above it, ground colour below it].
let GOLF_SCENES = {}; // filled in by scenes.js
// The same kind of picture for Campaign (one per world) and the other arcade games.
let MODE_SCENES = {};
function golfScene(c) { return GOLF_SCENES[c.id] || GOLF_SCENES.meadows || ["", "transparent", ""]; }
function repaintScene() { paintedCourseKey = null; paintGolfCourse(); }
function golfCourseBackground(c) { return `url("${golfScene(c)[0]}")`; }
let paintedCourseKey = "";
function currentSceneKey() {
  if (currentMode === "golf") return golfCourses[activeGolfCourseIdx].id;
  if (currentMode === "campaign") return "campaign" + Math.floor(currentCampaignIdx / LEVELS_PER_WORLD);
  return MODE_SCENES[currentMode] ? currentMode : "";
}
function paintGolfCourse() {
  const c = currentMode === "golf" ? golfCourses[activeGolfCourseIdx] : null;
  const btn = document.getElementById("golfPickerBtn");
  if (btn && c) btn.textContent = `${c.name} ▾`;
  const share = document.getElementById("golfShareBtn");
  if (share) share.classList.toggle("hidden", !(c && golfStats.lastRounds && golfStats.lastRounds[c.id]));
  const key = currentSceneKey();
  if (key === paintedCourseKey) return;
  paintedCourseKey = key;
  const scene = c ? golfScene(c) : MODE_SCENES[key];
  const dark = Boolean(c && golfCourseColors(c)[2]);
  document.getElementById("golfPanel")?.classList.toggle("golf-dark", dark);
  document.body.classList.toggle("golf-dark-page", dark);
  document.body.classList.toggle("golf-scene", Boolean(scene));
  document.body.style.setProperty("--scene", scene ? `url("${scene[0]}")` : "none");
  document.body.style.setProperty("--sky", scene ? scene[1] : "transparent");
  document.documentElement.style.backgroundColor = scene ? scene[2] : "";
}

// ===== Countdown: the clock tower reaches 10:04 as time runs out, then lightning strikes =====
const TOWER_STRIKE_SECONDS = 10 * 3600 + 4 * 60;
let towerShownMs = 60000; // time left that the tower clock is showing
function drawTowerClock(remainingMs) {
  towerShownMs = remainingMs;
  const t = TOWER_STRIKE_SECONDS - remainingMs / 1000;
  const turn = (id, deg) => document.getElementById(id)?.setAttribute("transform", `rotate(${deg.toFixed(1)} 80 52)`);
  turn("towerHour", ((t / 3600) % 12) * 30);
  turn("towerMinute", ((t / 60) % 60) * 6);
  turn("towerSecond", (t % 60) * 6);
}
function clearLightning() {
  document.getElementById("lightningStrike")?.remove();
  document.getElementById("towerClock")?.classList.remove("struck");
}
function playThunder() {
  if (!soundEnabled) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const rate = audioCtx.sampleRate, buf = audioCtx.createBuffer(1, rate * 1.6, rate), data = buf.getChannelData(0);
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      const at = i / rate, noise = Math.random() * 2 - 1;
      low += (noise - low) * 0.03;
      data[i] = noise * Math.exp(-at * 18) * 0.5 + low * 3 * Math.exp(-at * 2.4);
    }
    const src = audioCtx.createBufferSource(), gain = audioCtx.createGain();
    src.buffer = buf; gain.gain.value = 0.5;
    src.connect(gain); gain.connect(audioCtx.destination); src.start();
  } catch (e) { /* no sound is fine */ }
}
function strikeClockTower() {
  clearLightning();
  const tower = document.getElementById("towerClock");
  if (!tower) return;
  tower.scrollIntoView({ block: "nearest" });
  const r = tower.getBoundingClientRect();
  const x = r.left + r.width / 2, y = Math.max(20, r.top + r.height * 0.08), w = window.innerWidth, h = window.innerHeight;
  let d = `M ${x + 90} -10`;
  [[40, 0.18], [72, 0.34], [14, 0.52], [44, 0.66], [-12, 0.83]].forEach(([dx, f]) => { d += ` L ${x + dx} ${y * f}`; });
  d += ` L ${x} ${y}`;
  const bolt = document.createElement("div");
  bolt.id = "lightningStrike";
  bolt.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <path d="${d}" stroke="#7fd4ff" stroke-width="14" opacity="0.55"/><path d="${d}" stroke="#fff6a0" stroke-width="6"/><path d="${d}" stroke="#ffffff" stroke-width="2"/>
    <circle cx="${x}" cy="${y}" r="16" fill="#fff6a0" opacity="0.85"/></svg>`;
  document.body.appendChild(bolt);
  tower.classList.add("struck");
  playThunder();
  setTimeout(() => bolt.remove(), 1500);
}

function openGolfPicker() {
  const select = document.getElementById("golfCourseSelect");
  const overlay = document.createElement("div");
  overlay.className = "golf-picker";
  overlay.innerHTML = `<div class="golf-picker-box" role="dialog" aria-label="Choose a course">
    <div class="golf-picker-head"><strong>⛳ Choose a course</strong><button type="button" class="golf-picker-close" aria-label="Close">✕</button></div>
    <div class="golf-picker-grid"></div></div>`;
  const close = () => overlay.remove();
  overlay.onclick = e => { if (e.target === overlay) close(); };
  overlay.querySelector(".golf-picker-close").onclick = close;
  const grid = overlay.querySelector(".golf-picker-grid");
  golfCourses.forEach((c, idx) => {
    const best = golfStats.courseBests[c.id];
    const strokes = savedGolfRounds.courses[c.id]?.strokes || [];
    const played = strokes.filter(v => v !== null).length;
    let status = "Not played", mark = "";
    if (best !== undefined) {
      const rel = best - getCourseTotalPar(idx);
      status = `Best: ${rel === 0 ? "E" : rel > 0 ? "+" + rel : rel}`;
      mark = rel <= 0 ? "🏆" : "✅";
    }
    if (played > 0 && played < 18) status += ` • 💾 ${played}/18`;
    const card = document.createElement("button");
    card.type = "button";
    card.className = "golf-card" + (idx === activeGolfCourseIdx ? " current" : "");
    card.style.backgroundImage = golfCourseBackground(c);
    if (golfCourseColors(c)[2]) card.classList.add("golf-dark");
    card.innerHTML = `<span class="golf-card-mark">${mark}</span><span class="golf-card-emoji">${golfCourseEmoji(c)}</span>
      <span class="golf-card-name">${c.name.replace(/^\S+ /, "")}</span><span class="golf-card-rule">${c.ruleTag}</span><span class="golf-card-status">${status}</span>`;
    card.onclick = () => { close(); select.value = String(idx); select.dispatchEvent(new Event("change")); };
    grid.appendChild(card);
  });
  document.body.appendChild(overlay);
  grid.querySelector(".current")?.scrollIntoView({ block: "center" });
}

function golfScorecardText(course, round) {
  const marks = round.strokes.map((v, i) => {
    const d = v - round.pars[i];
    return d <= -3 ? "🦢" : d === -2 ? "🦅" : d === -1 ? "🐦" : d === 0 ? "⛳" : "🟥";
  });
  const total = round.strokes.reduce((a, b) => a + b, 0);
  const rel = total - round.pars.reduce((a, b) => a + b, 0);
  return `Qu0x! Golf — ${course.name}\n${rel === 0 ? "E" : rel > 0 ? "+" + rel : rel} (${total} strokes)\n` +
    `Front: ${marks.slice(0, 9).join("")}\nBack:  ${marks.slice(9).join("")}\n🦢 Albatross 🦅 Eagle 🐦 Birdie ⛳ Par 🟥 Over`;
}
function shareGolfScorecard() {
  const course = golfCourses[activeGolfCourseIdx];
  const round = golfStats.lastRounds?.[course.id];
  if (!round) return;
  const text = golfScorecardText(course, round);
  if (navigator.share) { navigator.share({ text }).catch(() => {}); return; }
  navigator.clipboard.writeText(text).then(() => showNotice("Scorecard copied!"), () => window.prompt("Copy your scorecard:", text));
}
function golfShotProblem(course, expr, played) {
  if (course.matchEnds && played[0] !== played[played.length - 1]) return "Your first and last dice must match!";
  if (course.descDice && played.some((d, i) => i > 0 && d > played[i - 1])) return "Use your dice from highest to lowest!";
  if (course.rhymeOps) {
    const ops = expr.match(/[+*/^-]/g) || [];
    if (ops.length !== 4 || ops[0] !== ops[1] || ops[2] !== ops[3]) return "Rhyme Scheme: 4 operators, 1st = 2nd and 3rd = 4th!";
  }
  return null;
}

function submit() {
  if (isCurrentPuzzleLocked()) return;

  const result = evaluationBox.innerText;
  if (result === "?") {
    if (!isSlotMode() && expressionBox && expressionBox.innerText.trim().length > 0) {
      try {
        const testVal = evaluateExpressionSafe(expressionBox.innerText.trim());
        if (!Number.isFinite(testVal)) recordExpressionErrorAchievements(expressionBox.innerText, "Infinity overflow");
      } catch (err) {
        const typed = expressionBox.innerText.trim();
        if (/[+\-*\/^(]$/.test(typed) || typed.split("(").length !== typed.split(")").length) {
          unlockAchievement("tv_comm_ringworm");
        }
        recordExpressionErrorAchievements(expressionBox.innerText, err);
      }
    }
    showNotice(isSlotMode() ? "Fill in every 🎲 slot with a die value (1–6)!" : "Invalid expression! Check parentheses and operators.");
    return;
  }
  if (!Number.isInteger(Number(result))) {
    const decimalExpr = isSlotMode() ? buildStringFromSlotTokens() : expressionBox.innerText.replace(/\s+/g, "");
    unlockAchievement("blunder_decimal_miss");
    if ((decimalExpr.match(/\//g) || []).length >= 2) unlockAchievement("tv_st_illogical");
    showNotice("Submission must evaluate to a whole integer.");
    return;
  }

  if (!isSlotMode() && usedDice.length !== requiredDiceCount) {
    unlockAchievement("mov_jp_magic_word");
    showNotice(`You must use all ${requiredDiceCount} dice.`);
    return;
  }


  if (currentMode === "golf") {
    const problem = golfShotProblem(golfCourses[activeGolfCourseIdx], expressionBox.innerText, usedDice.map(i => diceValues[i]));
    if (problem) { showNotice(`Rule Violation: ${problem}`); return; }
  }
  if (activeConstraints) {
    const rawExpr = expressionBox.innerText;
    if (activeConstraints.blockedOps) {
      for (const blk of activeConstraints.blockedOps) {
        if (rawExpr.includes(blk)) {
          showNotice(`Rule Violation: '${blk}' is blocked on this course/level!`);
          return;
        }
      }
    }
    if (activeConstraints.maxOps) {
      for (const [op, limit] of Object.entries(activeConstraints.maxOps)) {
        const used = rawExpr.split(op).length - 1;
        if (used > limit) {
          showNotice(`Rule Violation: You may use '${op}' at most ${limit} time(s)!`);
          return;
        }
      }
    }
    if (activeConstraints.diceOrderLocked) {
      const exprDigits = (rawExpr.match(/\d+/g) || []).join(",");
      const expectedDigits = diceValues.join(",");
      if (exprDigits !== expectedDigits) {
        showNotice(`Rule Violation: Left-to-Right Dice Order Lock — use the dice in order (${diceValues.join(" → ")})!`);
        return;
      }
    }
    if (activeConstraints.requiredOps) {
      for (const req of activeConstraints.requiredOps) {
        if (!rawExpr.includes(req)) {
          const reqLabel = req === "(" ? "parentheses ( )" : `'${req}'`;
          showNotice(`Rule Violation: Your expression must include ${reqLabel}!`);
          return;
        }
        if (req === "(" && !hasMeaningfulParentheses(rawExpr)) {
          showNotice("Rule Violation: No fake parentheses! Your ( ) must actually change the order of operations (e.g. (2 + 3) * 4).");
          return;
        }
      }
    }
    if (activeConstraints.requireNestedParens && !hasNestedParentheses(rawExpr)) {
      showNotice("Rule Violation: This level requires nested parentheses ((...))!");
      return;
    }
    if (activeConstraints.alternateParityDice) {
      const playedDigits = usedDice.map(i => diceValues[i]);
      if (!isValidAlternatingParitySequence(playedDigits)) {
        showNotice("Rule Violation: Polarity Shift requires alternating Even and Odd dice!");
        return;
      }
    }
    if (
      typeof activeConstraints.maxDistinctOps === "number" ||
      activeConstraints.mustRepeatOp ||
      typeof activeConstraints.maxTotalOps === "number"
    ) {
      const opStats = analyzeExpressionOps(rawExpr);
      if (typeof activeConstraints.maxDistinctOps === "number" && opStats.distinctOps.length > activeConstraints.maxDistinctOps) {
        showNotice(`Rule Violation: Two-Club Challenge — use at most ${activeConstraints.maxDistinctOps} distinct operator types!`);
        return;
      }
      if (activeConstraints.mustRepeatOp && !opStats.hasRepeatedOp) {
        showNotice("Rule Violation: Double-Tap — you must repeat at least one operator 2+ times!");
        return;
      }
      if (typeof activeConstraints.maxTotalOps === "number" && opStats.totalOps > activeConstraints.maxTotalOps) {
        showNotice(`Rule Violation: You may use at most ${activeConstraints.maxTotalOps} total operator tokens!`);
        return;
      }
    }
  }

  const score = Math.abs(Number(result) - target);

  if (currentMode === "daily") {
    if (!(currentDay in bestScores) || score < bestScores[currentDay]) {
      bestScores[currentDay] = score;
      localStorage.setItem("qu0xMain_bestScores", JSON.stringify(bestScores));
    }
    if (score === 0) {
      lockedDays[currentDay] = { score, expression: expressionBox.innerText };
      localStorage.setItem("qu0xMain_lockedDays", JSON.stringify(lockedDays));
      checkProgressAchievements(true);
      animateQu0x(currentDay);
      document.getElementById("shareBtn").classList.remove("hidden");
      populateDropdown();
    } else {
      recordWrongSubmission(score, Number(result), expressionBox.innerText);
    }
    renderGame(currentDay);
    return;
  }

  if (currentMode === "reverse") {
    const emptySlots = reverseTokens.filter(t => t.type === "blank" && t.userVal === null).length;
    if (emptySlots > 0) {
      showNotice(`Place all 5 rolled dice into the blank slots first (${emptySlots} remaining)!`);
      return;
    }
    if (score !== 0) {
      recordWrongSubmission(score, Number(result), buildStringFromSlotTokens());
      showNotice(`Not quite! That evaluates to ${result}, target is ${target}.`);
      shakeVault();
      return;
    }
    const solvedStr = buildStringFromSlotTokens();
    lockedReverseDays[currentDay] = { score: 0, expression: solvedStr, tokens: reverseTokens };
    localStorage.setItem("qu0xLockedReverseDays", JSON.stringify(lockedReverseDays));
    checkProgressAchievements(true);
    animateQu0x(currentDay + 4444);
    document.getElementById("shareBtn").classList.remove("hidden");
    populateDropdown();
    renderGame(currentDay);
    return;
  }

  if (currentMode === "elite") {
    if (!(currentDay in bestEliteScores) || score < bestEliteScores[currentDay]) {
      bestEliteScores[currentDay] = score;
      localStorage.setItem("qu0xBestEliteScores", JSON.stringify(bestEliteScores));
    }
    if (score === 0) {
      lockedEliteDays[currentDay] = { score, expression: expressionBox.innerText };
      localStorage.setItem("qu0xLockedEliteDays", JSON.stringify(lockedEliteDays));
      checkProgressAchievements(true);
      animateQu0x(currentDay + 9999);
      document.getElementById("shareBtn").classList.remove("hidden");
      populateDropdown();
    } else {
      recordWrongSubmission(score, Number(result), expressionBox.innerText);
    }
    renderGame(currentDay);
    return;
  }

  if (currentMode === "weekly100") {
    const val = Number(evaluationBox.innerText);
    if (!Number.isFinite(val) || !Number.isInteger(val) || val < 1 || val > 100) {
      showNotice(`Result (${evaluationBox.innerText}) must be a whole number from 1 to 100!`);
      return;
    }
    const solvedMap = getWeekly100SolvedMap(currentWeekIdx);
    if (solvedMap[val]) {
      showNotice(`${val} is already solved with: ${solvedMap[val]}`);
      return;
    }
    const expr = expressionBox.innerText.trim();
    solvedMap[val] = expr;
    weekly100Data[currentWeekIdx] = solvedMap;
    localStorage.setItem("qu0xWeekly100Data", JSON.stringify(weekly100Data));
    lastWeekly100SolvedNum = val;

    const totalDone = Object.keys(solvedMap).length;
    achSession.weekly100SessionSolves++;
    if (achSession.weekly100SessionSolves >= 10) unlockAchievement("mode_w100_50");
    if (achSession.weekly100SessionSolves >= 25) unlockAchievement("mode_w100_100");
    // Monk sequential Weekly 100 order tracker (1, 2, 3... strictly ascending)
    const seqKey = `w100_seq_${currentWeekIdx}`;
    const prevSeq = getAchCounter(seqKey);
    const totalDoneBefore = totalDone - 1;
    let nextSeq = -1;
    if (val === 1 && totalDoneBefore === 0) {
      nextSeq = 1;
    } else if (prevSeq > 0 && val === prevSeq + 1 && totalDoneBefore === prevSeq) {
      nextSeq = val;
    }
    setAchCounter(seqKey, nextSeq);
    if (nextSeq >= 10) unlockAchievement("monk_heres_what_happened");
    if (nextSeq >= 25) unlockAchievement("monk_gift_and_curse");
    if (nextSeq >= 100) unlockAchievement("monk_wipe_wipe_wipe");
    checkProgressAchievements(true);
    if (totalDone >= 100) {
      triggerElectricStormCelebration();
    } else if (totalDone % 10 === 0) {
      triggerElectricMilestone(totalDone);
    } else {
      playSoundFX("win_daily");
    }
    expressionBox.innerText = "";
    usedDice = [];
    renderDice();
    evaluateExpression();
    renderWeekly100UI();
    return;
  }

  if (currentMode === "dailygolf") {
    if (score !== 0) {
      recordWrongSubmission(Math.abs(score), Number(evaluationBox.innerText), expressionBox.innerText); showNotice(`Off target by ${score}. Aim for ${target} in as few strokes as possible!`);
      return;
    }
    const solvedExpr = expressionBox.innerText;
    const strokes = calculateGolfStrokes(solvedExpr);
    const diff = strokes - dailyGolfPar;
    const beatPar = strokes <= dailyGolfPar;
    const prev = lockedDailyGolfDays[currentDay];
    const isNewBest = !prev || strokes < prev.strokes;
    if (prev && strokes < prev.strokes) unlockAchievement("mcu_on_your_left");
    if (isNewBest) {
      lockedDailyGolfDays[currentDay] = {
        score: beatPar ? 0 : "over_par",
        expression: solvedExpr,
        strokes,
        par: dailyGolfPar,
        diff
      };
      localStorage.setItem("qu0xLockedDailyGolfDays", JSON.stringify(lockedDailyGolfDays));
    } else if (beatPar && prev.score !== 0) {
      prev.score = 0;
      localStorage.setItem("qu0xLockedDailyGolfDays", JSON.stringify(lockedDailyGolfDays));
    }
    dailyGolfReplayingDay = null;
    if (beatPar) {
      recordGolfHoleAchievements(diff);
      checkProgressAchievements(true);
      lastDailyGolfDiff = diff;
      animateQu0x(currentDay + 7777);
      document.getElementById("shareBtn").classList.remove("hidden");
    } else {
      // let the ball drop before the popup, which would freeze the animation
      showGolfPutt(diff);
      const message = `Hit ${target} in ${strokes} strokes (+${diff} Over Par)! Beat Par (≤ ${dailyGolfPar} strokes) to clear today's Daily Golf.`;
      setTimeout(() => showNotice(message), 2400);
    }
    populateDropdown();
    renderGame(currentDay);
    return;
  }

  if (score !== 0) {
    recordWrongSubmission(score, Number(result), expressionBox.innerText);
    showNotice(`Close! Off by ${score}. Keep tweaking to hit ${target}!`);
    return;
  }

  if (currentMode === "qu0x9") {
    qu0x9ClearedLevels[currentQu0x9LevelIdx] = true;
    checkProgressAchievements();
    localStorage.setItem("qu0x9ClearedV2", JSON.stringify(qu0x9ClearedLevels));
    playSoundFX("win_daily");
    const nextLvl = Math.min(TOTAL_QU0X9_LEVELS - 1, currentQu0x9LevelIdx + 1);
    startQu0x9Level(nextLvl);
    return;
  }

  if (currentMode === "timed") {
    if (!timedActive) {
      showNotice("Press ▶ Start to begin your sprint!");
      return;
    }
    timedSolvedCount++;
    const goalNum = Number(timedFormat);
    document.getElementById("timedProgress").innerText = `${timedSolvedCount} / ${goalNum}`;
    checkProgressAchievements();
    if (timedSolvedCount >= goalNum) finishTimedRun();
    else loadNextTimedBoard();
    return;
  }

  if (currentMode === "countdown") {
    if (!countdownActive) {
      showNotice("Press ▶ Start Countdown to begin!");
      return;
    }
    countdownSolves++;
    countdownEndTime += 30000;
    document.getElementById("countdownScore").innerText = String(countdownSolves);
    updateCountdownClockDisplay();
    checkProgressAchievements();
    loadNextTimedBoard();
    return;
  }

  if (currentMode === "campaign") {
    // Saved value only marks the level as cleared
    if (!campaignStars[currentCampaignIdx]) {
      campaignStars[currentCampaignIdx] = 1;
      localStorage.setItem("qu0xCampaignStars", JSON.stringify(campaignStars));
    }

    checkProgressAchievements();
    animateQu0x(currentCampaignIdx + 100);
    renderCampaignUI();

    if (currentCampaignIdx < TOTAL_CAMPAIGN_LEVELS - 1) {
      setTimeout(() => {
        currentCampaignIdx++;
        browserWorldIdx = Math.floor(currentCampaignIdx / LEVELS_PER_WORLD);
        renderGame(0);
      }, 1400);
    } else {
      alert("🏆 LEGENDARY! You cleared all 1,000 Campaign Levels!");
    }
    return;
  }

  if (currentMode === "golf") {
    if (score !== 0) {
      recordWrongSubmission(Math.abs(score), Number(evaluationBox.innerText), expressionBox.innerText); showNotice(`Off target by ${score}. Aim for ${target} in as few strokes as possible!`);
      return;
    }
    const solvedExpr = expressionBox.innerText;
    const solvedHoles = getGolfHolesSolved();
    solvedHoles[`${golfCourses[activeGolfCourseIdx].id}-${activeGolfHoleIdx}`] = 1;
    localStorage.setItem("qu0xGolfHolesSolved", JSON.stringify(solvedHoles));
    const strokes = calculateGolfStrokes(solvedExpr);
    const diff = strokes - golfHolePar;
    const prevHoleStrokes = golfRoundStrokes[activeGolfHoleIdx];
    const isImprovement = prevHoleStrokes === null || strokes < prevHoleStrokes;
    if (prevHoleStrokes !== null && strokes < prevHoleStrokes) unlockAchievement("mcu_on_your_left");

    if (isImprovement) {
      golfRoundStrokes[activeGolfHoleIdx] = strokes;
      golfRoundExpressions[activeGolfHoleIdx] = solvedExpr;
    }

    const tier = getGolfScoreTier(strokes, golfHolePar);
    if (diff < 0 && golfCourses[activeGolfCourseIdx].id === "harbor") unlockAchievement("golf_captain_jack");
    if (!golfHoleScoredThisRound[activeGolfHoleIdx]) {
      golfHoleScoredThisRound[activeGolfHoleIdx] = true;
      if (diff < 0) golfStats.underPar++;
      if (tier.key === "albatross") golfStats.albatrosses++;
      else if (tier.key === "eagle") golfStats.eagles++;
      else if (tier.key === "birdie") golfStats.birdies++;
      localStorage.setItem("qu0xGolfStats", JSON.stringify(golfStats));
      recordGolfHoleAchievements(diff);
      checkProgressAchievements();
    }

    animateQu0x((activeGolfCourseIdx + 1) * 100 + activeGolfHoleIdx);
    renderGolfUI();

    const all18Done = golfRoundStrokes.every(s => s !== null);
    if (!all18Done) {
      saveGolfRoundProgress();
      const nextHole = getNextUnplayedGolfHole(-1);

      const toast = document.getElementById("golfHoleToast");
      const toastText = document.getElementById("golfHoleToastText");
      const toastNextBtn = document.getElementById("toastNextHoleBtn");
      const bestNote = !isImprovement ? ` (Kept best: ${prevHoleStrokes})` : "";
      toastText.innerText = `⛳ Hole ${activeGolfHoleIdx + 1}: ${tier.label.toUpperCase()}! ${strokes} strokes (Par ${golfHolePar})${bestNote}`;
      if (toastNextBtn && nextHole !== -1) {
        toastNextBtn.innerText = nextHole === activeGolfHoleIdx + 1
          ? `Next Hole (${nextHole + 1}) ➔`
          : `Next Unplayed (Hole ${nextHole + 1}) ➔`;
      }
      toast.classList.remove("hidden");
    } else {
      const totalStrokes = golfRoundStrokes.reduce((a, b) => a + b, 0);
      const totalPar = golfRoundPars.reduce((a, b) => a + b, 0);
      const roundRel = totalStrokes - totalPar;
      const course = golfCourses[activeGolfCourseIdx];

      golfStats.rounds++;
      golfStats.lastRounds = golfStats.lastRounds || {};
      golfStats.lastRounds[golfCourses[activeGolfCourseIdx].id] = { strokes: golfRoundStrokes.slice(), pars: golfRoundPars.slice() };
      const prevBest = golfStats.courseBests[course.id];
      let newBestFlag = false;
      if (prevBest === undefined || totalStrokes < prevBest) {
        golfStats.courseBests[course.id] = totalStrokes;
        newBestFlag = true;
      }
      if (roundRel <= 0) {
        golfStats.courseUnderPar[course.id] = true;
      }
      localStorage.setItem("qu0xGolfStats", JSON.stringify(golfStats));
      const roundDiffs = golfRoundStrokes.map((s, idx) => s - golfRoundPars[idx]);
      recordGolfRoundAchievements(roundDiffs, roundRel, course.id);
      checkProgressAchievements();
      clearSavedGolfCourseProgress(activeGolfCourseIdx);
      renderGolfUI();

      const relText = roundRel === 0 ? "E" : (roundRel > 0 ? `+${roundRel}` : `${roundRel}`);
      setTimeout(() => {
        alert(
          `🏆 18-HOLE ROUND COMPLETE!\n` +
          `Course: ${course.name}\n` +
          `Final Score: ${relText} (Par ${totalPar}) — ${totalStrokes} strokes` +
          (newBestFlag ? `\n🌟 NEW PERMANENT COURSE RECORD!` : "") +
          `\n\nTap "📤 Share Scorecard" to send it to friends.`
        );
        initGolfCourseRound(activeGolfCourseIdx, true);
        renderActiveGolfHole();
      }, 600);
    }
    return;
  }

  if (currentMode === "sandbox") {
    if (sandboxBoardSolved) {
      showNotice("You already solved this board. Generate a new one!");
      return;
    }
    sandboxBoardSolved = true;
    sandboxSolvedCount++;
    localStorage.setItem("qu0xSandboxSolved", String(sandboxSolvedCount));
    document.getElementById("sbSolvedCount").innerText = sandboxSolvedCount;
    document.getElementById("shareBtn").classList.remove("hidden");
    checkProgressAchievements(true);
    animateQu0x(sandboxSolvedCount * 37);
  }
}

// ==================== TIMED MODE ENGINE (5, 10, 15, 25, 50) ====================
function formatTimeMs(ms) {
  const clamped = Math.max(0, ms);
  const totalSec = clamped / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((clamped % 1000) / 100);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

function loadNextTimedBoard() {
  expressionBox.innerText = "";
  evaluationBox.innerText = "?";
  generatePuzzle(0);
  renderDice();
  targetBox.classList.toggle("hidden", currentMode === "weekly100");
  if (currentMode !== "weekly100") {
    targetBox.innerText = `🎯 Target: ${target}`;
  }
  updateConstraintButtonStates();
}

function startTimedRun() {
  if (timedInterval) clearInterval(timedInterval);
  timedFormat = document.getElementById("timedGoalSelect").value;
  timedSolvedCount = 0;
  timedPenaltyMs = 0;
  if (typeof achSession === "object") achSession.timedRunMisses = 0;
  timedStartTime = Date.now();
  timedActive = true;

  document.getElementById("startTimedBtn").innerText = "🔄 Restart";
  document.getElementById("skipTimedBtn").classList.remove("hidden");
  document.getElementById("timedProgress").innerText = `0 / ${timedFormat}`;

  timedInterval = setInterval(() => {
    const elapsed = (Date.now() - timedStartTime) + timedPenaltyMs;
    document.getElementById("timedClock").innerText = formatTimeMs(elapsed);
  }, 100);
}

function finishTimedRun() {
  clearInterval(timedInterval);
  timedInterval = null;
  timedActive = false;

  const finalMs = (Date.now() - timedStartTime) + timedPenaltyMs;
  document.getElementById("timedClock").innerText = formatTimeMs(finalMs);
  document.getElementById("skipTimedBtn").classList.add("hidden");
  document.getElementById("startTimedBtn").innerText = "▶ Start";

  const prevBest = timedRecords[timedFormat];
  if (prevBest !== null && prevBest !== undefined && finalMs - prevBest >= 20000) unlockAchievement("n_lunch_has_been_canceled_due_to_lack_of_hustle_v2");
  let isNewRecord = false;
  if (prevBest === null || finalMs < prevBest) {
    timedRecords[timedFormat] = finalMs;
    localStorage.setItem("qu0xTimedRecords", JSON.stringify(timedRecords));
    isNewRecord = true;
  }

  if (typeof recordTimedSprintComplete === "function") recordTimedSprintComplete(timedFormat, finalMs, prevBest, isNewRecord);
  updateTimedScoreboard();
  animateQu0x(Number(timedFormat) * 77);
  expressionBox.innerText = "";
  evaluationBox.innerText = "?";
  renderDice();

  setTimeout(() => {
    alert(`${isNewRecord ? "🏆 NEW SPRINT RECORD! " : "🎉 Sprint Complete! "}\nSolved ${timedFormat} Qu0x!s in ${formatTimeMs(finalMs)}`);
  }, 150);
}

function updateTimedScoreboard() {
  const fmt = document.getElementById("timedGoalSelect").value;
  const best = timedRecords[fmt];
  document.getElementById("timedBestRecord").innerText = best ? formatTimeMs(best) : "--:--.-";

  ["5", "10", "15", "25", "50"].forEach(k => {
    const el = document.getElementById(`rec${k}`);
    if (el) el.innerText = timedRecords[k] ? formatTimeMs(timedRecords[k]) : "N/A";
  });
}

document.getElementById("timedGoalSelect").addEventListener("change", () => {
  if (timedInterval) clearInterval(timedInterval);
  timedActive = false;
  timedSolvedCount = 0;
  timedPenaltyMs = 0;
  const fmt = document.getElementById("timedGoalSelect").value;
  document.getElementById("timedProgress").innerText = `0 / ${fmt}`;
  document.getElementById("timedClock").innerText = "00:00.0";
  document.getElementById("startTimedBtn").innerText = "▶ Start";
  document.getElementById("skipTimedBtn").classList.add("hidden");
  updateTimedScoreboard();
  renderDice();
});

document.getElementById("startTimedBtn").addEventListener("click", () => {
  startTimedRun();
  renderGame(0);
});

document.getElementById("skipTimedBtn").addEventListener("click", () => {
  if (!timedActive) return;
  timedPenaltyMs += 5000;
  loadNextTimedBoard();
});

// ==================== COUNTDOWN MODE ENGINE (60s + 30s/solve) ====================
function getCountdownRemainingMs() {
  if (!countdownActive) return 0;
  return Math.max(0, countdownEndTime - Date.now());
}

function updateCountdownClockDisplay() {
  const clockEl = document.getElementById("countdownClock");
  if (!clockEl) return;
  const rem = getCountdownRemainingMs();
  clockEl.innerText = formatTimeMs(rem);
  drawTowerClock(rem);
  if (countdownActive && rem >= 90000) unlockAchievement("easy_daily_bread");
  if (countdownActive && rem > 0 && rem < 5000) window.countdownDipped = true;
  if (countdownActive && window.countdownDipped && rem > 60000) unlockAchievement("countdown_5");
}

function updateCountdownScoreboard() {
  const bestEl = document.getElementById("countdownBestRecord");
  const recBestEl = document.getElementById("recCountdownBest");
  const recTimeEl = document.getElementById("recCountdownTime");
  if (bestEl) bestEl.innerText = String(countdownRecords.bestSolves || 0);
  if (recBestEl) recBestEl.innerText = String(countdownRecords.bestSolves || 0);
  if (recTimeEl) {
    recTimeEl.innerText = countdownRecords.mostTimeLeftMs > 0
      ? formatTimeMs(countdownRecords.mostTimeLeftMs)
      : "--:--.-";
  }
}

let countdownSkips = 0;

function startCountdownRun() {
  if (countdownInterval) clearInterval(countdownInterval);
  countdownSolves = 0;
  countdownSkips = 0;
  window.countdownDipped = false;
  window.selfDestructKey = "";
  clearLightning();
  countdownEndTime = Date.now() + 60000;
  countdownActive = true;

  document.getElementById("startCountdownBtn").innerText = "🔄 Restart";
  document.getElementById("skipCountdownBtn").classList.remove("hidden");
  document.getElementById("endCountdownBtn").classList.remove("hidden");
  document.getElementById("countdownScore").innerText = "0";
  updateCountdownClockDisplay();
  updateCountdownScoreboard();

  countdownInterval = setInterval(() => {
    const rem = getCountdownRemainingMs();
    updateCountdownClockDisplay();
    if (rem <= 0) {
      finishCountdownRun();
    }
  }, 100);
}

function finishCountdownRun(endedEarly) {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
  const wasActive = countdownActive;
  countdownActive = false;

  const finalRemMs = Math.max(0, countdownEndTime - Date.now());
  document.getElementById("countdownClock").innerText = formatTimeMs(finalRemMs);
  document.getElementById("skipCountdownBtn").classList.add("hidden");
  document.getElementById("endCountdownBtn").classList.add("hidden");
  document.getElementById("startCountdownBtn").innerText = "▶ Start Countdown";

  if (!wasActive) return;
  if (endedEarly) unlockAchievement("mov_bttf_tree");
  if (!endedEarly && countdownSolves === 0) unlockAchievement("mov_sky_i_melt");
  if (!endedEarly) {
    const left = (isSlotMode() ? buildStringFromSlotTokens() : expressionBox.innerText).replace(/\s+/g, "");
    if (left && left !== window.lastWrongExpr && (left.match(/\d/g) || []).length === diceValues.length) {
      try { evaluateExpressionSafe(left); unlockAchievement("n_paradise_falls"); } catch (e) {}
    }
  }

  const prevBest = countdownRecords.bestSolves || 0;
  let isNewHighScore = false;
  if (countdownSolves > prevBest) {
    countdownRecords.bestSolves = countdownSolves;
    countdownRecords.mostTimeLeftMs = Math.max(countdownRecords.mostTimeLeftMs || 0, finalRemMs);
    isNewHighScore = true;
  } else if (countdownSolves === prevBest && finalRemMs > (countdownRecords.mostTimeLeftMs || 0)) {
    countdownRecords.mostTimeLeftMs = finalRemMs;
  }
  localStorage.setItem("qu0xCountdownRecords", JSON.stringify(countdownRecords));
  const countdownSolvesCapped = Math.min(100, countdownSolves);
  [10, 25, 50, 75, 100].forEach((threshold) => {
    if (countdownSolvesCapped >= threshold) {
      unlockAchievement(`countdown_${threshold}`);
    }
  });

  updateCountdownScoreboard();
  drawTowerClock(finalRemMs);
  const struck = !endedEarly;
  if (struck) strikeClockTower();
  if (countdownSolves > 0) animateQu0x(countdownSolves * 37);
  expressionBox.innerText = "";
  evaluationBox.innerText = "?";
  renderDice();

  const summary =
      `${isNewHighScore ? "🏆 NEW COUNTDOWN HIGH SCORE! " : endedEarly ? "🛑 Run ended. " : "⏳ Time's Up! "}\n` +
      `Solves: ${countdownSolves} (High Score: ${countdownRecords.bestSolves})`;
  // Let the lightning play before the message covers the screen
  setTimeout(() => alert(summary), struck ? 1700 : 150);
}

document.getElementById("endCountdownBtn").addEventListener("click", () => finishCountdownRun(true));

document.getElementById("startCountdownBtn").addEventListener("click", () => {
  startCountdownRun();
  renderGame(0);
});

document.getElementById("skipCountdownBtn").addEventListener("click", () => {
  if (!countdownActive) return;
  if (++countdownSkips >= 3) unlockAchievement("tv_tk_financially");
  countdownEndTime -= 5000;
  if (countdownEndTime <= Date.now()) {
    finishCountdownRun();
    return;
  }
  updateCountdownClockDisplay();
  loadNextTimedBoard();
});

// ==================== CAMPAIGN UI (1 / 2 / 3 STARS) ====================
function isCampaignLevelUnlocked(idx) {
  if (idx < 0 || idx >= TOTAL_CAMPAIGN_LEVELS) return false;
  if (idx === 0 || idx % LEVELS_PER_WORLD === 0) return true;
  if (campaignStars[idx]) return true;
  return Boolean(campaignStars[idx - 1]);
}

function getHighestUnlockedCampaignIdx() {
  for (let i = 0; i < TOTAL_CAMPAIGN_LEVELS; i++) {
    if (isCampaignLevelUnlocked(i) && !campaignStars[i]) return i;
  }
  return TOTAL_CAMPAIGN_LEVELS - 1;
}

function populateWorldSelector() {
  const select = document.getElementById("campaignWorldSelect");
  select.innerHTML = "";
  for (let w = 0; w < 20; w++) {
    const startLvl = w * LEVELS_PER_WORLD + 1;
    const endLvl = (w + 1) * LEVELS_PER_WORLD;
    const opt = document.createElement("option");
    opt.value = w;
    opt.text = `World ${w + 1}: ${worldNames[w]} (${startLvl}–${endLvl})`;
    select.appendChild(opt);
  }
  select.value = browserWorldIdx;
}

function renderCampaignUI() {
  const cfg = getCampaignLevelConfig(currentCampaignIdx);
  document.getElementById("campaignWorldBadge").innerText =
    `World ${cfg.worldIdx + 1} • ${cfg.worldName}`;
  document.getElementById("campaignStageTitle").innerText =
    `Level ${currentCampaignIdx + 1} / ${TOTAL_CAMPAIGN_LEVELS}`;
  document.getElementById("campaignMutatorBadge").innerText = cfg.rule.label;
  const starGoalEl = document.getElementById("campaignStarGoalBadge"); if (starGoalEl) starGoalEl.innerText = "";

  const clearedCount = Object.keys(campaignStars).length;
  const thisStars = campaignStars[currentCampaignIdx] || 0;

  document.getElementById("campaignCompletion").innerText = `${clearedCount} / ${TOTAL_CAMPAIGN_LEVELS}`;
  const totStarsEl = document.getElementById("campaignTotalStars"); if (totStarsEl) totStarsEl.innerText = `${clearedCount} / ${TOTAL_CAMPAIGN_LEVELS}`;
  const curStarsEl = document.getElementById("campaignCurrentStars"); if (curStarsEl) curStarsEl.innerText = thisStars > 0 ? "✅ Cleared" : "Unsolved";

  document.getElementById("prevLevelBtn").disabled = currentCampaignIdx === 0;
  document.getElementById("nextLevelBtn").disabled = !isCampaignLevelUnlocked(currentCampaignIdx + 1);

  const worldSelect = document.getElementById("campaignWorldSelect");
  if (worldSelect.options.length === 0) populateWorldSelector();
  worldSelect.value = browserWorldIdx;

  const grid = document.getElementById("campaignLevelGrid");
  grid.innerHTML = "";
  const startIdx = browserWorldIdx * LEVELS_PER_WORLD;
  const endIdx = startIdx + LEVELS_PER_WORLD;

  for (let idx = startIdx; idx < endIdx; idx++) {
    const cell = document.createElement("button");
    cell.className = "level-cell";
    const unlocked = isCampaignLevelUnlocked(idx);
    const stars = campaignStars[idx] || 0;
    if (stars > 0) cell.classList.add("solved");
    if (idx === currentCampaignIdx) cell.classList.add("current");
    if (!unlocked) cell.classList.add("locked");

    cell.innerHTML = stars > 0
      ? `${idx + 1}<br>✅`
      : (unlocked ? `${idx + 1}` : `🔒`);
    cell.disabled = !unlocked;
    cell.onclick = () => {
      currentCampaignIdx = idx;
      document.getElementById("campaignBrowser").classList.add("hidden");
      renderGame(0);
    };
    grid.appendChild(cell);
  }
}

document.getElementById("prevLevelBtn").onclick = () => {
  if (currentCampaignIdx > 0) {
    currentCampaignIdx--;
    browserWorldIdx = Math.floor(currentCampaignIdx / LEVELS_PER_WORLD);
    renderGame(0);
  }
};

document.getElementById("nextLevelBtn").onclick = () => {
  if (isCampaignLevelUnlocked(currentCampaignIdx + 1)) {
    currentCampaignIdx++;
    browserWorldIdx = Math.floor(currentCampaignIdx / LEVELS_PER_WORLD);
    renderGame(0);
  }
};

document.getElementById("toggleLevelBrowserBtn").onclick = () => {
  unlockAchievement("n_everything_the_light_touches_w");
  browserWorldIdx = Math.floor(currentCampaignIdx / LEVELS_PER_WORLD);
  renderCampaignUI();
  document.getElementById("campaignBrowser").classList.toggle("hidden");
};

document.getElementById("campaignWorldSelect").onchange = (e) => {
  browserWorldIdx = Number(e.target.value);
  renderCampaignUI();
};

document.getElementById("jumpLatestBtn").onclick = () => {
  currentCampaignIdx = getHighestUnlockedCampaignIdx();
  browserWorldIdx = Math.floor(currentCampaignIdx / LEVELS_PER_WORLD);
  document.getElementById("campaignBrowser").classList.add("hidden");
  renderGame(0);
};


function renderActiveGolfHole() {
  renderGame(currentDay);
}

// ==================== GOLF HOLE JUMP / RETRY & TOAST CONTROLS ====================
window.jumpToGolfHole = function(holeIdx) {
  if (holeIdx < 0 || holeIdx > 17 || !canPlayGolfHole(holeIdx)) return;
  activeGolfHoleIdx = holeIdx;
  saveGolfRoundProgress();
  const toast = document.getElementById("golfHoleToast");
  if (toast) toast.classList.add("hidden");
  renderActiveGolfHole();
};

document.getElementById("retryHoleBtn").addEventListener("click", () => {
  const toast = document.getElementById("golfHoleToast");
  if (toast) toast.classList.add("hidden");
  renderActiveGolfHole();
});

document.getElementById("toastRetryHoleBtn").addEventListener("click", () => {
  document.getElementById("golfHoleToast").classList.add("hidden");
  renderActiveGolfHole();
});

const replayDailyGolfBtn = document.getElementById("replayDailyGolfBtn");
if (replayDailyGolfBtn) {
  replayDailyGolfBtn.addEventListener("click", () => {
    dailyGolfReplayingDay = currentDay;
    renderGame(currentDay);
  });
}

const showBestDailyGolfBtn = document.getElementById("showBestDailyGolfBtn");
if (showBestDailyGolfBtn) {
  showBestDailyGolfBtn.addEventListener("click", () => {
    dailyGolfReplayingDay = null;
    const entry = lockedDailyGolfDays[currentDay];
    if (entry && entry.expression) {
      updateDailyGolfSolvedUI(currentDay);
      loadDailyGolfExpressionOntoBoard(entry.expression);
    }
  });
}

document.getElementById("toastNextHoleBtn").addEventListener("click", () => {
  document.getElementById("golfHoleToast").classList.add("hidden");
  const nextHole = getNextUnplayedGolfHole(-1);
  if (nextHole !== -1) {
    activeGolfHoleIdx = nextHole;
  } else if (activeGolfHoleIdx < 17) {
    activeGolfHoleIdx++;
  }
  saveGolfRoundProgress();
  renderActiveGolfHole();
});

const golfPrevHoleBtn = document.getElementById("golfPrevHoleBtn");
if (golfPrevHoleBtn) {
  golfPrevHoleBtn.addEventListener("click", () => {
    window.jumpToGolfHole(activeGolfHoleIdx - 1);
  });
}

const golfNextHoleBtn = document.getElementById("golfNextHoleBtn");
if (golfNextHoleBtn) {
  golfNextHoleBtn.addEventListener("click", () => {
    window.jumpToGolfHole(activeGolfHoleIdx + 1);
  });
}

const golfResumeSavedBtn = document.getElementById("golfResumeSavedBtn");
if (golfResumeSavedBtn) {
  golfResumeSavedBtn.addEventListener("click", () => {
    const targetHole = Number(golfResumeSavedBtn.dataset.targetHole);
    if (!Number.isNaN(targetHole) && targetHole >= 0 && targetHole < 18) {
      window.jumpToGolfHole(targetHole);
    }
  });
}

// ==================== DAILY STREAK & CALENDAR HEATMAP ENGINE ====================
function getValidDailyCount(mapObj, checkZeroScore = false) {
  const isDailyGolfMap = mapObj === lockedDailyGolfDays;
  let count = 0;
  for (let d = 0; d <= maxDay; d++) {
    if (checkZeroScore) {
      if (mapObj[d] === 0) count++;
    } else if (isDailyGolfMap) {
      if (isDailyGolfBeaten(mapObj[d])) count++;
    } else {
      if (mapObj[d] && mapObj[d].score === 0) count++;
    }
  }
  return count;
}

function getDailyModesCompletedForDay(d) {
  if (d < 0 || d > maxDay) return 0;
  let count = 0;
  if (bestScores[d] === 0) count++;
  if (lockedReverseDays[d]?.score === 0) count++;
  if (bestEliteScores[d] === 0) count++;
  if (isDailyGolfBeaten(lockedDailyGolfDays[d])) count++;
  return count;
}

function computeStreakForPredicate(predicateFn) {
  const todayIdx = getDayIndex(new Date());
  maxDay = todayIdx;

  let currentStreak = 0;
  let atRiskToday = false;

  if (predicateFn(todayIdx)) {
    let cursor = todayIdx;
    while (cursor >= 0 && predicateFn(cursor)) {
      currentStreak++;
      cursor--;
    }
  } else if (todayIdx > 0 && predicateFn(todayIdx - 1)) {
    atRiskToday = true;
    let cursor = todayIdx - 1;
    while (cursor >= 0 && predicateFn(cursor)) {
      currentStreak++;
      cursor--;
    }
  } else {
    currentStreak = 0;
  }

  let bestStreak = 0;
  let run = 0;
  for (let d = 0; d <= todayIdx; d++) {
    if (predicateFn(d)) {
      run++;
      if (run > bestStreak) bestStreak = run;
    } else {
      run = 0;
    }
  }
  return { currentStreak, bestStreak, atRiskToday };
}

function computeDailyStreaks() {
  return computeStreakForPredicate(d => getDailyModesCompletedForDay(d) > 0);
}

function getGolfHolesSolved() {
  let holes = {};
  try { holes = JSON.parse(localStorage.getItem("qu0xGolfHolesSolved") || "{}"); } catch (e) {}
  // Also credit holes solved before this list existed: rounds in progress and finished courses
  for (const [id, round] of Object.entries(savedGolfRounds?.courses || {})) {
    (round?.strokes || []).forEach((v, h) => { if (v !== null && v !== undefined) holes[`${id}-${h}`] = 1; });
  }
  for (const id of Object.keys(golfStats?.courseBests || {})) {
    for (let h = 0; h < 18; h++) holes[`${id}-${h}`] = 1;
  }
  return holes;
}

// Every puzzle solved exactly, in every mode. Replaying the same saved puzzle counts once.
function getGlobalTotalQu0xSolved() {
  const dailyCleared = getValidDailyCount(bestScores, true);
  const reverseCleared = getValidDailyCount(lockedReverseDays, false);
  const eliteCleared = getValidDailyCount(bestEliteScores, true);
  const dailyGolfCleared = Object.values(lockedDailyGolfDays).filter(e => e && e.expression).length;
  const campCleared = Object.keys(campaignStars).length;
  const q9Cleared = countQu0x9Cleared();
  const weeklyCleared = Object.values(weekly100Data).reduce((n, week) => n + Object.keys(week || {}).length, 0);
  const golfCleared = Object.keys(getGolfHolesSolved()).length;
  const sprintCleared = Math.max(getAchCounter("timed_cd_solves"), getAchCounter("timed_solves"));
  return dailyCleared + reverseCleared + eliteCleared + dailyGolfCleared + campCleared + q9Cleared +
    weeklyCleared + golfCleared + sprintCleared + sandboxSolvedCount;
}

function updateDailyModeTabStyles() {
  const todayIdx = getDayIndex(new Date());
  const thisWeekIdx = getWeekIndex(new Date());

  const dailyCompletion = {
    daily: bestScores[todayIdx] === 0 || lockedDays[todayIdx]?.score === 0,
    reverse: lockedReverseDays[todayIdx]?.score === 0,
    elite: bestEliteScores[todayIdx] === 0 || lockedEliteDays[todayIdx]?.score === 0,
    dailygolf: isDailyGolfBeaten(lockedDailyGolfDays[todayIdx])
  };

  Object.entries(dailyCompletion).forEach(([mode, isDone]) => {
    const tab = document.querySelector(`.mode-tab[data-mode="${mode}"]`);
    if (tab) {
      tab.classList.toggle("completed-gold", Boolean(isDone));
    }
  });

  const weeklyTab = document.querySelector('.mode-tab[data-mode="weekly100"]');
  if (weeklyTab) {
    const isWeeklyDone = getWeekly100SolvedCount(thisWeekIdx) >= 100;
    weeklyTab.classList.toggle("completed-prismatic", isWeeklyDone);
  }
}

function renderDailyHeatmap() {
  const grid = document.getElementById("dailyHeatmapGrid");
  const label = document.getElementById("heatmapMonthLabel");
  if (!grid || !label) return;

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  label.innerText = `${monthNames[heatmapViewMonth]} ${heatmapViewYear}`;
  grid.innerHTML = "";

  const firstDayOfWeek = new Date(heatmapViewYear, heatmapViewMonth, 1).getDay();
  const daysInMonth = new Date(heatmapViewYear, heatmapViewMonth + 1, 0).getDate();

  for (let pad = 0; pad < firstDayOfWeek; pad++) {
    const empty = document.createElement("div");
    empty.className = "hm-cell hm-empty-pad";
    grid.appendChild(empty);
  }

  const startEpoch = new Date(2026, 11, 1);
  for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
    const cellDate = new Date(heatmapViewYear, heatmapViewMonth, dayNum);
    const diffDays = Math.round((cellDate - startEpoch) / 86400000);
    const cell = document.createElement("div");

    if (diffDays < 0 || diffDays > maxDay) {
      cell.className = "hm-cell hm-disabled";
      cell.innerText = dayNum;
    } else {
      const doneCount = getDailyModesCompletedForDay(diffDays);
      const weekIdx = getWeekIndex(cellDate);
      const weekly100Done = getWeekly100SolvedCount(weekIdx) >= 100;
      const isPrismatic = doneCount === 4 && weekly100Done;

      cell.className = isPrismatic ? "hm-cell hm-prismatic" : `hm-cell hm-${doneCount}`;
      if (isPrismatic) {
        const colDelay = (cellDate.getDay() * -0.35).toFixed(2) + "s";
        cell.style.setProperty("--prism-delay", colDelay);
      }
      cell.innerText = dayNum;
      cell.title = isPrismatic
        ? `Game #${diffDays + 1} (${monthNames[heatmapViewMonth]} ${dayNum}): 4/4 Daily Modes + ⚡ Weekly 100 Complete!`
        : `Game #${diffDays + 1} (${monthNames[heatmapViewMonth]} ${dayNum}): ${doneCount}/4 Daily Modes Solved`;
      cell.onclick = () => {
        toggleStatsModal(false);
        if (!["daily", "reverse", "elite", "dailygolf"].includes(currentMode)) {
          switchMode("daily");
        }
        renderGame(diffDays);
        populateDropdown();
      };
    }
    grid.appendChild(cell);
  }
}

document.getElementById("heatmapPrevMonth").addEventListener("click", () => {
  heatmapViewMonth--;
  if (heatmapViewMonth < 0) {
    heatmapViewMonth = 11;
    heatmapViewYear--;
  }
  renderDailyHeatmap();
});

document.getElementById("heatmapNextMonth").addEventListener("click", () => {
  heatmapViewMonth++;
  if (heatmapViewMonth > 11) {
    heatmapViewMonth = 0;
    heatmapViewYear++;
  }
  renderDailyHeatmap();
});

// Sound Toggle Button
const soundBtn = document.getElementById("soundToggleBtn");
if (soundBtn) {
  soundBtn.innerText = soundEnabled ? "🔊" : "🔇";
  soundBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    localStorage.setItem("qu0xSoundEnabled", String(soundEnabled));
    soundBtn.innerText = soundEnabled ? "🔊" : "🔇";
    if (soundEnabled) playSoundFX("die");
  });
}

// ==================== GOLF 25-COURSE UI & SCORECARD ====================
const golfCourseTotalParCache = {};

function getCourseTotalPar(courseIdx) {
  const c = golfCourses[courseIdx];
  if (!c) return 0;
  if (golfCourseTotalParCache[c.id] !== undefined) return golfCourseTotalParCache[c.id];
  if (courseIdx === activeGolfCourseIdx && golfRoundPars.every(p => p !== null)) {
    const sum = golfRoundPars.reduce((a, b) => a + b, 0);
    golfCourseTotalParCache[c.id] = sum;
    return sum;
  }
  let sum = 0;
  for (let h = 0; h < 18; h++) {
    sum += getGolfHolePuzzle(courseIdx, h).par;
  }
  golfCourseTotalParCache[c.id] = sum;
  return sum;
}

function populateGolfCourseSelector() {
  const select = document.getElementById("golfCourseSelect");
  select.innerHTML = "";
  golfCourses.forEach((c, idx) => {
    const opt = document.createElement("option");
    opt.value = idx;
    const best = golfStats.courseBests[c.id];
    const inProg = savedGolfRounds.courses[c.id];
    const playedCount = inProg && Array.isArray(inProg.strokes) ? inProg.strokes.filter(s => s !== null).length : 0;
    let label = c.name;
    if (playedCount > 0 && playedCount < 18) label += ` [💾 ${playedCount}/18]`;
    if (best !== undefined) {
      const cPar = getCourseTotalPar(idx);
      const rel = best - cPar;
      const relStr = rel === 0 ? "E" : (rel > 0 ? `+${rel}` : `${rel}`);
      label += ` ★ Best: ${relStr} (Par ${cPar})`;
    }
    opt.text = label;
    select.appendChild(opt);
  });
  select.value = activeGolfCourseIdx;
}

function ensureAllCourseParsLoaded(courseIdx) {
  for (let h = 0; h < 18; h++) {
    if (golfRoundPars[h] === null) {
      golfRoundPars[h] = getGolfHolePuzzle(courseIdx, h).par;
    }
  }
}

function buildNineHoleTableHTML(startHole, endHole, label) {
  let headerRow = `<tr><th>Hole</th>`;
  let parRow = `<tr><td><strong>Par</strong></td>`;
  let scoreRow = `<tr><td><strong>Score</strong></td>`;

  let parSum = 0;
  let allParsKnown = true;
  let scoreSum = 0;
  let anyScored = false;

  for (let h = startHole; h <= endHole; h++) {
    const par = golfRoundPars[h];
    const st = golfRoundStrokes[h];
    if (par !== null) {
      parSum += par;
    } else {
      allParsKnown = false;
    }
    if (st !== null) {
      scoreSum += st;
      anyScored = true;
    }

    const isCurrent = h === activeGolfHoleIdx;
    let cls = isCurrent ? "current-hole-cell" : "";
    if (st !== null && par !== null) {
      const tier = getGolfScoreTier(st, par);
      cls += ` ${tier.cls}`;
    }

    headerRow += canPlayGolfHole(h)
      ? `<th class="clickable-hole" onclick="jumpToGolfHole(${h})" title="Play / Retry Hole ${h + 1}">${h + 1}</th>`
      : `<th class="locked-hole" onclick="unlockAchievement('mov_lotr_shall_not_pass')" title="Finish the earlier holes first">${h + 1}</th>`;
    parRow += `<td>${par !== null ? par : "-"}</td>`;
    scoreRow += `<td class="${cls.trim()}">${st !== null ? st : "-"}</td>`;
  }

  headerRow += `<th>${label}</th></tr>`;
  parRow += `<td><strong>${allParsKnown ? parSum : "-"}</strong></td></tr>`;
  scoreRow += `<td><strong>${anyScored ? scoreSum : "-"}</strong></td></tr>`;

  return headerRow + parRow + scoreRow;
}

function renderGolfUI() {
  const course = golfCourses[activeGolfCourseIdx];
  if (currentMode === "golf" && course) {
    requiredDiceCount = course.diceCount;
    activeConstraints = {
      blockedOps: (course.blockedOps || []).slice(),
      requiredOps: (course.requiredOps || []).slice(),
      maxOps: Object.assign({}, course.maxOps || {}),
      diceOrderLocked: Boolean(course.diceOrderLocked),
      maxDistinctOps: typeof course.maxDistinctOps === "number" ? course.maxDistinctOps : null,
      mustRepeatOp: Boolean(course.mustRepeatOp),
      maxTotalOps: typeof course.maxTotalOps === "number" ? course.maxTotalOps : null,
      requireNestedParens: Boolean(course.requireNestedParens),
      alternateParityDice: Boolean(course.alternateParityDice)
    };
  }
  const affixBadge = document.getElementById("golfCourseAffixBadge");
  if (affixBadge) {
    affixBadge.innerText = `Course Affix: ${course.ruleTag}`;
  }
  document.getElementById("golfCourseDesc").innerText = course.desc;
  document.getElementById("golfHoleTitle").innerText = `⛳ Hole ${activeGolfHoleIdx + 1} / 18`;
  updateGolfHoleNav();
  document.getElementById("golfParBadge").innerText = `⛳ Par: ${golfHolePar}`;
  document.getElementById("golfStrokeBadge").innerText = `Current: 0 strokes`;
  renderGolfTierStrip("golfTierStrip", golfHolePar, 0);

  const solvedBanner = document.getElementById("golfHoleSolvedBanner");
  if (solvedBanner) {
    const bestHoleStrokes = golfRoundStrokes[activeGolfHoleIdx];
    if (bestHoleStrokes !== null) {
      const bestTier = getGolfScoreTier(bestHoleStrokes, golfHolePar);
      const savedExpr = golfRoundExpressions[activeGolfHoleIdx];
      const exprText = savedExpr ? ` (${savedExpr})` : "";
      solvedBanner.innerText = `✅ Hole ${activeGolfHoleIdx + 1} Best: ${bestHoleStrokes} strokes — ${bestTier.label}${exprText} • Replay anytime to improve!`;
      solvedBanner.classList.remove("hidden");
    } else {
      solvedBanner.classList.add("hidden");
    }
  }
  updateGolfSaveBadge();

  let playedStrokes = 0;
  let playedPar = 0;
  for (let h = 0; h < 18; h++) {
    if (golfRoundStrokes[h] !== null) {
      playedStrokes += golfRoundStrokes[h];
      playedPar += golfRoundPars[h] || 0;
    }
  }
  const rel = playedStrokes - playedPar;
  const relStr = playedPar === 0 ? "E (0)" : (rel === 0 ? `E (${playedStrokes})` : (rel > 0 ? `+${rel} (${playedStrokes})` : `${rel} (${playedStrokes})`));
  document.getElementById("golfRoundScoreBadge").innerText = `Round: ${relStr}`;

  if (!document.getElementById("golfScorecardDrawer").classList.contains("hidden")) {
    ensureAllCourseParsLoaded(activeGolfCourseIdx);
  }
  document.getElementById("golfFrontNineTable").innerHTML = buildNineHoleTableHTML(0, 8, "OUT");
  document.getElementById("golfBackNineTable").innerHTML = buildNineHoleTableHTML(9, 17, "IN");

  const courseBest = golfStats.courseBests[course.id];
  if (courseBest !== undefined) {
    ensureAllCourseParsLoaded(activeGolfCourseIdx);
    const totalCoursePar = golfRoundPars.reduce((a, b) => a + b, 0);
    const bestRel = courseBest - totalCoursePar;
    const bestRelStr = bestRel === 0 ? "E" : (bestRel > 0 ? `+${bestRel}` : `${bestRel}`);
    document.getElementById("golfCourseBest").innerText = `${bestRelStr} (Par ${totalCoursePar}) • ${courseBest} strokes`;
  } else {
    document.getElementById("golfCourseBest").innerText = "Unplayed";
  }
  const clearedCoursesCount = Object.keys(golfStats.courseBests).length;
  document.getElementById("golfCoursesCleared").innerText = `${clearedCoursesCount} / ${golfCourses.length}`;
  document.getElementById("golfRoundsCompleted").innerText = golfStats.rounds;
  populateGolfCourseSelector();
}

document.getElementById("golfCourseSelect").addEventListener("change", (e) => {
  const newCourseIdx = Number(e.target.value);
  const chosenCourse = golfCourses[newCourseIdx];
  if (chosenCourse) {
    requiredDiceCount = chosenCourse.diceCount;
    activeConstraints = {
      blockedOps: (chosenCourse.blockedOps || []).slice(),
      requiredOps: (chosenCourse.requiredOps || []).slice(),
      maxOps: Object.assign({}, chosenCourse.maxOps || {}),
      diceOrderLocked: Boolean(chosenCourse.diceOrderLocked),
      maxDistinctOps: typeof chosenCourse.maxDistinctOps === "number" ? chosenCourse.maxDistinctOps : null,
      mustRepeatOp: Boolean(chosenCourse.mustRepeatOp),
      maxTotalOps: typeof chosenCourse.maxTotalOps === "number" ? chosenCourse.maxTotalOps : null,
      requireNestedParens: Boolean(chosenCourse.requireNestedParens),
      alternateParityDice: Boolean(chosenCourse.alternateParityDice)
    };
  }
  initGolfCourseRound(newCourseIdx);
  renderActiveGolfHole();
  updateConstraintButtonStates();
});

document.getElementById("golfPickerBtn").addEventListener("click", openGolfPicker);
document.getElementById("golfShareBtn").addEventListener("click", shareGolfScorecard);
document.getElementById("toggleScorecardBtn").addEventListener("click", () => {
  const drawer = document.getElementById("golfScorecardDrawer");
  drawer.classList.toggle("hidden");
  if (!drawer.classList.contains("hidden")) {
    renderGolfUI();
  }
});

document.getElementById("restartRoundBtn").addEventListener("click", () => {
  if (confirm("Restart this 18-hole round from Hole 1? (Your saved mid-round progress for this course will be cleared)")) {
    initGolfCourseRound(activeGolfCourseIdx, true);
    renderActiveGolfHole();
    unlockAchievement("mov_league_no_crying");
  }
});

// ==================== SANDBOX LISTENERS ====================
function renderSandboxManualDiceInputs() {
  const wrap = document.getElementById("sbManualDiceInputs");
  const countEl = document.getElementById("sbDiceCount");
  if (!wrap || !countEl) return;
  const count = Number(countEl.value) || 5;
  const existing = Array.from(wrap.querySelectorAll(".sb-manual-die-input")).map(i => i.value);
  wrap.innerHTML = "";

  for (let i = 0; i < count; i++) {
    const stepper = document.createElement("div");
    stepper.className = "sb-die-stepper";

    const upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "sb-die-arrow";
    upBtn.textContent = "▲";
    upBtn.setAttribute("aria-label", `Increase Die ${i + 1}`);

    const inp = document.createElement("input");
    inp.type = "number";
    inp.min = "1";
    inp.max = "9";
    inp.placeholder = "?";
    inp.className = "sb-manual-die-input";
    inp.setAttribute("aria-label", `Die ${i + 1}`);
    if (existing[i] !== undefined) inp.value = existing[i];
    const paint = () => {
      if (inp.value === "") {
        inp.style.backgroundColor = inp.style.color = "";
        inp.classList.remove("silk-die");
      } else {
        styleDie(inp, Number(inp.value));
      }
    };
    inp.addEventListener("input", paint);
    paint();

    const downBtn = document.createElement("button");
    downBtn.type = "button";
    downBtn.className = "sb-die-arrow";
    downBtn.textContent = "▼";
    downBtn.setAttribute("aria-label", `Decrease Die ${i + 1}`);

    const stepDie = (delta) => {
      const cur = parseInt(inp.value, 10);
      let next;
      if (Number.isNaN(cur)) {
        next = delta > 0 ? 1 : 9;
      } else {
        next = cur + delta;
        if (next > 9) next = 1;
        if (next < 1) next = 9;
      }
      inp.value = String(next);
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      inp.dispatchEvent(new Event("change", { bubbles: true }));
    };

    upBtn.addEventListener("click", () => stepDie(1));
    downBtn.addEventListener("click", () => stepDie(-1));

    stepper.append(upBtn, inp, downBtn);
    wrap.appendChild(stepper);
  }
}

const sbDiceCountEl = document.getElementById("sbDiceCount");
if (sbDiceCountEl) {
  sbDiceCountEl.addEventListener("change", renderSandboxManualDiceInputs);
  renderSandboxManualDiceInputs();
}
const sbClearManualDiceBtn = document.getElementById("sbClearManualDiceBtn");
if (sbClearManualDiceBtn) {
  sbClearManualDiceBtn.addEventListener("click", () => {
    NEW_RULE_VISIT.randomPressed = true;
    window.randomPresses = (window.randomPresses || 0) + 1;
    if (window.randomPresses >= 10) unlockAchievement("mov_vb_give_it_ten");
    document.querySelectorAll(".sb-manual-die-input").forEach(inp => { inp.value = ""; });
  });
}

document.getElementById("sbGenerateBtn").addEventListener("click", () => {
  if (window.history && window.history.replaceState) {
    window.history.replaceState({}, "", window.location.pathname);
  }
  renderGame(0);
});

document.getElementById("sbShareBoardBtn").addEventListener("click", () => {
  unlockAchievement("n_p_sherman_42_wallaby_way_2_w");
  const shareUrl = encodeSandboxShareURL();
  const shareMsg = `Can you solve my custom Qu0x! Sandbox board?\n🎲 Dice: [${diceValues.join(", ")}] → 🎯 Target: ${target}\nPlay here: ${shareUrl}`;
  navigator.clipboard.writeText(shareMsg).then(() => {
    showNotice("Copied shareable Sandbox challenge link & board details to clipboard!");
  }).catch(() => {
    prompt("Copy this link to share your Sandbox board:", shareUrl);
  });
});

// ==================== 150+ ACHIEVEMENTS SYSTEM ====================
function buildAllAchievements() {
  const dailyCleared = getValidDailyCount(bestScores, true);
  const reverseCleared = getValidDailyCount(lockedReverseDays, false);
  const eliteCleared = getValidDailyCount(bestEliteScores, true);
  const dailyGolfCleared = getValidDailyCount(lockedDailyGolfDays, false);
  const campCleared = Object.keys(campaignStars).length;
  const golfCoursesCleared = Object.keys(golfStats.courseBests).length;
  const totalQu0x = getGlobalTotalQu0xSolved();

  let trifectaDays = 0;
  for (let d = 0; d <= maxDay; d++) {
    if (bestScores[d] === 0 && lockedReverseDays[d]?.score === 0 && bestEliteScores[d] === 0) {
      trifectaDays++;
    }
  }

  const list = [];

  [1, 5, 10, 25, 50, 75, 100, 150, 200, 300, 400, 500, 650, 800, 1000, 1250, 1500, 2000, 2500, 3000].forEach(n => {
    list.push({
      cat: "general",
      title: `🌟 Solver Rank: ${n} Qu0x!s`,
      desc: `Accumulate ${n} total solved puzzles across all modes.`,
      unlocked: totalQu0x >= n
    });
  });

  [1, 3, 5, 10, 15, 25, 35, 50, 75, 100, 150, 200, 250, 300, 365].forEach(n => {
    list.push({
      cat: "daily",
      title: `🎲 Daily Qu0x! (${n})`,
      desc: `Solve ${n} Daily Qu0x! puzzles.`,
      unlocked: dailyCleared >= n
    });
  });

  [1, 3, 5, 10, 15, 25, 35, 50, 75, 100, 150, 200, 250, 300, 365].forEach(n => {
    list.push({
      cat: "daily",
      title: `🔄 !x0uQ Reverse Master (${n})`,
      desc: `Solve ${n} Daily !x0uQ puzzles.`,
      unlocked: reverseCleared >= n
    });
  });

  [1, 3, 5, 10, 15, 25, 35, 50, 75, 100, 150, 200, 250, 300, 365].forEach(n => {
    list.push({
      cat: "daily",
      title: `☣️ Mutator Challenger (${n})`,
      desc: `Solve ${n} Daily Mutator puzzles.`,
      unlocked: eliteCleared >= n
    });
  });

  [1, 3, 5, 10, 15, 25, 35, 50, 75, 100, 150, 200, 250, 300, 365].forEach(n => {
    list.push({
      cat: "daily",
      title: `⛳ Daily Golf Pro (${n})`,
      desc: `Solve ${n} Daily Golf holes.`,
      unlocked: dailyGolfCleared >= n
    });
  });

  [1, 3, 5, 10, 15, 25, 40, 60, 80, 100].forEach(n => {
    list.push({
      cat: "daily",
      title: `👑 Daily Trifecta x${n}`,
      desc: `Clear Qu0x!, !x0uQ, and Mutator on the same day (${n} days).`,
      unlocked: trifectaDays >= n
    });
  });

  for (let w = 0; w < 20; w++) {
    const startIdx = w * LEVELS_PER_WORLD;
    let clearedInWorld = 0;
    for (let i = startIdx; i < startIdx + LEVELS_PER_WORLD; i++) {
      if (campaignStars[i]) clearedInWorld++;
    }
    list.push({
      cat: "campaign",
      title: `🗺️ World ${w + 1} Conqueror: ${worldNames[w]}`,
      desc: `Clear all 50 levels in World ${w + 1} (${clearedInWorld}/50).`,
      unlocked: clearedInWorld >= 50
    });
  }

  golfCourses.forEach((c, cIdx) => {
    const best = golfStats.courseBests[c.id];
    let bestDesc = `Complete an 18-hole round on ${c.name}.`;
    if (best !== undefined) {
      const cPar = getCourseTotalPar(cIdx);
      const rel = best - cPar;
      const relStr = rel === 0 ? "E" : (rel > 0 ? `+${rel}` : `${rel}`);
      bestDesc = `Completed! Saved Best: ${relStr} (Par ${cPar}) — ${best} strokes.`;
    }
    list.push({
      cat: "golf",
      title: `⛳ Course Finisher: ${c.name}`,
      desc: bestDesc,
      unlocked: best !== undefined
    });
  });

  [1, 5, 10, 15, 20, 25].forEach(cCount => {
    list.push({
      cat: "golf",
      title: `🏌️ Tour Explorer (${cCount}/${golfCourses.length} Courses)`,
      desc: `Record a saved 18-hole score on ${cCount} different courses.`,
      unlocked: golfCoursesCleared >= cCount
    });
  });
  [1, 5, 10, 25, 50].forEach(rCount => {
    list.push({
      cat: "golf",
      title: `🏆 Club Regular (${rCount} Rounds)`,
      desc: `Finish ${rCount} full 18-hole rounds of Golf.`,
      unlocked: golfStats.rounds >= rCount
    });
  });
  [1, 10, 25, 50, 100].forEach(bCount => {
    list.push({
      cat: "golf",
      title: `🦅 Birdie Hunter (${bCount})`,
      desc: `Score ${bCount} career Birdies or Eagles (under Par).`,
      unlocked: golfStats.underPar >= bCount
    });
  });

  const sprintThresholds = [
    { key: "5", fastMs: 120000, proMs: 75000 },
    { key: "10", fastMs: 270000, proMs: 165000 },
    { key: "15", fastMs: 420000, proMs: 270000 },
    { key: "25", fastMs: 750000, proMs: 480000 },
    { key: "50", fastMs: 1620000, proMs: 1080000 }
  ];
  sprintThresholds.forEach(sp => {
    const rec = timedRecords[sp.key];
    list.push({
      cat: "timed",
      title: `⏱️ ${sp.key}-Sprint Finisher`,
      desc: `Complete a ${sp.key}-Qu0x! Timed Sprint.`,
      unlocked: rec !== null
    });
    list.push({
      cat: "timed",
      title: `⚡ ${sp.key}-Sprint Speedster`,
      desc: `Finish ${sp.key} Qu0x!s under ${formatTimeMs(sp.fastMs)}.`,
      unlocked: rec !== null && rec <= sp.fastMs
    });
    list.push({
      cat: "timed",
      title: `🚀 ${sp.key}-Sprint World Class`,
      desc: `Finish ${sp.key} Qu0x!s under ${formatTimeMs(sp.proMs)}.`,
      unlocked: rec !== null && rec <= sp.proMs
    });
  });

  [1, 5, 15, 30, 60, 100].forEach(sb => {
    list.push({
      cat: "sandbox",
      title: `🧪 Mad Scientist (${sb})`,
      desc: `Solve ${sb} custom boards in Sandbox Mode.`,
      unlocked: sandboxSolvedCount >= sb
    });
  });

  return list;
}

function updateStatsModal() {
  const dailyCleared = getValidDailyCount(bestScores, true);
  const reverseCleared = getValidDailyCount(lockedReverseDays, false);
  const eliteCleared = getValidDailyCount(bestEliteScores, true);
  const dailyGolfCleared = getValidDailyCount(lockedDailyGolfDays, false);
  const campCleared = Object.keys(campaignStars).length;
  const golfCoursesCleared = Object.keys(golfStats.courseBests).length;
  const totalQu0x = getGlobalTotalQu0xSolved();
  const { currentStreak, bestStreak } = computeDailyStreaks();

  document.getElementById("statTotalQu0x").innerText = totalQu0x;
  document.getElementById("statDailyStreak").innerText = `🔥 ${currentStreak}`;
  document.getElementById("statBestStreak").innerText = `🏆 ${bestStreak}`;
  document.getElementById("statDailySolved").innerText = dailyCleared;
  document.getElementById("statReverseSolved").innerText = reverseCleared;
  document.getElementById("statEliteSolved").innerText = eliteCleared;
  document.getElementById("statDailyGolfSolved").innerText = dailyGolfCleared;
  document.getElementById("statCampaignLvl").innerText = `${campCleared} / 1000`;
  const q9StatEl = document.getElementById("statQu0x9Cleared"); if (q9StatEl) q9StatEl.innerText = `${countQu0x9Cleared()} / ${TOTAL_QU0X9_LEVELS}`;
  document.getElementById("statGolfCourses").innerText = `${golfCoursesCleared} / ${golfCourses.length}`;
  renderDailyHeatmap();

  const allAchs = buildAllAchievements();
  const unlockedCount = allAchs.filter(a => a.unlocked).length;
  if (typeof syncAllProgressAchievements === "function") syncAllProgressAchievements(true);
  const achCtrEl = document.getElementById("achUnlockedCounter"); if (achCtrEl && typeof ALL_750_ACHIEVEMENTS !== "undefined") achCtrEl.innerText = `${countUnlockedAchievements()} / ${ALL_750_ACHIEVEMENTS.length}`; if (typeof renderAchievementsUI === "function") renderAchievementsUI();

  const filterEl = document.getElementById("achFilterSelect"); const filter = filterEl ? filterEl.value : "all";
  const filtered = filter === "all" ? allAchs : allAchs.filter(a => a.cat === filter);

  const list = document.getElementById("achievementsList");
  if (!list) return;
  list.innerHTML = "";
  filtered.forEach(a => {
    const div = document.createElement("div");
    div.className = `ach-item ${a.unlocked ? "unlocked" : ""}`;
    div.innerHTML = `
      <div>
        <div class="ach-title">${a.title}</div>
        <div class="ach-desc">${a.desc}</div>
      </div>
      <div>${a.unlocked ? "✅" : "🔒"}</div>
    `;
    list.appendChild(div);
  });
}

const _legacyAchFilterEl = document.getElementById("achFilterSelect");
if (_legacyAchFilterEl) {
  _legacyAchFilterEl.addEventListener("change", () => {
    updateStatsModal();
  });
}

function toggleStatsModal(show) {
  const modal = document.getElementById("statsModal");
  if (show) {
    updateStatsModal();
    modal.classList.remove("hidden");
  } else {
    modal.classList.add("hidden");
  }
}

document.getElementById("openStatsBtn").onclick = () => toggleStatsModal(true);
document.getElementById("closeStatsBtn").onclick = () => toggleStatsModal(false);
document.getElementById("statsModal").onclick = (e) => {
  if (e.target.id === "statsModal") toggleStatsModal(false);
};

document.getElementById("openHelpBtn").onclick = () => {
  const details = document.getElementById("instructionsBox");
  details.open = !details.open;
  details.scrollIntoView({ behavior: "smooth", block: "nearest" });
};

document.getElementById("resetProgressBtn").onclick = () => {
  if (confirm("Delete EVERYTHING saved in this browser?\n\nThis erases your achievements, every saved profile, all scores, streaks, golf bests, records and settings.") &&
      confirm("Last chance: this cannot be undone. Delete it all?")) {
    localStorage.clear();
    location.reload();
  } else {
    unlockAchievement("new_this_button");
  }
};

// ==================== CELEBRATIONS (FIRE / ICE / TOXIC SLUDGE) ====================
let celebrationTimeoutId = null;

function launchCelebrationFX(modeType) {
  const overlay = document.getElementById("celebrationOverlay");
  const container = document.getElementById("celebrationParticles");
  const floor = document.getElementById("celebrationFloor");
  if (!overlay || !container) return;

  if (celebrationTimeoutId) {
    clearTimeout(celebrationTimeoutId);
    celebrationTimeoutId = null;
  }

  container.innerHTML = "";
  overlay.classList.remove("hidden");

  document.body.classList.remove("screen-flash-blaze", "screen-flash-ice", "screen-flash-toxic", "screen-flash-golf");
  if (floor) floor.classList.remove("floor-ice", "floor-toxic", "floor-golf");
  void document.body.offsetWidth;

  if (modeType === "reverse") {
    // ===== ICE & BLIZZARD CELEBRATION (!x0uQ) =====
    document.body.classList.add("screen-flash-ice");
    if (floor) floor.classList.add("floor-ice");

    const iceIcons = ["❄️", "❄️", "🧊", "🌨️", "💠", "✨", "🌬️"];
    for (let i = 0; i < 42; i++) {
      const el = document.createElement("span");
      el.className = "falling-ice";
      el.innerText = iceIcons[i % iceIcons.length];
      el.style.left = `${Math.random() * 98}%`;
      el.style.fontSize = `${1.4 + Math.random() * 2.0}rem`;
      el.style.setProperty("--dur", `${2.0 + Math.random() * 1.5}s`);
      el.style.setProperty("--drift", `${(Math.random() - 0.5) * 110}px`);
      el.style.animationDelay = `${Math.random() * 0.7}s`;
      container.appendChild(el);
    }

    if (typeof confetti === "function") {
      const iceColors = ["#e0fbfc", "#90e0ef", "#00b4d8", "#0077b6", "#caf0f8", "#ffffff"];
      // Gentle falling snow / frost crystals from the top across the screen
      confetti({
        particleCount: 110,
        angle: 270,
        spread: 150,
        startVelocity: 24,
        gravity: 0.55,
        scalar: 1.05,
        colors: iceColors,
        origin: { x: 0.5, y: 0.05 }
      });
      setTimeout(() => {
        confetti({
          particleCount: 80,
          angle: 260,
          spread: 130,
          startVelocity: 22,
          gravity: 0.5,
          colors: iceColors,
          origin: { x: 0.25, y: 0.05 }
        });
        confetti({
          particleCount: 80,
          angle: 280,
          spread: 130,
          startVelocity: 22,
          gravity: 0.5,
          colors: iceColors,
          origin: { x: 0.75, y: 0.05 }
        });
      }, 320);
    }
  } else if (modeType === "elite") {
    // ===== TOXIC SLUDGE & RADIOACTIVE BUBBLES CELEBRATION (Mutator) =====
    document.body.classList.add("screen-flash-toxic");
    if (floor) floor.classList.add("floor-toxic");

    // Top ceiling neon sludge drips
    for (let d = 0; d < 16; d++) {
      const drip = document.createElement("div");
      drip.className = "toxic-drip-top";
      drip.style.left = `${3 + d * 6.2 + (Math.random() * 2 - 1)}%`;
      drip.style.height = `${55 + Math.random() * 65}px`;
      drip.style.setProperty("--dur", `${2.1 + Math.random() * 0.9}s`);
      drip.style.animationDelay = `${Math.random() * 0.35}s`;
      container.appendChild(drip);
    }

    // Rising glowing neon green sludge bubbles
    for (let b = 0; b < 28; b++) {
      const bubble = document.createElement("div");
      bubble.className = "toxic-bubble";
      const size = 14 + Math.random() * 28;
      bubble.style.width = `${size}px`;
      bubble.style.height = `${size}px`;
      bubble.style.left = `${Math.random() * 98}%`;
      bubble.style.setProperty("--dur", `${1.7 + Math.random() * 1.4}s`);
      bubble.style.setProperty("--drift", `${(Math.random() - 0.5) * 85}px`);
      bubble.style.animationDelay = `${Math.random() * 0.7}s`;
      container.appendChild(bubble);
    }

    // Toxic symbols & radioactive icons
    const toxicIcons = ["☣️", "🧪", "🟢", "💚", "⚡", "☢️"];
    for (let i = 0; i < 22; i++) {
      const el = document.createElement("span");
      el.className = "toxic-emoji";
      el.innerText = toxicIcons[i % toxicIcons.length];
      el.style.left = `${Math.random() * 96}%`;
      el.style.fontSize = `${1.6 + Math.random() * 1.8}rem`;
      el.style.setProperty("--dur", `${1.8 + Math.random() * 1.3}s`);
      el.style.setProperty("--drift", `${(Math.random() - 0.5) * 95}px`);
      el.style.animationDelay = `${Math.random() * 0.6}s`;
      container.appendChild(el);
    }

    if (typeof confetti === "function") {
      const toxicColors = ["#39ff14", "#70e000", "#ccff33", "#38b000", "#008000", "#adff2f"];
      confetti({
        particleCount: 120,
        spread: 100,
        startVelocity: 44,
        shapes: ["circle"],
        scalar: 1.25,
        colors: toxicColors,
        origin: { x: 0.5, y: 0.68 }
      });
      setTimeout(() => {
        confetti({
          particleCount: 70,
          angle: 75,
          spread: 70,
          startVelocity: 46,
          shapes: ["circle"],
          colors: toxicColors,
          origin: { x: 0.2, y: 0.85 }
        });
        confetti({
          particleCount: 70,
          angle: 105,
          spread: 70,
          startVelocity: 46,
          shapes: ["circle"],
          colors: toxicColors,
          origin: { x: 0.8, y: 0.85 }
        });
      }, 260);
    }
  } else if (modeType === "dailygolf" || modeType === "golf") {
    // ===== GOLF & FAIRWAY GRASS CELEBRATION (Daily Golf & Golf 18 holes) =====
    document.body.classList.add("screen-flash-golf");
    if (floor) floor.classList.add("floor-golf");

    // Sprouting swaying fairway grass blades along the bottom
    for (let g = 0; g < 65; g++) {
      const blade = document.createElement("div");
      blade.className = "grass-blade";
      blade.style.left = `${(g / 65) * 100 + (Math.random() * 1.4 - 0.7)}%`;
      blade.style.height = `${48 + Math.random() * 82}px`;
      blade.style.width = `${6 + Math.random() * 7}px`;
      blade.style.setProperty("--dur", `${2.1 + Math.random() * 0.9}s`);
      blade.style.setProperty("--sway", `${(Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 12)}deg`);
      blade.style.animationDelay = `${Math.random() * 0.3}s`;
      container.appendChild(blade);
    }

    // Arcing golf balls, flags, clovers, and trophies
    const golfIcons = ["⛳", "🏌️", "⚪", "🍀", "🌿", "🏆", "🌱"];
    for (let i = 0; i < 28; i++) {
      const el = document.createElement("span");
      el.className = "golf-particle";
      el.innerText = golfIcons[i % golfIcons.length];
      el.style.left = `${10 + Math.random() * 80}%`;
      el.style.fontSize = `${1.5 + Math.random() * 1.8}rem`;
      el.style.setProperty("--dur", `${1.8 + Math.random() * 1.1}s`);
      el.style.setProperty("--drift", `${(Math.random() - 0.5) * 180}px`);
      el.style.animationDelay = `${Math.random() * 0.55}s`;
      container.appendChild(el);
    }

    if (typeof confetti === "function") {
      const golfColors = ["#2d6a4f", "#40916c", "#52b788", "#95d5b2", "#ffd166", "#ffffff"];
      confetti({
        particleCount: 115,
        spread: 85,
        startVelocity: 46,
        colors: golfColors,
        origin: { x: 0.5, y: 0.65 }
      });
      setTimeout(() => {
        confetti({
          particleCount: 65,
          angle: 65,
          spread: 55,
          startVelocity: 48,
          colors: golfColors,
          origin: { x: 0.15, y: 0.78 }
        });
        confetti({
          particleCount: 65,
          angle: 115,
          spread: 55,
          startVelocity: 48,
          colors: golfColors,
          origin: { x: 0.85, y: 0.78 }
        });
      }, 240);
    }
  } else {
    // ===== CLASSIC FIRE, CONFETTI & FIREWORKS CELEBRATION (Daily Qu0x! & Arcade) =====
    document.body.classList.add("screen-flash-blaze");

    const flameIcons = ["🔥", "🔥", "🔥", "💥", "✨", "⚡", "🧨", "🌟"];
    for (let i = 0; i < 34; i++) {
      const el = document.createElement("span");
      el.className = "rising-flame";
      el.innerText = flameIcons[i % flameIcons.length];
      el.style.left = `${Math.random() * 98}%`;
      el.style.fontSize = `${1.6 + Math.random() * 2.1}rem`;
      el.style.setProperty("--dur", `${1.6 + Math.random() * 1.5}s`);
      el.style.setProperty("--drift", `${(Math.random() - 0.5) * 90}px`);
      el.style.animationDelay = `${Math.random() * 0.65}s`;
      container.appendChild(el);
    }

    if (typeof confetti === "function") {
      const fireColors = ["#ff4500", "#ff8c00", "#ffd700", "#ff007f", "#00e5ff", "#a200ff", "#2ecc71"];

      confetti({
        particleCount: 130,
        spread: 95,
        startVelocity: 48,
        colors: fireColors,
        origin: { x: 0.5, y: 0.58 }
      });

      setTimeout(() => {
        confetti({
          particleCount: 75,
          angle: 60,
          spread: 65,
          startVelocity: 52,
          colors: fireColors,
          origin: { x: 0.05, y: 0.72 }
        });
        confetti({
          particleCount: 75,
          angle: 120,
          spread: 65,
          startVelocity: 52,
          colors: fireColors,
          origin: { x: 0.95, y: 0.72 }
        });
      }, 220);

      setTimeout(() => {
        confetti({
          particleCount: 85,
          spread: 360,
          ticks: 90,
          gravity: 0.75,
          scalar: 1.15,
          colors: fireColors,
          origin: { x: 0.28, y: 0.28 }
        });
        confetti({
          particleCount: 85,
          spread: 360,
          ticks: 90,
          gravity: 0.75,
          scalar: 1.15,
          colors: fireColors,
          origin: { x: 0.72, y: 0.28 }
        });
      }, 520);
    }
  }

  celebrationTimeoutId = setTimeout(() => {
    overlay.classList.add("hidden");
    container.innerHTML = "";
  }, 3100);
}

function applyQu0xBannerStyle(seedVal) {
  const rand = mulberry32(seedVal + 1);
  const emoji1 = celebrationEmojis[Math.floor(rand() * celebrationEmojis.length)];
  const emoji2 = celebrationEmojis[Math.floor(rand() * celebrationEmojis.length)];

  qu0xAnimation.classList.remove("celeb-theme-ice", "celeb-theme-toxic", "celeb-theme-golf");

  if (currentMode === "daily") {
    qu0xAnimation.innerHTML = `
      <span class="emoji">🔥${emoji1}</span>
      <img src="qu0x-logo2.png" alt="Qu0x!" class="celeb-logo-hero" />
      <span class="emoji">${emoji2}🔥</span>
    `;
  } else if (currentMode === "reverse") {
    qu0xAnimation.classList.add("celeb-theme-ice");
    qu0xAnimation.innerHTML = `
      <span class="emoji">❄️🧊</span>
      <img src="qu0x-logo2.png" alt="!x0uQ" class="celeb-logo-hero logo-reversed" />
      <span class="emoji">🧊❄️</span>
    `;
  } else if (currentMode === "elite") {
    qu0xAnimation.classList.add("celeb-theme-toxic");
    qu0xAnimation.innerHTML = `
      <span class="emoji">☣️🧪</span>
      <img src="qu0x-logo2.png" alt="Mutator Qu0x!" class="celeb-logo-hero logo-toxic" />
      <span class="emoji">🧪☣️</span>
    `;
  } else if (currentMode === "dailygolf" || currentMode === "golf") {
    qu0xAnimation.classList.add("celeb-theme-golf");
    qu0xAnimation.innerHTML = `
      <span class="emoji">⛳🌿</span>
      <img src="qu0x-logo2.png" alt="Daily Golf Qu0x!" class="celeb-logo-hero logo-golf" />
      <span class="emoji">🏌️🏆</span>
    `;
  } else {
    qu0xAnimation.innerHTML = `
      <span class="emoji">🔥${emoji1}</span>
      <span style="font-weight:900; letter-spacing:2px;">Qu0x!</span>
      <span class="emoji">${emoji2}🔥</span>
    `;
  }
}

// Golf win animation: the ball rolls in and drops into the cup (Daily Golf and every course hole)
// Name and colour of a Daily Golf score, shown when the ball drops
function golfPuttScore(diff) {
  if (diff <= -3) return [`Albatross ${diff}`, "#c084fc"];
  const named = { "-2": ["Eagle -2", "#60a5fa"], "-1": ["Birdie -1", "#4ade80"], "0": ["Par", "#fde047"],
    "1": ["Bogey +1", "#fb923c"], "2": ["Double Bogey +2", "#f87171"], "3": ["Triple Bogey +3", "#dc2626"] };
  return named[diff] || [`+${diff}`, "#d1d5db"];
}
function showGolfPutt(diff) {
  document.getElementById("golfPutt")?.remove();
  const el = document.createElement("div");
  el.id = "golfPutt";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<svg viewBox="0 0 220 160">
    <defs><clipPath id="puttClip"><path d="M0 0H220V118H163C163 122 157 124 150 124S137 122 137 118H0Z"/></clipPath></defs>
    <ellipse cx="110" cy="122" rx="106" ry="30" fill="#2e8b43"/>
    <ellipse cx="110" cy="119" rx="92" ry="23" fill="#46ad58"/>
    <ellipse cx="150" cy="118" rx="13" ry="5.5" fill="#10240f"/>
    <g class="putt-flag">
      <rect x="149" y="34" width="2.5" height="84" fill="#f4f4f4"/>
      <path d="M151.5 36L182 46L151.5 57Z" fill="#e0342c"/>
    </g>
    <g clip-path="url(#puttClip)">
      <g class="putt-ball">
        <circle cx="30" cy="111" r="7.5" fill="#fff" stroke="#9aa" stroke-width=".8"/>
        <circle cx="28" cy="109" r="1" fill="#c5ccd3"/><circle cx="33" cy="110" r="1" fill="#c5ccd3"/><circle cx="30" cy="114" r="1" fill="#c5ccd3"/>
      </g>
    </g>
    <path d="M137 118C137 121 143 123.5 150 123.5S163 121 163 118" fill="none" stroke="#e8f5e9" stroke-width="1.4"/>
    <text class="putt-text" x="110" y="22" text-anchor="middle">IN THE HOLE!</text>
    <text class="putt-text putt-score" x="110" y="184" text-anchor="middle" style="fill:${golfPuttScore(diff)[1]}">${golfPuttScore(diff)[0]}</text>
  </svg>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2400);
}

let lastDailyGolfDiff = 0;
function animateQu0x(seedVal) {
  applyQu0xBannerStyle(seedVal);
  qu0xAnimation.classList.remove("hidden");
  const modeSoundMap = {
    daily: "win_daily",
    reverse: "win_reverse",
    elite: "win_elite",
    dailygolf: "win_golf",
    golf: "win_golf"
  };
  if (currentMode === "dailygolf") showGolfPutt(lastDailyGolfDiff);
  if (currentMode === "reverse") showVaultOpen();
  playSoundFX(modeSoundMap[currentMode] || "win_daily");

  launchCelebrationFX(currentMode);

  setTimeout(() => {
    if (!isCurrentPuzzleLocked()) {
      qu0xAnimation.classList.add("hidden");
    }
  }, 3100);
}

function showQu0xBanner(seedVal) {
  applyQu0xBannerStyle(seedVal);
  qu0xAnimation.classList.remove("hidden");
}

// ==================== MASTER GAME RENDERER ====================
function renderGame(day) {
  maxDay = getDayIndex(new Date());
  currentDay = Math.max(0, Math.min(day, maxDay));
  generatePuzzle(currentDay);
  updateDayNavControls();
  if (typeof updateConstraintButtonStates === "function") {
    updateConstraintButtonStates();
  }

  const locked = isCurrentPuzzleLocked();
  if (locked && currentMode === "reverse" && lockedReverseDays[currentDay]?.tokens) {
    reverseTokens = JSON.parse(JSON.stringify(lockedReverseDays[currentDay].tokens));
    activeSlotIdx = -1;
  }

  renderDice();

  if (isSlotMode()) {
    renderSlotExpressionBox();
    evaluateExpression();
  } else {
    expressionBox.classList.remove("reverse-formula-flow");
    expressionBox.style.fontSize = "";
    if (locked) {
      const savedExpr = currentMode === "daily"
        ? lockedDays[currentDay]?.expression
        : lockedEliteDays[currentDay]?.expression;
      expressionBox.innerText = savedExpr || "";
      evaluateExpression();
    } else if (currentMode === "dailygolf" && lockedDailyGolfDays[currentDay]) {
      const dgSaved = lockedDailyGolfDays[currentDay];
      if (!isSavedDailyGolfValidForBoard(dgSaved, diceValues, target, activeConstraints?.blockedOps || [])) {
        delete lockedDailyGolfDays[currentDay];
        localStorage.setItem("qu0xLockedDailyGolfDays", JSON.stringify(lockedDailyGolfDays));
        populateDropdown();
        expressionBox.innerText = "";
        evaluationBox.innerText = "?";
      } else if (dailyGolfReplayingDay !== currentDay) {
        loadDailyGolfExpressionOntoBoard(dgSaved.expression);
      } else {
        expressionBox.innerText = "";
        evaluationBox.innerText = "?";
      }
    } else {
      expressionBox.innerText = "";
      evaluationBox.innerText = "?";
    }
    updateDailyGolfSolvedUI(currentDay);
  }

  targetBox.innerText = `🎯 Target: ${target}`;

  document.getElementById("dailyBestScore").innerText =
    bestScores[currentDay] !== undefined ? `${bestScores[currentDay]}` : "N/A";
  const dailyDone = getValidDailyCount(bestScores, true);
  document.getElementById("completionRatio").innerText = `${dailyDone}/${maxDay + 1}`;

  const reverseDoneCount = getValidDailyCount(lockedReverseDays, false);
  document.getElementById("reverseStatusText").innerText = lockedReverseDays[currentDay] ? "⭐ Solved" : "Unsolved";
  document.getElementById("reverseCompletionRatio").innerText = `${reverseDoneCount}/${maxDay + 1}`;

  document.getElementById("eliteBestScore").innerText =
    bestEliteScores[currentDay] !== undefined ? `${bestEliteScores[currentDay]}` : "N/A";
  const eliteDone = getValidDailyCount(bestEliteScores, true);
  document.getElementById("eliteCompletionRatio").innerText = `${eliteDone}/${maxDay + 1}`;

  const dgEntry = lockedDailyGolfDays[currentDay];
  if (dgEntry) {
    const tier = getGolfScoreTier(dgEntry.strokes, dgEntry.par);
    document.getElementById("dailyGolfTodayBest").innerText = `${dgEntry.strokes} strokes — ${tier.short}`;
  } else {
    document.getElementById("dailyGolfTodayBest").innerText = "Unsolved";
  }
  const dgDone = getValidDailyCount(lockedDailyGolfDays, false);
  let dgParOrBetter = 0;
  for (let d = 0; d <= maxDay; d++) {
    if (lockedDailyGolfDays[d] && lockedDailyGolfDays[d].strokes <= lockedDailyGolfDays[d].par) {
      dgParOrBetter++;
    }
  }
  document.getElementById("dailyGolfCompletionRatio").innerText = `${dgDone}/${maxDay + 1}`;
  document.getElementById("dailyGolfParClears").innerText = `${dgParOrBetter}`;

  const { currentStreak, atRiskToday } = computeDailyStreaks();
  const qu0xStreak = computeStreakForPredicate(d => bestScores[d] === 0).currentStreak;
  const reverseStreak = computeStreakForPredicate(d => lockedReverseDays[d]?.score === 0).currentStreak;
  const eliteStreak = computeStreakForPredicate(d => bestEliteScores[d] === 0).currentStreak;
  const golfDailyStreak = computeStreakForPredicate(d => isDailyGolfBeaten(lockedDailyGolfDays[d])).currentStreak;

  const streakBadgeEl = document.getElementById("headerStreakBadge");
  if (streakBadgeEl) {
    if (currentStreak > 0 && atRiskToday) {
      streakBadgeEl.innerText = `⏳ ${currentStreak}`;
      streakBadgeEl.title = `Streak at risk (${currentStreak} day${currentStreak === 1 ? "" : "s"}) — solve any Daily mode today to keep it alive!`;
    } else {
      streakBadgeEl.innerText = `🔥 ${currentStreak}`;
      streakBadgeEl.title = currentStreak > 0
        ? `Active Daily Streak: ${currentStreak} day${currentStreak === 1 ? "" : "s"}!`
        : "Solve any Daily puzzle today to start a streak!";
    }
  }
  document.getElementById("dailyStreakText").innerText = `🔥 ${qu0xStreak} Day${qu0xStreak === 1 ? "" : "s"}`;
  document.getElementById("reverseStreakText").innerText = `🔥 ${reverseStreak} Day${reverseStreak === 1 ? "" : "s"}`;
  document.getElementById("eliteStreakText").innerText = `🔥 ${eliteStreak} Day${eliteStreak === 1 ? "" : "s"}`;
  const dgStreakEl = document.getElementById("dailyGolfStreakText");
  if (dgStreakEl) {
    dgStreakEl.innerText = `🔥 ${golfDailyStreak} Day${golfDailyStreak === 1 ? "" : "s"}`;
  }

  const globalTotal = getGlobalTotalQu0xSolved();
  document.querySelectorAll(".global-total-qu0x").forEach(el => {
    el.innerText = globalTotal;
  });

  document.getElementById("sbSolvedCount").innerText = sandboxSolvedCount;

  expressionBox.style.pointerEvents = locked ? "none" : "auto";

  if (locked) {
    const seedOffset = currentMode === "elite" ? 9999 : (currentMode === "reverse" ? 4444 : 0);
    showQu0xBanner(day + seedOffset);
    document.getElementById("shareBtn").classList.remove("hidden");
  } else if (currentMode === "dailygolf" && isDailyGolfBeaten(lockedDailyGolfDays[day])) {
    qu0xAnimation.classList.add("hidden");
    document.getElementById("shareBtn").classList.remove("hidden");
  } else {
    qu0xAnimation.classList.add("hidden");
    document.getElementById("shareBtn").classList.add("hidden");
  }

  if (currentMode === "campaign") renderCampaignUI();
  if (currentMode === "timed") updateTimedScoreboard();
  if (currentMode === "golf") renderGolfUI();
  if (currentMode === "weekly100") renderWeekly100UI();
  if (currentMode === "qu0x9") renderQu0x9UI();

  updateConstraintButtonStates();
  updateDailyModeTabStyles();
}

// ==================== MODE SWITCHING ====================
function updateModeRulesList(mode) {
  document.querySelectorAll("#modeRulesList li").forEach(li => {
    const modes = (li.getAttribute("data-modes") || "").split(/\s+/);
    const show = modes.includes("all") || modes.includes(mode);
    li.classList.toggle("hidden", !show);
  });
}

// Modes opened since the page loaded ("Look at All Those Chickens")
const modesOpened = new Set();
let modeHopsWithoutSolving = 0;

function switchMode(newMode) {
  modesOpened.add(currentMode).add(newMode);
  if (newMode !== currentMode && diceValues.length) (window.leftPuzzles = window.leftPuzzles || new Set()).add(currentMode + ":" + diceValues.join() + ":" + target);
  if (newMode !== currentMode && ++modeHopsWithoutSolving >= 3) unlockAchievement("mov_clueless_as_if");
  if ([...document.querySelectorAll(".mode-tab")].every(t => modesOpened.has(t.dataset.mode))) {
    unlockAchievement("ui_all_chickens");
  }
  if (timedInterval) {
    clearInterval(timedInterval);
    timedInterval = null;
    timedActive = false;
  }
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
    if (countdownActive && newMode !== currentMode) unlockAchievement("mov_bttf_tree");
    countdownActive = false;
  }

  currentMode = newMode;
  dailyGolfReplayingDay = null;
  clearLightning();
  drawTowerClock(60000);

  document.querySelectorAll(".mode-tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.mode === newMode);
  });

  updateModeRulesList(newMode);

  const isDayMode = newMode === "daily" || newMode === "reverse" || newMode === "elite" || newMode === "dailygolf";
  document.getElementById("dayNavPanel").classList.toggle("hidden", !isDayMode);
  document.getElementById("eliteRuleRow").classList.toggle("hidden", newMode !== "elite");
  document.getElementById("reverseHintRow").classList.toggle("hidden", newMode !== "reverse");
  document.getElementById("dailyGolfRow").classList.toggle("hidden", newMode !== "dailygolf");
  document.getElementById("dailyGolfTierStrip").classList.toggle("hidden", newMode !== "dailygolf");
  const dgBanner = document.getElementById("dailyGolfSolvedBanner");
  if (dgBanner && newMode !== "dailygolf") dgBanner.classList.add("hidden");

  const toast = document.getElementById("golfHoleToast");
  if (toast) toast.classList.add("hidden");

  const titles = {
    daily: "🎲 Daily Qu0x! Puzzle (Target 1–100)",
    reverse: "🔄 Daily !x0uQ Puzzle (Target 1–120)",
    elite: "☣️ Daily Mutator Challenge",
    dailygolf: "⛳ Daily Golf Hole (Replay to Beat Par!)"
  };
  if (titles[newMode]) {
    document.getElementById("modeBannerTitle").innerText = titles[newMode];
  }

  document.getElementById("weekly100Panel").classList.toggle("hidden", newMode !== "weekly100");
  targetBox.classList.toggle("hidden", newMode === "weekly100");
  document.getElementById("qu0x9Panel").classList.toggle("hidden", newMode !== "qu0x9");
  document.getElementById("timedPanel").classList.toggle("hidden", newMode !== "timed");
  document.getElementById("countdownPanel").classList.toggle("hidden", newMode !== "countdown");
  document.getElementById("campaignPanel").classList.toggle("hidden", newMode !== "campaign");
  document.getElementById("golfPanel").classList.toggle("hidden", newMode !== "golf");
  document.getElementById("sandboxPanel").classList.toggle("hidden", newMode !== "sandbox");

  document.getElementById("dailyScoreboard").classList.toggle("hidden", newMode !== "daily");
  document.getElementById("reverseScoreboard").classList.toggle("hidden", newMode !== "reverse");
  document.getElementById("eliteScoreboard").classList.toggle("hidden", newMode !== "elite");
  document.getElementById("dailyGolfScoreboard").classList.toggle("hidden", newMode !== "dailygolf");
  document.getElementById("weekly100Scoreboard").classList.toggle("hidden", newMode !== "weekly100");
  document.getElementById("qu0x9Scoreboard").classList.toggle("hidden", newMode !== "qu0x9");
  document.getElementById("timedScoreboard").classList.toggle("hidden", newMode !== "timed");
  document.getElementById("countdownScoreboard").classList.toggle("hidden", newMode !== "countdown");
  document.getElementById("campaignScoreboard").classList.toggle("hidden", newMode !== "campaign");
  document.getElementById("golfScoreboard").classList.toggle("hidden", newMode !== "golf");
  document.getElementById("sandboxScoreboard").classList.toggle("hidden", newMode !== "sandbox");

  if (isDayMode) {
    maxDay = getDayIndex(new Date());
    if (currentDay > maxDay) currentDay = maxDay;
    if (currentDay < 0) currentDay = 0;
    populateDropdown();
  }

  if (newMode === "campaign") {
    currentCampaignIdx = getHighestUnlockedCampaignIdx();
    browserWorldIdx = Math.floor(currentCampaignIdx / LEVELS_PER_WORLD);
  }

  if (newMode === "weekly100") {
    maxWeekIdx = getWeekIndex(new Date());
    currentWeekIdx = maxWeekIdx;
    lastWeekly100SolvedNum = null;
  }

  if (newMode === "golf") {
    initGolfCourseRound(activeGolfCourseIdx, false);
  }

  if (newMode === "timed") {
    const fmt = document.getElementById("timedGoalSelect").value;
    document.getElementById("timedProgress").innerText = `0 / ${fmt}`;
    document.getElementById("timedClock").innerText = "00:00.0";
    document.getElementById("startTimedBtn").innerText = "▶ Start";
    document.getElementById("skipTimedBtn").classList.add("hidden");
  }
  if (newMode === "countdown") {
    document.getElementById("countdownScore").innerText = "0";
    document.getElementById("countdownClock").innerText = "01:00.0";
    document.getElementById("startCountdownBtn").innerText = "▶ Start Countdown";
    document.getElementById("skipCountdownBtn").classList.add("hidden");
    updateCountdownScoreboard();
  }

  renderGame(currentDay);
}

document.querySelectorAll(".mode-tab").forEach(tab => {
  tab.addEventListener("click", () => switchMode(tab.dataset.mode));
});

// ==================== DAILY SUITE NAVIGATION & SHARE ====================
function updateDayNavControls() {
  maxDay = getDayIndex(new Date());
  if (currentDay > maxDay) currentDay = maxDay;
  if (currentDay < 0) currentDay = 0;

  const prevBtn = document.getElementById("prevDay");
  const nextBtn = document.getElementById("nextDay");
  if (prevBtn) prevBtn.disabled = currentDay <= 0;
  if (nextBtn) nextBtn.disabled = currentDay >= maxDay;
  if (dropdown && dropdown.options.length > 0) {
    dropdown.value = String(currentDay);
  }
}

document.getElementById("prevDay").onclick = () => {
  maxDay = getDayIndex(new Date());
  if (currentDay > 0) {
    dailyGolfReplayingDay = null;
    currentDay = currentDay - 1;
    populateDropdown();
    renderGame(currentDay);
  }
};

document.getElementById("nextDay").onclick = () => {
  maxDay = getDayIndex(new Date());
  if (currentDay < maxDay) {
    dailyGolfReplayingDay = null;
    currentDay = currentDay + 1;
    populateDropdown();
    renderGame(currentDay);
  }
};

function populateDropdown() {
  dropdown.innerHTML = "";
  for (let i = 0; i <= maxDay; i++) {
    const option = document.createElement("option");
    option.value = i;
    let isSolved = false;
    let icon = "⭐ ";
    if (currentMode === "elite") {
      isSolved = lockedEliteDays[i] && lockedEliteDays[i].score === 0;
      icon = "☣️ ";
    } else if (currentMode === "reverse") {
      isSolved = lockedReverseDays[i] && lockedReverseDays[i].score === 0;
      icon = "🔄 ";
    } else if (currentMode === "dailygolf") {
      isSolved = isDailyGolfBeaten(lockedDailyGolfDays[i]);
      icon = "⛳ ";
    } else {
      isSolved = lockedDays[i] && lockedDays[i].score === 0;
    }
    const prefix = isSolved ? icon : "";
    option.text = `${prefix}Game #${i + 1} (${getDateFromDayIndex(i)})`;
    dropdown.appendChild(option);
  }
  dropdown.value = String(currentDay);
  updateDayNavControls();
}

dropdown.addEventListener("change", (e) => {
  const selectedDay = Number(e.target.value);
  if (selectedDay >= 0 && selectedDay <= maxDay) {
    dailyGolfReplayingDay = null;
    renderGame(selectedDay);
  }
});

document.getElementById("shareBtn").addEventListener("click", () => {
  if (currentMode === "daily") unlockAchievement("new_met_ted");
  const rawExpr = isSlotMode() ? buildStringFromSlotTokens() : expressionBox.innerText;
  const shareableExpr = expressionToShareable(rawExpr);
  if (currentMode === "sandbox") {
    const shareUrl = encodeSandboxShareURL();
    const shareText = `Qu0x! 🧪 Sandbox Solved!\n🎲 Dice: [${diceValues.join(", ")}] → 🎯 Target: ${target}\nMy Solution: ${shareableExpr}\nTry this board: ${shareUrl}`;
    navigator.clipboard.writeText(shareText).then(() => {
      showNotice("Copied your Sandbox solution & challenge link to clipboard!");
    });
    return;
  }
  const gameNumber = currentDay + 1;
  let tag = "";
  if (currentMode === "elite") tag = " ☣️ MUTATOR";
  else if (currentMode === "reverse") tag = " 🔄 !x0uQ";
  else if (currentMode === "dailygolf") {
    const dg = lockedDailyGolfDays[currentDay];
    const tier = dg ? getGolfScoreTier(dg.strokes, dg.par) : null;
    const scoreInfo = dg ? ` — ${tier.short} (${dg.strokes}/${dg.par} strokes)` : "";
    tag = ` ⛳ GOLF${scoreInfo}`;
  }
  const shareText = `Qu0x! #${gameNumber}${tag}: ${shareableExpr}`;
  navigator.clipboard.writeText(shareText).then(() => {
    showNotice("Copied your Qu0x! result to clipboard!");
  });
});

// ==================== THEME INITIALIZATION ====================
document.addEventListener("DOMContentLoaded", () => {
  const themeSelector = document.getElementById('themeSelector');
  if (!themeSelector) return;

  function applyTheme(theme) {
    [...document.body.classList].filter(c => c.startsWith('theme-')).forEach(c => document.body.classList.remove(c));
    if (theme !== 'default') {
      document.body.classList.add(`theme-${theme}`);
    }
    localStorage.setItem('qu0xTheme', theme);
    let tried = [];
    try { tried = JSON.parse(localStorage.getItem('qu0xThemesTried')) || []; } catch (e) {}
    if (!tried.includes(theme)) tried.push(theme);
    localStorage.setItem('qu0xThemesTried', JSON.stringify(tried));
    if (tried.length >= themeSelector.options.length) unlockAchievement('n_avengers_assemble');
  }

  let shownTheme = null, lastThemeSwitch = null;
  themeSelector.addEventListener('change', (e) => {
    const theme = e.target.value;
    if (lastThemeSwitch && theme === lastThemeSwitch.from && Date.now() - lastThemeSwitch.at <= 5000) unlockAchievement('n_i_immediately_regret_this_decision');
    lastThemeSwitch = { from: shownTheme, at: Date.now() };
    shownTheme = theme;
    applyTheme(theme);
  });

  const savedTheme = localStorage.getItem('qu0xTheme') || 'default';
  themeSelector.value = savedTheme;
  shownTheme = savedTheme;
  applyTheme(savedTheme);
});

// ==================== VISIT WATCHERS ====================
const trioSeen = {};
const noteTrio = part => {
  trioSeen[part] = Date.now();
  if (["stats", "search", "rules"].every(k => Date.now() - (trioSeen[k] || 0) <= 10000)) unlockAchievement("n_fahrenheit_451");
};
document.getElementById("openStatsBtn").addEventListener("click", () => noteTrio("stats"));
document.getElementById("openHelpBtn").addEventListener("click", () => noteTrio("rules"));
document.getElementById("achSearchInput").addEventListener("focus", () => noteTrio("search"));
document.addEventListener("scroll", e => {
  const grid = document.getElementById("achGrid");
  const box = grid.scrollHeight > grid.clientHeight + 5 ? grid : grid.closest(".modal-card");
  if (e.target !== box || document.getElementById("statsModal").classList.contains("hidden")) return;
  const unfiltered = !document.getElementById("achSearchInput").value &&
    document.getElementById("achCatFilter").value === "all" && document.getElementById("achStateFilter").value === "all";
  if (unfiltered && box.scrollTop + box.clientHeight >= box.scrollHeight - 4) unlockAchievement("n_28_3");
}, true);
visitStartDay = getDayIndex(new Date());
let lastInputAt = Date.now();
const seenTargets = new Map();
["pointerdown", "keydown"].forEach(type => document.addEventListener(type, () => { lastInputAt = Date.now(); }, true));
setInterval(() => {
  if (typeof currentUserProfile !== "undefined" && currentUserProfile && currentUserProfile.username) unlockAchievement("math_ends_pow3");
  if (timedActive && Date.now() - Math.max(lastInputAt, timedStartTime) >= 60000) unlockAchievement("n_tk_421_why_aren_t_you_at_your_post");
  if (Number.isFinite(target) && diceValues.length) {
    const puzzle = diceValues.slice().sort().join();
    if (seenTargets.has(target) && seenTargets.get(target) !== puzzle) unlockAchievement("n_cell_block_2187");
    seenTargets.set(target, puzzle);
  }
}, 500);

// ==================== BOOTSTRAP ====================
const initialGolfCourse = typeof savedGolfRounds.activeCourseIdx === "number" ? savedGolfRounds.activeCourseIdx : 0;
initGolfCourseRound(initialGolfCourse);
buildButtons();
populateWorldSelector();
populateGolfCourseSelector();
populateDropdown();

pendingSharedSandbox = parseSharedSandboxFromURL();
if (pendingSharedSandbox) {
  switchMode("sandbox");
} else {
  renderGame(currentDay);
}


// ==================== USER LOGIN, ACCOUNT SWITCHER & SYNC CODE ====================
function buildCompactSyncPayload() {
  const raw = captureCurrentProgressSnapshot();
  const compact = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v && v !== "{}" && v !== "0" && v !== '{"5":null,"10":null,"15":null,"25":null,"50":null}') {
      compact[k] = v;
    }
  }
  return {
    v: 1,
    u: currentUserProfile ? currentUserProfile.username : "Player",
    p: currentUserProfile ? (currentUserProfile.pin || "") : "",
    d: compact
  };
}

function encodeProfileSyncCode() {
  const payload = buildCompactSyncPayload();
  const jsonStr = JSON.stringify(payload);
  const b64 = btoa(unescape(encodeURIComponent(jsonStr)));
  return `QU0X-SYNC-${b64}`;
}

function decodeProfileSyncCode(inputStr) {
  const trimmed = (inputStr || "").trim();
  if (!trimmed.startsWith("QU0X-SYNC-")) throw new Error("Invalid Sync Code format.");
  const b64 = trimmed.slice("QU0X-SYNC-".length);
  const jsonStr = decodeURIComponent(escape(atob(b64)));
  const parsed = JSON.parse(jsonStr);
  if (!parsed || typeof parsed.d !== "object") throw new Error("Corrupted Sync Code data.");
  return parsed;
}

function updateHeaderAuthButton() {
  const btn = document.getElementById("openAuthBtn");
  if (!btn) return;
  if (currentUserProfile && currentUserProfile.username) {
    btn.innerText = `👤 ${currentUserProfile.username}`;
    btn.classList.add("logged-in");
    btn.title = `Signed in as ${currentUserProfile.username} (Click for Account & Sync)`;
  } else {
    btn.innerText = "👤 Sign In";
    btn.classList.remove("logged-in");
    btn.title = "Sign In or Transfer Progress";
  }
}

function renderSavedProfilesChips() {
  const section = document.getElementById("savedProfilesSection");
  const list = document.getElementById("savedProfilesList");
  if (!section || !list) return;

  const accounts = Object.values(allUserAccounts);
  if (accounts.length === 0) {
    section.classList.add("hidden");
    return;
  }

  section.classList.remove("hidden");
  list.innerHTML = "";
  accounts.forEach(acc => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "profile-chip-btn";
    chip.innerText = `${acc.pin ? "🔒 " : "👤 "}${acc.username}`;
    chip.onclick = () => {
      document.getElementById("authUsernameInput").value = acc.username;
      document.getElementById("authPinInput").focus();
    };
    list.appendChild(chip);
  });
}

function openAuthModal(forceSwitchView = false) {
  const modal = document.getElementById("authModal");
  const outView = document.getElementById("authLoggedOutView");
  const inView = document.getElementById("authLoggedInView");
  const errBox = document.getElementById("authErrorMsg");
  if (errBox) errBox.classList.add("hidden");

  if (currentUserProfile && !forceSwitchView) {
    outView.classList.add("hidden");
    inView.classList.remove("hidden");
    document.getElementById("loggedInUsername").innerText = currentUserProfile.username;
    document.getElementById("profileAvatarLetter").innerText = currentUserProfile.username.charAt(0).toUpperCase();
    document.getElementById("loggedInMeta").innerText = currentUserProfile.pin
      ? "PIN-Protected Profile • Auto-saving all modes & Golf rounds"
      : "Local Profile • Auto-saving all modes & Golf rounds";
    document.getElementById("exportSyncTextarea").value = encodeProfileSyncCode();
  } else {
    inView.classList.add("hidden");
    outView.classList.remove("hidden");
    renderSavedProfilesChips();
  }

  modal.classList.remove("hidden");
}

function closeAuthModal() {
  document.getElementById("authModal").classList.add("hidden");
}

document.getElementById("openAuthBtn").addEventListener("click", () => openAuthModal(false));
document.getElementById("closeAuthBtn").addEventListener("click", closeAuthModal);
document.getElementById("authModal").addEventListener("click", (e) => {
  if (e.target.id === "authModal") closeAuthModal();
});

document.getElementById("tabSignInBtn").addEventListener("click", () => {
  document.getElementById("tabSignInBtn").classList.add("active");
  document.getElementById("tabSyncCodeBtn").classList.remove("active");
  document.getElementById("localAuthForm").classList.remove("hidden");
  document.getElementById("syncCodeImportView").classList.add("hidden");
});

document.getElementById("tabSyncCodeBtn").addEventListener("click", () => {
  document.getElementById("tabSyncCodeBtn").classList.add("active");
  document.getElementById("tabSignInBtn").classList.remove("active");
  document.getElementById("syncCodeImportView").classList.remove("hidden");
  document.getElementById("localAuthForm").classList.add("hidden");
});

document.getElementById("localAuthForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const rawName = document.getElementById("authUsernameInput").value.trim();
  const pin = document.getElementById("authPinInput").value.trim();
  const errBox = document.getElementById("authErrorMsg");

  if (!rawName) {
    errBox.innerText = "Please enter a username.";
    errBox.classList.remove("hidden");
    return;
  }

  if (currentUserProfile) {
    syncActiveProfileToStorage();
  }

  const key = rawName.toLowerCase();
  const existing = allUserAccounts[key];

  if (existing) {
    if (existing.pin && existing.pin !== pin) {
      errBox.innerText = "Incorrect PIN for this profile.";
      errBox.classList.remove("hidden");
      return;
    }
    currentUserProfile = { username: existing.username, pin: existing.pin || "" };
    _origSetItem("qu0xCurrentUser", JSON.stringify(currentUserProfile));
    applyProgressSnapshot(existing.data || {});
    location.reload();
  } else {
    const snapshot = currentUserProfile ? {} : captureCurrentProgressSnapshot();
    allUserAccounts[key] = {
      username: rawName,
      pin,
      updatedAt: Date.now(),
      data: snapshot
    };
    currentUserProfile = { username: rawName, pin };
    _origSetItem("qu0xUserAccounts", JSON.stringify(allUserAccounts));
    _origSetItem("qu0xCurrentUser", JSON.stringify(currentUserProfile));
    applyProgressSnapshot(snapshot);
    location.reload();
  }
});

document.getElementById("applySyncCodeBtn").addEventListener("click", () => {
  const code = document.getElementById("importSyncTextarea").value;
  try {
    if (currentUserProfile) {
      syncActiveProfileToStorage();
    }
    const decoded = decodeProfileSyncCode(code);
    const uname = (decoded.u && decoded.u !== "Guest") ? decoded.u : "SyncedPlayer";
    const key = uname.toLowerCase();
    allUserAccounts[key] = {
      username: uname,
      pin: decoded.p || "",
      updatedAt: Date.now(),
      data: decoded.d
    };
    currentUserProfile = { username: uname, pin: decoded.p || "" };
    _origSetItem("qu0xUserAccounts", JSON.stringify(allUserAccounts));
    _origSetItem("qu0xCurrentUser", JSON.stringify(currentUserProfile));
    applyProgressSnapshot(decoded.d);
    alert(`✅ Loaded profile "${uname}"! Reloading your stats and saved rounds...`);
    location.reload();
  } catch (err) {
    showNotice("❌ Invalid Sync Code. Make sure you copied the entire QU0X-SYNC-... string.");
  }
});

document.getElementById("copySyncCodeBtn").addEventListener("click", () => {
  const box = document.getElementById("exportSyncTextarea");
  box.select();
  unlockAchievement("new_hackerman");
  navigator.clipboard.writeText(box.value).then(() => {
    showNotice("📋 Sync Code copied to clipboard!");
  }).catch(() => {
    document.execCommand("copy");
    showNotice("📋 Sync Code copied!");
  });
});

document.getElementById("refreshSyncCodeBtn").addEventListener("click", () => {
  document.getElementById("exportSyncTextarea").value = encodeProfileSyncCode();
});

document.getElementById("switchAccountBtn").addEventListener("click", () => {
  syncActiveProfileToStorage();
  openAuthModal(true);
});

document.getElementById("logoutBtn").addEventListener("click", () => {
  syncActiveProfileToStorage();
  currentUserProfile = null;
  localStorage.removeItem("qu0xCurrentUser");
  applyProgressSnapshot({});
  location.reload();
});

updateHeaderAuthButton();


document.addEventListener("DOMContentLoaded", () => {
  const prevWeekBtn = document.getElementById("prevWeekBtn");
  const nextWeekBtn = document.getElementById("nextWeekBtn");
  if (prevWeekBtn) {
    prevWeekBtn.addEventListener("click", () => {
      if (currentWeekIdx > 0) {
        currentWeekIdx--;
        lastWeekly100SolvedNum = null;
        renderGame(currentDay);
      }
    });
  }
  if (nextWeekBtn) {
    nextWeekBtn.addEventListener("click", () => {
      maxWeekIdx = getWeekIndex(new Date());
      if (currentWeekIdx < maxWeekIdx) {
        currentWeekIdx++;
        lastWeekly100SolvedNum = null;
        renderGame(currentDay);
      }
    });
  }
});




document.addEventListener("DOMContentLoaded", () => {
  const prevBtn = document.getElementById("prevQu0x9LvlBtn");
  const nextBtn = document.getElementById("nextQu0x9LvlBtn");
  const toggleBtn = document.getElementById("toggleQu0x9BrowserBtn");
  const browser = document.getElementById("qu0x9Browser");
  const worldSel = document.getElementById("qu0x9WorldSelect");
  const jumpBtn = document.getElementById("qu0x9JumpLatestBtn");

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      if (currentQu0x9LevelIdx > 0) startQu0x9Level(currentQu0x9LevelIdx - 1);
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      if (currentQu0x9LevelIdx < TOTAL_QU0X9_LEVELS - 1) startQu0x9Level(currentQu0x9LevelIdx + 1);
    });
  }
  if (toggleBtn && browser) {
    toggleBtn.addEventListener("click", () => {
      browser.classList.toggle("hidden");
      if (!browser.classList.contains("hidden")) {
        populateQu0x9WorldSelect();
        renderQu0x9LevelGrid();
      }
    });
  }
  if (worldSel) {
    worldSel.addEventListener("change", (e) => {
      renderQu0x9LevelGrid(Number(e.target.value));
    });
  }
  if (jumpBtn) {
    jumpBtn.addEventListener("click", () => {
      let nextOpen = 0;
      for (let i = 0; i < TOTAL_QU0X9_LEVELS; i++) {
        if (!qu0x9ClearedLevels[i]) { nextOpen = i; break; }
      }
      startQu0x9Level(nextOpen);
      if (browser) browser.classList.add("hidden");
    });
  }
});


// ==================== ACHIEVEMENTS ENGINE (HIDDEN UNTIL UNLOCKED) ====================
let unlockedAchievements = JSON.parse(localStorage.getItem("qu0xUnlockedAchievements") || "{}");

function getAchCounter(key) {
  return Number(achCounters[key] || 0);
}

function incAchCounter(key, by = 1) {
  achCounters[key] = getAchCounter(key) + by;
  localStorage.setItem("qu0xAchCounters", JSON.stringify(achCounters));
  return achCounters[key];
}

function setAchCounter(key, val) {
  achCounters[key] = val;
  localStorage.setItem("qu0xAchCounters", JSON.stringify(achCounters));
  return val;
}

function triggerBarrelRollEffect() {
  const targetEl = document.querySelector(".game-shell") || document.body;
  if (!targetEl) return;
  targetEl.classList.remove("qu0x-barrel-roll");
  void targetEl.offsetWidth;
  targetEl.classList.add("qu0x-barrel-roll");
  setTimeout(() => targetEl.classList.remove("qu0x-barrel-roll"), 1200);
}

function buildAll750Achievements() {
  const list = [];
  const push = (id, cat, icon, title, desc, isSecret = true) => {
    list.push({ id, cat, icon, title, desc, isHidden: Boolean(isSecret) });
  };

  // =========================================================================
  // 1. PROGRESSION MILESTONES — 100% POP CULTURE & MEMES (112)
  // =========================================================================

  // Campaign (15)
  const campMilestones = [1, 10, 25, 50, 100, 150, 200, 300, 400, 500, 600, 700, 800, 900, 1000];
  const campNames = [
    "Hey You, You're Finally Awake", "I'm Going on an Adventure!", "You're a Wizard, Harry",
    "This Is the Way", "Welcome to Jurassic Park", "Regional Manager of Math",
    "Could I BE Any More Committed?", "Run, Forrest, Run!", "Coolest Precinct in Brooklyn",
    "Whoa-oh, Living on a Prayer", "Welcome to the Good Place", "Greendale Human Being",
    "Clear Eyes, 800 Levels", "Just One More Level, Mom", "The Limit Does Not Exist!"
  ];
  campMilestones.forEach((n, i) => {
    push(`camp_clear_${n}`, "campaign", "🗺️", campNames[i], `Clear ${n} Campaign level${n === 1 ? "" : "s"}.`, true);
  });

  // Qu0x9 (15)
  const q9Names = [
    "NINE-NINE!", "Dressed to the Nines", "Plan 9 from Outer Space",
    "Cloud Nine", "99 Levels and a One", "Nine Rings for Mortal Men",
    "District 9", "9 to 5", "The Whole Nine Yards",
    "Platform 9 and 3/4", "Nine Lives, No Regrets", "Ocean's Nine",
    "Deep Space Nine", "A Stitch in Time Saves Nine", "Lord of the Nines"
  ];
  campMilestones.forEach((n, i) => {
    push(`qu0x9_clear_${n}`, "qu0x9", "🔢", q9Names[i], n === 1 ? "In Qu0x9, place two 9s next to each other." : `Clear ${n} Qu0x9 levels.`, true);
  });

  // Daily Solves (10)
  const dailyMilestones = [1, 5, 10, 25, 50, 75, 100, 150, 200, 365];
  const dailyNames = [
    "Groundhog Day", "Good Morning, Vietnam!", "Pineapple Sighting",
    "I Got You, Babe", "50 First Dates", "Good Morning, and Good Night",
    "Keep It 100", "Perfect Attendance, Dwight", "My God, It's Full of Days",
    "365 Days of Summer"
  ];
  dailyMilestones.forEach((n, i) => {
    push(`daily_solve_${n}`, "daily", "📅", dailyNames[i], `Solve ${n} Daily puzzle${n === 1 ? "" : "s"}.`, true);
  });

  // Daily Streaks (10)
  const streakMilestones = [3, 7, 14, 21, 30, 45, 60, 75, 100, 365];
  const streakNames = [
    "Three Amigos", "Seven Days... (The Ring)", "Two Weeks! TWO WEEKS!",
    "21 Jump Street", "30 Rock", "Forty-Five Days of Friday",
    "Sixty Days Fiancé", "Diamond Hands", "100% That Nerd",
    "Around the World in 365 Days"
  ];
  streakMilestones.forEach((n, i) => {
    push(`daily_streak_${n}`, "daily", "🔥", streakNames[i], `Reach a Daily Streak of ${n} days.`, true);
  });

  // Weekly 100 (8)
  const w100Milestones = [10, 25, 50, 75, 90, 100];
  const w100Names = [
    "Ben 10", "Quarter Pounder with Cheese", "Fifty-Fifty Lifeline",
    "Third Quarter Quell", "Over 90% Power Level", "100 Emoji, No Cap"
  ];
  w100Milestones.forEach((n, i) => {
    push(`weekly100_prog_${n}`, "daily", "⚡", w100Names[i], `Reach ${n}/100 in Qu0x! 100 (Weekly).`, true);
  });
  push("weekly100_full_3", "daily", "🌩️", "Hat Trick Swayze", "Complete 100/100 in 3 different Weekly 100 boards.", true);
  push("weekly100_full_10", "daily", "⛈️", "God of Thunder", "Complete 100/100 in 10 different Weekly 100 boards.", true);

  // Golf Career (22: 7 courses + 15 hole tiers)
  const golfCourseTiers = [1, 3, 5, 10, 15, 25, 50];
  const golfCourseNames = [
    "Just Tap It In", "Tin Cup", "Caddyshack VIP", "Bagger Vance",
    "Wii Sports Resort Regular", "Augusta National Invite", "Dad, It's Been Six Hours"
  ];
  golfCourseTiers.forEach((n, i) => {
    push(`golf_course_${n}`, "golf", "🏌️", golfCourseNames[i], `Complete ${n} full 18-hole Golf round${n === 1 ? "" : "s"}.`, true);
  });
  const golfTiers = [1, 5, 25];
  const golfFlavors = {
    albatross: ["Articuno Sighting", "Moltres Rising", "Ho-Oh of the Links"],
    eagle: ["The Eagles Are Coming!", "Eaaagle! (Scrubs)", "Captain Falcon"],
    birdie: ["Angry Birds", "Flappy Bird", "Sweet Dee's Favorite"],
    par: ["Par for the Course, Jerry", "Ron Swanson Approved", "Hank Hill's Lawn"],
    bogey: ["Carl Spackler's Revenge", "Judge Smails's Hat", "I Hate This Place!"]
  };
  for (const [k, icon, label] of [
    ["albatross", "🦅", "Albatross"],
    ["eagle", "🦅", "Eagle"],
    ["birdie", "🐦", "Birdie"],
    ["par", "⛳", "Par"],
    ["bogey", "😅", "Bogey"]
  ]) {
    golfTiers.forEach((n, i) => {
      push(`golf_${k}_${n}`, "golf", icon, golfFlavors[k][i], `Score ${n} total ${label}${n === 1 ? "" : (label.endsWith("s") ? "es" : "s")} in Golf.`, true);
    });
  }

  // Total Math Solves (14)
  const mathMilestones = [1, 10, 25, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 5000];
  const mathNames = [
    "First Blood (Rambo)", "Count von Count", "Good Will Hunting",
    "A Beautiful Mind", "Hidden Figures", "Moneyball Analytics",
    "Definitely 300. Definitely.", "Calculator? I Hardly Know Her", "Dexter's Laboratory",
    "Big Brain Time", "Sherlock's Mind Palace", "Tony Stark Built This in a Cave",
    "Megamind", "Professor X"
  ];
  mathMilestones.forEach((n, i) => {
    push(`math_solve_${n}`, "math", "🧮", mathNames[i], `Solve ${n} total puzzle${n === 1 ? "" : "s"} across all modes.`, true);
  });

  // Timed Solves (14)
  const timedMilestones = [5, 15, 25, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000, 1500];
  const timedNames = [
    "Fast & Furious", "2 Fast 2 Furious", "Tokyo Drift",
    "Ricky Bobby: Shake & Bake", "Speed Racer", "Lightning McQueen",
    "Sonic the Hedgehog", "Road Runner: Meep Meep", "Dash Parr",
    "Doctor Who: Time Lord", "The Flash", "Time Is a Flat Circle",
    "Millennium Falcon Kessel Run", "Ludicrous Speed!"
  ];
  timedMilestones.forEach((n, i) => {
    push(`timed_solve_${n}`, "timed", "⏱️", timedNames[i], `Solve ${n} puzzles in Timed mode.`, true);
  });

  // Countdown (4)
  push("countdown_25", "countdown", "⏳", "The Final Countdown", "Solve 25 puzzles in a single Countdown run.", true);
  push("countdown_50", "countdown", "⏳", "24: Jack Bauer Mode", "Solve 50 puzzles in a single Countdown run.", true);
  push("countdown_75", "countdown", "⏳", "Majora's Mask: Dawn of the Final Day", "Solve 75 puzzles in a single Countdown run.", true);
  push("countdown_100", "countdown", "⏳", "Wait for iiiiit!", "Solve 100 puzzles in a single Countdown run.", true);

  // =========================================================================
  // 2. SITCOMS, MOVIES & GAMING PACK (30)
  // =========================================================================

  // Friends (12)
  push("pop_friends_break", "popculture", "🐴", "We Were on a Break!", "Split up a pair: end one group and start the next with the same die, like (2+3)*(3+1).", true);
  push("pop_friends_pivot", "popculture", "🔥", "PIVOT! Then Solve", "Hit Clear at least 3 times on a single puzzle, then solve it.", true);
  push("pop_friends_how_you_doin", "popculture", "👌", "How You Doin'?", "Solve your very first puzzle of a session on the first attempt.", true);
  push("pop_friends_could_this_be", "popculture", "🕺", "Could This Target BE Any Smaller?", "Solve a target of 15 or less on the first try with zero edits.", true);
  push("pop_friends_seven", "popculture", "💥", "Pop! Pop!", "Use three 7s in a winning expression (or evaluate to 777).", true);
  push("pop_friends_unagi", "popculture", "🎈", "Ten Out of Ten, No Notes", "Solve 10 puzzles in a row with zero misses and zero edits.", true);
  push("pop_friends_joey_food", "popculture", "👔", "Joey Doesn't Share (or Divide)", "Solve a target over 100 without using '/'.", true);
  push("pop_friends_smelly_cat", "popculture", "🐦", "Fifth Time's the Charm, Smelly Cat", "Miss 4 times on the same puzzle, then solve it on attempt 5.", true);
  push("pop_friends_moo_point", "popculture", "🔍", "It's a Moo Point", "Use at least two different redundant moves (*1, /1, ^1, 1^, 1!, or d-d) in one winning expression.", true);
  push("pop_friends_im_fine", "popculture", "🦁", "I'm FINE!", "Break a 10+ streak with a miss, then solve the very next puzzle on the first try.", true);
  push("pop_friends_sandwich", "popculture", "🐶", "So You're Telling Me There's a Chance", "Submit a wrong answer off by exactly 1 on a Daily puzzle.", true);
  push("pop_friends_the_one", "popculture", "🏈", "The One Under Par", "Finish an 18-hole Golf round under par.", true);

  // The Office (18)
  push("pop_office_bankruptcy", "popculture", "🦈", "I Declare BANKRUPTCY!", "Submit an expression evaluating to -10,000 or lower.", true);
  push("pop_office_parkour", "popculture", "🏈", "Bortles!", "In Golf, score a Birdie or better right after a Bogey 3 times in one round.", true);
  push("pop_office_bears_beets", "popculture", "🎬", "What Is This, a Crossover Episode?", "Solve puzzles in 3 different game modes during a single session.", true);
  push("pop_office_identity_theft", "popculture", "✨", "Identity Theft Is Not a Joke, Jim!", "Solve a puzzle where the same digit appears 3 or more times.", true);
  push("pop_office_no_god", "popculture", "🎲", "The Definition of Insanity", "Submit the exact same wrong answer 3 times in a row.", true);
  push("pop_office_chili", "popculture", "🍩", "Kevin's Famous Chili", "Submit a wrong answer on a target of 10 or less while on a 5+ streak.", true);
  push("pop_office_twss", "popculture", "🥋", "That's What She Said", "Solve a puzzle with an expression 20 or more characters long.", true);
  push("pop_office_atrm", "popculture", "⚖️", "So You're Saying One Second?", "Finish a Timed Sprint within 1 second of your best time without beating it.", true);
  push("pop_office_prison_mike", "popculture", "🐔", "I'm Still Standing", "Win the never-ending fight: solve after 10 or more misses.", true);
  push("pop_office_scotts_tots", "popculture", "🏈", "Fourth and Goal", "Enter Hole 18 of Golf under par and finish the round over par.", true);
  push("pop_office_pretzel_day", "popculture", "🥨", "These Pretzels Are Making Me Thirsty", "Solve a puzzle on a Friday afternoon (12 PM–5 PM) or on April 26.", true);
  push("pop_office_shots", "popculture", "🚀", "I've Missed More Than 9,000 Shots", "Accumulate 100 total wrong submissions.", true);
  push("pop_office_lot_word", "popculture", "🛣️", "Short King", "Solve a puzzle with an expression 7 characters or shorter.", true);
  push("pop_office_boboddy", "popculture", "🌀", "Bofa Parentheses? Boboddy!", "Solve a puzzle with 4 or more pairs of parentheses.", true);
  push("pop_office_start_sentence", "popculture", "🌵", "Sometimes I'll Start a Sentence...", "Hit Clear or Backspace 10+ times on a single puzzle and still solve it.", true);
  push("pop_office_tlm", "popculture", "🌙", "Threat Level Midnight", "Solve a puzzle during the 12:00 AM hour (midnight to 12:59 AM).", true);
  push("pop_office_dundie", "popculture", "🎃", "You've Earned a Dundie", "Unlock 100 total achievements.", true);
  push("pop_office_worlds_best", "popculture", "🏆", "Texas Forever", "Unlock 250 total achievements.", true);

  // =========================================================================
  // 3. GAMING & RETRO CLASSICS (50)
  // =========================================================================
  push("pop_game_secret_everybody", "popculture", "🗡️", "It's a Secret to Everybody", "Unlock your very first secret achievement.", true);
  push("pop_game_barrel_roll", "popculture", "🦊", "Do a Barrel Roll!", "Submit a palindromic expression that reads the same forwards and backwards.", true);
  push("pop_game_konami", "popculture", "🎮", "Up Up Down Down...", "Enter the Konami Code (↑↑↓↓←→←→BA), or on a phone swipe it and tap twice.", true);
  push("pop_game_hey_listen", "popculture", "🧚", "Hey! Listen!", "Open Rules or switch themes 5 times in a single session.", true);
  push("pop_game_cake_lie", "popculture", "🎂", "The Cake Is a Lie", "Submit an answer evaluating to 0 when the target isn't 0.", true);
  push("pop_game_you_died", "popculture", "💀", "You Died", "Trigger an expression overflow, Infinity, or NaN meltdown.", true);
  push("pop_game_arrow_knee", "popculture", "🏹", "Arrow to the Knee", "Break a 15+ clean solve streak with a wrong submission.", true);
  push("pop_game_finish_him", "popculture", "🐉", "Finish Him!", "Score an Albatross (-3) on Hole 18 in Golf.", true);
  push("pop_game_leeroy", "popculture", "🍗", "Leeroy Jenkins!", "Submit a wrong answer within 10 seconds of a puzzle loading.", true);
  push("pop_game_diamonds", "popculture", "⛏️", "Double Stuf Oreo", "Sandwich your operators: the first and last match, and nothing between does.", true);
  push("pop_game_pokemon", "popculture", "⚡", "Thanos Snap", "Snap away half: hit a target that is half the sum of your dice.", true);
  push("pop_game_waka", "popculture", "🟡", "Waka Waka", "Solve 5 puzzles in a row using only '+' and '*'.", true);
  push("pop_game_hadouken", "popculture", "🔵", "Hadouken!", "Solve a puzzle on the first try using both '^' and '!'.", true);
  push("pop_game_press_f", "popculture", "🫡", "Press F to Pay Respects", "Submit a wrong answer off by 1,000,000 or more.", true);
  push("pop_game_sus", "popculture", "📮", "Sus", "Submit the exact negative of the target (e.g. -24 when target is 24).", true);
  push("pop_game_blue_shell", "popculture", "🐢", "Blue Shell", "Bogey Hole 18 while under par for the round.", true);
  push("pop_game_1up", "popculture", "🍄", "1-Up", "Solve a puzzle whose winning expression ends with '+1'.", true);
  push("pop_game_halo", "popculture", "🪖", "Double Rainbow", "Hit a target that is double the sum of your dice.", true);
  push("pop_game_wasted", "popculture", "🚓", "Wasted", "Accumulate 250 total wrong submissions.", true);
  push("pop_game_snake", "popculture", "📦", "Snake? SNAAAKE!", "Solve a puzzle that uses two 1s in the expression.", true);
  push("pop_game_dangerous", "popculture", "⚔️", "It's Dangerous to Go Alone", "Solve a Campaign puzzle.", true);
  push("pop_game_another_castle", "popculture", "🏰", "Sorry, Our Princess Is in Another Castle", "Miss a puzzle by exactly 1 on attempt 1, then solve it on attempt 2.", true);
  push("pop_game_praise_sun", "popculture", "☀️", "Praise the Sun!", "Solve a puzzle between 6:00 AM and 8:00 AM.", true);
  push("pop_game_git_gud", "popculture", "🛡️", "Git Gud", "Solve a puzzle after 3 or more misses on it.", true);
  push("pop_game_war_never", "popculture", "☢️", "Women and Children First", "Board your two biggest dice first.", true);
  push("pop_game_bad_time", "popculture", "💀", "Gonna Have a Bad Time", "Submit 5 wrong answers on a single puzzle.", true);
  push("pop_game_all_base", "popculture", "👾", "All Your Base Are Belong to Us", "Switch to the GameBoy or Terminal theme and solve a puzzle.", true);
  push("pop_game_fus_ro_dah", "popculture", "🗣️", "Fus Ro Dah!", "Solve a puzzle using 3 or more '!' characters.", true);
  push("pop_game_gotta_go_fast", "popculture", "💨", "Gotta Go Fast", "Finish a 5-puzzle Timed Sprint in under 35 seconds.", true);
  push("pop_game_falcon_punch", "popculture", "🦅", "Falcon Punch!", "Solve a target over 200 on the very first attempt.", true);
  push("pop_game_tetris", "popculture", "🧱", "Boom! Tetris for Jeff!", "Solve 4 puzzles in a row on the first try in Timed or Countdown.", true);
  push("pop_game_gg_ez", "popculture", "😎", "GG EZ", "Solve 3 puzzles in a row on the first attempt with zero edits.", true);
  push("pop_game_one_more_turn", "popculture", "🌍", "Just One More Turn", "Solve 20 puzzles in a single session.", true);
  push("pop_game_motherlode", "popculture", "💎", "Motherlode", "Submit an expression that evaluates to 50,000 or more.", true);
  push("pop_game_booyah", "popculture", "🦑", "The Infinity Gauntlet of Operators", "Solve a puzzle using at least 4 different operator types.", true);
  push("pop_game_rip_tear", "popculture", "🔥", "Rip and Tear", "Solve a Daily Mutator puzzle on the very first attempt.", true);
  push("pop_game_poyo", "popculture", "⭐", "Poyo!", "Solve a puzzle with a single-digit target using only '+' and '-'.", true);
  push("pop_game_what_a_save", "popculture", "⚽", "What a Save!", "Score a Birdie or better on Hole 18 after bogeying Hole 17.", true);
  push("pop_game_victory_royale", "popculture", "👑", "Victory Royale", "Complete a full 18-hole Golf round with zero Bogeys.", true);
  push("pop_game_speedrun_wr", "popculture", "⏱️", "Any% World Record", "Solve a puzzle in under 3 seconds from load.", true);
  push("pop_game_npc_energy", "popculture", "🤖", "NPC Energy", "Score 6 Pars in a row during a single Golf round.", true);
  push("pop_game_lag_blame", "popculture", "📡", "I Swear It Was Lag", "Submit a wrong answer during a Timed Sprint.", true);
  push("pop_game_cheat_codes", "popculture", "🕹️", "GameShark", "Solve 10 puzzles in Sandbox mode.", true);
  push("pop_game_final_boss", "popculture", "👹", "Why Do I Hear Boss Music?", "Encounter and solve a target of 275 or higher.", true);
  push("pop_game_double_jump", "popculture", "🦘", "Double Jump!!", "Solve a puzzle using a double factorial ('!!').", true);
  push("pop_game_critical_hit", "popculture", "💥", "It's Super Effective!", "Solve a target over 150 using '^' on the first try.", true);
  push("pop_game_respawn", "popculture", "🔄", "Tis Only a Respawn", "Solve 5 puzzles in a row immediately after a 3+ miss blunder.", true);
  push("pop_game_nook_debt", "popculture", "🐯", "Tom Nook Is Calling", "Submit a negative result below -1,000.", true);
  push("pop_game_dark_mode", "popculture", "🌑", "Bravo Six, Going Dark", "Switch to the Dark theme and solve a puzzle.", true);
  push("pop_game_platinum", "popculture", "🏆", "Platinum Trophy", "Unlock 400 total achievements.", true);

  // =========================================================================
  // 4. MOVIES, TV & SITCOM GEMS (60)
  // =========================================================================

  // Star Wars (6)
  push("pop_sw_order66", "popculture", "⚔️", "Execute Order 66", "Submit an expression that evaluates to 66.", true);
  push("pop_sw_odds", "popculture", "🚀", "Never Tell Me the Odds", "Solve a puzzle using only odd digits (1, 3, 5, 7, 9).", true);
  push("pop_sw_power", "popculture", "⚡", "UNLIMITED POWERS!", "Solve a puzzle using ONLY '^' operators.", true);
  push("pop_sw_high_ground", "popculture", "🌋", "I Have the High Ground", "Solve a target over 250 on your first attempt.", true);
  push("pop_sw_trap", "popculture", "🦑", "It's a Trap!", "Be off by 1 twice in a row on the same puzzle.", true);
  push("pop_sw_may4", "popculture", "🌌", "May the 4th Be With You", "Play on May 4, or solve a puzzle using four 4s.", true);

  // Lord of the Rings (5)
  push("pop_lotr_simply", "popculture", "💍", "One Does Not Simply...", "Solve a puzzle with a target over 120 using zero parentheses.", true);
  push("pop_lotr_shall_not_pass", "popculture", "🧙", "Don't Divide by Zero, Morty!", "Attempt to divide by zero in an expression.", true);
  push("pop_lotr_second_breakfast", "popculture", "🍳", "Second Breakfast", "Solve 2 puzzles between 8:00 AM and 10:59 AM in one morning.", true);
  push("pop_lotr_precious", "popculture", "💍", "One Op to Rule Them All", "Solve a puzzle using only a single operator symbol repeated.", true);
  push("pop_lotr_my_axe", "popculture", "🪓", "And My Axe!", "Use +, -, *, and / all in the same winning expression.", true);

  // The Simpsons (5)
  push("pop_simp_doh", "popculture", "🍩", "D'oh!", "Submit your very first wrong answer.", true);
  push("pop_simp_steamed_hams", "popculture", "🍔", "You Call Them Steamed Hams?", "Clear an expression 3 times, miss once, and still solve it.", true);
  push("pop_simp_flanders", "popculture", "⚖️", "Okily Dokily, Even Steven", "Finish an 18-hole Golf round at exactly Even Par (0).", true);
  push("pop_simp_cromulent", "popculture", "📖", "A Perfectly Cromulent Equation", "Solve a 3-digit target using zero parentheses.", true);
  push("pop_simp_monorail", "popculture", "🚝", "Monorail!", "Use the exact same operator 3 times in a row (e.g. a+b+c+d).", true);

  // Seinfeld (5)
  push("pop_sein_no_soup", "popculture", "🥣", "No Soup for You!", "Rack up 3+ wrong submissions during a single Timed Sprint.", true);
  push("pop_sein_serenity", "popculture", "😤", "Serenity Now!", "Hit Clear 5 times on a single puzzle without submitting.", true);
  push("pop_sein_yada", "popculture", "💬", "36 Chambers", "Put a 3 then a 6 next in line among your dice (36).", true);
  push("pop_sein_festivus", "popculture", "🪙", "Festivus for the Rest of Us", "Solve a puzzle on December 23, or solve a puzzle whose target is 23.", true);
  push("pop_sein_domain", "popculture", "🥇", "Gold, Jerry! Gold!", "Solve 25 puzzles in a row with zero wrong submissions.", true);

  // Breaking Bad (4)
  push("pop_bb_cook", "popculture", "🧪", "Let Him Cook", "Solve 15 puzzles in a row without a single mistake.", true);
  push("pop_bb_science", "popculture", "⚗️", "Yeah, Science!", "Solve a puzzle using a negative exponent or fractional power like ^(1/2).", true);
  push("pop_bb_knocks", "popculture", "🚪", "I Am the One Who Knocks", "Clear 5 Campaign or Qu0x9 levels in a row on the first try.", true);
  push("pop_bb_say_name", "popculture", "🎩", "Say My Name", "Solve a puzzle whose target equals today's day of the month.", true);

  // Parks & Rec (4)
  push("pop_pr_treat", "popculture", "🛍️", "Treat Yo' Self", "Play on October 13, or unlock 5 achievements in a single day.", true);
  push("pop_pr_know_more", "popculture", "🪵", "I Know More Than You", "Solve a prime target over 100 on the first try.", true);
  push("pop_pr_literally", "popculture", "👉", "Literally.", "Submit an expression that evaluates to 100.", true);
  push("pop_pr_duke_silver", "popculture", "🎷", "Duke Silver", "Solve a puzzle between 1:00 AM and 2:59 AM.", true);

  // Classic Movies & TV Mix (31)
  push("pop_bttf_88", "popculture", "⚡", "88 Miles Per Hour!", "Submit an expression that evaluates to 88.", true);
  push("pop_bttf_121", "popculture", "🔋", "1.21 Gigawatts!", "Submit an expression that evaluates to 121.", true);
  push("pop_matrix_spoon", "popculture", "🥄", "There Is No Spoon", "Solve a puzzle using 3+ operators and zero parentheses.", true);
  push("pop_jp_finds_way", "popculture", "🦖", "Life, Uh, Finds a Way", "Solve a puzzle after 5 or more wrong attempts.", true);
  push("pop_jp_clever_girl", "popculture", "🦖", "Clever Girl", "Solve a puzzle using nested parentheses ((...)).", true);
  push("pop_mp_scratch", "popculture", "🛡️", "'Tis But a Scratch", "Submit an answer off by exactly 1.", true);
  push("pop_sb_25", "popculture", "🧽", "Funnier Than 24", "Submit an expression that evaluates to 25.", true);
  push("pop_ad_banana", "popculture", "🍌", "There's Always Money in the Banana Stand", "Submit an expression that evaluates to 250.", true);
  push("pop_iasip_pepe", "popculture", "📌", "Pepe Silvia", "Use 3+ pairs of parentheses AND a factorial in one winning expression.", true);
  push("pop_iasip_implication", "popculture", "🍍", "I've Heard It Both Ways", "Solve a puzzle using '^' twice in one expression.", true);
  push("pop_hg_happy", "popculture", "🐊", "Happy Gilmore", "Score 3 Albatrosses in a single 18-hole Golf round.", true);
  push("pop_hg_shooter", "popculture", "👉", "Shooter McGavin's Finger Guns", "Score 3 Eagles in a row in a single Golf round.", true);
  push("pop_hg_price_wrong", "popculture", "🏌️", "The Price Is Wrong!", "Submit a wrong answer off by 100 or more.", true);
  push("pop_caddy_cinderella", "popculture", "⛳", "Cinderella Story", "Rally from over par on the front 9 to finish an 18-hole Golf round under par.", true);
  push("pop_shrek_layers", "popculture", "🧅", "Ogres Have Layers", "Solve a puzzle with 3 or more pairs of parentheses.", true);
  push("pop_toy_infinity", "popculture", "🚀", "To Infinity and Beyond", "Submit an expression that evaluates to 1,000,000 or more.", true);
  push("pop_pb_inconceivable", "popculture", "🤺", "Inconceivable!", "Solve a target over 100 using '!' without '*' or '^'.", true);
  push("pop_mg_wednesday", "popculture", "🩷", "On Wednesdays We Wear Pink", "Solve a puzzle on a Wednesday.", true);
  push("pop_anchor_escalated", "popculture", "📈", "Boy, That Escalated Quickly", "Submit an answer off by 10,000 or more.", true);
  push("pop_step_activities", "popculture", "🛏️", "So Much Room for Activities!", "Solve a puzzle in Sandbox mode.", true);
  push("pop_b99_noice", "popculture", "🚓", "Cool Cool Cool Cool Cool", "Solve 5 puzzles in a row without a wrong submission.", true);
  push("pop_comm_six_seasons", "popculture", "📚", "Six Seasons and a (1) Movie", "Solve a puzzle that uses both a 6 and a 1 in the expression.", true);
  push("pop_lasso_believe", "popculture", "⚽", "BELIEVE", "Solve a Daily puzzle on attempt 3 or later.", true);
  push("pop_futurama_bite", "popculture", "🤖", "Shut Up and Take My Money", "Switch themes 3 different times.", true);
  push("pop_rm_wubba", "popculture", "🚗", "Everything Bagel", "Use +, -, *, /, ^, and ! all in the same winning expression.", true);
  push("pop_lebowski_abides", "popculture", "🎳", "The Dude Abides", "Finish an 18-hole Golf round with 12 or more Pars.", true);
  push("pop_fight_club", "popculture", "🧼", "First Rule of Qu0x! Club", "Unlock 25 secret achievements.", true);
  push("pop_forrest_box", "popculture", "🍫", "Life Is Like a Box of Chocolates", "Play at least 5 different game modes.", true);
  push("pop_term_be_back", "popculture", "💔", "I'll Be Back", "Return to play on 2 different calendar days.", true);
  push("pop_thanos_balance", "popculture", "⚖️", "Plus-Minus, as All Things Should Be", "Use an equal number of '+' and '-' operators (at least 2 each) in a winning expression.", true);
  push("pop_sparta_300", "popculture", "🛡️", "This Is Sparta!", "Submit an expression that evaluates to 300.", true);

  // =========================================================================
  // 5. CURSED & POP CULTURE NUMBERS (65)
  // =========================================================================
  push("num_69", "goofy", "❤️", "I Love You 3000", "Submit an expression that evaluates to 3000.", true);
  push("num_420", "goofy", "⚡", "Great Scott! 1985", "Submit an expression that evaluates to 1985.", true);
  push("num_666", "goofy", "😈", "Number of the Beast", "Submit an expression that evaluates to 666.", true);
  push("num_777", "goofy", "🎰", "Jackie Robinson", "Put a 4 then a 2 next in line among your dice (42).", true);
  push("num_1337", "goofy", "💻", "King of the Hill", "Put your one biggest die dead center.", true);
  push("num_404", "goofy", "🚫", "Error 404: Target Not Found", "Submit an expression that evaluates to 404.", true);
  push("num_over_9000", "goofy", "💥", "IT'S OVER 9000!!!", "Submit an expression that evaluates to more than 9000.", true);
  push("num_9001", "goofy", "🐉", "No Factorials, Only Power Level", "Submit an expression evaluating to 9001+ without using '!'.", true);
  push("new_blocked_by_james", "goofy", "🏀", "BLOCKED BY JAMES!", "Tap an operator that is blocked on the current puzzle.", true);
  push("num_314", "goofy", "🥧", "Sweet, Sweet Pi", "Submit an expression that evaluates to 314.", true);
  push("num_67", "goofy", "🤲", "Six Seven", "In Qu0x9, place the dice 6, 7 next to each other in that order.", true);
  push("num_21", "goofy", "🤪", "What's 9 + 10?", "Submit an expression that evaluates to 21.", true);
  push("num_24", "goofy", "🏀", "Mamba Out", "Submit an expression that evaluates to 24.", true);
  push("num_911", "goofy", "🚓", "911 What's Your Emergency", "In Qu0x9, place the dice 9, 1, 1 next to each other in that order.", true);
  push("num_747", "goofy", "✈️", "Cleared for Takeoff", "In Qu0x9, place the dice 7, 4, 7 next to each other in that order.", true);
  push("num_007", "goofy", "🔫", "License to Math", "Submit an expression evaluating to 7 using 3+ operators.", true);
  push("num_13", "goofy", "🐈‍⬛", "Taylor Swift's Lucky Number", "Submit an expression that evaluates to 13.", true);
  push("num_350", "goofy", "🦕", "Tree Fiddy", "Submit an expression that evaluates to 350.", true);
  push("num_1984", "goofy", "📺", "Mmm... Donuts (Hole in the Middle)", "Leave a hole in the middle: put your one smallest die dead center.", true);
  push("num_2000", "goofy", "🪩", "Fibonacci? I Hardly Know Her", "Make two neighbor dice add up to the die right after them.", true);
  push("num_2026", "goofy", "🔮", "Times Have Changed", "Make two neighbor dice (no 1s) multiply to the die right after them.", true);
  push("num_20", "goofy", "🎲", "Nat 20", "Submit an expression that evaluates to 20.", true);
  push("num_nat1", "goofy", "🎲", "Stranger Things: Vecna Rolls a 1", "Submit an expression evaluating to 1 when target isn't 1.", true);
  push("num_11", "goofy", "🎸", "These Go to Eleven", "Submit an expression that evaluates to 11.", true);
  push("num_blackjack", "goofy", "🃏", "Winner Winner Chicken Dinner", "Put a 2 then a 1 next in line among your dice (21).", true);
  push("num_neg273", "goofy", "🪐", "Absolute Zero Chill", "Submit an expression that evaluates to -273.", true);
  push("num_212", "goofy", "☕", "Boiling Point (212°F)", "Place the dice 2, 1, 2 next to each other in that order.", true);
  push("num_451", "goofy", "🔥", "Fahrenheit 451", "Place the dice 4, 5, 1 next to each other in that order.", true);
  push("num_51", "goofy", "🛸", "Storm Area 51", "Place the dice 5, 1 next to each other in that order.", true);
  push("num_182", "goofy", "🎸", "Blink-182", "In Qu0x9, place the dice 1, 8, 2 next to each other in that order.", true);
  push("num_99", "goofy", "🍺", "99 Problems But Math Ain't One", "Submit an expression that evaluates to 99.", true);
  push("num_triple", "goofy", "👑", "Make a Wish (222)", "Place the dice 2, 2, 2 next to each other in that order.", true);
  push("num_binary", "goofy", "🤖", "Bender's Binary Dream", "Submit an expression evaluating to 101 or 110.", true);
  push("num_256", "goofy", "👾", "Pac-Man Kill Screen (Level 256)", "Place the dice 2, 5, 6 next to each other in that order.", true);
  push("num_512", "goofy", "🏆", "Lucky Sevens, Baby", "Roll lucky: have two sets of neighbor dice that each add to 7.", true);
  push("num_1024", "goofy", "💾", "Your Mission, Should You Accept It", "Use four different operators before the 20 second fuse burns out.", true);
  push("num_2048", "goofy", "🧩", "Inside Out", "Keep your feelings inside: start and end on a die with parentheses between.", true);
  push("num_365", "goofy", "📆", "Shake It Off", "Make three edits and still solve within 30 seconds.", true);
  push("num_360", "goofy", "🔄", "Rocky II: The Rematch", "Miss, then win the rematch without a single edit.", true);
  push("num_180", "goofy", "🔄", "Sus Digits Among Us", "Hide in plain sight: every digit of your target appears on your dice.", true);
  push("num_500", "goofy", "🏎️", "Where’s Waldo?", "Solve a two or three digit target sharing no digit with your dice.", true);
  push("num_8008", "goofy", "🧳", "Uno!", "Lead with your one and only 1.", true);
  push("num_123", "goofy", "🎤", "ABC, Easy as 1-2-3 (Jackson 5)", "Place the dice 1, 2, 3 next to each other in that order.", true);
  push("num_321", "goofy", "🚀", "Houston, We Have Liftoff!", "Place the dice 3, 2, 1 next to each other in that order.", true);
  push("num_720", "goofy", "🛹", "One of These Things Is Not Like the Others", "Use exactly one odd die.", true);
  push("num_1776", "goofy", "🗽", "Me, Myself & Irene", "Spell your target with your opening dice.", true);
  push("num_50", "goofy", "🪙", "Fifty Cent", "Submit an expression that evaluates to 50.", true);
  push("num_69_win", "goofy", "📘", "867-5309/Jenny", "Put a 5 then a 3 next in line among your dice (53).", true);
  push("num_neg69", "goofy", "❄️", "Ice Ice Baby (-40)", "Submit an expression that evaluates to -40.", true);
  push("num_neg1", "goofy", "🪦", "The Vibes Are Negative (One)", "Submit an expression that evaluates to -1.", true);
  push("num_144", "goofy", "📦", "Ew, That's Gross", "Submit an expression that evaluates to 144 (a gross).", true);
  push("num_400", "goofy", "⚠️", "The Prestige", "Reveal the trick: your first die equals your number of operators.", true);
  push("num_504", "goofy", "⏳", "Freaky Friday", "Swap bodies: target ends in your first die and begins with your last.", true);
  push("num_616", "goofy", "🕸️", "Earth-616", "Place the dice 6, 1, 6 next to each other in that order.", true);
  push("num_808", "goofy", "🥁", "808s and Heartbreak", "Match your operator count to your number of different die values.", true);
  push("num_1000", "goofy", "💸", "A Thousand Miles", "Submit an expression that evaluates to 1000.", true);
  push("num_1999", "goofy", "🎉", "Party Like It's 1999", "In Qu0x9, place the dice 1, 9 next to each other in that order.", true);
  push("num_4200", "goofy", "🔴", "HAL 9000", "Submit an expression that evaluates to 9000.", true);
  push("num_47", "goofy", "🕵️", "Agent 47", "In Qu0x9, place the dice 4, 7 next to each other in that order.", true);
  push("num_73", "goofy", "🤓", "Sheldon's Favorite Number", "In Qu0x9, place the dice 7, 3 next to each other in that order.", true);
  push("num_86", "goofy", "🍽️", "86'd", "In Qu0x9, place the dice 8, 6 next to each other in that order.", true);
  push("num_108", "goofy", "🏝️", "4 8 15 16 23 42", "In Qu0x9, place the dice 4, 8 next to each other in that order.", true);
  push("num_237", "goofy", "🪓", "Room 237", "In Qu0x9, place the dice 2, 3, 7 next to each other in that order.", true);
  push("num_900", "goofy", "🛹", "Tony Hawk's Pro Solver", "Submit an expression that evaluates to 900.", true);
  push("num_1969", "goofy", "🌕", "One Small Step for Man", "Submit an expression that evaluates to 1969.", true);

  // =========================================================================
  // 6. OPERATION & EXPRESSION SHENANIGANS (70)
  // =========================================================================
  push("op_only_plus", "math", "➕", "Positive Vibes Only", "Solve a puzzle using ONLY '+' operators.", true);
  push("op_only_minus", "math", "➖", "Negative Nancy", "Solve a puzzle using ONLY '-' operators.", true);
  push("op_only_mul", "math", "🐇", "Go Forth and Multiply", "Solve a puzzle using ONLY '*' operators.", true);
  push("op_only_div", "math", "➗", "A House Divided", "Solve a puzzle using ONLY '/' operators.", true);
  push("op_4_plus", "math", "🧀", "The Plus Ultra", "Use 4 or more '+' signs in a single winning expression.", true);
  push("op_4_minus", "math", "🎀", "Four for You, Glen Coco!", "Use 4 or more '-' signs in a single winning expression.", true);
  push("op_3_mul", "math", "👯", "Spider-Men Pointing (x x x)", "Use 3 or more '*' signs in a single winning expression.", true);
  push("op_2_div", "math", "🍕", "Cowabunga! Pizza Time", "Use 2 or more '/' signs in a single winning expression.", true);
  push("op_two_facts", "math", "📢", "LOUD NOISES!", "Solve a puzzle using two separate factorials (e.g. 3! + 4!).", true);
  push("op_triple_fact", "math", "🧨", "Oh Baby a Triple!", "Solve a puzzle using a triple factorial ('!!!').", true);
  push("op_pow_and_fact", "math", "👽", "Nuke It From Orbit (Aliens)", "Use both '^' and '!' in the same winning expression.", true);
  push("op_gift_wrapped", "math", "🎁", "What's in the Box?!", "Wrap your entire winning expression in outer parentheses like (2+3*4).", true);
  push("op_chaos_agent", "math", "🃏", "Some Men Just Want to Watch the World Burn", "Use +, -, *, /, and ^ all in the same winning expression.", true);
  push("op_cancel_culture", "math", "🫰", "Cancel Culture", "Include a digit subtracted from itself (like 5-5) in a winning expression.", true);
  push("op_self_divided", "math", "🪞", "You Were the Chosen One!", "Include a digit divided by itself (like 4/4) in a winning expression.", true);
  push("op_identity_crisis", "math", "🐄", "Who Am I? I'm 1.", "Raise 1 to any power (1^) in a winning expression.", true);
  push("op_power_of_one", "math", "💍", "The Power of One (Is Nothing)", "Include '^1' in a winning expression.", true);
  push("op_zero_power", "math", "🕳️", "Zero to Hero (Hercules)", "Raise a number to '(a-a)' (power of 0) in a winning expression.", true);
  push("op_ouroboros", "math", "🐍", "Undo Button (Multiply, Divide, Repeat)", "Multiply and divide by the same digit in a winning expression.", true);
  push("op_double_neg", "math", "🔄", "Uno Reverse: Double Negative", "Subtract a negative group like 5-(1-3) in a winning expression.", true);
  push("op_sqrt_hack", "math", "🌳", "I Am (G)Root", "Raise a number to '(1/2)' in a winning expression.", true);
  push("op_neg_exp", "math", "⚗️", "Upside Down and Power-less", "Solve a puzzle using a negative exponent like 2^(1-2).", true);
  push("op_stairway_1", "math", "🎸", "There Can Be Only One", "Submit an expression with 4+ operators that evaluates to 1.", true);
  push("op_minimalist", "math", "🚜", "31 Flavors", "Put a 3 then a 1 next in line among your dice (31).", true);
  push("op_overcomplicated", "math", "🧠", "Modern Problems Require Modern Solutions", "Solve a target under 10 using at least 5 operator characters.", true);
  push("op_hydrogen_bomb", "math", "🧨", "Hydrogen Bomb vs Coughing Baby", "Solve a target under 20 while using '!' or '^'.", true);
  push("op_ascending", "math", "📈", "Started From the Bottom, Now We're Here", "Solve a puzzle where the dice digits are strictly increasing.", true);
  push("op_descending", "math", "⛷️", "It's Going Down, I'm Yelling Timber", "Solve a puzzle where the dice digits are strictly decreasing.", true);
  push("op_all_evens", "math", "☕", "I Literally CAN Even", "Solve a puzzle using only even digits (2, 4, 6, 8).", true);
  push("op_boxcars", "math", "🎲", "Devil's Dice Twins", "Solve a puzzle that uses two 6s in the expression.", true);
  push("op_yahtzee", "math", "🎲", "YAHTZEE!", "Solve a puzzle where 4 or more dice used are the exact same digit.", true);
  push("op_twin_brackets", "math", "🍍", "Shawn Spenstar & Gus T.T. Showbiz", "Use two separate parenthesized groups like (a+b)*(c+d).", true);
  push("op_md_balance", "math", "☯️", "Wax On, Wax Off", "Use an equal number of '*' and '/' operators (at least 2 each).", true);
  push("op_no_mul_big", "math", "🐢", "Times Are Tough", "Solve a target over 50 without using '*', '^', or '!'.", true);
  push("op_no_plus_big", "math", "😒", "Ain't No Positivity Here", "Solve a target over 50 without using '+'.", true);
  push("op_no_minus_big", "math", "🌈", "Nothing to Take Away", "Solve a target over 50 without using '-'.", true);
  push("op_pow_carry", "math", "⚡", "By the Power of Grayskull!", "Solve a target over 100 using '^' without '*' or '!'.", true);
  push("op_cube_it", "math", "🧊", "Ice Cube Says Cubed", "Include '^3' in a winning expression.", true);
  push("op_square_up", "math", "🥊", "Square Up!", "Include '^2' in a winning expression.", true);
  push("op_fourth_dim", "math", "♟️", "To the Fourth Power Awakens", "Include '^4' in a winning expression.", true);
  push("op_one_sided", "math", "1️⃣", "Smitty Werben Was #1", "Solve a puzzle where the expression starts with '1' and ends with '1'.", true);
  push("op_mirror_ends", "math", "☝️", "Mirror, Mirror on the Wall", "Solve a puzzle where the first and last characters are the same digit.", true);
  push("op_big_boom", "math", "💥", "Big Badaboom", "Use '5!' or '6!' in a winning expression.", true);
  push("op_baby_fact", "math", "👶", "Baby Factorial (doo doo)", "Use '2!' or '3!' in a winning expression.", true);
  push("op_useless_fact", "math", "🤡", "I'm Doing My Part (1! = 1)", "Use '1!' in a winning expression.", true);
  push("op_end_div", "math", "🎢", "Rollercoaster", "Make your dice go up, down, up, down (or the reverse).", true);
  push("op_end_pm1", "math", "🐈‍⬛", "Lucky 13", "Use a 1 then a 3, in that order.", true);
  push("op_alt_ops", "math", "👉", "Never Gonna Repeat You Up", "Solve a puzzle where no two adjacent operators are the same (4+ ops).", true);
  push("op_plus_then_minus", "math", "🎢", "I Want to Get Off Mr. Bones's Wild Ride", "Use +, -, +, - in that order in a winning expression.", true);
  push("op_start_paren", "math", "🍔", "Sir, This Is a Wendy's", "Wrap a single digit in unnecessary parentheses like (5) in a winning expression.", true);
  push("op_div_by_1", "math", "🛟", "Undivided Attention", "Include '/1' in a winning expression.", true);
  push("op_mul_by_1", "math", "🐶", "Emotional Support Calculator", "Include '*1' in a winning expression.", true);
  push("op_paren_party", "math", "🪆", "Inception: A Dream Within a Dream", "Submit an expression with 3-deep nested parentheses (((...))).", true);
  push("op_pow_tower_any", "math", "🗼", "Tower of Sauron", "Submit a chained power tower (like 2^2^2) in any expression.", true);
  push("op_fact_fan_any", "math", "❗", "Metal Gear Solid Alert (!)", "Apply a factorial to a parenthesized group like (2+2)! in any expression.", true);
  push("op_five_dim", "math", "🌌", "Interstellar Tesseract", "Include '^5' in a winning expression.", true);
  push("op_four_fact", "math", "🕵️", "Jack Bauer's 24", "Include '4!' in a winning expression.", true);
  push("op_end_minus1", "math", "🍩", "Cheaper by the Dozen", "Hit a target that divides evenly by 12.", true);
  push("op_end_mul2", "math", "🥧", "A Slice of Pi", "Line up your dice to spell 3, 1, 4.", true);
  push("op_end_div2", "math", "💃", "Square Dance", "Hit a perfect square target of 16 or more.", true);
  push("op_no_1s", "math", "💅", "You Can't Sit With Us", "Solve a puzzle without using the digit 1.", true);
  push("op_prime_digits", "math", "🤖", "The Usual (Prime) Suspects", "Solve a puzzle using only prime digits (2, 3, 5, 7).", true);
  push("op_high_rollers", "math", "🎰", "High Rollers Only", "Solve a puzzle using only digits 4 or higher.", true);
  push("op_low_ballers", "math", "🎳", "Gutterball, Donny", "Solve a puzzle using only digits 4 or lower.", true);
  push("op_consecutive_run", "math", "🃏", "Straight Outta Compton", "Solve a puzzle using at least 4 distinct consecutive digits.", true);
  push("op_sum_digits_20", "math", "🏋️", "Do You Even Lift, Bro?", "Solve a puzzle where your used dice digits sum to 25 or more.", true);
  push("op_sum_digits_10", "math", "☁️", "Just a Little Guy", "Solve a puzzle where your used dice digits sum to 10 or less.", true);
  push("op_three_mul_div", "math", "🔬", "Math! Science! History!", "Use at least 3 total '*' and '/' operators in a winning expression.", true);
  push("op_exact_target_prime", "math", "🔍", "Prime Time, Optimus", "Solve a puzzle whose target is a prime number over 50.", true);
  push("op_exact_target_square", "math", "🎵", "It's Showtime!", "Put a 3 then a 2 next in line among your dice (32).", true);

  // =========================================================================
  // 7. BLUNDERS, FUMBLES & RAGE QUITS (30)
  // =========================================================================
  push("goofy_off_1000", "goofy", "👨‍🚀", "Houston, We Have a Problem", "Submit an answer off by 1,000 or more.", true);
  push("goofy_off_100000", "goofy", "🏠", "We Have Math at Home", "Submit an answer off by 100,000 or more.", true);
  push("goofy_neg_submit", "goofy", "🧜", "Under the Sea (Level)", "Submit a negative result.", true);
  push("goofy_huge_neg", "goofy", "📢", "Sunken Place", "Submit a result below -100.", true);
  push("goofy_miss_5", "goofy", "🌶️", "Oopsie Daisy x5", "Submit an incorrect answer 5 times.", true);
  push("goofy_miss_25", "goofy", "😬", "Hide the Pain, Harold", "Submit an incorrect answer 25 times.", true);
  push("goofy_miss_50", "goofy", "⚡", "Surprised Pikachu", "Submit an incorrect answer 50 times.", true);
  push("goofy_miss_500", "goofy", "🤡", "Ah S***, Here We Go Again", "Accumulate 500 total wrong submissions.", true);
  push("fries_in_bag", "goofy", "🍟", "Just Put the Fries in the Bag", "Submit 3 wrong answers on a puzzle whose target is 20 or less.", true);
  push("bro_is_cooked", "goofy", "🪦", "Bro Is Cooked", "Submit the exact same wrong answer twice in a row.", true);
  push("gen_fumble", "goofy", "📉", "Butterfingers!", "Be off by 1, then submit a second wrong answer even further away.", true);
  push("brick_layup", "goofy", "🏀", "Shaqtin' a Fool", "Submit a wrong answer on a puzzle where the target is 10 or less.", true);
  push("emotional_damage", "goofy", "🪦", "Emotional Damage", "Break a 10+ solve streak with a wrong submission.", true);
  push("double_it_next", "goofy", "📉", "Double It and Give It to the Next Person", "Submit an answer that is exactly double the target.", true);
  push("half_baked", "goofy", "🍍", "Half Baked", "Submit an answer that is exactly half the target.", true);
  push("blunder_triple_target", "goofy", "🚀", "Triple Whammy", "Submit an answer that is exactly triple the target.", true);
  push("blunder_off_2", "goofy", "💀", "Skill Issue", "Submit an answer off by exactly 2.", true);
  push("blunder_off_10", "goofy", "🍍", "You Can't See Me (Off by 10)", "Submit an answer off by exactly 10.", true);
  push("blunder_off_69", "goofy", "🐬", "So Long, and Thanks for All the Fish", "Submit a wrong answer that is off by exactly 42.", true);
  push("blunder_off_100_exact", "goofy", "💯", "Missed It by That Much (Get Smart)", "Submit a wrong answer off by exactly 100.", true);
  push("blunder_ten_misses_one", "goofy", "🎀", "Personally Victimized by Math", "Submit 10 wrong answers on the exact same puzzle.", true);
  push("blunder_clear_10", "goofy", "🛋️", "This Is Fine", "Hit Clear 10 times in a single session.", true);
  push("blunder_clear_50", "goofy", "🎀", "Stop Trying to Make Fetch Happen", "Hit Clear 50 times in a single session.", true);
  push("blunder_neg_big_target", "goofy", "🎀", "She Doesn't Even Go Here!", "Submit a negative answer when the target is over 100.", true);
  push("blunder_decimal_miss", "goofy", "🧈", "What's the Point?", "Submit a non-integer wrong answer (e.g. 12.5).", true);
  push("blunder_daily_miss_3", "goofy", "🏃", "Why Are You Running?", "Miss 3 times on a single Daily puzzle.", true);
  push("blunder_q9_miss_3", "qu0x9", "🐱", "Puss in Boots: Last Wish", "Solve a puzzle on your 9th life (after exactly 8 misses).", true);
  push("blunder_golf_bogey_first", "golf", "🏌️", "Oh, This Is Gonna Be a Long Day", "Score a Bogey on Hole 1 of an 18-hole Golf round.", true);
  push("blunder_button_masher", "goofy", "🤯", "Confused Math Lady", "Hit Clear/Backspace 50 times in a session and still solve a puzzle.", true);
  push("blunder_mondays", "goofy", "🐱", "Garfield Hates Mondays", "Submit a wrong answer on a Monday morning before 10:00 AM.", true);

  // =========================================================================
  // 8. FLEXES, STREAKS & FIRST-TRY RUNS (30)
  // =========================================================================
  push("easy_3_streak", "math", "🔘", "Charlie Hustle (#14)", "Put a 1 then a 4 next in line among your dice (14).", true);
  push("easy_light_work", "math", "💪", "Ain't Nothing but a Peanut", "Solve 5 puzzles in a row with zero misses and zero edits.", true);
  push("easy_galaxy_brain", "math", "🧠", "Galaxy Brain", "Solve a puzzle on the first try using '^', '!', and parentheses.", true);
  push("easy_nah_id_win", "math", "👑", "Nah, I'd Win", "Solve a puzzle on the first try right after failing the previous puzzle 3+ times.", true);
  push("easy_cinema", "math", "🎬", "Absolute Cinema", "Solve a puzzle with a target over 100 on your first attempt.", true);
  push("easy_stonks", "math", "📈", "Stonks", "Solve a puzzle with a target over 150 on your first attempt.", true);
  push("easy_gigachad", "math", "🗿", "Gigachad", "Solve a puzzle using only '+' and '*' on the first try.", true);
  push("easy_noscope", "math", "🎯", "360 No-Scope", "Solve a puzzle using only '/' and '*' on the first try.", true);
  push("easy_wait_worked", "math", "🎉", "Task Failed Successfully", "Solve a puzzle using a factorial ('!') on the first try.", true);
  push("easy_hold_beer", "math", "🍍", "Hold My Beer", "Try something bold: use '^' and end your winning expression with '!'.", true);
  push("easy_plus_1000_aura", "math", "✨", "+1000 Aura", "Solve 50 puzzles in a row without a single wrong submission.", true);
  push("easy_um_actually", "math", "🤓", "Um, Actually", "Solve a puzzle on the first try while including '*1' or '/1'.", true);
  push("easy_built_diff", "math", "🎩", "Built Different", "Solve a puzzle using division ('/') on the first try.", true);
  push("easy_main_char", "daily", "🦸", "Main Character Syndrome", "Solve 3 Daily puzzles in a row on the first attempt.", true);
  push("easy_goat", "math", "🐐", "The GOAT", "Solve 100 puzzles in a row with zero wrong submissions.", true);
  push("easy_silent_assassin", "math", "🥷", "John Wick", "Solve a puzzle on the first try using '-' and '/' only.", true);
  push("easy_too_spicy", "math", "🌶️", "Below Rock Bottom", "Solve a target of -100 or lower.", true);
  push("easy_one_punch", "math", "🥊", "One Punch Man", "Solve 20 total puzzles on your very first attempt.", true);
  push("easy_one_punch_100", "math", "🥊", "Saitama Certified", "Solve 100 total puzzles on your very first attempt.", true);
  push("easy_first_try_10_row", "math", "🍍", "You Know That's Right", "Solve 10 puzzles in a row on the very first attempt.", true);
  push("easy_no_backspace_25", "math", "🍣", "Unagi", "Solve 25 total puzzles with zero edits and zero misses.", true);
  push("easy_quick_thinker", "math", "🎀", "So Fetch!", "Solve a puzzle in under 5 seconds on the first attempt.", true);
  push("easy_session_50", "math", "🏀", "He's on Fire! (NBA Jam)", "Solve 50 puzzles in a single session.", true);
  push("easy_all_ops_first", "math", "😏", "Welcome to the Upside Down", "Solve a negative target on the first try.", true);
  push("easy_big_target_no_edit", "math", "🧠", "Negative, Ghost Rider", "Move numbers below zero: solve a negative target with zero edits.", true);
  push("easy_daily_bread", "daily", "🍞", "Let's Get This Bread", "Solve a Daily puzzle with zero wrong attempts.", true);
  push("easy_rev_first", "daily", "🍍", "Bruton Gaster", "Solve a !x0uQ (Reverse) puzzle on the first try.", true);
  push("easy_rev_10", "daily", "🔁", "Uno Reverse Card", "Solve 10 !x0uQ (Reverse) puzzles total.", true);
  push("mode_vat_steve", "daily", "☣️", "Where Would We Even Find a Vat...STEVE", "Solve a Daily Mutator puzzle.", true);
  push("new_beetlejuice", "goofy", "🪲", "Beetlejuice, Beetlejuice, Beetlejuice", "Tap the Qu0x! logo 3 times in a row.", true);
  push("new_curtain", "goofy", "🎭", "Pay No Attention to That Man Behind the Curtain", "Tap the creator's name at the bottom of the page.", true);
  push("new_dont_feel_good", "goofy", "🫠", "I Don't Feel So Good", "Place all of your dice, then hit Clear.", true);
  push("new_off_and_on", "goofy", "🔌", "Have You Tried Turning It Off and On Again?", "Reload the page, then get your next submission right.", true);
  push("new_be_right_back", "goofy", "📞", "I'll Be Right Back", "Switch to another app or tab mid-puzzle, then come back and solve it.", true);
  push("new_hackerman", "goofy", "💻", "Hackerman", "Copy your Sync Code from your player profile.", true);
  push("new_talkin_to_me", "goofy", "🚕", "Are You Talkin' to Me?", "Tap the target 5 times in a row.", true);
  push("new_spoilers", "goofy", "📘", "Spoilers!", "Tap a locked achievement.", true);
  push("new_hold_the_door", "goofy", "🚪", "Hold the Door!", "Press and hold a die for 3 seconds.", true);
  push("new_waldo", "goofy", "🔎", "Where's Waldo?", "Type \"Waldo\" in the achievement search box.", true);
  push("new_this_button", "goofy", "🔴", "What Does This Button Do?", "Tap Reset All Progress, then cancel.", true);
  push("new_long_time_ago", "goofy", "🌌", "A Long Time Ago in a Galaxy Far, Far Away", "Go back to the very first Daily puzzle.", true);
  push("new_swiper", "goofy", "🦊", "Swiper, No Swiping!", "Swipe across all of your dice.", true);
  push("new_thats_hot", "goofy", "🥵", "That's Hot", "Tap the 🔥 streak badge.", true);
  push("new_no_math", "goofy", "🧮", "I Was Told There Would Be No Math", "Tap the words DICE MATH next to the logo.", true);
  push("new_the_question", "goofy", "❔", "That Is the Question", "Tap the ? answer box.", true);
  push("new_nothing_here", "goofy", "🚧", "Nothing to See Here", "Tap Back when your answer is empty.", true);
  push("new_anybody_there", "goofy", "👻", "Is Anybody Out There?", "Tap an empty part of the screen 10 times in a row.", true);
  push("new_stay_or_go", "goofy", "🚪", "Should I Stay or Should I Go", "Switch back and forth between the previous and next day 10 times.", true);
  push("ui_all_chickens", "goofy", "🐔", "Look at All Those Chickens", "Open every game mode in one visit.", true);
  push("clk_wuntch", "goofy", "🥗", "Wuntch Time Is Over", "Solve a puzzle between 1:00 PM and 1:59 PM.", true);
  push("tv_tk_financially", "popculture", "🐅", "I Will Never Financially Recover From This", "Skip 3 puzzles in a single Countdown run.", true);
  push("tv_comm_ringworm", "popculture", "🪱", "Molly Ringworm, You Broke Me", "Press Submit on an unfinished expression, like one ending in +.", true);
  push("goofy_not_listening", "goofy", "🙉", "I'm Sorry, I Wasn't Listening", "Submit the same wrong answer twice in a row.", true);
  push("golf_captain_jack", "golf", "🏴‍☠️", "This Is the Tale of Captain Jack Sparrow", "Score birdie or better on any hole at Ironclad Harbor.", true);
  push("easy_elite_10", "daily", "🧬", "X-Men: Days of Future Past", "Solve 10 Daily Mutator puzzles total.", true);
  push("easy_q9_789", "qu0x9", "🦖", "Why Was 6 Afraid of 7?", "Use 7, 8, and 9 all in the same winning Qu0x9 expression.", true);

  // =========================================================================
  // 9. GOLF & DAILY GOLF COMEDY (30)
  // =========================================================================
  push("golf_bogey_bob", "golf", "🏌️", "Charles Barkley's Golf Swing", "Finish an 18-hole Golf course with ALL bogeys (+1 on every hole).", true);
  push("golf_all_albatross", "golf", "🦅", "Goose, I Am the Albatross", "Finish an 18-hole Golf course with ALL albatrosses (-3 on every hole).", true);
  push("golf_all_eagle", "golf", "🦅", "Fly, Eagles, Fly", "Finish an 18-hole Golf course with ALL eagles (-2 on every hole).", true);
  push("golf_all_birdie", "golf", "🐦", "The Birds", "Finish an 18-hole Golf course with ALL birdies (-1 on every hole).", true);
  push("golf_all_par", "golf", "🤖", "Consistency Is Key & Peele", "Finish an 18-hole Golf course with ALL pars (0 on every hole).", true);
  push("golf_round_minus_50", "golf", "🐯", "Tiger Woods 2000 Masters", "Score -50 or better in a single 18-hole Golf round.", true);
  push("golf_round_minus_40", "golf", "🦄", "Charlie Bit My Scorecard", "Score -40 or better in a single 18-hole Golf round.", true);
  push("golf_round_minus_30", "golf", "🧥", "Gold Jacket, Green Jacket, Who Gives a Hoot", "Score -30 or better in a single 18-hole Golf round.", true);
  push("golf_round_minus_20", "golf", "🏌️", "Are You Too Good for Your Home?!", "Score -20 or better in a single 18-hole Golf round.", true);
  push("golf_round_minus_10", "golf", "⛳", "It's All in the Hips", "Score -10 or better in a single 18-hole Golf round.", true);
  push("golf_round_plus_18", "golf", "🧼", "Forever Unclean!", "Finish an 18-hole Golf round at +18 or worse.", true);
  push("golf_good_round", "golf", "🎢", "Snip Snap! Snip Snap! (The Office)", "Finish an 18-hole Golf round with at least one Albatross and one Bogey.", true);
  push("golf_front_nine", "golf", "🏈", "They Had Us in the First Half", "Finish the front 9 under par, then finish the back 9 over par.", true);
  push("golf_cardio_only", "golf", "🏃", "Rule #1: Cardio (Zombieland)", "Finish an 18-hole Golf round with zero Birdies, Eagles, or Albatrosses.", true);
  push("golf_all_vibes", "golf", "🌈", "Gotta Card 'Em All", "Record an Albatross, Eagle, Birdie, Par, and Bogey in the same round.", true);
  push("golf_bunker", "golf", "🏜️", "I Don't Like Sand", "Score 5 Bogeys in a row during a single Golf round.", true);
  push("golf_jekyll_hyde", "golf", "🎭", "Dr. Jekyll and Mr. Hyde", "Score an Albatross (-3) and a Bogey (+1) on back-to-back holes.", true);
  push("golf_bounce_back", "golf", "🤸", "Parkour!", "Score an Eagle (-2) immediately after a Bogey (+1).", true);
  push("golf_club_lake", "golf", "🧂", "Throwing the Controller", "Bogey Holes 16, 17, and 18 in the same round.", true);
  push("golf_twitter", "golf", "🐦", "Free Bird!", "Score 5 Birdies in a row in a single Golf round.", true);
  push("golf_lucky_7", "golf", "🎰", "Lucky Number Slevin", "Finish an 18-hole Golf round at exactly -7.", true);
  push("golf_eight_ball", "golf", "🎱", "Outlook Not So Good", "Finish an 18-hole Golf round at exactly +8.", true);
  push("golf_frosty_start", "golf", "⛄", "Frosty the Snowman", "Bogey Hole 1, then finish the round -10 or better.", true);
  push("golf_double_bogey_energy", "golf", "🚗", "Rainbow Road", "Finish an 18-hole round with 10+ Bogeys.", true);
  push("golf_fore", "golf", "⛳", "FORE! (Caddyshack)", "Score a Bogey on Hole 1 and a Bogey on Hole 18 in the same round.", true);
  push("golf_daily_albatross", "golf", "🦅", "Gandalf's Giant Eagle", "Score an Albatross (-3 or better) on a Daily Golf puzzle.", true);
  push("golf_daily_eagle", "golf", "🦅", "Stephen Colbert's Eagle Screech", "Score an Eagle (-2) on a Daily Golf puzzle.", true);
  push("golf_daily_5", "golf", "⛳", "Chubbs Peterson's Student", "Complete 5 Daily Golf puzzles.", true);
  push("golf_back9_clean", "golf", "🎵", "Closing Time (Semisonic)", "Play the entire Back 9 (Holes 10–18) with zero Bogeys.", true);
  push("golf_front9_clean", "golf", "🌅", "Here Comes the Sun", "Play the entire Front 9 (Holes 1–9) with zero Bogeys.", true);

  // =========================================================================
  // 10. CLOCK, CALENDAR, TIMED & META EASTER EGGS (35)
  // =========================================================================
  push("clk_1111", "goofy", "🌠", "When You Wish Upon a Star", "Solve a puzzle at 11:11 (AM or PM).", true);
  push("clk_420", "goofy", "⏰", "1-2-3-4! I Declare a Math War!", "Solve a puzzle at 12:34 (AM or PM).", true);
  push("clk_3am", "goofy", "🍔", "Oh Boy, 3 AM! (Patrick Star)", "Solve a puzzle during the 3:00 AM hour.", true);
  push("clk_night_owl", "goofy", "🌙", "Nothing Good Happens After 2 AM", "Solve a puzzle between 2:00 AM and 4:59 AM.", true);
  push("clk_cinderella", "goofy", "🕛", "Cinderella", "Solve a puzzle between 11:55 PM and 12:05 AM.", true);
  push("clk_boss_dollar", "goofy", "🥪", "Boss Makes a Dollar, I Make a Dime", "Solve a puzzle between 9:00 AM and 5:00 PM on a weekday.", true);
  push("clk_lunch_bandit", "daily", "🥪", "Who Ate Ross's Moist Maker?", "Solve a Daily puzzle between 12:00 PM and 12:59 PM.", true);
  push("clk_tgif", "goofy", "🎉", "Working for the Weekend", "Solve a puzzle on a Friday evening after 5:00 PM.", true);
  push("clk_fri13", "goofy", "🏒", "Jason Voorhees: Friday the 13th", "Solve a puzzle on the 13th of any month.", true);
  push("clk_buzzer_daily", "daily", "🏀", "Damian Lillard: Dame Time", "Solve a Daily puzzle after 11:00 PM local time.", true);
  push("clk_early_bird", "goofy", "🚪", "Let Me In!", "Solve a puzzle between 5:00 AM and 6:59 AM.", true);
  push("clk_touch_grass", "goofy", "🌱", "Touch Grass", "Go outside! Come back and solve after 3 or more days away.", true);
  push("clk_chronically_online", "goofy", "🧟", "Chronically Online", "Solve 100 puzzles in a single calendar day.", true);
  push("clk_midnight_snack", "goofy", "🍪", "Cookie Monster After Hours", "Solve 5 puzzles after 11:00 PM in one night.", true);
  push("clk_weekend_warrior", "goofy", "🐻", "Bears. Beets. Battlestar Galactica.", "Solve a puzzle on both Saturday and Sunday.", true);
  push("clk_new_month", "goofy", "💵", "Wait, You Guys Are Getting Paid?", "Solve a puzzle on the 1st of any month.", true);
  push("clk_halloween", "goofy", "🎃", "Spooky Scary Skeletons", "Solve a puzzle on October 31 (or with target 31).", true);
  push("clk_christmas", "goofy", "🎄", "Buddy the Elf: SANTA!", "Solve a puzzle on December 25 (or on a Sunday morning).", true);
  push("clk_pi_day_date", "goofy", "🥧", "Life of Pi", "Solve a puzzle on March 14 (or at 3:14 AM/PM).", true);
  push("timed_pb", "timed", "⚡", "New High Score? What Does That Mean?", "Beat your previous best time in a Timed Sprint.", true);
  push("timed_clean", "timed", "⛽", "All Gas, No Brakes", "Finish a Timed Sprint with zero wrong submissions.", true);
  push("timed_sub60", "timed", "🏎️", "I Am Speed", "Finish a 5-puzzle Timed Sprint in under 60 seconds.", true);
  push("timed_photo_finish", "timed", "🏁", "Vin Diesel: Winning's Winning", "Finish a Timed Sprint within 2 seconds of your previous best time.", true);
  push("mode_w100_50", "daily", "🏃", "I Just Felt Like Running (Forrest Gump)", "Solve 10 puzzles in Qu0x! 100 (Weekly) during a single session.", true);
  push("mode_w100_100", "daily", "🛡️", "I Can Do This All Day (Captain America)", "Solve 25 puzzles in Qu0x! 100 (Weekly) during a single session.", true);
  push("mode_elite_1", "daily", "🐢", "Sixteen Candles", "Put a 1 then a 6 next in line among your dice (16).", true);
  push("mode_sb_mad", "timed", "🌮", "Taco Corp", "Solve 5 puzzles in Sandbox mode.", true);
  push("mode_all_dailies_day", "daily", "⚾", "Denny's Grand Slam", "Solve Regular Daily, !x0uQ, Mutator, and Daily Golf on the same day.", true);
  push("ui_mute_enjoyer", "goofy", "🤫", "John Krasinski: A Quiet Place", "Toggle Sound Effects off or on.", true);
  push("ui_comic_hero", "popculture", "💥", "POW! BAM! ZAP!", "Switch to the Comic theme and solve a puzzle.", true);
  push("ui_fantasy_quest", "popculture", "🐉", "Roll for Initiative", "Switch to the Fantasy theme and solve a puzzle.", true);
  push("meta_50_secret", "goofy", "💁‍♀️", "Her Hair Is So Big, It's Full of Secrets", "Unlock 50 secret achievements.", true);
  push("meta_150_secret", "goofy", "📜", "MatPat: But Hey, That's Just a Theory!", "Unlock 150 secret achievements.", true);
  push("meta_200_secret", "goofy", "👑", "Meme Lord Supreme", "Unlock 200 secret achievements.", true);
  push("meta_512_all", "goofy", "☕", "World's Best Boss", "Unlock 500 total achievements.", true);


  // =========================================================================
  // 11. EXPANSION PACK: 512 → 750 (+238 NEW ACHIEVEMENTS)
  // =========================================================================
  push("golf_par_course_windmill", "golf", "🎡", "Putt-Putt Goes to the Fair", "Finish 18 holes on Windmill Putt-Putt at or under par.", true);
  push("golf_par_course_groundhog", "golf", "🦫", "6 More Weeks of Winter", "Finish 18 holes on Punxsutawney Pines at or under par.", true);
  push("golf_par_course_eightmile", "golf", "🍝", "Mom's Spaghetti", "Finish 18 holes on 8 Mile Municipal at or under par.", true);
  push("golf_par_course_avalanche", "golf", "🛷", "Cool Runnings", "Finish 18 holes on Avalanche Alley at or under par.", true);
  push("golf_par_course_moonshot", "golf", "🌕", "To the Moon, Alice!", "Finish 18 holes on Moonshot Links at or under par.", true);
  push("golf_par_course_meadows", "golf", "🌿", "Follow the Yellow Brick Road", "Finish 18 holes on Emerald Meadows at or under par.", true);
  push("golf_par_course_casino", "golf", "🎰", "Danny Ocean's Heist", "Finish 18 holes on Royal Casino at or under par.", true);
  push("golf_par_course_links", "golf", "🌬️", "How Far I'll Go", "Finish 18 holes on Pebble Links at or under par.", true);
  push("golf_par_course_highlands", "golf", "⛰️", "You Can Take Our Lives...", "Finish 18 holes on Highland Heather at or under par.", true);
  push("golf_par_course_canyon", "golf", "🏜️", "Ka-Chow! Radiator Springs", "Finish 18 holes on Red Rock Canyon at or under par.", true);
  push("golf_par_course_volcano", "golf", "🌋", "The Floor Is Lava", "Finish 18 holes on Caldera Crest at or under par.", true);
  push("golf_par_course_skyline", "golf", "🏙️", "Friendly Neighborhood Golfer", "Finish 18 holes on Metro Skyline at or under par.", true);
  push("golf_par_course_atoll", "golf", "🏝️", "WIIILSOOON!", "Finish 18 holes on Four-Die Atoll at or under par.", true);
  push("golf_par_course_oasis", "golf", "🌴", "A Whole New World", "Finish 18 holes on Mirage Oasis at or under par.", true);
  push("golf_par_course_glacier", "golf", "❄️", "The Cold Never Bothered Me Anyway", "Finish 18 holes on Frostbite Ridge at or under par.", true);
  push("golf_par_course_zen", "golf", "🎋", "Skadoosh!", "Finish 18 holes on Bamboo Gardens at or under par.", true);
  push("golf_par_course_graveyard", "golf", "💀", "Remember Me", "Finish 18 holes on Reaper's Graveyard at or under par.", true);
  push("golf_par_course_savanna", "golf", "🦁", "Hakuna Matata", "Finish 18 holes on Serengeti Plains at or under par.", true);
  push("golf_par_course_fjord", "golf", "🧲", "Magnets, How Do They Work?", "Finish 18 holes on Magnetic Poles at or under par.", true);
  push("golf_par_course_dunes", "golf", "🐪", "Lisan al-Gaib", "Finish 18 holes on Sahara Dunes at or under par.", true);
  push("golf_par_course_tundra", "golf", "🧊", "Ice to Meet You", "Finish 18 holes on Permafrost Peak at or under par.", true);
  push("golf_par_course_cosmos", "golf", "🪐", "Space Jam Session", "Finish 18 holes on Astral Observatory at or under par.", true);
  push("golf_par_course_bayou", "golf", "🐊", "Get Out of My Swamp!", "Finish 18 holes on Cypress Bayou at or under par.", true);
  push("golf_par_course_harbor", "golf", "⚓", "I'm the Captain Now", "Finish 18 holes on Ironclad Harbor at or under par.", true);
  push("golf_par_course_nebula", "golf", "🌌", "Houston, I'm in Orbit", "Finish 18 holes on Nebula Observatory at or under par.", true);
  push("golf_par_course_citadel", "golf", "🏰", "Winter Is Coming", "Finish 18 holes on Obsidian Citadel at or under par.", true);
  push("golf_par_course_redwood", "golf", "🌲", "Welcome to Endor", "Finish 18 holes on Sequoia Grove at or under par.", true);
  push("golf_par_course_alchemist", "golf", "🧪", "Pull the Lever, Kronk!", "Finish 18 holes on Alchemist Lab at or under par.", true);
  push("golf_par_course_skeleton", "golf", "🏴‍☠️", "Why Is the Rum Gone?", "Finish 18 holes on Skeleton Cove at or under par.", true);
  push("golf_par_course_championship", "golf", "👑", "The Ocho World Champion", "Finish 18 holes on Qu0x! National Championship at or under par.", true);
  push("golf_underpar_5", "golf", "🏌️", "Fore-midable Five", "Finish 5 different Golf courses at or under par.", true);
  push("golf_underpar_10", "golf", "⛳", "The Legend of Bagger Vance", "Finish 10 different Golf courses at or under par.", true);
  push("golf_underpar_15", "golf", "🥇", "The Masters: Hello, Friends", "Finish 15 different Golf courses at or under par.", true);
  push("golf_underpar_25", "golf", "🏆", "I Am Inevitable", "Finish 25 different Golf courses at or under par.", true);
  push("ww_donna", "popculture", "📣", "Donna!!!!", "Use 4 or more factorials in a row ('!!!!') in a winning solve.", true);
  push("ww_whats_next", "popculture", "⚡", "What's Next?", "Solve a puzzle within 8 seconds of finishing the previous puzzle.", true);
  push("ww_let_bartlet", "popculture", "🏛️", "Let Bartlet Be Bartlet", "Solve a puzzle using 5+ operator characters on the first try with zero edits.", true);
  push("ww_two_cathedrals", "popculture", "⛪", "Two Cathedrals", "Miss at least twice on a puzzle, then rally to solve a target over 100.", true);
  push("ww_big_block_cheese", "popculture", "🧀", "Big Block of Cheese Day", "Solve a puzzle on a Wednesday with 2+ '+' signs (or play on January 26).", true);
  push("ww_the_jackal", "popculture", "🎤", "The Jackal", "Solve a Daily or !x0uQ puzzle on the first try in under 15 seconds.", true);
  push("ww_toby_ball", "popculture", "⚾", "Toby's Rubber Ball", "Make 5+ edits (Clear/Backspace) on a puzzle and still nail it on attempt 1.", true);
  push("ww_walk_and_talk", "popculture", "🚶", "Walk and Talk", "Solve 3 puzzles in a row, each in under 12 seconds.", true);
  push("ww_18th_potomac", "popculture", "🕯️", "18th and Potomac", "Solve a target of 18 using both '-' and '/'.", true);
  push("ww_two_gunmen", "popculture", "🌃", "In the Shadow of Two Gunmen", "Solve a target of 100+ using 2+ exponents or 2+ separate factorials.", true);
  push("ww_galileo_v", "popculture", "🛰️", "Galileo V", "Solve a target over 100 divisible by 5 using the digit 5.", true);
  push("ww_20_hours", "popculture", "🌽", "20 Hours in America", "Solve a puzzle during the 8:00 PM hour (or reach 20 Timed/Countdown solves).", true);
  push("monk_heres_what_happened", "popculture", "🔍", "Here's What Happened", "Solve Weekly 100 targets 1 through 10 in exact ascending order.", true);
  push("monk_gift_and_curse", "popculture", "🧼", "Wipe! Wipe! Wipe!", "Solve Weekly 100 targets 1 through 25 in exact ascending order.", true);
  push("monk_wipe_wipe_wipe", "popculture", "🧻", "It's a Gift... and a Curse", "Solve all 100 Weekly 100 targets in exact order from 1 to 100.", true);
  push("monk_ten_obsessed", "popculture", "🔟", "You'll Thank Me Later", "Submit an expression evaluating to a multiple of 10 that is 100 or higher.", true);
  push("monk_even_steven", "popculture", "⚖️", "I Can't Even. Oh Wait, I Can", "Solve 3 puzzles in a row with even-numbered targets.", true);
  push("monk_no_edits_5", "popculture", "✨", "Eternal Sunshine of the Spotless Slate", "Solve a puzzle on attempt 1 with zero edits using only even digits (3+ digits).", true);
  push("monk_equal_ops", "popculture", "🪞", "Twinsies!", "Solve using 2+ parenthesis pairs and equal non-zero counts of '+' and '-'.", true);
  push("monk_clear_once", "popculture", "🧽", "Men in Black Neuralyzer", "Hit Clear at least once, make zero wrong submits, and solve the puzzle.", true);
  push("monk_exact_10", "popculture", "🎯", "Perfect 10", "Solve a puzzle whose exact target is 10 using 3 or more operators.", true);
  push("monk_sorted_dice", "popculture", "📋", "Now I Know My 1-2-3s", "Solve using 4+ digits in non-decreasing left-to-right order.", true);
  push("inc_super_suit", "popculture", "🧊", "Where Is My Super Suit?!", "Solve a target of 75 or higher in under 10 seconds.", true);
  push("inc_no_capes", "popculture", "🦸", "No Capes!", "Solve a target over 40 without using '(', ')', '^', or '!'.", true);
  push("inc_math_is_math", "popculture", "😡", "MATH IS MATH!", "Miss at least once, then solve using 2 or more distinct operators.", true);
  push("inc_syndrome", "popculture", "🤖", "When Everyone's Super...", "Record 5 or more Eagles/Albatrosses in a single 18-hole Golf round.", true);
  push("inc_jack_jack", "popculture", "👶", "Seven Nation Army", "Solve a multiple of 7 that is 70+ away from zero.", true);
  push("inc_frozone", "popculture", "❄️", "I'm the Greatest Good!", "Solve a target of 100+ on the first try using '-'.", true);
  push("inc_elastigirl", "popculture", "🤸", "Elastigirl Stretches", "Solve with a 15+ character expression containing 2+ pairs of parentheses.", true);
  push("inc_cookie_num_num", "popculture", "🍪", "Cookie Num Num!", "Miss at least once, then solve a target ending in 0.", true);
  push("pix_coco_guitar", "popculture", "🎸", "Lose Yourself (in 6 Seconds)", "Solve a puzzle in under 6 seconds using 2+ different operators.", true);
  push("pix_coco_marigold", "popculture", "🌼", "Un Poco Loco", "Use '+', '*', and '!' together in a single winning expression.", true);
  push("pix_rat_anyone", "popculture", "🐀", "Anyone Can Cook", "Cook with every ingredient: solve using 5 different die values.", true);
  push("pix_rat_ego", "popculture", "🍷", "I Don't Like Food, I Love It", "Score a Birdie or better on a Daily Golf puzzle on attempt 1.", true);
  push("pix_ts_snake", "popculture", "🤠", "There's a Snake in My Boot!", "Submit a wrong answer off by exactly 5.", true);
  push("pix_ts_claw", "popculture", "👽", "The Claaaaw!", "Solve 3 Campaign levels in a row on the first attempt.", true);
  push("dis_mulan_dishonor", "popculture", "🐉", "Dishonor on Your Cow!", "Submit a wrong answer off by 50 or more on a Daily puzzle.", true);
  push("dis_mulan_down_to_business", "popculture", "⚔️", "Let's Get Down to Business", "Solve a Timed or Countdown puzzle in under 7 seconds.", true);
  push("dis_aladdin_wish", "popculture", "🧞", "Phenomenal Cosmic Power!", "Solve a target over 180 using '^' and '+'.", true);
  push("dis_aladdin_street_rat", "popculture", "🐒", "Riffraff! Street Rat!", "Solve a target of 30 or less using only '-' and '/'.", true);
  push("dis_lk_scar", "popculture", "🦁", "Be Prepared", "Plan for 2+ minutes, then solve first try with zero edits.", true);
  push("dis_lk_rafiki", "popculture", "🌅", "It Is Time", "Solve a puzzle during the 7:00 AM hour (7:00–7:59 AM).", true);
  push("dis_eng_wrong_lever", "popculture", "🐊", "Wrong Lever!", "Submit a wrong negative result on a target over 20.", true);
  push("dis_eng_llama", "popculture", "🦙", "A Llama?! He's Supposed to Be Dead!", "Solve a puzzle after submitting a wrong answer that evaluated to 0.", true);
  push("dis_froz_snowman", "popculture", "⛄", "Do You Want to Build a Snowman?", "Solve a puzzle during December, January, or February (or target 32).", true);
  push("dis_froz_summer", "popculture", "☀️", "In Summer", "Solve a puzzle during June, July, or August (or 12:00 PM–1:59 PM).", true);
  push("dis_moana_welcome", "popculture", "🌊", "You're Welcome!", "Solve a puzzle with zero edits when the target is between 50 and 99.", true);
  push("dis_moana_shiny", "popculture", "🦀", "Chasing Maris '61", "Put a 6 then a 1 next in line among your dice (61).", true);
  push("pix_mi_2319", "popculture", "🧦", "We Have a 23-19!", "Solve a target of 23 or 19 (or submit a wrong answer off by 19).", true);
  push("pix_mi_mike", "popculture", "👁️", "I'm on the Cover of a Magazine!", "Solve using at least three distinct digits of 4 or higher.", true);
  push("pix_nemo_swimming", "popculture", "🐠", "Joe DiMaggio's Streak", "Put a 5 then a 6 next in line among your dice (56).", true);
  push("pix_nemo_mine", "popculture", "🐦", "Mine! Mine! Mine!", "Use the digit 3 at least twice in a single winning expression.", true);
  push("pix_up_squirrel", "popculture", "🐶", "SQUIRREL!", "Take 60 seconds or longer to solve a single puzzle.", true);
  push("pix_up_adventure", "popculture", "🎈", "Adventure Is Out There!", "Solve a Campaign puzzle using '^' or '!'.", true);
  push("bway_ham_shot", "popculture", "⭐", "I Am Not Throwing Away My Shot", "Solve 6 puzzles in a row on the very first attempt.", true);
  push("bway_ham_room", "popculture", "📜", "The Room Where It Happens", "Solve a puzzle in 4 different game modes during a single session.", true);
  push("bway_ham_wait", "popculture", "⏳", "Wait for It", "Take 20–45 seconds on a puzzle and nail it on the first attempt.", true);
  push("bway_ham_nonstop", "popculture", "🖋️", "Non-Stop", "Solve 15 puzzles in a single session.", true);
  push("bway_wicked_gravity", "popculture", "🧹", "Defying Gravity", "Solve a target over 200 using '^' and no '/'.", true);
  push("bway_wicked_popular", "popculture", "🫧", "Popular", "Solve a target under 50 using only '+' and '*'.", true);
  push("bway_wicked_good", "popculture", "💚", "I Walk the Line", "Walk the line: every neighboring pair of dice differs by 1 or less.", true);
  push("bway_lesmis_24601", "popculture", "🥖", "24601", "Submit an expression evaluating to 24,601 or higher (or exactly 246).", true);
  push("bway_lesmis_oneday", "popculture", "🇫🇷", "One Day More", "Solve a puzzle between 11:00 PM and 11:59 PM.", true);
  push("bway_phantom_music", "popculture", "🎭", "The Music of the Night", "Solve a puzzle between 9:00 PM and 10:59 PM.", true);
  push("bway_bom_hello", "popculture", "🚪", "Hello! My Name Is Elder Price", "Solve using at least two '+' signs and zero '-' signs.", true);
  push("bway_chi_razzle", "popculture", "✨", "Razzle Dazzle", "Use 4+ total '*' and '^' operators in a single winning expression.", true);
  push("bway_lsoh_feed", "popculture", "🪴", "Feed Me, Seymour!", "Solve 3 puzzles in a row with strictly increasing targets.", true);
  push("bway_news_seize", "popculture", "📰", "Seize the Day", "Solve a Daily puzzle before 9:00 AM local time.", true);
  push("bway_hades_waydown", "popculture", "🥀", "Way Down Hadestown", "Submit an expression evaluating to -50 or lower.", true);
  push("bway_sor_stick", "popculture", "🤘", "Stick It to the Man", "Solve a puzzle using '!' without using '+' or '-'.", true);
  push("mov_sky_hero", "popculture", "🦸", "Sidekick? No, HERO!", "Score an Eagle (-2) or better on any 18-hole Golf hole.", true);
  push("mov_sky_save_world", "popculture", "🌎", "Save the World!", "Solve a target of 150 or higher in Campaign or Qu0x9.", true);
  push("mov_sor_cell", "popculture", "🎻", "A Cell of Your Own? No, Cello!", "Solve a puzzle whose winning expression is 12–16 characters long.", true);
  push("mov_sor_melt_face", "popculture", "🔥", "I'm Gonna Melt Their Faces", "Solve a puzzle with a target over 100 in under 10 seconds.", true);
  push("mov_anch_60", "popculture", "🐆", "60% of the Time, It Works Every Time", "Solve a puzzle whose exact target is divisible by 60.", true);
  push("mov_anch_ron", "popculture", "🎷", "I'm Kind of a Big Deal", "Solve a target of 200+ with zero wrong submissions and zero edits.", true);
  push("mov_anch_brick", "popculture", "💡", "I Love Lamp", "Solve a puzzle using only '+' and '-' with 4+ operators.", true);
  push("mov_anch_classy", "popculture", "🎙️", "Stay Classy", "Finish an 18-hole Golf round with at least 6 Birdies.", true);
  push("mov_db_bold", "popculture", "📺", "That's a Bold Strategy, Cotton", "Use both '!' and '/' in the same winning expression on attempt 1.", true);
  push("mov_db_globo", "popculture", "💪", "Nobody Makes Me Bleed My Own Blood", "Solve using three or more '*' signs without any '/'.", true);
  push("mov_stm_gouda", "popculture", "🧀", "Do You Like Cheese?", "Solve a positive target divisible by 4 (or end an expression with +4).", true);
  push("mov_stm_tampons", "popculture", "⚽", "Just One of the Guys (Named Sebastian)", "Solve on a Tuesday or use the digit 2 at least twice.", true);
  push("snl_dsp_questions", "popculture", "🎃", "60 Minutes", "Solve between 58 and 62 seconds after the puzzle loads.", true);
  push("snl_dsp_skeletons", "popculture", "💀", "Part of It!", "Solve 2 puzzles using '!' within a single session.", true);
  push("mov_sb_boats", "popculture", "⛵", "Boats 'N Hoes", "Solve a Sandbox or Weekly 100 target of 69, 88, or 90+.", true);
  push("mov_sb_prestige", "popculture", "🌍", "Prestige Worldwide", "Solve a puzzle in 6 different game modes total.", true);
  push("mov_zoo_ants", "popculture", "🐜", "A Center for Ants?!", "Solve a puzzle with a target of 5 or less.", true);
  push("mov_zoo_bluesteel", "popculture", "😎", "Miracle on 34th Street", "Put a 3 then a 4 next in line among your dice (34).", true);
  push("mov_elf_cotton", "popculture", "🎄", "Cotton-Headed Ninny Muggins", "Submit 2 wrong answers on a puzzle with a target of 15 or less.", true);
  push("tv_psych_pineapple", "popculture", "🍍", "It's Friday, I'm in Love", "Solve a Daily puzzle on a Friday.", true);
  push("tv_psych_pluto", "popculture", "🪐", "That's Messed Up, Right?", "Submit a wrong answer off by exactly 9.", true);
  push("tv_psych_magic_head", "popculture", "👨", "Lavender Gooms", "Solve a puzzle with 3+ distinct digits and zero parentheses.", true);
  push("tv_b99_bone", "popculture", "🦴", "BOOOOONE?!", "Submit 4 wrong answers on a single puzzle with target over 50.", true);
  push("tv_b99_cheddar", "popculture", "🐕", "That's Not Cheddar", "Submit a wrong answer off by 3 or 4.", true);
  push("tv_b99_title", "popculture", "😏", "Title of Your Sex Tape", "Solve a target of 69 (or solve in under 4 seconds using '!' or '^').", true);
  push("tv_comm_troy_abed", "popculture", "☕", "Troy and Abed in the Morning!", "Solve a puzzle between 8:00 AM and 9:59 AM.", true);
  push("tv_comm_dean", "popculture", "📣", "DEAN-a-ling!", "Switch themes and solve a puzzle in the same session.", true);
  push("tv_comm_paintball", "popculture", "🔫", "Modern Warfare (Paintball)", "Complete a 5-puzzle Timed Sprint with zero misses.", true);
  push("tv_30r_blerg", "popculture", "😩", "Blerg!", "Solve using three '/' operators.", true);
  push("tv_30r_night_cheese", "popculture", "🧀", "Workin' on My Night Cheese", "Solve a puzzle between 10:00 PM and 11:59 PM.", true);
  push("tv_30r_good_god", "popculture", "🍋", "Good God, Lemon", "Miss on a target under 15, then solve it.", true);
  push("tv_tl_goldfish", "popculture", "🐠", "Be a Goldfish", "Solve the next puzzle on attempt 1 right after missing 2+ times.", true);
  push("tv_tl_barbecue", "popculture", "🎯", "Barbecue Sauce", "Solve a target ending in 7 on your very first attempt.", true);
  push("tv_tl_futbol", "popculture", "⚽", "Fútbol Is Life!", "Solve 3 puzzles in a row using both '+' and '*'.", true);
  push("tv_sc_fold_cheese", "popculture", "🧀", "Just Fold It In!", "Include both '+' and '-' inside the same parentheses in a solve.", true);
  push("tv_sc_best_wishes", "popculture", "🥂", "Best Wishes, Warmest Regards", "Solve a puzzle during the 5:00 PM–6:59 PM hour.", true);
  push("tv_sc_bebeh", "popculture", "👶", "The Bébé", "Solve a target of 3 or less.", true);
  push("tv_ad_huge_mistake", "popculture", "😬", "I've Made a Huge Mistake", "Be off by 500 or more on a wrong submission.", true);
  push("tv_ad_blue_myself", "popculture", "🔵", "I Just Blue Myself", "Submit the exact negative of your target or miss by 100+.", true);
  push("tv_ad_never_nude", "popculture", "🩳", "Colt .45", "Put a 4 then a 5 next in line among your dice (45).", true);
  push("tv_pr_lil_sebastian", "popculture", "🐴", "Bye Bye Li'l Sebastian", "Submit an expression evaluating to 5,000 or more.", true);
  push("tv_pr_calc_zone", "popculture", "🧮", "Calzone Zone", "Solve using at least 2 divisions ('/') and 1 addition ('+').", true);
  push("tv_pr_get_on_feet", "popculture", "🐕", "Get On Your Feet!", "Score a Birdie or better immediately after scoring a Par or worse in Golf.", true);
  push("tv_iasip_dayman", "popculture", "☀️", "Dayman! Ah-ah-ah!", "Solve a puzzle between 12:00 PM and 4:59 PM.", true);
  push("tv_iasip_wildcard", "popculture", "🃏", "Fifteen Minutes of Fame", "Put a 1 then a 5 next in line among your dice (15).", true);
  push("tv_iasip_rum_ham", "popculture", "🍖", "Rum Ham!", "Solve a puzzle on a Saturday or Sunday afternoon (12 PM–5 PM).", true);
  push("tv_st_engage", "popculture", "🖖", "Make It So", "Solve a puzzle in under 5 seconds using '^'.", true);
  push("tv_st_illogical", "popculture", "🤨", "Highly Illogical", "Submit a non-integer answer using '/' twice in one expression.", true);
  push("tv_st_redshirt", "popculture", "🔴", "He's Dead, Jim", "Accumulate 10 wrong submissions in a single session.", true);
  push("math_two_pows_no_mul", "math", "⚡", "Exponential Growth", "Use 2+ '^' operators and zero '*' in a winning expression.", true);
  push("math_pow_of_fact", "math", "😈", "I See Sixth People", "Make a 6 your final die.", true);
  push("math_fact_of_pow", "math", "⏪", "Tenet", "Hit a two or three digit target that reads the same backwards.", true);
  push("math_all_three_big", "math", "🔥", "The Heavy Artillery", "Fire the big guns: use '*' and '^' on a target beyond 120 or -120.", true);
  push("math_no_add_sub", "math", "⚙️", "No Ads, Premium Plan", "Solve using only '*', '/', '^', or '!' (no '+' or '-').", true);
  push("math_three_parens", "math", "🏗️", "Inception Architect", "Solve using nested parentheses ((...)) with a binary op.", true);
  push("math_len_24_plus", "math", "🐍", "Benjamin Button", "Age backwards: first die 6, last die 1.", true);
  push("math_len_5_less", "math", "👑", "Sum 41", "Put a 4 then a 1 next in line among your dice (41).", true);
  push("math_ends_fact", "math", "🐐", "His Airness", "Put a 2 then a 3 next in line among your dice (23).", true);
  push("math_starts_paren", "math", "📦", "Parenthood", "Start a winning expression with '(' and end with a digit.", true);
  push("math_ends_pow2", "math", "🐍", "Mamba Mentality", "Use a 2 then a 4, in that order (24).", true);
  push("math_ends_pow3", "math", "🚀", "Larry Legend", "Put a 3 then a 3 next in line among your dice (33).", true);
  push("math_ends_plus3", "math", "🪜", "R-E-L-A-X (Aaron Rodgers)", "Put a 1 then a 2 next in line among your dice (12).", true);
  push("math_ends_minus2", "math", "🏠", "Full House", "Solve with three of one die and two of another.", true);
  push("math_ends_mul3", "math", "🃏", "Eye of the Tiger", "Underdog story: first die 1, last die 6.", true);
  push("math_target_cube", "math", "🎲", "Noah's Ark", "Board two by two: make two separate pairs of matching neighbor dice.", true);
  push("math_target_pow2", "math", "💻", "The Odd Couple", "Alternate odd and even dice all the way across.", true);
  push("math_target_fib", "math", "🌀", "The Da Vinci Code", "Solve a Fibonacci target ≥ 13 (13, 21, 34, 55, 89, 144, 233).", true);
  push("math_target_mult11", "math", "👯", "The Parent Trap (Double Digits)", "Solve a 2-digit target divisible by 11 (22, 33, 44...99).", true);
  push("math_target_mult25", "math", "🪙", "25 or 6 to 4", "Solve a target divisible by 25 (25, 50, 75, 100...).", true);
  push("math_target_over_300", "math", "🏔️", "This. Is. MATH!", "Solve a target of 300 or higher.", true);
  push("math_digits_sum_30", "math", "🏋️", "Nintendo 64", "Put a 6 then a 4 next in line among your dice (64).", true);
  push("math_digits_sum_7", "math", "🪶", "Ocho Cinco", "Solve a target ending in 85.", true);
  push("math_no_6s", "math", "🚫", "Twin Peaks", "Make two dice tower over both of their neighbors.", true);
  push("math_no_2s", "math", "🚫", "The Price Is Right", "Guess the exact total: hit a target equal to the sum of your dice.", true);
  push("math_three_5s", "math", "🖐️", "Mambo No. 5", "Use three or more 5s in a winning expression.", true);
  push("math_three_4s", "math", "🍀", "Fantastic Four", "Use three or more 4s in a winning expression.", true);
  push("math_three_3s", "math", "🔺", "Three Little Birds", "Use three or more 3s in a winning expression.", true);
  push("math_three_2s", "math", "👯", "Two and a Half Men", "Use three or more 2s in a winning expression.", true);
  push("math_div_chain", "math", "➗", "The Parting of the Red Sea", "Use two divisions ('/') with no '+' or '-' anywhere.", true);
  push("math_plus_eq_mul", "math", "⚖️", "Peanut Butter and Jelly Time", "Use equal non-zero counts of '+' and '*' (at least 2 each) in a solve.", true);
  push("math_q9_all_high", "qu0x9", "🚀", "Top Gun", "Solve a Qu0x9 level using at least two digits from 7, 8, or 9.", true);
  push("math_q9_use_9", "qu0x9", "9️⃣", "Cloud Atlas", "Solve a Qu0x9 level with a target over 100 using the digit 9.", true);
  push("math_zero_parens_5ops", "math", "🧠", "Please Excuse My Dear Aunt Sally (Schoolhouse Rock)", "Solve using 5+ operator characters and zero parentheses.", true);
  push("math_implicit_mul", "math", "🎼", "Common Time", "Place two 4s back to back (4/4).", true);
  push("num_16", "goofy", "🎂", "My Super Sweet 16", "Submit an expression that evaluates to 16.", true);
  push("num_27", "goofy", "🎸", "Forever 27: Nirvana", "In Qu0x9, place the dice 2, 7 next to each other in that order.", true);
  push("num_32", "goofy", "🖥️", "It's-a Me, 32-Bit!", "Submit an expression that evaluates to 32.", true);
  push("num_36", "goofy", "🎲", "Six Squared, Don't Care", "Submit an expression that evaluates to 36.", true);
  push("num_49", "goofy", "⛏️", "San Francisco 49ers", "In Qu0x9, place the dice 4, 9 next to each other in that order.", true);
  push("num_55", "goofy", "🚗", "I Can't Drive 55", "Submit an expression that evaluates to 55.", true);
  push("num_60", "goofy", "⏱️", "Gone in 60 Seconds", "Submit an expression that evaluates to 60.", true);
  push("num_72", "goofy", "⛳", "Rule of 72", "In Qu0x9, place the dice 7, 2 next to each other in that order.", true);
  push("num_81", "goofy", "🧮", "81: Kobe Drops the Mic", "In Qu0x9, place the dice 8, 1 next to each other in that order.", true);
  push("num_125", "goofy", "🧊", "Electabuzz (#125)", "Place the dice 1, 2, 5 next to each other in that order.", true);
  push("num_128", "goofy", "💾", "Byte Me", "Submit an expression that evaluates to 128.", true);
  push("num_169", "goofy", "🍀", "Thirteen Going on Squared", "Submit an expression that evaluates to 169.", true);
  push("num_216", "goofy", "🎲", "Boomshakalaka!", "Place the dice 2, 1, 6 next to each other in that order.", true);
  push("num_225", "goofy", "🏋️", "Light Weight, Baby!", "Place the dice 2, 2, 5 next to each other in that order.", true);
  push("num_243", "goofy", "⚡", "Three to the Fifth Element", "Submit an expression that evaluates to 243.", true);
  push("num_289", "goofy", "🔢", "Slaking (#289)", "In Qu0x9, place the dice 2, 8, 9 next to each other in that order.", true);
  push("num_343", "goofy", "👾", "343 Guilty Spark", "Place the dice 3, 4, 3 next to each other in that order.", true);
  push("num_403", "goofy", "🚧", "You Shall Not Pass (403 Forbidden)", "Submit an expression that evaluates to 403.", true);
  push("num_418", "goofy", "🫖", "I'm a Little Teapot", "In Qu0x9, place the dice 4, 1, 8 next to each other in that order.", true);
  push("num_502", "goofy", "🔌", "Bad Gateway to Heaven", "Submit an expression that evaluates to 502.", true);
  push("num_625", "goofy", "💎", "Five to the Fourth Be With You", "Place the dice 6, 2, 5 next to each other in that order.", true);
  push("num_729", "goofy", "🌌", "Nine Cubed Nails", "In Qu0x9, place the dice 7, 2, 9 next to each other in that order.", true);
  push("camp_clear_5", "campaign", "🗺️", "Second Elevenses", "Clear 5 Campaign levels.", true);
  push("camp_clear_15", "campaign", "🗺️", "Just Keep Swimming", "Clear 15 Campaign levels.", true);
  push("camp_clear_75", "campaign", "🗺️", "Are We There Yet?", "Clear 75 Campaign levels.", true);
  push("camp_clear_250", "campaign", "🗺️", "The Oregon Trail", "Clear 250 Campaign levels.", true);
  push("qu0x9_clear_5", "qu0x9", "🔢", "A Little Bit of Nine in My Life", "Clear 5 Qu0x9 levels.", true);
  push("qu0x9_clear_15", "qu0x9", "🔢", "Nein! Nein! Nein!", "Clear 15 Qu0x9 levels.", true);
  push("qu0x9_clear_75", "qu0x9", "🔢", "Seventy-Five Shades of Nine", "Clear 75 Qu0x9 levels.", true);
  push("qu0x9_clear_250", "qu0x9", "🔢", "Over Nine... Hundred? Not Yet", "Clear 250 Qu0x9 levels.", true);
  push("daily_solve_3", "daily", "📅", "Three's Company", "Solve 3 Daily puzzles.", true);
  push("daily_solve_15", "math", "🎶", "You Are 16 Going on 17", "Solve with dice that add up to 16, then 17.", true);
  push("daily_solve_30", "daily", "📅", "30 Days of Night", "Solve 30 Daily puzzles.", true);
  push("daily_solve_500", "daily", "📅", "(500) Days of Summer", "Solve 500 Daily puzzles.", true);
  push("weekly100_prog_1", "daily", "⚡", "One Does Not Simply Stop at One", "Reach 1/100 in Qu0x! 100 (Weekly).", true);
  push("weekly100_prog_5", "daily", "⚡", "Five Nights at Qu0x!'s", "Reach 5/100 in Qu0x! 100 (Weekly).", true);
  push("weekly100_prog_33", "daily", "⚡", "Jesus Year of Math", "Reach 33/100 in Qu0x! 100 (Weekly).", true);
  push("weekly100_full_1", "daily", "🌩️", "Gotta Solve 'Em All", "Complete 100/100 in a full Weekly 100 board.", true);
  push("timed_solve_1", "timed", "⏱️", "Tick Tock Goes the Croc", "Solve your very first puzzle in Timed mode.", true);
  push("timed_solve_10", "timed", "⏱️", "Kachow! Ten Down", "Solve 10 puzzles in Timed mode.", true);
  push("timed_solve_35", "timed", "⏱️", "Quick Draw McGraw", "Solve 35 puzzles in Timed mode.", true);
  push("timed_solve_250", "timed", "⏱️", "I've Come to Bargain (for Time)", "Solve 250 puzzles in Timed mode.", true);
  push("countdown_5", "countdown", "⏳", "Failure Is Not an Option", "Solve 5 puzzles in a single Countdown run.", true);
  push("countdown_10", "countdown", "⏳", "Ten Things I Hate About You", "Solve 10 puzzles in a single Countdown run.", true);
  push("countdown_15", "countdown", "⏳", "Fifteen Minutes of Flame", "Solve 15 puzzles in a single Countdown run.", true);
  push("math_solve_224", "math", "🐎", "He's Moving Like a Tremendous Machine", "Solve 224 total puzzles across all modes.", true);
  push("golf_course_2", "golf", "🏌️", "Happy Gilmore 2", "Complete 2 full 18-hole Golf rounds.", true);
  push("golf_course_20", "golf", "🏌️", "The Caddie Who Never Left", "Complete 20 full 18-hole Golf rounds.", true);
  push("math_solve_5", "math", "🧮", "High Five! Very Nice!", "Solve 5 total puzzles across all modes.", true);
  push("math_solve_15", "math", "🧮", "Friends Don't Lie About Math", "Solve 15 total puzzles across all modes.", true);
  push("math_solve_250", "math", "🧮", "Mathletes, Assemble", "Solve 250 total puzzles across all modes.", true);
  push("mov_clueless_as_if", "popculture", "💁", "As If!", "Switch game modes 3 times without solving anything.", true);
  push("mov_lotr_shall_not_pass", "popculture", "🧙", "You Shall Not Pass!", "Tap a locked hole number on the Golf scorecard.", true);
  push("mov_db_bleed", "popculture", "🩸", "Nobody Makes Me Bleed My Own Blood!", "Clear an answer that was already correct, then solve that puzzle.", true);
  push("mov_league_no_crying", "popculture", "⚾", "There's No Crying in Baseball!", "Restart a Golf round.", true);
  push("mov_jp_magic_word", "popculture", "🦖", "Ah Ah Ah, You Didn't Say the Magic Word!", "Press Submit without using all your dice.", true);
  push("mov_dd_samsonite", "popculture", "💼", "Samsonite! I Was Way Off!", "Submit a wrong answer that is off by 1,000 or more.", true);
  push("mcu_on_your_left", "popculture", "🏃", "On Your Left", "Replay a golf hole and beat your earlier score.", true);
  push("pix_encanto_bruno", "popculture", "🤫", "We Don't Talk About Bruno", "Solve a puzzle with Sound Effects turned off.", true);
  push("tv_sb_opposite_day", "popculture", "🙃", "Opposite Day", "Start your answer with a minus sign.", true);
  push("tv_sb_mayonnaise", "popculture", "🥪", "Is Mayonnaise an Instrument?", "Tap all of +, -, *, /, ^ and ! on one puzzle.", true);
  push("mov_tbl_opinion", "popculture", "🎳", "That's Just, Like, Your Opinion, Man", "Solve the same target with two different answers.", true);
  push("new_football_life", "popculture", "🏈", "Football Is Life!", "Solve a puzzle on a Sunday afternoon in January.", true);
  push("new_odoyle", "popculture", "📜", "O'Doyle Rules!", "Open the Rules in 5 different game modes.", true);
  push("new_dodge_wrench", "popculture", "🔧", "If You Can Dodge a Wrench...", "Solve a puzzle with a blocked operator.", true);
  push("new_met_ted", "popculture", "🤝", "Haaave You Met Ted?", "Share your Daily result.", true);
  push("new_smelly_cat", "popculture", "🐈", "Smelly Cat", "Tap the toxic waste barrel in the Mutator.", true);
  push("new_stitious", "popculture", "🔮", "I'm Not Superstitious, but I Am a Little Stitious", "Solve with an answer exactly 13 characters long.", true);
  push("new_reach_sky", "popculture", "🤠", "Reach for the Sky!", "Solve a Sandbox puzzle with a target of 900 or higher.", true);
  push("new_flip_reverse", "popculture", "🔄", "Flip It and Reverse It", "Solve a puzzle using your dice from right to left.", true);
  push("new_knights_ni", "popculture", "🌿", "We Are the Knights Who Say Ni!", "Tap the same die 9 times in a row.", true);
  push("meta_600_all", "goofy", "🌟", "Hall of Fame (The Script)", "Unlock 600 total achievements.", true);
  push("meta_700_all", "goofy", "💫", "We Are the Champions", "Unlock 700 total achievements.", true);
  // 12. MOVIE QUOTES EXPANSION PACK: 750 -> 777 (+27 CLEAN QUOTES)
  // Varsity Blues (5)
  push("mov_vb_dont_want_life", "pop", "🏈", "I don't want your life.", "Clear a Campaign or Qu0x9 level with zero parentheses after missing once.", true);
  push("mov_vb_give_it_ten", "pop", "💯", "Studio 54", "Put a 5 then a 4 next in line among your dice (54).", true);
  push("mov_vb_oop_de_oop", "pop", "📣", "We're running the oop-de-oop.", "Solve a puzzle using both '/' and '^' in the same winning expression.", true);
  push("mov_vb_not_play", "pop", "🚫", "I'm not gonna play for you.", "Hit Clear 4 or more times on a Campaign level, then beat it on your first submission.", true);
  push("mov_vb_just_football", "pop", "🏟️", "It's just football.", "Solve a target of 7, 14, 21, or 28 using only '+' and '*'.", true);

  // Mean Girls (4)
  push("mov_mg_get_in_loser", "pop", "🚗", "Get in loser, we're going shopping.", "Solve at least 4 puzzles in a single session across 2 or more modes.", true);
  push("mov_mg_october_3rd", "pop", "📅", "It's October 3rd.", "Solve a puzzle on October 3, or solve a puzzle whose target is 103.", true);
  push("mov_mg_cool_mom", "pop", "💅", "I'm not like a regular mom, I'm a cool mom.", "Solve an Elite or Daily puzzle with zero edits.", true);
  push("mov_mg_already_raining", "pop", "🌧️", "There's a 30% chance that it's already raining.", "Solve a positive target divisible by 30.", true);

  // She's the Man (4)
  push("mov_stm_chew_secret", "pop", "🤫", "Chew like you have a secret.", "Unlock 75 total secret achievements.", true);
  push("mov_stm_ugly", "pop", "⚽", "When I close my eyes, I see you for who you truly are, which is ugly!", "Submit a wrong answer off by 20 or more, then solve the puzzle.", true);
  push("mov_stm_first_string", "pop", "🥇", "You're first string, Hastings!", "Solve a puzzle without using the digits 1 or 2.", true);
  push("mov_stm_illyria", "pop", "🏫", "Welcome to Illyria!", "Solve a puzzle in !x0uQ (Reverse) mode with zero edits.", true);

  // Back to the Future (5)
  push("mov_bttf_heavy", "pop", "🎸", "This is heavy.", "Solve a target of 200 or higher where your used digits sum to 22 or more.", true);
  push("mov_bttf_chicken", "pop", "🐔", "Nobody calls me chicken.", "Refuse to be rushed: solve on the first try after 10+ minutes.", true);
  push("mov_bttf_tree", "pop", "🌳", "Make like a tree and get outta here.", "Solve a puzzle in under 4 seconds with zero edits.", true);
  push("mov_bttf_density", "pop", "💫", "Revolution 9", "Solve a multiple of 9 that is 90 or higher.", true);
  push("mov_bttf_clock_tower", "pop", "🕰️", "Save the clock tower!", "Solve a Countdown puzzle with under 10 seconds left (or any puzzle at :04 past the hour).", true);

  // Sky High (4)
  push("mov_sky_ron_wilson", "pop", "🚌", "I'm Ron Wilson, bus driver!", "Floor it: solve a target of 88 or more within 15 seconds.", true);
  push("mov_sky_i_glow", "pop", "✨", "I glow!", "Shine bright: place two 5s back to back.", true);
  push("mov_sky_i_melt", "pop", "🫠", "I melt!", "Solve a puzzle after triggering an expression error on that same puzzle.", true);
  push("mov_sky_welcome", "pop", "☁️", "Welcome to Sky High!", "Solve a target of 100 or higher in Campaign mode.", true);

  // Mulan (5)
  push("mov_mulan_flower", "pop", "🌸", "The flower that blooms in adversity is the most rare and beautiful of all.", "Bloom late: solve after a miss and at least 5 minutes.", true);
  push("mov_mulan_grain_rice", "pop", "🍚", "A single grain of rice can tip the scale.", "Solve a puzzle using '+1' or '-1' after missing by 1 on that puzzle.", true);
  push("mov_mulan_stone_dragon", "pop", "🐉", "I am the great stone dragon!", "Solve a target over 150 using '4!' or '5!'.", true);
  push("mov_mulan_not_lizard", "pop", "🦎", "Kevin Durant: Easy Money Sniper", "Put a 3 then a 5 next in line among your dice (35).", true);
  push("mov_mulan_mountain", "pop", "⛰️", "No matter how the wind howls, the mountain cannot bow to it.", "Complete an 18-hole Golf round with no hole worse than Bogey (+1).", true);

  push("meta_750_all", "goofy", "👑", "Avengers: Endgame", "Unlock every other achievement in the game!", true);

  // Deduplicate by id and normalized title (keep first occurrence)
  const seenIds = new Set();
  const seenTitles = new Set();
  const deduped = [];
  for (const item of list) {
    const normTitle = String(item.title || "").trim().toLowerCase();
    if (seenIds.has(item.id) || (normTitle && seenTitles.has(normTitle))) continue;
    seenIds.add(item.id);
    if (normTitle) seenTitles.add(normTitle);
    deduped.push(item);
  }
  return deduped;
}

const REF_ACH_TABLE = `
Is Butter a Carb?|Mean Girls|T>=50 only=*/|1|new_butter_carb
73-9, but No Ring|NBA|ev=73|1
The '92 Dream Team|Olympics|ev=92|1
Party Time! Excellent!|Wayne's World|custom|1|ww_party_time
Game On!|Super Size Me|custom|3|ww_game_on
Suck It|Psych|T<=1 P2|1|n_suck_it
C'mon Son!|Psych|T>=50 o+2|1|n_c_mon_son
I Have a Fifth Sense|Mean Girls|sum=5|1|n_i_have_a_fifth_sense
It's Like I Have ESPN or Something|Mean Girls|custom|1|n_it_s_like_i_have_espn_or_something_w
Dodge, Duck, Dip, Dive and Dodge|Dodgeball|custom|1|n_dodge_duck_dip_dive_and_dodge
ESPN 8: The Ocho|Dodgeball|T=8 k3|1|n_espn_8_the_ocho
Where We're Going, We Don't Need Roads|Back to the Future|o^2 ft|1|n_where_we_re_going_we_don_t_need_roads_w
Biff Tannen's Sports Almanac|Back to the Future Part II|clean10|1|n_biff_tannen_s_sports_almanac_w
I'm a Man! I'm 40!|She's the Man|T=40|1|n_i_am_a_man_w
Save the Citizen|Sky High|in=countdown t<=5|1|n_save_the_citizen_w
Put That Thing Back Where It Came From|Monsters, Inc.|putback|1|n_put_that_thing_back_where_it_came_from_2
Mike Wazowski!|Monsters, Inc.|s=11 o/1|3|n_mike_wazowski
Everything the Light Touches|The Lion King|custom|1|n_everything_the_light_touches_w
I Serve at the Pleasure of the President|The West Wing|in=daily ft|1|n_i_serve_at_the_pleasure_of_the_president_w
What, Like It's Hard?|Legally Blonde|T>=179 ft t<=20|1|n_what_like_it_s_hard_2
Bend and Snap|Legally Blonde|o/2 o*2 ft|1|n_bend_and_snap
No Vacancy|School of Rock|custom|1|n_no_vacancy
Read Between the Lines|School of Rock|o/3|1|n_read_between_the_lines
Legend of the Rent|School of Rock|s=525|1|n_legend_of_the_rent_w
Mark It Zero!|The Big Lebowski|zero|3|n_mark_it_zero
T-T-Today, Junior!|Billy Madison|in=timed t>=45|1|n_t_t_today_junior_v2
The Price Is Wrong, Bob|Happy Gilmore|off=10|1|n_the_price_is_wrong_bob_w
Go to Your Happy Place|Happy Gilmore|in=golf t<=6|1|n_go_to_your_happy_place
Eat My Shorts|The Breakfast Club|len<=9|1|n_eat_my_shorts_w
You Mess with the Bull, You Get the Horns|The Breakfast Club|prevm>=3|1|n_don_t_you_forget_about_me_v2
All the Food Groups Are Represented|The Breakfast Club|o+1 o-1 o*1 o/1 o!1|1|n_demented_and_sad_but_social_v2
Surprise Me!|Ratatouille|custom|1|n_surprise_me_w
You Are a Toy!|Toy Story|T<=15 o+2|1|n_you_are_a_toy
P. Sherman, 42 Wallaby Way|Finding Nemo|custom|1|n_p_sherman_42_wallaby_way_2_w
Sharkbait, Ooh Ha Ha|Finding Nemo|s=111|1|n_sharkbait_ooh_ha_ha
I Have Just Met You and I Love You|Star Wars|custom|1|n_i_have_just_met_you_and_i_love_you_w
Paradise Falls|Up|custom|1|n_paradise_falls
Float Like a Cadillac, Sting Like a Beemer|Cars|in=timed k3|1|n_float_like_a_cadillac_sting_like_a_beemer
Surface Pressure|Encanto|sum>=30 in=qu0x9|1|n_surface_pressure
Swish and Flick|Harry Potter|o-1 o/1 o^1|1|n_swish_and_flick
Mischief Managed|Harry Potter|ne ft o^1 o!1|1|n_mischief_managed
Fly, You Fools!|The Price Is Right|custom|1|n_fly_you_fools
You Have My Sword|The Lord of the Rings|o+1 o*1 o^1 T>=50|1|n_you_have_my_sword
Did We Just Become Best Friends?|Step Brothers|custom|1|n_did_we_just_become_best_friends
Welcome to Good Burger, Home of the Good Burger|Good Burger|in=timed ft|1|n_welcome_to_good_burger_home_of_the_good_burger
Wolf Pack|The Hangover|T=4|1|n_one_man_wolf_pack_v2
Lunch Has Been Canceled Due to Lack of Hustle|Heavyweights|custom|1|n_lunch_has_been_canceled_due_to_lack_of_hustle_v2
The Blob|Heavyweights|sum>=32 in=qu0x9|1|n_the_blob
Quack! Quack! Quack!|Napoleon Dynamite|custom|3|n_quack_quack_quack
The Flying V|D2: The Mighty Ducks|custom|1|n_the_flying_v_w
Triple Deke|The Mighty Ducks|o!3 ft|1|n_triple_deke
It's Just a Flesh Wound|Monty Python and the Holy Grail|o-2|1|n_it_s_just_a_flesh_wound
Rex Manning Day|Empire Records|custom|1|n_rex_manning_day
Shave and a Haircut|Anchorman|custom|1|n_shave_and_a_haircut
Do or Do Not, There Is No Try|Star Wars|clean3|1|n_do_or_do_not_there_is_no_try_w_v2
Hello There|Arrested Development|custom|1|n_hello_there_w
I Love You 3000|Iron Man|custom|1|n_i_am_iron_man_w
Avengers, Assemble!|Avengers: Endgame|custom|1|n_avengers_assemble
We Have a Hulk|The Avengers|T>=240|1|n_we_have_a_hulk_w
I Understood That Reference|The Avengers|s=1945 in=qu0x9|1|n_i_understood_that_reference
The Chokey|Matilda|in=qu0x9 t>=60|1|n_the_chokey_2_v2
It Was a Run-By Fruiting|Britney Spears|custom|1|n_it_was_a_run_by_fruiting_w
You're Killin' Me, Smalls!|The Sandlot|T<=10|1|n_you_re_killin_me_smalls_w
For-Ev-Er|The Sandlot|t>=60 k3|1|n_for_ev_er_v2
The Great Bambino|The Sandlot|in=qu0x9 s=714|1|n_the_great_bambino_w
Two Yutes|My Cousin Vinny|c=2x2|3|n_two_yutes_w
Put Some Windex on It|My Big Fat Greek Wedding|err|1|n_put_some_windex_on_it
Crushed It!|Pitch Perfect|t<=10 T>=100|1|n_crushed_it
I'm Fat Amy|Pitch Perfect|sum>=26 ft|1|n_i_m_fat_amy
The Riff-Off|Pitch Perfect|in=timed k4|1|n_the_riff_off
Juuust a Bit Outside|Major League|allbut1|1|n_juuust_a_bit_outside_2
If You Ain't First, You're Last|Talladega Nights|in=timed t<=3|1|n_if_you_ain_t_first_you_re_last
Dear Eight Pound, Six Ounce Baby Jesus|Talladega Nights|s=866 in=qu0x9|1|n_dear_eight_pound_six_ounce_baby_jesus
Again.|Miracle|m>=5 m<=5|1|n_again
Better Out Than In|Shrek|nop T<=0|1|n_better_out_than_in_w
In the Morning, I'm Making Waffles!|Shrek|custom|1|n_in_the_morning_i_m_making_waffles_2
Are We There Yet, Donkey?|Shrek|t>=50 desc|1|n_are_we_there_yet_donkey_v2
Noice. Smort.|Brooklyn Nine-Nine|s=999|1|n_noice_smort
I Want It That Way|Brooklyn Nine-Nine|custom|1|n_i_want_it_that_way
Biscuits with the Boss|Ted Lasso|custom|1|n_biscuits_with_the_boss
Meat Tornado|Parks and Recreation|o*4|1|n_meat_tornado
I'm Ready! I'm Ready!|Austin Powers in Goldmember|custom|1|n_i_m_ready_i_m_ready
The Krabby Patty Secret Formula|SpongeBob SquarePants|k5 T>=100 P2|1|n_the_krabby_patty_secret_formula
Holy Forking Shirtballs!|The Good Place|T>=200 o-2|1|n_holy_forking_shirtballs_2
Ya Basic|The Good Place|only=+ T<=15 ne|1|n_ya_basic
Jeremy Bearimy, Baby|The Good Place|custom|1|n_jeremy_bearimy_baby_2
I Am a Faithful|The Traitors|clean8|1|n_i_am_a_faithful
Why Are You the Way That You Are?|The Office|ne o!2|1|n_why_are_you_the_way_that_you_are
Yada, Yada, Yada|Seinfeld|len>=30|1|n_yada_yada_yada_2
Master of My Domain|Seinfeld|clean40|1|n_master_of_my_domain
Puffy Shirt|Seinfeld|len>=24 no=+|1|n_puffy_shirt
Giggity|Family Guy|s=69 in=qu0x9|1|n_giggity
True American|New Girl|s=1776 in=qu0x9|1|n_true_american
Douchebag Jar|New Girl|m>=1 tend=5|1|n_douchebag_jar_2
Waving Through a Window|Dear Evan Hansen|P1 T>=30 ne|5|n_waving_through_a_window
Domino|The Big Lebowski|custom|1|n_domino_2
To Be, or Not to Be|Hamlet|s=22|1|n_to_be_or_not_to_be_w
99 Luftballons|Nena|T=99 ft|1|n_99_luftballons
Bowling for Soup's 1985|Bowling for Soup|s=1985 in=qu0x9|1|n_bowling_for_soup_s_1985
Don't Stop Believin'|Journey|clean30|1|n_don_t_stop_believin_w
Tik Tok|Kesha|in=countdown ft|1|n_tik_tok
28-3|Internet meme|custom|1|n_28_3
The Shot|NBA, 1989|T>=20 t<=3 ft|1|n_the_shot_w
Threes Rain|NBA|c=3x4|1|n_threes_rain
Called Shot|MLB, Babe Ruth|T>=50 ft|1|n_called_shot_2
Immaculate Inning|MLB|s=333 ft|1|n_immaculate_inning
The Cycle|MLB|s=12345|1|n_the_cycle
It Ain't Much, but It's Honest Work|Meme|only=+ ft T>=12|1|n_it_ain_t_much_but_it_s_honest_work
Ight, Imma Head Out|Meme|in=sandbox t<=3|1|n_ight_imma_head_out
Nobody: ... Me: Factorials|Meme|o!2 ft|3|n_nobody_me_factorials
Not Slytherin, Not Slytherin|Harry Potter|c=3x2 no=- T>=30|1|n_not_slytherin_not_slytherin
Hold On to Your Butts|Jurassic Park|in=countdown T>=60 o^1|1|n_hold_on_to_your_butts
I Immediately Regret This Decision!|Anchorman|custom|1|n_i_immediately_regret_this_decision
You Heard About Pluto?|Psych|s=91 o-1 in=qu0x9|1|n_you_heard_about_pluto
Should I Slice This Up for the Road?|Psych|o/2 distinct|1|n_should_i_slice_this_up_for_the_road
Welcome to the Pods|Love Is Blind|juxt|1|n_welcome_to_the_pods
Help Is on the Way, Dear!|Mrs. Doubtfire|clear2|1|n_help_is_on_the_way_dear
Could You Make Me a Woman?|Mrs. Doubtfire|theme|1|n_could_you_make_me_a_woman
I Do Voices|Mrs. Doubtfire|modes4|1|n_i_do_voices
Dude Looks Like a Lady|Mrs. Doubtfire|custom|1|n_dude_looks_like_a_lady
That's Okay, I Make Lamb|My Big Fat Greek Wedding|no=- no=/|1|n_that_s_okay_i_make_lamb
If I Had My Time Again|Groundhog Day|custom|1|n_if_i_had_my_time_again
Nobody Cares|Casablanca|custom|1|n_nobody_cares
Nobody Gets Left Behind|Lilo & Stitch|ne|10|n_nobody_gets_left_behind
Experiment 626|Lilo & Stitch|custom|1|n_experiment_626
Little and Broken, but Still Good|Lilo & Stitch|golfbroken|1|n_little_and_broken_but_still_good
Inconceivable!|The Princess Bride|custom|1|n_inconceivable
As You Wish|The Princess Bride|sandreq|1|n_as_you_wish
I Am Not Left-Handed|The Princess Bride|asc|1|n_i_am_not_left_handed
Legen... Wait for It... Dary!|How I Met Your Mother|t>=60 o!2|1|n_legen_wait_for_it_dary_v2
Suit Up!|How I Met Your Mother|k4|1|n_suit_up
Challenge Accepted|How I Met Your Mother|ft in=qu0x9|1|n_challenge_accepted
Troy and Abed in the Morning! (Nights)|Community|custom|1|n_troy_and_abed_in_the_morning_nights
I'm Still Standing|Elton John|noclr20|1|n_i_m_still_standing
Please Excuse My Dear Aunt Sally|Math|P1 k4|1|n_please_excuse_my_dear_aunt_sally
A single grain of rice can tip the scale.|Mulan|custom|1|n_a_single_grain_of_rice_can_tip_the_scale
101 Dalmatians|Disney|ev=101|1
12 Angry Men|12 Angry Men|ev=12|1
The 75th Hunger Games|Catching Fire|ev=75|1
I Am Speed: 95|Cars|ev=95|1
Master Chief, Spartan 117|Halo|ev=117|1
Gotta Catch All 151|Pokémon|ev=151|1
One Hundred and Eighty!|Darts|ev=180|1
221B Baker Street|Sherlock Holmes|s=221|1
The Sixth Sense|The Sixth Sense|ev=6|1
Seven Samurai|Seven Samurai|ev=7|1
The Ten Duel Commandments|Hamilton|ev=10|1
25 or 6 to 4|Chicago|ev=25|1
Three Hundred Sixty No-Scope|Video games|ev=360|1
Toy Story's A113|Pixar|s=113|1
TK-421, Why Aren't You at Your Post?|Star Wars|custom|1|n_tk_421_why_aren_t_you_at_your_post
Because Seven Ate Nine|Joke|in=qu0x9 s=789|1
Five, Six, Seven, Eight!|Dance counts|in=qu0x9 s=5678|1
4 8 15 16 23 42|Lost|in=qu0x9 s=4815|1
1-1-2-3-5 Lateralus|Tool|s=11235|1
Mr. Plow: Klondike 5-3226|The Simpsons|s=53226|1
143 Means I Love You|Internet|s=143|1
Mic Check, 1-2, 1-2|The Good Place|custom|1|n_mic_check_1_2_1_2
THX 1138|Star Wars|in=qu0x9 s=1138|1
Room 237|The Shining|in=qu0x9 s=237|1
867-5309/Jenny|Tommy Tutone|in=qu0x9 s=8675|1
Platform 9 3/4 Departs|Harry Potter|custom|1|n_platform_9_3_4_departs
Euler's Number, e = 2.718|Math|in=qu0x9 s=2718|1
Kobe Drops 81|NBA|ev=81|1
212 Degrees: Boiling Point|Science|s=212|1
The Office 26-Mile Fun Run|The Office|ev=26|1
A Gross of Eggs|Math|ev=144|1
1234, Feist|Feist|s=1234|1
124 Conch Street|SpongeBob|s=124|1
4-5-6: Head Crack|Dice games|s=456|1
742 Evergreen Terrace|The Simpsons|in=qu0x9 s=742|1
Taylor's Version of 1989|Taylor Swift|in=qu0x9 s=1989|1
A Time Machine... Out of a DeLorean?|Back to the Future|custom|1|n_time_machine_delorean
Cell Block 2187|Star Wars|custom|1|n_cell_block_2187
Vault 713|Harry Potter|in=qu0x9 s=713|1
1428 Elm Street|She's the Man|custom|1|n_1428_elm_street
The Golden Ratio 1.618|Math|in=qu0x9 s=1618|1
1729: The Taxicab Number|Futurama|in=qu0x9 s=1729|1
In 1492, Columbus Sailed|History|in=qu0x9 s=1492|1
The Year 2525|Zager and Evans|s=2525|1
Three Billboards|Three Billboards|ev=3|1
108: Push the Button|Lost|ev=108|1
Fifteen (Taylor's Version)|GEICO|ev=15|1
Fahrenheit 451|The Office|custom|1|n_fahrenheit_451
Love Potion No. 9|The Clovers|ev=9|1
One Shining Moment|March Madness|ev=1|1
I Would Walk 500 Miles|The Proclaimers|ev=500|1
When I Was a Young Boy|My Chemical Romance|custom|1|n_young_boy
Austin 3:16|WWE|custom|1|n_austin_3_16
2/14, Be Mine|Valentine's Day|s=214|1
12/25, All Is Bright|Christmas|s=1225|1
6-4-3 Double Play|MLB|s=643|1
5-4-3-2-1, Blast Off!|Countdown|s=54321|1
The Fifth Element|The Fifth Element|ev=5|1
February 29th, Leap Day|Calendar|ev=29|1
Two Cathedrals|The West Wing|custom|1|n_two_cathedrals_2
Post Hoc, Ergo Propter Hoc|The West Wing|custom|1|n_post_hoc_ergo_propter_hoc
The Stackhouse Filibuster|The West Wing|len>=22 in=daily|1
Five Votes Down|The West Wing|c=5x1 o-2|1
Tuesday the 17th|Psych|s=17 in=qu0x9|1
Psychic Vision|Psych|ft ne in=campaign|1
Fist Bump|Psych|c=5x2 ft|1
I Know, You Know|Psych|first=4|1
`;

// ==================== REFERENCE ACHIEVEMENTS (rule table) ====================
// Each line is  Title|Source|rule . The rule builds BOTH the description and the unlock check.
const REF_MODE_NAMES = { campaign: "Campaign", golf: "Golf", timed: "a Timed Sprint", countdown: "Countdown", sandbox: "Sandbox", daily: "the Daily", qu0x9: "Qu0x9" };
const REF_OP_WORDS = { "+": "+", "-": "-", "*": "*", "/": "/", "^": "^", "!": "!" };

const REF_OP_NAMES = { "+": "+", "-": "-", "*": "*", "/": "/", "^": "^", "!": "!" };
const REF_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const refClock = h => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
const refList = str => [...str].join(", ");

function refNested(expr) {
  let depth = 0;
  for (const ch of expr) {
    if (ch === "(" && ++depth >= 2) return true;
    if (ch === ")") depth--;
  }
  return false;
}

// Every die but one sits inside one pair of parentheses, e.g. (1+2+3+4)*5
function refAllButOne(expr) {
  const total = (expr.match(/\d/g) || []).length;
  const stack = [];
  for (let i = 0; i < expr.length; i++) {
    if (expr[i] === "(") stack.push(i);
    else if (expr[i] === ")" && stack.length) {
      const inside = expr.slice(stack.pop(), i).match(/\d/g) || [];
      if (total >= 3 && inside.length === total - 1) return true;
    }
  }
  return false;
}

// Each atom: d = sentence shown to the player, f = the check
function refAtom(token) {
  let m;
  const A = (d, f) => ({ d, f });
  if (token === "ft") return A("Get it on your first try.", c => c.misses === 0);
  if (token === "ne") return A("Don't use Clear or Backspace.", c => !c.edited);
  if (token === "nop") return A("Use no parentheses.", c => !c.expr.includes("("));
  if (token === "distinct") return A("All your dice must be different.", c => new Set(c.d).size === c.d.length);
  if (token === "zero") return A("Include a group in parentheses that equals 0.", c => c.zeroGroup);
  if (token === "desc") return A("Use your dice from largest to smallest, left to right.", c => [...c.d].every((x, i, a) => i === 0 || x <= a[i - 1]));
  if (token === "asc") return A("Use your dice from smallest to largest, left to right.", c => [...c.d].every((x, i, a) => i === 0 || x >= a[i - 1]));
  if (token === "err") return A("First get an invalid-expression message on that puzzle.", c => c.hadError);
  if (token === "nest") return A("Put parentheses inside parentheses.", c => refNested(c.expr));
  if (token === "juxt") return A("Put two groups side by side with no operator, like (2+1)(3+4).", c => c.expr.includes(")("));
  if (token === "allbut1") return A("Put every die except one inside a single pair of parentheses.", c => refAllButOne(c.expr));
  if (token === "pm1") return A("Include +1 or -1 in your answer.", c => /[+\-]1(?![\d!^])/.test(c.expr));
  if (token === "tuejuly") return A("Solve it on a Tuesday in July.", c => c.now.getDay() === 2 && c.now.getMonth() === 6);
  if (token === "theme") return A("Change the theme first, then solve in the same visit.", c => c.themeChanges >= 1);
  if (token === "modes4") return A("Solve puzzles in 4 different game modes on the same day.", c => c.modesToday >= 4);
  if (token === "pastdaily") return A("Solve a Daily puzzle from an earlier day.", c => c.pastDaily);
  if (token === "sandreq") return A("Solve a Sandbox puzzle that has a required operator turned on.", c => c.mode === "sandbox" && c.required);
  if (token === "noclr20") return A("Solve 20 puzzles in a row without using Clear or Backspace.", c => c.noEditStreak >= 20);
  if ((m = token.match(/^tend=(\d)$/))) return A(`The target must end in ${m[1]}.`, c => Math.abs(c.val) % 10 === Number(m[1]));
  if ((m = token.match(/^T(>=|<=|=)(-?\d+)$/))) {
    const n = Number(m[2]);
    const words = m[1] === ">=" ? `of ${n} or higher` : m[1] === "<=" ? `of ${n} or lower` : `of ${n}`;
    return { target: `a target ${words}`, f: c => m[1] === ">=" ? c.val >= n : m[1] === "<=" ? c.val <= n : c.val === n };
  }
  if ((m = token.match(/^s=(\d+)$/))) return A(`Use the dice ${refList(m[1])} next to each other, in that order.`, c => c.d.includes(m[1]));
  if ((m = token.match(/^c=(\d)x(\d)$/))) {
    const die = m[1], n = Number(m[2]);
    return A(n === 1 ? `Use a ${die}.` : `Use at least ${["", "", "two", "three", "four"][n]} ${die}s.`, c => [...c.d].filter(x => x === die).length >= n);
  }
  if ((m = token.match(/^first=(\d)$/))) return A(`Your first and last dice must both be ${m[1]}.`, c => c.d[0] === m[1] && c.d.at(-1) === m[1]);
  if ((m = token.match(/^sum(>=|=)(\d+)$/))) {
    const n = Number(m[2]);
    return A(m[1] === "=" ? `Your dice must add up to ${n}.` : `Your dice must add up to ${n} or more.`, c => { const t = [...c.d].reduce((a, x) => a + Number(x), 0); return m[1] === "=" ? t === n : t >= n; });
  }
  if ((m = token.match(/^o([+\-*/^!])(\d)$/))) {
    const op = m[1], n = Number(m[2]);
    return A(n > 1 ? `Use ${REF_OP_NAMES[op]} at least ${n} times.` : `Use ${REF_OP_NAMES[op]}.`, c => c.expr.split(op).length - 1 >= n);
  }
  if ((m = token.match(/^no=(.)$/))) return A(`Don't use ${REF_OP_NAMES[m[1]]}.`, c => !c.expr.includes(m[1]));
  if ((m = token.match(/^only=(.+)$/))) {
    const set = m[1];
    return A(`The only operators allowed are ${[...set].map(x => REF_OP_NAMES[x]).join(" and ")}.`, c => c.ops.length > 0 && [...c.ops].every(x => set.includes(x)));
  }
  if ((m = token.match(/^k(\d)$/))) return A(`Use at least ${m[1]} different operators.`, c => new Set(c.ops).size >= Number(m[1]));
  if ((m = token.match(/^P(\d)$/))) return A(Number(m[1]) === 1 ? "Use parentheses." : `Use at least ${m[1]} pairs of parentheses.`, c => c.expr.split("(").length - 1 >= Number(m[1]));
  if ((m = token.match(/^len(>=|<=)(\d+)$/))) {
    const n = Number(m[2]);
    return A(`Your answer must be ${n} characters or ${m[1] === ">=" ? "longer" : "shorter"}.`, c => m[1] === ">=" ? c.expr.length >= n : c.expr.length <= n);
  }
  if ((m = token.match(/^m(>=|<=)(\d+)$/))) {
    const n = Number(m[2]);
    return { miss: [m[1], n], f: c => m[1] === ">=" ? c.misses >= n : c.misses <= n };
  }
  if ((m = token.match(/^t(>=|<=)(\d+)$/))) {
    const n = Number(m[2]);
    const span = n >= 120 && n % 60 === 0 ? `${n / 60} minutes` : `${n} seconds`;
    return A(m[1] === ">=" ? `Spend at least ${span} on the puzzle before solving.` : `Solve it within ${span}.`, c => m[1] === ">=" ? c.seconds >= n : c.seconds <= n);
  }
  if ((m = token.match(/^in=(\w+)$/))) return { mode: REF_MODE_NAMES[m[1]], f: c => c.mode === m[1] || (m[1] === "golf" && c.mode === "dailygolf") };
  if ((m = token.match(/^h=(\d+)$/))) { const h = Number(m[1]); return A(`Solve it between ${refClock(h)} and ${refClock((h + 1) % 24)}.`, c => c.now.getHours() === h); }
  if ((m = token.match(/^hr=(\d+)-(\d+)$/))) { const lo = Number(m[1]), hi = Number(m[2]); return A(`Solve it between ${refClock(lo)} and ${refClock((hi + 1) % 24)}.`, c => c.now.getHours() >= lo && c.now.getHours() <= hi); }
  if ((m = token.match(/^date=(\d+)-(\d+)$/))) return A(`Solve it on ${REF_MONTHS[m[1] - 1]} ${m[2]}.`, c => c.now.getMonth() + 1 === Number(m[1]) && c.now.getDate() === Number(m[2]));
  if ((m = token.match(/^clear(\d+)$/))) return A(`Hit Clear at least ${Number(m[1]) === 1 ? "once" : m[1] + " times"}, then solve.`, c => c.clears >= Number(m[1]));
  if ((m = token.match(/^clean(\d+)$/))) return { streak: Number(m[1]), f: c => c.cleanStreak >= Number(m[1]) };
  if ((m = token.match(/^prevm>=(\d+)$/))) return A(`Do it right after a puzzle where you missed ${m[1]} or more times.`, c => c.prevMisses >= Number(m[1]));
  throw new Error("Unknown achievement rule: " + token);
}

// Turns the rule pieces into one plain sentence
function refOneSentence(parts) {
  let [head, ...rest] = parts.map(p => p.replace(/\.$/, "").replace(/at least 2 times/g, "at least twice"));
  rest = rest.filter(p => !(p === "Use !" && rest.some(q => q.startsWith("Use ! at least"))));
  if (!rest.length) return head + ".";
  if (head === "Solve a puzzle" && rest.length === 1 && /^Solve (a|\d+) /.test(rest[0])) return rest[0] + ".";
  const list = rest.map(p => {
    if (p.startsWith("Do it right after")) return "you " + p.replace("Do it right after a puzzle where you missed", "had just missed").replace(" or more times", " or more times on the puzzle before");
    if (p.startsWith("Spend ")) return "you " + p.replace("Spend", "spend").replace(" on the puzzle before solving", " on it");
    if (p.startsWith("Solve it within ")) return "you finish within " + p.slice(16);
    if (p.startsWith("Solve it between ")) return "the time is between " + p.slice(17);
    if (p.startsWith("Solve it on ")) return "it's " + p.slice(12);
    if (p.startsWith("Solve a Daily puzzle")) return "it's a Daily puzzle from an earlier day";
    if (p.startsWith("Solve a Sandbox puzzle")) return "a Sandbox required operator is turned on";
    if (p.startsWith("Solve puzzles in 4")) return "you've played 4 different game modes today";
    if (p.startsWith("Solve 20 puzzles")) return "you've gone 20 puzzles in a row without Clear or Backspace";
    if (p.startsWith("Change the theme")) return "you changed the theme earlier in the visit";
    if (p.startsWith("Hit Clear")) return "you h" + p.slice(1).replace(", then solve", " first");
    if (p.startsWith("Miss it") || p.startsWith("First get")) return "you first " + p.replace(/^First get/, "get").replace(/^Miss/, "miss").replace(/ first$/, "");
    if (p.startsWith("Your dice must add")) return p.replace("Your dice must add", "the dice add");
    if (p.startsWith("All your dice must be")) return "all the dice are different";
    if (p.startsWith("Your first and last dice must both be")) return p.replace("Your first and last dice must both be", "the first and last dice are both");
    if (p.startsWith("Your answer must be")) return p.replace("Your answer must be", "your answer is");
    if (p.startsWith("The target must end")) return p.replace("The target must end", "the target ends");
    if (p.startsWith("The only operators allowed are")) return p.replace("The only operators allowed are", "you use no operators except");
    return "you " + p.charAt(0).toLowerCase() + p.slice(1);
  });
  // "you use +, you use - and you use !" reads better as "you use +, - and !"
  const ops = list.filter(p => /^you use [+*/^!-]$/.test(p));
  if (ops.length > 2) {
    const signs = ops.map(p => p.slice(8));
    list.splice(list.indexOf(ops[0]), ops.length, `you use ${signs.slice(0, -1).join(", ")} and ${signs.at(-1)}`);
  }
  const joined = list.length === 1 ? list[0] : list.length === 2 ? list.join(" and ") : list.slice(0, -1).join(", ") + ", and " + list.at(-1);
  return `${head} where ${joined}.`;
}

function refRepeatText(desc, n) {
  if (/\bon \d+ puzzles\b|^Solve \d+ /.test(desc)) return desc;
  const m = desc.match(/^Solve a (Daily |Sandbox )?(puzzle|target)\b/);
  if (m) return `Solve ${n} ${m[1] || ""}${m[2]}s` + desc.slice(m[0].length).replace("you get it", "you get each one").replace("you miss", "you miss").replace(/ on it\b/, " on each one");
  return desc.replace(/\.$/, `, on ${n} puzzles.`);
}

function parseRefRule(rule) {
  // Special rules that are not "solve a puzzle and..."
  let m;
  if (rule === "custom") return { kind: "custom", desc: "", atoms: [] };
  if (rule === "divzero") return { kind: "divzero", desc: "Try to divide by zero using a group that equals 0.", atoms: [] };
  if (rule === "putback") return { kind: "putback", desc: "Place a die, then take it back out with Backspace.", atoms: [] };
  if (rule === "golfbroken") return { kind: "golfbroken", desc: "Finish an 18-hole Golf round under par even though you made 3 or more bogeys.", atoms: [] };
  if ((m = rule.match(/^off=(\d+)( then)?$/))) {
    const n = Number(m[1]);
    return m[2]
      ? { kind: "offThen", n, desc: `Miss a target by exactly ${n}, then solve that same puzzle.`, atoms: [] }
      : { kind: "off", n, desc: `Submit a wrong answer that is off by exactly ${n}.`, atoms: [] };
  }
  if ((m = rule.match(/^ev=(\d+)$/))) return { kind: "eval", n: Number(m[1]), desc: `Solve a target of ${m[1]}.`, atoms: [] };

  const atoms = rule.split(/\s+/).map(refAtom);
  const mode = atoms.find(a => a.mode);
  const tgt = atoms.find(a => a.target);
  const miss = atoms.filter(a => a.miss);
  const streak = atoms.find(a => a.streak);
  const sentences = [streak ? `Solve ${streak.streak} puzzles in a row with no wrong answers.`
    : `Solve ${tgt ? tgt.target : "a puzzle"}${mode ? ` in ${mode.mode}` : ""}.`];
  atoms.filter(a => a.d).forEach(a => sentences.push(a.d));
  if (miss.length) {
    const lo = miss.find(a => a.miss[0] === ">="), hi = miss.find(a => a.miss[0] === "<=");
    if (lo && hi) sentences.push(`Miss it exactly ${lo.miss[1]} ${lo.miss[1] === 1 ? "time" : "times"} first.`);
    else if (lo) sentences.push(`Miss it at least ${lo.miss[1] === 1 ? "once" : lo.miss[1] + " times"} first.`);
  }
  const desc = refOneSentence(sentences);
  return { kind: "win", desc, atoms };
}

function refSlug(title) {
  return "n_" + title.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

const REF_ACHIEVEMENTS = REF_ACH_TABLE.trim().split("\n").map(line => {
  const [title, source, rule, times, id] = line.split("|");
  return { id: id || refSlug(title), title, source, rule, times: Number(times || 1), ...parseRefRule(rule) };
});

function refZeroGroup(expr) {
  const stack = [];
  for (let i = 0; i < expr.length; i++) {
    if (expr[i] === "(") stack.push(i);
    else if (expr[i] === ")" && stack.length) {
      const start = stack.pop();
      try { if (evaluateExpressionSafe(expr.slice(start, i + 1)) === 0) return true; } catch (e) {}
    }
  }
  return false;
}

// Misses by exact amount are remembered per puzzle for the "miss by N, then solve" rules
function refOffsForPuzzle() {
  if (achSession.refOffKey !== achSession.puzzleKey) {
    achSession.refOffKey = achSession.puzzleKey;
    achSession.refOffs = new Set();
  }
  return achSession.refOffs;
}

function refModesToday(mode) {
  const today = new Date().toDateString();
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem("qu0xRefModesToday")) || {}; } catch (e) {}
  if (saved.day !== today) saved = { day: today, modes: [] };
  if (!saved.modes.includes(mode)) saved.modes.push(mode);
  localStorage.setItem("qu0xRefModesToday", JSON.stringify(saved));
  return saved.modes.length;
}

function refUnlockKind(kind) {
  for (const a of REF_ACHIEVEMENTS) if (a.kind === kind) unlockAchievement(a.id);
}

// ===== Rules for names that used to share a feat with another achievement =====
const NEW_RULE_VISIT = { modes: new Set(), lastMode: "", lastSolve: null, randomPressed: false };
function sameValueProduct(clean) {
  // (a)*(b) or (a)(b) where both groups are worth the same
  const open = [], groups = [];
  for (let i = 0; i < clean.length; i++) {
    if (clean[i] === "(") open.push(i);
    else if (clean[i] === ")" && open.length) groups.push([open.pop(), i]);
  }
  return groups.some(([a, b]) => groups.some(([c, d]) => {
    if (!(c === b + 1 || (c === b + 2 && clean[b + 1] === "*"))) return false;
    try { return Math.abs(evaluateExpressionSafe(clean.slice(a, b + 1)) - evaluateExpressionSafe(clean.slice(c, d + 1))) < 1e-9; }
    catch (e) { return false; }
  }));
}
// True when a factorial sits on a bracket that works out to zero, like (3-3)!
function usesZeroFactorial(expr) {
  const open = [];
  for (let i = 0; i < expr.length; i++) {
    if (expr[i] === "(") open.push(i);
    else if (expr[i] === ")" && open.length) {
      const start = open.pop();
      if (expr[i + 1] !== "!") continue;
      try { if (evaluateExpressionSafe(expr.slice(start, i + 1)) === 0) return true; } catch (e) {}
    }
  }
  return false;
}

function checkNewRuleWin(clean, val) {
  const now = new Date(), dice = (clean.match(/\d/g) || []).map(Number);
  const sum = dice.reduce((a, b) => a + b, 0), top = Math.max(0, ...dice);
  if (now.getDate() === 1) unlockAchievement("math_solve_1");
  if (usesZeroFactorial(clean)) unlockAchievement("n_dude_looks_like_a_lady");
  NEW_RULE_VISIT.modes.add(currentMode);
  if (NEW_RULE_VISIT.modes.has("timed") && NEW_RULE_VISIT.modes.has("countdown")) unlockAchievement("tv_comm_paintball");
  const pair = [NEW_RULE_VISIT.lastMode, currentMode].sort().join();
  if (pair === "campaign,qu0x9") unlockAchievement("n_two_cathedrals_2");
  NEW_RULE_VISIT.lastMode = currentMode;
  if (val > 100 && sum <= 12) unlockAchievement("mov_sky_hero");
  if (dice.length === 6) unlockAchievement("n_no_vacancy");
  if (currentMode === "daily" && now.getDay() === 1 && now.getHours() < 12) unlockAchievement("n_biscuits_with_the_boss");
  if (val === now.getDate()) unlockAchievement("n_it_s_like_i_have_espn_or_something_w");
  if (now.getDay() === 6 && now.getHours() < 12) unlockAchievement("n_in_the_morning_i_m_making_waffles_2");
  if (dice.length > 1 && top > sum - top) unlockAchievement("pop_lotr_precious");
  if (currentMode === "sandbox" && NEW_RULE_VISIT.randomPressed) unlockAchievement("n_surprise_me_w");
  if (sameValueProduct(clean)) unlockAchievement("mov_db_globo");
  const ops = new Set(clean.match(/[+\-*\/^!]/g) || []), prev = NEW_RULE_VISIT.lastSolve;
  if (prev && prev.puzzle !== achSession.puzzleKey && ops.size && ![...ops].some(o => prev.ops.has(o))) unlockAchievement("pop_futurama_bite");
  NEW_RULE_VISIT.lastSolve = { puzzle: achSession.puzzleKey, ops };
  if (currentMode === "sandbox" && window.sharedBoardKey === diceValues.join() + ":" + target) unlockAchievement("n_did_we_just_become_best_friends");
  if (["daily", "reverse", "elite", "dailygolf"].includes(currentMode) && currentDay < getDayIndex(new Date())) unlockAchievement("n_time_machine_delorean");
  if (val >= 50 && diceValues.every(d => d <= 3)) unlockAchievement("n_young_boy");
  const steps = dice.slice(1).map((d, i) => Math.sign(d - dice[i])).join(",");
  if (/^(-1,)+1(,1)*$/.test(steps)) unlockAchievement("n_the_flying_v_w");
  if (dice.join() === diceValues.join()) unlockAchievement("n_i_want_it_that_way");
  if (currentMode === "countdown" && window.selfDestructKey === diceValues.join() + ":" + target) unlockAchievement("countdown_15");
  if (NEW_RULE_VISIT.modes.size >= 5) unlockAchievement("n_experiment_626");
  const headKey = currentMode + ":" + diceValues.join() + ":" + target;
  if (dice[0] !== Math.max(...diceValues)) window.headStreak = 0;
  else if (window.headKey !== headKey) window.headStreak = (window.headStreak || 0) + 1;
  window.headKey = headKey;
  if (window.headStreak >= 3) unlockAchievement("math_len_5_less");
  if (/\(\d\)/.test(clean)) unlockAchievement("n_shave_and_a_haircut");
  if (window.boardFullAt && Date.now() - window.boardFullAt <= 1000) unlockAchievement("n_mic_check_1_2_1_2");
  if (diceValues.includes(target)) unlockAchievement("n_quack_quack_quack");
  const prior = window.priorSolve;
  if (prior && prior.key !== currentMode + ":" + diceValues.join() + ":" + target) {
    for (let i = 0; i < clean.length; i++) {
      if (clean[i] !== "(") continue;
      let depth = 0, j = i;
      for (; j < clean.length; j++) {
        if (clean[j] === "(") depth++;
        else if (clean[j] === ")" && --depth === 0) break;
      }
      try { if (Math.abs(evaluateExpressionSafe(clean.slice(i, j + 1)) - prior.target) < 1e-9) unlockAchievement("n_domino_2"); } catch (err) {}
    }
  }
  const solveKey = currentMode + ":" + diceValues.join() + ":" + target;
  const misses = (window.missLog || {})[solveKey] || [];
  if (misses.some((v, i) => i && v < target && misses[i - 1] < target)) unlockAchievement("n_fly_you_fools");
  if (misses.length >= 2 && Math.abs(misses[1] - target) > Math.abs(misses[0] - target)) unlockAchievement("n_hello_there_w");
  const opSeq = (clean.match(/[+\-*/^!]/g) || []).join("");
  if (opSeq && window.priorOps && window.priorOps.key !== solveKey && window.priorOps.ops === opSeq) unlockAchievement("n_it_was_a_run_by_fruiting_w");
  window.priorOps = { key: solveKey, ops: opSeq };
  const biggest = String(Math.max(...diceValues));
  if ([...clean.matchAll(/\^(?:(\d)(?![\d!])|\((\d)\)(?!!))/g)].some(m => (m[1] || m[2]) === biggest)) unlockAchievement("ww_game_on");
  const groups = [], opened = [];
  [...clean].forEach((ch, i) => {
    if (ch === "(") opened.push(i);
    else if (ch === ")" && opened.length) groups.push([opened.pop(), i]);
  });
  const values = groups.map(([a, b]) => { try { return evaluateExpressionSafe(clean.slice(a, b + 1)); } catch (err) { return NaN; } });
  if (groups.some(([a, b], i) => groups.some(([c, d], j) => b < c && Math.abs(values[i] - values[j]) < 1e-9))) unlockAchievement("n_i_m_ready_i_m_ready");
  if (window.priorSum && window.priorSum.key !== solveKey && window.priorSum.sum === 16 && sum === 17) unlockAchievement("daily_solve_15");
  window.priorSum = { key: solveKey, sum };
  const dailyDay = ["daily", "reverse", "elite", "dailygolf"].includes(currentMode) ? currentDay : null;
  if (dailyDay !== null && window.priorDailyDay != null && window.priorDailyDay !== dailyDay) unlockAchievement("n_nobody_cares");
  window.priorDailyDay = dailyDay;
  const digits = dice.join("");
  if ((now.getMonth() === 3 && now.getDate() === 8) || target === 48) unlockAchievement("n_rex_manning_day");
  if ((now.getMonth() === 11 && now.getDate() === 31) || digits.includes("1231")) unlockAchievement("ww_party_time");
  if ((now.getMonth() === 6 && now.getDay() === 2) || target === 72) unlockAchievement("n_jeremy_bearimy_baby_2");
  if (digits.includes("25")) unlockAchievement("clk_christmas");
  if (digits.includes("442")) unlockAchievement("new_football_life");
  if (/\(?(\d)\)?\^\(?\1(?![\d!])/.test(clean)) unlockAchievement("n_1428_elm_street");
  window.priorSolve = { key: solveKey, target };
  const hourNow = new Date().getHours();
  if (hourNow >= 20 && hourNow < 22 && target >= 0 && target <= 10) unlockAchievement("n_troy_and_abed_in_the_morning_nights");
  // countdownEndTime already includes this solve's +30 seconds
  if (currentMode === "countdown" && getCountdownRemainingMs() - 30000 <= 1000) unlockAchievement("clk_buzzer_daily");
  if (currentMode === "daily" && currentDay === getDayIndex(new Date()) && currentDay > visitStartDay) unlockAchievement("n_if_i_had_my_time_again");
  if (currentMode === "sandbox" && window.manualDiceKey && window.manualDiceKey === diceValues.join()) unlockAchievement("pop_forrest_box");
  const missed = (window.missSides || {})[currentMode + ":" + diceValues.join() + ":" + target];
  if (missed && missed.high && missed.low) unlockAchievement("n_dodge_duck_dip_dive_and_dodge");
  for (let i = 0; i < clean.length; i++) {
    if (clean[i] !== "(" || !"+-*/^".includes(clean[i - 1] || "?")) continue;
    let depth = 0, j = i;
    for (; j < clean.length; j++) {
      if (clean[j] === "(") depth++;
      else if (clean[j] === ")" && --depth === 0) break;
    }
    if (clean[j + 1] === clean[i - 1]) unlockAchievement("n_post_hoc_ergo_propter_hoc");
  }
  if (window.leftPuzzles && window.leftPuzzles.has(currentMode + ":" + diceValues.join() + ":" + target)) unlockAchievement("n_austin_3_16");
  if (currentMode === "sandbox") window.randomPresses = 0;
  window.sawFraction = false;
  try { evaluateExpressionSafe(clean); } catch (e) {}
  if (window.sawFraction && Number.isInteger(val)) unlockAchievement("n_platform_9_3_4_departs");
}
function checkNewRuleWrong(val) {
  if (Number.isFinite(val) && typeof target === "number" && val !== target) {
    const key = currentMode + ":" + diceValues.join() + ":" + target;
    const misses = ((window.missLog = window.missLog || {})[key] = window.missLog[key] || []);
    misses.push(val);
    const prior = window.priorSolve;
    if (prior && prior.key !== key && Math.abs(val - prior.target) < 1e-9) unlockAchievement("n_i_have_just_met_you_and_i_love_you_w");
  }
  if (val === 3000) unlockAchievement("n_i_am_iron_man_w");
  if (Number.isFinite(val) && typeof target === "number") {
    const key = currentMode + ":" + diceValues.join() + ":" + target;
    const sides = ((window.missSides = window.missSides || {})[key] = window.missSides[key] || {});
    if (val > target) sides.high = true; else if (val < target) sides.low = true;
  }
  window.lastWrongExpr = (isSlotMode() ? buildStringFromSlotTokens() : expressionBox.innerText).replace(/\s+/g, "");
  if (typeof target === "number" && Number.isFinite(val) && val !== target && Math.abs(val - target) < 1) unlockAchievement("n_a_single_grain_of_rice_can_tip_the_scale");
  if (val === 99 && target !== 99) unlockAchievement("num_99");
  if (Number.isFinite(val) && Math.abs(val - Math.round(val)) > 1e-9) unlockAchievement("blunder_button_masher");
  if (Number.isFinite(val) && val > 1000000) unlockAchievement("n_inconceivable");
  if (typeof target === "number" && target > 0 && val >= target * 10) unlockAchievement("easy_quick_thinker");
}

function checkRefWin(expr, val, misses, edited, seconds) {
  const clean = (expr || "").replace(/\s+/g, "");
  const ctx = {
    expr: clean, val, misses, edited, seconds,
    d: (clean.match(/\d/g) || []).join(""),
    ops: clean.replace(/[\d()]/g, ""),
    zeroGroup: refZeroGroup(clean),
    mode: currentMode,
    now: new Date(),
    hadError: achSession.hadExprErrorOnPuzzle,
    clears: achSession.puzzleClears,
    cleanStreak: achSession.cleanStreak + (misses === 0 ? 1 : 0),
    prevMisses: achSession.prevPuzzleMisses,
    themeChanges: achSession.sessionThemes.size,
    modesToday: refModesToday(currentMode),
    pastDaily: currentMode === "daily" && currentDay < getDayIndex(new Date()),
    required: Boolean(activeConstraints && activeConstraints.requiredOps && activeConstraints.requiredOps.length),
    noEditStreak: edited ? 0 : achSession.noEditStreak + 1
  };
  checkNewRuleWin(clean, val);
  const offs = refOffsForPuzzle();
  for (const a of REF_ACHIEVEMENTS) {
    if (unlockedAchievements[a.id]) continue;
    const hit = a.kind === "win" ? a.atoms.every(atom => atom.f(ctx))
      : a.kind === "eval" ? val === a.n
      : a.kind === "offThen" ? offs.has(a.n) : false;
    if (hit) unlockAchievement(a.id);
  }
}

function checkRefWrong(diff, val) {
  refOffsForPuzzle().add(diff);
  for (const a of REF_ACHIEVEMENTS) {
    if (a.kind === "off" && diff === a.n) unlockAchievement(a.id);
  }
}

function checkRefError(expr, msg) {
  if (!/divi/i.test(msg)) return;
  for (const a of REF_ACHIEVEMENTS) if (a.kind === "divzero") unlockAchievement(a.id);
}

// Older achievements retired in the 1000 rebuild
const RETIRED_ACH_IDS = new Set("timed_photo_finish tv_tl_futbol tv_tl_barbecue mov_mg_cool_mom pix_rat_ego num_404 num_350 mov_sb_boats blunder_daily_miss_3 blunder_decimal_miss blunder_mondays blunder_neg_big_target blunder_off_10 blunder_off_100_exact blunder_off_2 blunder_off_69 blunder_ten_misses_one blunder_triple_target brick_layup bro_is_cooked bway_bom_hello bway_ham_room camp_clear_150 camp_clear_900 clk_boss_dollar clk_early_bird clk_new_month clk_weekend_warrior daily_solve_100 daily_solve_150 daily_solve_25 daily_solve_365 daily_streak_45 dis_aladdin_wish dis_eng_llama dis_eng_wrong_lever dis_froz_snowman dis_froz_summer dis_lk_rafiki dis_mulan_dishonor easy_built_diff easy_cinema easy_gigachad easy_light_work easy_nah_id_win easy_noscope easy_one_punch_100 easy_q9_789 easy_session_50 easy_silent_assassin easy_stonks easy_wait_worked emotional_damage fries_in_bag gen_fumble golf_all_par golf_course_10 golf_course_15 golf_frosty_start golf_good_round golf_lucky_7 golf_par_1 golf_round_minus_40 golf_twitter golf_underpar_5 goofy_miss_25 goofy_miss_5 goofy_miss_50 goofy_miss_500 goofy_off_1000 goofy_off_100000 half_baked inc_cookie_num_num inc_elastigirl inc_frozone inc_math_is_math inc_super_suit math_digits_sum_30 math_digits_sum_7 math_ends_pow2 math_len_24_plus math_no_6s math_no_add_sub math_plus_eq_mul math_solve_500 math_target_mult25 math_three_parens math_zero_parens_5ops mode_elite_1 mode_sb_mad monk_equal_ops monk_even_steven monk_exact_10 monk_no_edits_5 monk_sorted_dice mov_anch_brick mov_bttf_chicken mov_db_wrench mov_elf_cotton mov_mulan_flower mov_mulan_grain_rice mov_sky_save_world mov_sor_cell mov_sor_melt_face mov_stm_gouda mov_stm_tampons mov_stm_ugly mov_vb_dont_want_life mov_vb_not_play num_007 num_1000 num_108 num_125 num_128 num_13 num_1337 num_144 num_16 num_169 num_1776 num_180 num_182 num_1969 num_2000 num_2026 num_212 num_216 num_225 num_237 num_243 num_256 num_27 num_289 num_32 num_343 num_36 num_360 num_400 num_403 num_418 num_420 num_4200 num_451 num_500 num_502 num_51 num_55 num_60 num_616 num_625 num_666 num_69 num_72 num_729 num_73 num_8008 num_808 num_81 num_900 num_9001 num_binary num_neg1 num_neg273 num_over_9000 num_triple op_all_evens op_ascending op_cancel_culture op_double_neg op_end_pm1 op_low_ballers op_square_up op_start_paren pix_mi_mike pix_ts_claw pix_ts_snake pop_anchor_escalated pop_bb_say_name pop_friends_sandwich pop_friends_seven pop_friends_smelly_cat pop_friends_unagi pop_game_arrow_knee pop_game_bad_time pop_game_booyah pop_game_cheat_codes pop_game_dangerous pop_game_diamonds pop_game_falcon_punch pop_game_gg_ez pop_game_git_gud pop_game_hadouken pop_game_motherlode pop_game_nook_debt pop_game_one_more_turn pop_game_poyo pop_game_press_f pop_game_respawn pop_game_rip_tear pop_game_snake pop_game_waka pop_game_war_never pop_game_wasted pop_hg_price_wrong pop_jp_finds_way pop_office_boboddy pop_office_chili pop_office_lot_word pop_office_no_god pop_office_prison_mike pop_office_shots pop_office_worlds_best pop_pb_inconceivable pop_pr_know_more pop_sb_25 pop_sein_no_soup pop_sein_yada pop_simp_steamed_hams pop_sw_trap pop_toy_infinity qu0x9_clear_100 qu0x9_clear_250 qu0x9_clear_300 qu0x9_clear_400 qu0x9_clear_500 qu0x9_clear_600 qu0x9_clear_700 qu0x9_clear_800 qu0x9_clear_900 qu0x9_clear_1000 snl_dsp_skeletons tv_30r_blerg tv_30r_good_god tv_30r_night_cheese tv_ad_blue_myself tv_ad_huge_mistake tv_ad_never_nude tv_b99_bone tv_b99_cheddar tv_comm_dean tv_iasip_dayman tv_iasip_implication tv_iasip_rum_ham tv_iasip_wildcard tv_pr_lil_sebastian tv_psych_magic_head tv_psych_pineapple tv_psych_pluto tv_st_engage tv_st_illogical tv_st_redshirt tv_tl_goldfish weekly100_prog_100 ww_two_cathedrals ww_walk_and_talk".split(" "));
const ALL_750_ACHIEVEMENTS = buildAll750Achievements()
  .filter(a => !RETIRED_ACH_IDS.has(a.id))
  .concat(REF_ACHIEVEMENTS.map(a => ({ id: a.id, cat: "popculture", icon: "🎬", title: a.title, desc: a.desc, isHidden: true })));
const LIVE_ACH_IDS = new Set(ALL_750_ACHIEVEMENTS.map(a => a.id));
// Unlocks saved for retired achievements stay in storage but no longer count
function countUnlockedAchievements() {
  return Object.keys(unlockedAchievements).filter(id => LIVE_ACH_IDS.has(id)).length;
}

// ==================== SESSION TRACKERS FOR SECRET ACHIEVEMENTS ====================
const achSession = {
  puzzleKey: "",
  puzzleStartMs: Date.now(),
  puzzleMisses: 0,
  puzzleClears: 0,
  puzzleEdits: 0,
  puzzleEdited: false,
  lastWrongVal: null,
  sameWrongStreak: 0,
  lastWrongDiff: null,
  offByOneStreak: 0,
  prevPuzzleMisses: 0,
  brokeBigStreakPrev: false,
  cleanStreak: 0,
  firstTryStreak: 0,
  noEditStreak: 0,
  wakaStreak: 0,
  timedFirstTryStreak: 0,
  dailyFirstTryStreak: 0,
  campQ9CleanStreak: 0,
  postBlunderRecovery: 0,
  sessionSolves: 0,
  weekly100SessionSolves: 0,
  sessionEdits: 0,
  sessionClears: 0,
  sessionModes: new Set(),
  sessionUiToggles: 0,
  sessionThemes: new Set(),
  timedRunMisses: 0,
  lateNightSolves: 0,
  morningSolves: 0,
  lastSolveMs: 0,
  fastSolveStreak: 0,
  evenTargetStreak: 0,
  lastSolvedTarget: null,
  ascTargetStreak: 0,
  sessionFactsUsed: 0,
  switchedThemeRecently: false,
  sessionMisses: 0,
  sawZeroWrongOnPuzzle: false,
  plusMulStreak: 0,
  prevGolfHoleDiff: undefined,
  hadExprErrorOnPuzzle: false,
  hadBigMissOnPuzzle: false,
  hadOffByOneOnPuzzle: false
};

function getLocalDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function daysBetweenDateKeys(a, b) {
  if (!a || !b) return 0;
  const pa = a.split("-").map(Number);
  const pb = b.split("-").map(Number);
  if (pa.length !== 3 || pb.length !== 3) return 0;
  const ua = Date.UTC(pa[0], pa[1] - 1, pa[2]);
  const ub = Date.UTC(pb[0], pb[1] - 1, pb[2]);
  return Math.round((ub - ua) / 86400000);
}

function getCurrentPuzzleAchKey() {
  if (currentMode === "campaign") return `camp_${currentCampaignIdx}`;
  if (currentMode === "qu0x9") return `q9_${currentQu0x9LevelIdx}`;
  if (currentMode === "golf") return `golf_${activeGolfCourseIdx}_${activeGolfHoleIdx}`;
  if (currentMode === "weekly100") return `w100_${currentWeekIdx}_${Object.keys(getWeekly100SolvedMap(currentWeekIdx)).length}`;
  if (currentMode === "timed") return `timed_${timedFormat}_${timedSolvedCount}`;
  return `${currentMode}_${currentDay}_${target}`;
}

function syncPuzzleSessionKey() {
  const key = getCurrentPuzzleAchKey();
  if (achSession.puzzleKey !== key) {
    achSession.prevPuzzleMisses = achSession.puzzleMisses;
    achSession.puzzleKey = key;
    achSession.puzzleStartMs = Date.now();
    achSession.puzzleMisses = 0;
    achSession.puzzleClears = 0;
    achSession.puzzleEdits = 0;
    achSession.puzzleEdited = false;
    achSession.lastWrongVal = null;
    achSession.sameWrongStreak = 0;
    achSession.lastWrongDiff = null;
    achSession.offByOneStreak = 0;
    achSession.sawZeroWrongOnPuzzle = false;
    achSession.hadExprErrorOnPuzzle = false;
    achSession.hadBigMissOnPuzzle = false;
    achSession.hadOffByOneOnPuzzle = false;
  }
}

function recordAchEditAction(isClear = false) {
  syncPuzzleSessionKey();
  achSession.puzzleEdited = true;
  achSession.puzzleEdits++;
  achSession.sessionEdits++;
  if (isClear) {
    achSession.puzzleClears++;
    achSession.sessionClears++;
    if (achSession.puzzleClears >= 5 && achSession.puzzleMisses === 0) {
      unlockAchievement("pop_sein_serenity");
    }
    if (achSession.sessionClears >= 50) unlockAchievement("blunder_clear_50");
    if (achSession.sessionClears >= 10) unlockAchievement("blunder_clear_10");
    
  }
}

function showAchievementToast(ach) {
  // checked a tick later, because unlocks can happen just before the safe starts
  setTimeout(() => {
    const wait = vaultDoneAt - Date.now();
    if (wait > 0) setTimeout(() => renderAchievementToast(ach), wait);
    else renderAchievementToast(ach);
  }, 0);
}
const MAX_ACH_TOASTS = 5;
const achToastQueue = []; // unlocked but not on screen yet
let achToastHeld = null; // timer while pop-ups wait for a timed run to end
function renderAchievementToast(ach) {
  achToastQueue.push(ach);
  fillAchievementToasts();
}
// Pop-ups stay until closed: five show at once and the rest wait in line
function fillAchievementToasts() {
  const container = document.getElementById("achToastContainer");
  if (!container) return;
  // Don't cover the board in the middle of a Sprint or Countdown run
  if (timedActive || countdownActive) {
    if (!achToastHeld) achToastHeld = setTimeout(() => { achToastHeld = null; fillAchievementToasts(); }, 500);
    return;
  }
  while (achToastQueue.length && container.querySelectorAll(".ach-toast").length < MAX_ACH_TOASTS) {
    const ach = achToastQueue.shift();
    const el = document.createElement("div");
    el.className = "ach-toast";
    el.innerHTML = `
      <div class="ach-toast-icon">${ach.icon}</div>
      <div class="ach-toast-text">
        <div class="ach-toast-title">Achievement Unlocked: ${ach.title}</div>
        <div class="ach-toast-desc">${ach.desc}</div>
      </div>
      <button type="button" class="ach-toast-close" aria-label="Dismiss">✕</button>
    `;
    el.querySelector(".ach-toast-close").onclick = () => { el.remove(); fillAchievementToasts(); };
    container.appendChild(el);
  }
  let footer = container.querySelector(".ach-toast-footer");
  if (!footer) {
    footer = document.createElement("div");
    footer.className = "ach-toast-footer";
    footer.innerHTML = `<span class="ach-toast-more"></span><button type="button">Dismiss all</button>`;
    footer.querySelector("button").onclick = () => { achToastQueue.length = 0; container.innerHTML = ""; unlockAchievement("pop_game_hey_listen"); };
  }
  const count = container.querySelectorAll(".ach-toast").length;
  if (count < 2 && !achToastQueue.length) { footer.remove(); return; }
  footer.querySelector(".ach-toast-more").textContent = achToastQueue.length ? `+${achToastQueue.length} more waiting` : "";
  container.appendChild(footer);
}

// Milestone achievements: [id, how many unlocks it takes]
const SECRET_MILESTONES = [["pop_game_secret_everybody", 1], ["pop_fight_club", 25], ["meta_50_secret", 50], ["mov_stm_chew_secret", 75], ["meta_150_secret", 150], ["meta_200_secret", 200]];
const TOTAL_MILESTONES = [["pop_office_dundie", 100], ["pop_office_worlds_best", 250], ["pop_game_platinum", 400], ["meta_512_all", 500], ["meta_600_all", 600], ["meta_700_all", 700]];

function countSecretAchievements() {
  return ALL_750_ACHIEVEMENTS.filter(a => a.isHidden && Boolean(unlockedAchievements[a.id])).length;
}

function checkMetaSecretAchievements(silent = false) {
  const totalUnlocked = countUnlockedAchievements();
  const secretUnlocked = countSecretAchievements();
  for (const [id, need] of SECRET_MILESTONES) if (secretUnlocked >= need) unlockAchievement(id, silent);
  for (const [id, need] of TOTAL_MILESTONES) if (totalUnlocked >= need) unlockAchievement(id, silent);
  if (totalUnlocked >= ALL_750_ACHIEVEMENTS.length - 1) unlockAchievement("meta_750_all", silent);
}

const META_ACH_IDS = new Set([
  "pop_game_secret_everybody", "pop_fight_club", "meta_50_secret",
  "meta_150_secret", "meta_200_secret", "pop_office_dundie",
  "pop_office_worlds_best", "pop_game_platinum", "meta_512_all",
  "meta_600_all", "meta_700_all", "meta_750_all"
]);

// Older versions also counted removed achievements, so take back milestones that weren't really reached
function relockUnearnedMilestones() {
  const all = [...SECRET_MILESTONES.map(m => [...m, countSecretAchievements]), ...TOTAL_MILESTONES.map(m => [...m, countUnlockedAchievements]),
    ["meta_750_all", ALL_750_ACHIEVEMENTS.length - 1, countUnlockedAchievements]];
  let removed = false, again = true;
  while (again) {
    again = false;
    for (const [id, need, count] of all) {
      // the milestone itself doesn't count toward its own goal
      if (unlockedAchievements[id] && count() - 1 < need) { delete unlockedAchievements[id]; removed = again = true; }
    }
  }
  if (removed) localStorage.setItem("qu0xUnlockedAchievements", JSON.stringify(unlockedAchievements));
}
relockUnearnedMilestones();

const ACH_ICONS = {"ww_party_time":"🎉","ww_game_on":"🍟","golf_captain_jack":"🦜","tv_tk_financially":"🐅","tv_comm_ringworm":"🪱","goofy_not_listening":"🙉","mode_vat_steve":"☣️","ui_all_chickens":"🐔","clk_wuntch":"🥗","pop_game_leeroy":"🍗","pop_game_lag_blame":"📡","pop_office_atrm":"⏱️","ui_mute_enjoyer":"🤫","golf_par_course_windmill":"🎡","golf_par_course_groundhog":"🦫","golf_par_course_eightmile":"🍝","golf_par_course_avalanche":"🛷","golf_par_course_moonshot":"🌕","camp_clear_1":"🐲","camp_clear_10":"🏔️","camp_clear_25":"🧙","camp_clear_50":"🪖","camp_clear_100":"💯","camp_clear_200":"🚀","camp_clear_300":"🏃","camp_clear_400":"🐉","camp_clear_500":"🎸","camp_clear_600":"🌪️","camp_clear_700":"🏟️","camp_clear_800":"🏈","camp_clear_1000":"♾️","qu0x9_clear_1":"👮","qu0x9_clear_10":"👔","qu0x9_clear_25":"🛸","qu0x9_clear_50":"☁️","qu0x9_clear_150":"💍","qu0x9_clear_200":"👽","daily_solve_1":"🦫","daily_solve_5":"🎙️","daily_solve_10":"🍍","daily_solve_50":"🌴","daily_solve_75":"📺","daily_solve_200":"📅","daily_streak_3":"🤠","daily_streak_7":"📼","daily_streak_14":"⏰","daily_streak_21":"🏫","daily_streak_30":"🎬","daily_streak_60":"💑","daily_streak_75":"😲","daily_streak_100":"🤓","daily_streak_365":"🌍","weekly100_prog_10":"⌚","weekly100_prog_25":"🍔","weekly100_prog_50":"☎️","weekly100_prog_75":"🏹","weekly100_prog_90":"🔋","weekly100_full_3":"🕺","weekly100_full_10":"⚡","golf_course_1":"⛳","golf_course_3":"🥫","golf_course_5":"🏌️","golf_course_25":"🌺","golf_course_50":"🕕","golf_albatross_1":"❄️","golf_albatross_5":"🔥","golf_albatross_25":"🌈","golf_eagle_1":"🦅","golf_eagle_5":"🦅","golf_eagle_25":"🦅","golf_birdie_1":"🐦","golf_birdie_5":"🐤","golf_birdie_25":"🥧","golf_par_5":"🥓","golf_par_25":"📏","golf_bogey_1":"🐿️","golf_bogey_5":"🎩","golf_bogey_25":"😡","math_solve_1":"🩸","math_solve_10":"🧛","math_solve_25":"🧠","math_solve_50":"🧮","math_solve_100":"👩‍🚀","math_solve_200":"⚾","math_solve_300":"💈","math_solve_750":"🧪","math_solve_1000":"🚪","math_solve_1500":"🏛️","math_solve_2000":"🦾","math_solve_3000":"🔵","math_solve_5000":"🧑‍🦲","timed_solve_5":"🚗","timed_solve_15":"🏎️","timed_solve_25":"🛞","timed_solve_50":"🏁","timed_solve_75":"🏎️","timed_solve_100":"🏎️","timed_solve_150":"🦔","timed_solve_200":"🐦","timed_solve_300":"💨","timed_solve_400":"⏳","timed_solve_500":"⚡","timed_solve_750":"🔄","timed_solve_1000":"🚀","timed_solve_1500":"🌌","countdown_25":"🎺","countdown_50":"⏱️","countdown_75":"🌙","countdown_100":"⏳","pop_friends_break":"💔","pop_friends_pivot":"🛋️","pop_friends_how_you_doin":"😏","pop_friends_could_this_be":"🪑","pop_friends_joey_food":"🍕","pop_friends_moo_point":"🐄","pop_friends_im_fine":"😭","pop_friends_the_one":"⛳","pop_office_parkour":"✂️","pop_office_bears_beets":"📺","pop_office_identity_theft":"🆔","pop_office_twss":"😏","pop_office_scotts_tots":"🎟️","pop_office_pretzel_day":"🥨","pop_office_start_sentence":"📝","pop_office_tlm":"🎥","pop_office_dundie":"🏆","pop_game_secret_everybody":"🤫","pop_game_barrel_roll":"🛩️","pop_game_konami":"🎮","pop_game_hey_listen":"🧚","pop_game_cake_lie":"🎂","pop_game_you_died":"💀","pop_game_finish_him":"👊","pop_game_pokemon":"🫰","pop_game_sus":"📮","pop_game_blue_shell":"🐢","pop_game_1up":"🍄","pop_game_halo":"🌈","pop_game_another_castle":"🏰","pop_game_praise_sun":"☀️","pop_game_all_base":"👾","pop_game_fus_ro_dah":"🗣️","pop_game_gotta_go_fast":"🦔","pop_game_tetris":"🧱","pop_game_what_a_save":"🚙","pop_game_victory_royale":"👑","pop_game_speedrun_wr":"🏁","pop_game_npc_energy":"🤖","pop_game_final_boss":"🎵","pop_game_double_jump":"🦘","pop_game_critical_hit":"💥","pop_game_dark_mode":"🔫","pop_game_platinum":"🏆","pop_sw_order66":"☠️","pop_sw_odds":"🎲","pop_sw_power":"⚡","pop_sw_high_ground":"⛰️","pop_sw_may4":"🪐","pop_lotr_simply":"🧝","pop_lotr_shall_not_pass":"🧪","pop_lotr_second_breakfast":"🥞","pop_lotr_precious":"💍","pop_lotr_my_axe":"🪓","pop_simp_doh":"🍩","pop_simp_flanders":"👨","pop_simp_cromulent":"📖","pop_simp_monorail":"🚝","pop_sein_serenity":"🧘","pop_sein_festivus":"🪩","pop_sein_domain":"🥇","pop_bb_cook":"🍳","pop_bb_science":"⚗️","pop_bb_knocks":"🚪","pop_pr_treat":"🧖","pop_pr_literally":"📚","pop_pr_duke_silver":"🎷","pop_bttf_88":"🚘","pop_bttf_121":"🔌","pop_matrix_spoon":"🥄","pop_jp_clever_girl":"🐶","pop_mp_scratch":"⚔️","pop_ad_banana":"🍌","pop_iasip_pepe":"📌","pop_iasip_implication":"👂","pop_hg_happy":"🏒","pop_hg_shooter":"👉","pop_caddy_cinderella":"🌷","pop_shrek_layers":"🧅","pop_mg_wednesday":"🎀","pop_step_activities":"🛏️","pop_b99_noice":"😎","pop_comm_six_seasons":"📺","pop_lasso_believe":"🙏","pop_futurama_bite":"🚌","pop_rm_wubba":"🥯","pop_lebowski_abides":"🥤","pop_fight_club":"🤫","pop_forrest_box":"🍫","pop_term_be_back":"🕶️","pop_thanos_balance":"⚖️","pop_sparta_300":"🛡️","num_777":"⚾","num_314":"🥧","num_67":"🔢","num_21":"😤","num_24":"🐍","num_911":"🚨","num_747":"🛫","num_1984":"🍩","num_20":"🎲","num_nat1":"🕰️","num_11":"🎸","num_blackjack":"🍗","num_99":"🎶","num_512":"🎰","num_1024":"🕵️","num_2048":"🙃","num_365":"🕺","num_123":"🔤","num_321":"🚀","num_720":"🧩","num_50":"🪙","num_69_win":"🚘","num_neg69":"🧊","num_504":"🔁","num_1999":"🎉","num_47":"🔫","num_86":"🚫","op_only_plus":"➕","op_only_minus":"➖","op_only_mul":"✖️","op_only_div":"➗","op_4_plus":"🔌","op_4_minus":"💅","op_3_mul":"🕷️","op_2_div":"🍕","op_two_facts":"📢","op_triple_fact":"👶","op_pow_and_fact":"☢️","op_gift_wrapped":"📦","op_chaos_agent":"🔥","op_self_divided":"⚔️","op_identity_crisis":"1️⃣","op_power_of_one":"🕯️","op_zero_power":"🦸","op_ouroboros":"↩️","op_sqrt_hack":"🌳","op_neg_exp":"🙃","op_stairway_1":"🗡️","op_minimalist":"🍦","op_overcomplicated":"💡","op_hydrogen_bomb":"💣","op_descending":"🪵","op_boxcars":"🎲","op_yahtzee":"🎲","op_twin_brackets":"🍬","op_md_balance":"🥋","op_no_mul_big":"✖️","op_no_plus_big":"🌧️","op_no_minus_big":"🟰","op_pow_carry":"⚔️","op_cube_it":"🧊","op_fourth_dim":"🌅","op_one_sided":"🪣","op_mirror_ends":"🪞","op_big_boom":"💥","op_baby_fact":"🍼","op_useless_fact":"🪖","op_end_div":"🎢","op_alt_ops":"🕺","op_plus_then_minus":"🎠","op_div_by_1":"🤝","op_mul_by_1":"🧸","op_paren_party":"🌀","op_pow_tower_any":"🗼","op_fact_fan_any":"❗","op_five_dim":"🧊","op_four_fact":"🕛","op_end_minus1":"🥚","op_end_mul2":"🍰","op_end_div2":"🟥","op_no_1s":"🚷","op_prime_digits":"🕵️","op_high_rollers":"🎰","op_consecutive_run":"🎤","op_sum_digits_20":"🏋️","op_sum_digits_10":"🧍","op_three_mul_div":"📚","op_exact_target_prime":"🤖","op_exact_target_square":"🏀","goofy_neg_submit":"🐠","goofy_huge_neg":"🕳️","double_it_next":"👉","blunder_clear_10":"🔥","blunder_clear_50":"🎀","blunder_q9_miss_3":"🐱","blunder_golf_bogey_first":"😩","blunder_button_masher":"🤔","easy_3_streak":"⚾","easy_galaxy_brain":"🌌","easy_hold_beer":"🍺","easy_plus_1000_aura":"✨","easy_um_actually":"☝️","easy_main_char":"🌟","easy_goat":"🐐","easy_too_spicy":"🕳️","easy_one_punch":"👊","easy_first_try_10_row":"👍","easy_no_backspace_25":"🍣","easy_quick_thinker":"👛","easy_all_ops_first":"🙃","easy_big_target_no_edit":"✈️","easy_daily_bread":"🍞","easy_rev_first":"🤵","easy_rev_10":"🔄","easy_elite_10":"⏪","golf_bogey_bob":"🏌️","golf_all_albatross":"🕊️","golf_all_eagle":"🦅","golf_all_birdie":"🐦","golf_round_minus_50":"🐅","golf_round_minus_30":"🧥","golf_round_minus_20":"🏡","golf_round_minus_10":"🕺","golf_round_plus_18":"🧼","golf_front_nine":"📰","golf_cardio_only":"🏃","golf_all_vibes":"🃏","golf_bunker":"🏖️","golf_jekyll_hyde":"🧪","golf_bounce_back":"🤸","golf_club_lake":"🎮","golf_eight_ball":"🎱","golf_double_bogey_energy":"🌈","golf_fore":"🏌️","golf_daily_albatross":"🦅","golf_daily_eagle":"🦅","golf_daily_5":"🐊","golf_back9_clean":"🕙","golf_front9_clean":"🌞","clk_1111":"🌠","clk_420":"⚔️","clk_3am":"🕒","clk_night_owl":"🌃","clk_cinderella":"👠","clk_lunch_bandit":"🥪","clk_tgif":"💼","clk_fri13":"🔪","clk_buzzer_daily":"⌚","clk_touch_grass":"🌱","clk_chronically_online":"💻","clk_midnight_snack":"🍪","clk_halloween":"💀","clk_christmas":"🎅","clk_pi_day_date":"🐅","timed_pb":"🕹️","timed_clean":"⛽","timed_sub60":"🏎️","timed_photo_finish":"🚗","mode_w100_50":"🏃","mode_w100_100":"🛡️","mode_all_dailies_day":"🍳","ui_comic_hero":"💥","ui_fantasy_quest":"🎲","meta_50_secret":"💇","meta_150_secret":"🧵","meta_200_secret":"👑","meta_512_all":"☕","golf_par_course_meadows":"👠","golf_par_course_casino":"🎰","golf_par_course_links":"⛵","golf_par_course_highlands":"⚔️","golf_par_course_canyon":"🏎️","golf_par_course_volcano":"🌋","golf_par_course_skyline":"🕷️","golf_par_course_atoll":"🏐","golf_par_course_oasis":"🧞","golf_par_course_glacier":"❄️","golf_par_course_zen":"🐼","golf_par_course_graveyard":"💀","golf_par_course_savanna":"🦁","golf_par_course_fjord":"🧲","golf_par_course_dunes":"🏜️","golf_par_course_tundra":"🧊","golf_par_course_cosmos":"🏀","golf_par_course_bayou":"🧅","golf_par_course_harbor":"🏴‍☠️","golf_par_course_nebula":"🛰️","golf_par_course_citadel":"🐺","golf_par_course_redwood":"🌲","golf_par_course_alchemist":"🦙","golf_par_course_skeleton":"🥃","golf_par_course_championship":"🏆","golf_underpar_10":"🏌️","golf_underpar_15":"🎙️","golf_underpar_25":"🫰","ww_donna":"👩‍💼","ww_whats_next":"❓","ww_let_bartlet":"🏛️","ww_big_block_cheese":"🧀","ww_the_jackal":"🦅","ww_toby_ball":"🔴","ww_18th_potomac":"🚆","ww_two_gunmen":"🔫","ww_galileo_v":"🔭","ww_20_hours":"🕗","monk_heres_what_happened":"🔍","monk_gift_and_curse":"🧽","monk_wipe_wipe_wipe":"🎁","monk_ten_obsessed":"🙏","monk_clear_once":"🕶️","inc_no_capes":"🦸","inc_syndrome":"🦹","inc_jack_jack":"🥁","pix_coco_guitar":"🎤","pix_coco_marigold":"🎸","pix_rat_anyone":"🐀","dis_mulan_down_to_business":"💪","dis_aladdin_street_rat":"🐒","dis_lk_scar":"🦁","dis_moana_welcome":"🌊","dis_moana_shiny":"⚾","pix_mi_2319":"🚨","pix_nemo_swimming":"⚾","pix_nemo_mine":"🐠","pix_up_squirrel":"🐿️","pix_up_adventure":"🎈","bway_ham_shot":"🔫","bway_ham_wait":"⏳","bway_ham_nonstop":"🛑","bway_wicked_gravity":"🧹","bway_wicked_popular":"💖","bway_wicked_good":"🚶","bway_lesmis_24601":"🔒","bway_lesmis_oneday":"🚩","bway_phantom_music":"🎭","bway_chi_razzle":"💃","bway_lsoh_feed":"🌱","bway_news_seize":"📰","bway_hades_waydown":"🚂","bway_sor_stick":"🤘","mov_sky_hero":"🦸","mov_anch_60":"🧴","mov_anch_ron":"🥃","mov_anch_classy":"📺","mov_db_bold":"🏋️","mov_db_globo":"👨‍👨‍👦","snl_dsp_questions":"⏱️","mov_sb_prestige":"🌐","mov_zoo_ants":"🐜","mov_zoo_bluesteel":"🎄","tv_b99_title":"📼","tv_comm_troy_abed":"🎒","tv_comm_paintball":"🪖","tv_sc_fold_cheese":"🧀","tv_sc_best_wishes":"🍻","tv_sc_bebeh":"👶","tv_pr_calc_zone":"🥟","tv_pr_get_on_feet":"🦶","math_two_pows_no_mul":"📈","math_pow_of_fact":"👁️","math_fact_of_pow":"🔄","math_all_three_big":"🔫","math_len_5_less":"👑","math_ends_fact":"🐐","math_starts_paren":"👨‍👩‍👧","math_ends_pow3":"🐦","math_ends_plus3":"🥛","math_ends_minus2":"🏠","math_ends_mul3":"📈","math_target_cube":"🚢","math_target_pow2":"🧦","math_target_fib":"🖼️","math_target_mult11":"👯","math_target_over_300":"🛡️","math_no_2s":"💲","math_three_5s":"🖐️","math_three_4s":"4️⃣","math_three_3s":"🐦","math_three_2s":"👨‍👦","math_div_chain":"🌊","math_q9_all_high":"✈️","math_q9_use_9":"🔨","math_implicit_mul":"🎼","num_49":"🏈","camp_clear_5":"🎷","camp_clear_15":"🐟","camp_clear_75":"🚗","camp_clear_250":"🐂","qu0x9_clear_5":"💃","qu0x9_clear_15":"9️⃣","qu0x9_clear_75":"👠","daily_solve_3":"🏢","daily_solve_15":"🎶","daily_solve_30":"🌃","daily_solve_500":"🌞","weekly100_prog_1":"💍","weekly100_prog_5":"🌙","weekly100_prog_33":"⚪","weekly100_full_1":"✝️","timed_solve_1":"🐊","timed_solve_10":"🏎️","timed_solve_35":"🤠","timed_solve_250":"⏳","countdown_5":"🚀","countdown_10":"💔","countdown_15":"🔥","golf_course_2":"⛳","golf_course_20":"🏌️","math_solve_5":"🖐️","math_solve_15":"🚲","math_solve_250":"➗","meta_600_all":"🏛️","meta_700_all":"🥇","mov_vb_give_it_ten":"🪩","mov_vb_oop_de_oop":"➗","mov_vb_just_football":"🏈","mov_mg_get_in_loser":"🛍️","mov_mg_october_3rd":"📆","mov_mg_already_raining":"🌧️","mov_stm_chew_secret":"🍬","mov_stm_first_string":"🏈","mov_stm_illyria":"🎭","mov_bttf_heavy":"😳","mov_bttf_tree":"🌳","mov_bttf_density":"🔔","mov_bttf_clock_tower":"🕰️","mov_sky_ron_wilson":"🚌","mov_sky_i_glow":"🪙","mov_sky_i_melt":"🫠","mov_sky_welcome":"🏫","mov_mulan_stone_dragon":"🐲","mov_mulan_not_lizard":"🏀","mov_mulan_mountain":"⛰️","meta_750_all":"🛡️","n_suck_it":"😜","n_c_mon_son":"✊","n_i_have_a_fifth_sense":"🔮","n_it_s_like_i_have_espn_or_something_w":"🧠","n_dodge_duck_dip_dive_and_dodge":"🤸","n_espn_8_the_ocho":"📺","n_where_we_re_going_we_don_t_need_roads_w":"🛣️","n_biff_tannen_s_sports_almanac_w":"📕","n_i_am_a_man_w":"👨","n_save_the_citizen_w":"🦸","n_put_that_thing_back_where_it_came_from_2":"🚪","n_mike_wazowski":"👁️","n_everything_the_light_touches_w":"🌅","n_i_serve_at_the_pleasure_of_the_president_w":"🫡","n_what_like_it_s_hard_2":"⚖️","n_bend_and_snap":"🙇","n_no_vacancy":"🏨","n_read_between_the_lines":"🤘","n_legend_of_the_rent_w":"🎸","n_mark_it_zero":"🎳","n_t_t_today_junior_v2":"🕰️","n_the_price_is_wrong_bob_w":"💵","n_go_to_your_happy_place":"🧘","n_eat_my_shorts_w":"🩳","n_don_t_you_forget_about_me_v2":"🐂","n_demented_and_sad_but_social_v2":"🥗","n_surprise_me_w":"🐀","n_you_are_a_toy":"🚀","n_p_sherman_42_wallaby_way_2_w":"🐠","n_sharkbait_ooh_ha_ha":"🦈","n_i_have_just_met_you_and_i_love_you_w":"🪤","n_paradise_falls":"🎈","n_float_like_a_cadillac_sting_like_a_beemer":"🏎️","n_surface_pressure":"💪","n_swish_and_flick":"🪄","n_mischief_managed":"🗺️","n_fly_you_fools":"💰","n_you_have_my_sword":"🗡️","n_did_we_just_become_best_friends":"🤝","n_welcome_to_good_burger_home_of_the_good_burger":"🍔","n_one_man_wolf_pack_v2":"🐺","n_lunch_has_been_canceled_due_to_lack_of_hustle_v2":"🥪","n_the_blob":"🫧","n_quack_quack_quack":"🗳️","n_the_flying_v_w":"🦆","n_triple_deke":"🏒","n_it_s_just_a_flesh_wound":"🐇","n_rex_manning_day":"💿","n_shave_and_a_haircut":"💡","n_do_or_do_not_there_is_no_try_w_v2":"🪐","n_hello_there_w":"🤦","n_i_am_iron_man_w":"❤️","n_avengers_assemble":"🦸","n_we_have_a_hulk_w":"💚","n_i_understood_that_reference":"🇺🇸","n_the_chokey_2_v2":"🔒","n_it_was_a_run_by_fruiting_w":"💋","n_you_re_killin_me_smalls_w":"⚾","n_for_ev_er_v2":"♾️","n_the_great_bambino_w":"🍼","n_two_yutes_w":"👨‍⚖️","n_put_some_windex_on_it":"🧴","n_crushed_it":"🔨","n_i_m_fat_amy":"🧜‍♀️","n_the_riff_off":"🎤","n_juuust_a_bit_outside_2":"⚾","n_if_you_ain_t_first_you_re_last":"🏁","n_dear_eight_pound_six_ounce_baby_jesus":"👶","n_again":"🏒","n_better_out_than_in_w":"🧅","n_in_the_morning_i_m_making_waffles_2":"🧇","n_are_we_there_yet_donkey_v2":"🫏","n_noice_smort":"👮","n_i_want_it_that_way":"🎤","n_biscuits_with_the_boss":"🍪","n_meat_tornado":"🌪️","n_i_m_ready_i_m_ready":"👯","n_the_krabby_patty_secret_formula":"🦀","n_holy_forking_shirtballs_2":"🍴","n_ya_basic":"👟","n_jeremy_bearimy_baby_2":"🥨","n_i_am_a_faithful":"🕯️","n_why_are_you_the_way_that_you_are":"📎","n_yada_yada_yada_2":"🥱","n_master_of_my_domain":"🏆","n_puffy_shirt":"👕","n_giggity":"🍗","n_true_american":"🇺🇸","n_douchebag_jar_2":"🫙","n_waving_through_a_window":"🪟","n_domino_2":"🎳","n_to_be_or_not_to_be_w":"💀","n_99_luftballons":"🎈","n_bowling_for_soup_s_1985":"🥣","n_don_t_stop_believin_w":"🎤","n_tik_tok":"⏰","n_28_3":"📜","n_the_shot_w":"🏀","n_threes_rain":"🌧️","n_called_shot_2":"⚾","n_immaculate_inning":"🧹","n_the_cycle":"🚴","n_it_ain_t_much_but_it_s_honest_work":"🌾","n_ight_imma_head_out":"🚪","n_nobody_me_factorials":"❗","n_not_slytherin_not_slytherin":"🎩","n_hold_on_to_your_butts":"🦖","n_i_immediately_regret_this_decision":"😬","n_you_heard_about_pluto":"🪐","n_should_i_slice_this_up_for_the_road":"🍕","n_welcome_to_the_pods":"💞","n_help_is_on_the_way_dear":"🧓","n_could_you_make_me_a_woman":"🎭","n_i_do_voices":"🎙️","n_dude_looks_like_a_lady":"👵","n_that_s_okay_i_make_lamb":"🐑","n_if_i_had_my_time_again":"⏰","n_nobody_cares":"🎹","n_nobody_gets_left_behind":"🤙","n_experiment_626":"👽","n_little_and_broken_but_still_good":"💔","n_inconceivable":"🤯","n_as_you_wish":"🌾","n_i_am_not_left_handed":"🤺","n_legen_wait_for_it_dary_v2":"🍺","n_suit_up":"👔","n_challenge_accepted":"🎯","n_troy_and_abed_in_the_morning_nights":"🌙","n_i_m_still_standing":"🧍","n_please_excuse_my_dear_aunt_sally":"👵","n_a_single_grain_of_rice_can_tip_the_scale":"🍚","n_101_dalmatians":"🐕","n_12_angry_men":"⚖️","n_apollo_13":"🚀","n_only_seventeen":"👑","n_catch_22":"🪤","n_27_dresses":"👗","n_28_days_later":"🧟","n_the_39_steps":"🪜","n_48_hrs":"🚓","n_area_51":"🛸","n_52_pickup":"🃏","n_heinz_57":"🥫","n_gone_in_60_seconds":"🚗","n_when_i_m_sixty_four":"👴","n_that_70s_show":"🕺","n_the_75th_hunger_games":"🏹","n_76_trombones":"🎺","n_around_the_world_in_80_days":"🎈","n_90_day_fiance":"💍","n_i_am_speed_95":"🏎️","n_98_degrees":"🌡️","n_i_m_giving_it_110_percent":"💪","n_master_chief_spartan_117":"🪖","n_127_hours":"🧗","n_gotta_catch_all_151":"🔴","n_one_hundred_and_eighty":"🎯","n_do_not_pass_go_collect_200":"🎩","n_221b_baker_street":"🔎","n_the_sixth_sense":"👻","n_seven_samurai":"⚔️","n_crazy_eights":"🎴","n_the_ten_duel_commandments":"🤺","n_sweet_sixteen":"🏀","n_25_or_6_to_4":"🎵","n_dirty_thirty":"🎂","n_i_can_t_drive_55":"🚙","n_three_hundred_sixty_no_scope":"🔭","n_toy_story_s_a113":"💡","n_tk_421_why_aren_t_you_at_your_post":"🪖","n_because_seven_ate_nine":"7️⃣","n_five_six_seven_eight":"💃","n_4_8_15_16_23_42":"✈️","n_1_1_2_3_5_lateralus":"🌀","n_mr_plow_klondike_5_3226":"❄️","n_143_means_i_love_you":"💌","n_mic_check_1_2_1_2":"🔥","n_thx_1138":"🎞️","n_room_237":"🪓","n_867_5309_jenny":"📞","n_platform_9_3_4_departs":"🚂","n_euler_s_number_e_2_718":"📐","n_so_that_s_37":"🛒","n_four_score_and_seven_years_ago":"🎩","n_220_221_whatever_it_takes":"🚼","n_36_chambers":"🐝","n_47_ronin":"🥷","n_the_72_10_bulls":"🐂","n_73_9_but_no_ring":"🏀","n_kobe_drops_81":"🐍","n_the_92_dream_team":"🇺🇸","n_162_game_season":"⚾","n_147_maximum_break":"🎱","n_212_degrees_boiling_point":"♨️","n_the_office_26_mile_fun_run":"🏃","n_19_by_adele":"💿","n_a_gross_of_eggs":"🥚","n_1234_feist":"🔢","n_1313_mockingbird_lane":"🦇","n_124_conch_street":"🐚","n_4_5_6_head_crack":"🎲","n_411_on_the_down_low":"ℹ️","n_311_is_in_the_house":"🎶","n_742_evergreen_terrace":"🏠","n_taylor_s_version_of_1989":"🎤","n_time_machine_delorean":"🚗","n_cell_block_2187":"🚀","n_vault_713":"💰","n_1428_elm_street":"🧠","n_the_golden_ratio_1_618":"🌀","n_1729_the_taxicab_number":"🚕","n_in_1492_columbus_sailed":"⛵","n_the_year_2525":"🤖","n_three_billboards":"🪧","n_the_44th_president":"🖊️","n_77_sunset_strip":"🕶️","n_108_push_the_button":"🔘","n_dial_112_for_emergency":"🆘","n_the_33_miners":"⛏️","n_fifteen_taylor_s_version":"🦎","n_65_million_years_ago":"☄️","n_fahrenheit_451":"🐻","n_10_4_good_buddy":"🚚","n_84_lumber":"🪚","n_love_potion_no_9":"🧪","n_38_special":"🎸","n_46_2":"☯️","n_96_tears":"😢","n_93_til_infinity":"🎶","n_74_jailbreak":"⛓️","n_one_shining_moment":"🌟","n_i_would_walk_500_miles":"🚶","n_the_4_4_2":"⚽","n_young_boy":"🥁","n_austin_3_16":"🍻","n_2_14_be_mine":"💘","n_12_25_all_is_bright":"🎄","n_6_4_3_double_play":"⚾","n_5_4_3_2_1_blast_off":"🚀","n_the_fifth_element":"🔥","n_i_m_eighteen":"🎓","n_february_29th_leap_day":"🐸","n_35mm_film":"📷","n_45_rpm_single":"💿","n_78_rpm_record":"📀","n_82_game_season":"🏀","n_120_minutes":"📺","n_168_hours_in_a_week":"🗓️","n_blink_182":"💊","n_stuck_on_i_95":"🚧","n_two_cathedrals_2":"⛪","n_post_hoc_ergo_propter_hoc":"🐓","n_the_stackhouse_filibuster":"🗣️","n_five_votes_down":"🖐️","n_tuesday_the_17th":"🔪","n_you_know_that_s_right":"🔮","n_fist_bump":"👊","n_i_know_you_know":"🎵","math_solve_224":"🐎","new_football_life":"⚽","new_blocked_by_james":"🏀"};
for (const a of ALL_750_ACHIEVEMENTS) a.icon = ACH_ICONS[a.id] || a.icon;
const ACH_REPEATS = {"new_dodge_wrench":10,"pix_encanto_bruno":10,"pop_game_speedrun_wr":3,"pix_up_squirrel":3,"bway_ham_wait":3,"inc_super_suit":3,"mov_sor_melt_face":3,"ww_the_jackal":3,"dis_mulan_down_to_business":3,"easy_cinema":5,"easy_stonks":5,"pop_game_falcon_punch":5,"pop_sw_high_ground":5,"pop_friends_could_this_be":3,"easy_big_target_no_edit":3,"pix_rat_anyone":10,"easy_rev_first":3,"mode_elite_1":3,"pop_game_rip_tear":3,"pop_game_dangerous":10,"easy_q9_789":3,"pop_step_activities":10,"pop_game_final_boss":5,"op_4_plus":3,"op_4_minus":3,"op_3_mul":3,"op_2_div":5,"op_three_mul_div":3,"pop_game_double_jump":10,"op_triple_fact":10,"ww_donna":10,"pop_game_fus_ro_dah":3,"op_two_facts":10,"op_pow_and_fact":3,"pop_iasip_implication":5,"pop_shrek_layers":3,"pop_iasip_pepe":3,"pop_office_boboddy":3,"op_start_paren":10,"pop_simp_cromulent":3,"pop_lotr_simply":3,"pop_lotr_my_axe":3,"op_chaos_agent":3,"pop_rm_wubba":3,"op_self_divided":10,"op_zero_power":10,"op_sqrt_hack":10,"pop_sein_yada":3,"pop_office_twss":10,"op_minimalist":3,"pop_office_lot_word":3,"op_hydrogen_bomb":3,"op_twin_brackets":10,"pop_thanos_balance":3,"op_md_balance":3,"op_no_mul_big":3,"op_no_plus_big":3,"op_no_minus_big":3,"pop_friends_joey_food":3,"pop_pb_inconceivable":3,"op_pow_carry":3,"op_square_up":10,"op_cube_it":10,"op_fourth_dim":10,"op_five_dim":10,"op_one_sided":3,"op_mirror_ends":3,"op_big_boom":10,"op_four_fact":10,"op_baby_fact":10,"op_useless_fact":10,"pop_game_1up":10,"easy_galaxy_brain":3,"pop_game_hadouken":3,"pop_game_critical_hit":3,"easy_all_ops_first":3,"easy_wait_worked":10,"easy_hold_beer":3,"easy_built_diff":10,"easy_too_spicy":3,"tv_30r_blerg":3,"pix_nemo_swimming":3,"ww_two_gunmen":3,"ww_galileo_v":3,"monk_ten_obsessed":3,"monk_equal_ops":3,"inc_no_capes":3,"inc_frozone":3,"inc_elastigirl":3,"pix_coco_marigold":3,"dis_aladdin_wish":3,"dis_lk_scar":3,"dis_moana_shiny":3,"dis_moana_welcome":3,"pix_up_adventure":3,"mov_sky_save_world":3,"bway_wicked_gravity":3,"bway_bom_hello":3,"bway_chi_razzle":3,"bway_sor_stick":3,"mov_sor_cell":3,"mov_anch_60":3,"mov_anch_ron":3,"mov_db_bold":3,"mov_stm_gouda":3,"mov_zoo_ants":5,"tv_sc_bebeh":5,"mov_zoo_bluesteel":3,"tv_tl_barbecue":3,"tv_sc_fold_cheese":10,"tv_ad_never_nude":3,"tv_pr_calc_zone":3,"tv_iasip_wildcard":3,"tv_st_engage":3,"math_two_pows_no_mul":3,"math_all_three_big":3,"math_starts_paren":3,"math_target_fib":5,"math_target_mult11":3,"math_target_mult25":3,"math_target_over_300":5,"math_plus_eq_mul":3,"math_div_chain":3,"mov_vb_oop_de_oop":3,"mov_mg_cool_mom":3,"mov_mg_already_raining":3,"mov_stm_illyria":3,"mov_bttf_chicken":3,"mov_sky_ron_wilson":3,"mov_sky_i_glow":10,"mov_sky_welcome":3,"mov_mulan_stone_dragon":3,"mov_mulan_not_lizard":3,"math_ends_fact":3,"math_ends_pow2":3,"math_ends_minus2":3,"math_ends_mul3":3,"math_len_24_plus":3,"math_implicit_mul":3,"math_fact_of_pow":3,"op_end_div":3,"op_end_pm1":3,"op_end_minus1":5,"op_end_div2":5,"num_777":3,"num_blackjack":3,"num_69_win":3,"op_exact_target_square":3,"easy_3_streak":3,"inc_jack_jack":3,"snl_dsp_questions":3,"math_pow_of_fact":3,"math_digits_sum_30":3,"math_digits_sum_7":3,"mov_bttf_density":3,"qu0x9_clear_1":3,"num_47":3,"num_73":3,"num_86":3,"num_108":3,"num_51":3,"num_1999":3,"num_67":3,"pop_friends_break":3,"num_27":3,"num_49":3,"num_81":3,"num_72":3,"math_target_cube":3,"math_target_pow2":3,"math_no_6s":3,"math_no_2s":3,"pop_game_diamonds":3,"pop_game_pokemon":3,"pop_game_halo":3,"pop_game_war_never":3,"num_1337":3,"num_1984":3,"num_2000":3,"num_2026":3,"num_512":3,"num_1024":3,"num_2048":3,"num_365":3,"num_360":3,"num_180":3,"num_500":3,"num_8008":3,"num_720":3,"num_1776":3,"num_400":3,"num_504":3,"num_808":3};
REF_ACHIEVEMENTS.forEach(a => { if (a.times > 1) ACH_REPEATS[a.id] = a.times; });
// Clearer titles and descriptions for the original achievements
const ACH_TEXT = {"n_young_boy":["When I Was a Young Boy","Make 50 or higher when none of your dice is above 3."],"camp_clear_1":["Hey You, You're Finally Awake","Clear 1 Campaign level."],"camp_clear_10":["I'm Going on an Adventure!","Clear 10 Campaign levels."],"camp_clear_25":["You're a Wizard, Harry","Clear 25 Campaign levels."],"camp_clear_50":["This Is the Way","Clear 50 Campaign levels."],"camp_clear_100":["Keeping It 100","Clear 100 Campaign levels."],"camp_clear_200":["To Infinity and Beyond!","Clear 200 Campaign levels."],"camp_clear_300":["Run, Forrest, Run!","Clear 300 Campaign levels."],"camp_clear_400":["There and Back Again","Clear 400 Campaign levels."],"camp_clear_500":["Whoa-oh, Living on a Prayer","Clear 500 Campaign levels."],"camp_clear_600":["We're Not in Kansas Anymore","Clear 600 Campaign levels."],"camp_clear_700":["Are You Not Entertained?","Clear 700 Campaign levels."],"camp_clear_800":["Do You Have Any Hobbies?","Clear 800 Campaign levels."],"camp_clear_1000":["The Limit Does Not Exist!","Clear 1000 Campaign levels."],"qu0x9_clear_1":["NINE-NINE!","In Qu0x9, place two 9s next to each other."],"qu0x9_clear_10":["Dressed to the Nines","Clear 10 Qu0x9 levels."],"qu0x9_clear_25":["Plan 9 from Outer Space","Clear 25 Qu0x9 levels."],"qu0x9_clear_50":["Cloud Nine","Clear 50 Qu0x9 levels."],"qu0x9_clear_150":["Nine Rings for Mortal Men","Clear 150 Qu0x9 levels."],"qu0x9_clear_200":["Get to the Choppa!","Clear 200 Qu0x9 levels."],"qu0x9_clear_300":["9 to 5","Clear 300 Qu0x9 levels."],"qu0x9_clear_400":["The Whole Nine Yards","Clear 400 Qu0x9 levels."],"qu0x9_clear_500":["Platform 9 and 3/4","Clear 500 Qu0x9 levels."],"qu0x9_clear_600":["Nine Lives, No Regrets","Clear 600 Qu0x9 levels."],"qu0x9_clear_700":["Ocean's Nine","Clear 700 Qu0x9 levels."],"qu0x9_clear_800":["Deep Space Nine","Clear 800 Qu0x9 levels."],"qu0x9_clear_900":["A Stitch in Time Saves Nine","Clear 900 Qu0x9 levels."],"qu0x9_clear_1000":["Lord of the Nines","Clear 1000 Qu0x9 levels."],"daily_solve_1":["Groundhog Day","Solve 1 puzzle in any of the 4 daily games."],"daily_solve_5":["Good Morning, Vietnam!","Solve 5 daily puzzles, counting all 4 daily games."],"daily_solve_10":["Pineapple Sighting","Solve 10 daily puzzles, counting all 4 daily games."],"daily_solve_50":["50 First Dates","Solve 50 daily puzzles, counting all 4 daily games."],"daily_solve_75":["Good Morning, and Good Night","Solve 75 daily puzzles, counting all 4 daily games."],"daily_solve_200":["It's Been 84 Years","Solve 200 daily puzzles, counting all 4 daily games."],"daily_streak_3":["Three Amigos","Reach a Daily Streak of 3 days."],"daily_streak_7":["It's Been One Week","Reach a Daily Streak of 7 days."],"daily_streak_14":["Two Weeks! TWO WEEKS!","Reach a Daily Streak of 14 days."],"daily_streak_21":["21 Jump Street","Reach a Daily Streak of 21 days."],"daily_streak_30":["30 Rock","Reach a Daily Streak of 30 days."],"daily_streak_60":["We're Going Streaking!","Reach a Daily Streak of 60 days."],"daily_streak_75":["I'm Not Even Mad, That's Amazing","Reach a Daily Streak of 75 days."],"daily_streak_100":["I Am Beyoncé, Always","Reach a Daily Streak of 100 days."],"daily_streak_365":["525,600 Minutes","Reach a Daily Streak of 365 days."],"weekly100_prog_10":["Ben 10","Reach 10/100 in Qu0x! 100 (Weekly)."],"weekly100_prog_25":["Quarter Pounder with Cheese","Reach 25/100 in Qu0x! 100 (Weekly)."],"weekly100_prog_50":["Fifty-Fifty Lifeline","Reach 50/100 in Qu0x! 100 (Weekly)."],"weekly100_prog_75":["Third Quarter Quell","Reach 75/100 in Qu0x! 100 (Weekly)."],"weekly100_prog_90":["It's Over 9000!","Reach 90/100 in Qu0x! 100 (Weekly)."],"weekly100_full_3":["Hat Trick Swayze","Complete 100/100 in 3 different Weekly 100 boards."],"weekly100_full_10":["God of Thunder","Complete 100/100 in 10 different Weekly 100 boards."],"golf_course_1":["Just Tap It In","Complete 1 full 18-hole Golf round."],"golf_course_3":["Tin Cup","Complete 3 full 18-hole Golf rounds."],"golf_course_5":["Be the Ball","Complete 5 full 18-hole Golf rounds."],"golf_course_25":["So I Got That Going for Me","Complete 25 full 18-hole Golf rounds."],"golf_course_50":["Dad, It's Been Six Hours","Complete 50 full 18-hole Golf rounds."],"golf_albatross_1":["African or European?","Score 1 total Albatross in Golf."],"golf_albatross_5":["Well, Look at Mr. Fancy Pants","Score 5 total Albatrosses in Golf."],"golf_albatross_25":["Bird Is the Word","Score 25 total Albatrosses in Golf."],"golf_eagle_1":["The Eagles Are Coming!","Score 1 total Eagle in Golf."],"golf_eagle_5":["Hotel California","Score 5 total Eagles in Golf."],"golf_eagle_25":["FALCON PUNCH!","Score 25 total Eagles in Golf."],"golf_birdie_1":["Angry Birds","Score 1 total Birdie in Golf."],"golf_birdie_5":["Kevin's a Girl?!","Score 5 total Birdies in Golf."],"golf_birdie_25":["Sweet Dee's Favorite","Score 25 total Birdies in Golf."],"golf_par_5":["I'm Just Ken","Score 5 total Pars in Golf."],"golf_par_25":["Welcome! Everything Is Fine.","Score 25 total Pars in Golf."],"golf_bogey_1":["This Aggression Will Not Stand, Man","Score 1 total Bogey in Golf."],"golf_bogey_5":["You're in My World Now, Grandma","Score 5 total Bogeys in Golf."],"golf_bogey_25":["Ain't Nobody Got Time for That","Score 25 total Bogeys in Golf."],"math_solve_1":["First Blood","Solve a puzzle on the 1st of any month."],"math_solve_10":["Count von Count","Solve 10 total puzzles across all modes."],"math_solve_25":["How Do You Like Them Apples?","Solve 25 total puzzles across all modes."],"math_solve_50":["So You Agree? You're Really Smart?","Solve 50 total puzzles across all modes."],"math_solve_100":["You Miss 100% of the Shots","Solve 100 total puzzles across all modes."],"math_solve_200":["Bazinga!","Solve 200 total puzzles across all modes."],"math_solve_300":["Definitely 300. Definitely.","Solve 300 total puzzles across all modes."],"math_solve_750":["Dexter's Laboratory","Solve 750 total puzzles across all modes."],"math_solve_1000":["You're Still Here? Go Home.","Solve 1000 total puzzles across all modes."],"math_solve_1500":["Sir, This Is a Wendy's","Solve 1500 total puzzles across all modes."],"math_solve_2000":["Tony Stark Built This in a Cave","Solve 2000 total puzzles across all modes."],"math_solve_3000":["Megamind","Solve 3000 total puzzles across all modes."],"math_solve_5000":["Legends Never Die","Solve 5000 total puzzles across all modes."],"timed_solve_5":["Fast & Furious","Solve 5 puzzles in Timed mode."],"timed_solve_15":["2 Fast 2 Furious","Solve 15 puzzles in Timed mode."],"timed_solve_25":["Tokyo Drift","Solve 25 puzzles in Timed mode."],"timed_solve_50":["Shake and Bake!","Solve 50 puzzles in Timed mode."],"timed_solve_75":["I Feel the Need for Speed","Solve 75 puzzles in Timed mode."],"timed_solve_100":["Lightning McQueen","Solve 100 puzzles in Timed mode."],"timed_solve_150":["Sonic the Hedgehog","Solve 150 puzzles in Timed mode."],"timed_solve_200":["Meep Meep!","Solve 200 puzzles in Timed mode."],"timed_solve_300":["Dash Parr","Solve 300 puzzles in Timed mode."],"timed_solve_400":["I Have Places to Be","Solve 400 puzzles in Timed mode."],"timed_solve_500":["The Flash","Solve 500 puzzles in Timed mode."],"timed_solve_750":["Time Is a Flat Circle","Solve 750 puzzles in Timed mode."],"timed_solve_1000":["Are Your Fingers Okay?","Solve 1000 puzzles in Timed mode."],"timed_solve_1500":["Ludicrous Speed!","Solve 1500 puzzles in Timed mode."],"countdown_25":["The Final Countdown","Solve 25 puzzles in a single Countdown run."],"countdown_50":["Dammit, Chloe!","Solve 50 puzzles in a single Countdown run."],"countdown_75":["Dawn of the Final Day","Solve 75 puzzles in a single Countdown run."],"countdown_100":["Wait for iiiiit!","Solve 100 puzzles in a single Countdown run."],"pop_friends_break":["We Were on a Break!","End one group in parentheses and start the next with the same die, like (2+3)*(3+1)."],"pop_friends_pivot":["PIVOT!","Hit Clear at least 3 times on a single puzzle, then solve it."],"pop_friends_how_you_doin":["How You Doin'?","Get the first puzzle of your visit right on the first try."],"pop_friends_could_this_be":["Could This Target BE Any Smaller?","Solve a target of 15 or lower on your first try, without using Clear or Backspace."],"pop_friends_joey_food":["Joey Doesn't Share (or Divide)","Solve a target over 100 without using /."],"pop_friends_moo_point":["It's a Moo Point","Include two different steps that change nothing, such as *1, /1, ^1 or d-d."],"pop_friends_im_fine":["I'm FINE!","Break a streak of 10 or more with a miss, then get the very next puzzle on your first try."],"pop_friends_the_one":["The One Under Par","Finish an 18-hole Golf round under par."],"pop_office_parkour":["Snip Snap Snip Snap","In one Golf round, score a birdie or better right after a bogey, 3 times."],"pop_office_bears_beets":["What Is This, a Crossover Episode?","Solve puzzles in 3 different game modes in one visit."],"pop_office_identity_theft":["Identity Theft Is Not a Joke, Jim!","Use the same die value 3 or more times."],"pop_office_twss":["That's What She Said","Solve with an answer that is 20 characters or longer."],"pop_office_scotts_tots":["Scott's Tots","Be under par when you start hole 18, then finish the round over par."],"pop_office_pretzel_day":["These Pretzels Are Making Me Thirsty","Solve on a Friday between 12 PM and 5 PM, or on April 26."],"pop_office_start_sentence":["Sometimes I'll Start a Sentence...","Hit Clear or Backspace 10 or more times on one puzzle, then solve it."],"pop_office_tlm":["Threat Level Midnight","Solve a puzzle between midnight and 1 AM."],"pop_office_dundie":["You've Earned a Dundie","Unlock 100 total achievements."],"pop_game_secret_everybody":["It's a Secret to Everybody","Unlock your first secret achievement."],"pop_game_barrel_roll":["Do a Barrel Roll!","Submit an answer that reads the same forwards and backwards."],"pop_game_konami":["Up Up Down Down...","Enter the Konami Code (↑↑↓↓←→←→BA), or on a phone swipe it and tap twice."],"pop_game_hey_listen":["Hey! Listen!","Press Dismiss all on a stack of achievement popups."],"pop_game_cake_lie":["The Cake Is a Lie","Submit an answer that equals 0 when the target isn’t 0."],"pop_game_you_died":["You Died","Submit an answer too big or too broken to calculate (overflow or infinity)."],"pop_game_finish_him":["Finish Him!","Score an albatross (3 under) on hole 18 in Golf."],"pop_game_pokemon":["Thanos Snap","Solve 3 targets that are exactly half the sum of your dice."],"pop_game_sus":["Sus","Submit the negative of the target (-24 when the target is 24)."],"pop_game_blue_shell":["Blue Shell","Bogey hole 18 while you are under par for the round."],"pop_game_1up":["1-Up","Solve with an answer that ends in +1."],"pop_game_halo":["Double Rainbow","Solve 3 targets that are exactly double the sum of your dice."],"pop_game_another_castle":["Sorry, Our Princess Is in Another Castle","Miss by exactly 1 on your first try, then get it on your second."],"pop_game_praise_sun":["Praise the Sun!","Solve a puzzle between 6 AM and 8 AM."],"pop_game_all_base":["All Your Base Are Belong to Us","Switch to the GameBoy or Terminal theme, then solve a puzzle."],"pop_game_fus_ro_dah":["Fus Ro Dah!","Use 3 or more factorials (!) in one answer."],"pop_game_gotta_go_fast":["I Wanna Go Fast","Finish a 5-puzzle Timed Sprint in under 35 seconds."],"pop_game_tetris":["Boom! Tetris for Jeff!","Get 4 puzzles in a row on your first try in Timed or Countdown."],"pop_game_what_a_save":["What a Save!","In Golf, bogey hole 17, then score a birdie or better on hole 18."],"pop_game_victory_royale":["Victory Royale","Finish an 18-hole Golf round with no bogeys."],"pop_game_speedrun_wr":["Any% World Record","Solve a puzzle within 3 seconds."],"pop_game_npc_energy":["NPC Energy","Score 6 pars in a row in one Golf round."],"pop_game_final_boss":["Why Do I Hear Boss Music?","Solve a target of 275 or higher."],"pop_game_double_jump":["Double Jump!!","Use a double factorial (!!)."],"pop_game_critical_hit":["It's Super Effective!","Solve a target over 150 on your first try, using ^."],"pop_game_dark_mode":["What About That Shadowy Place?","Switch to the Dark theme and solve a puzzle."],"pop_game_platinum":["My Precious","Unlock 400 total achievements."],"pop_sw_order66":["Execute Order 66","Solve a target of 66."],"pop_sw_odds":["Never Tell Me the Odds","Use only odd dice (1, 3, 5, 7, 9)."],"pop_sw_power":["UNLIMITED POWER!","Use ^ as your only operator."],"pop_sw_high_ground":["I Have the High Ground","Solve a target over 250 on your first try."],"pop_sw_may4":["May the 4th Be With You","Solve a puzzle on May 4, or use four 4s."],"pop_lotr_simply":["One Does Not Simply...","Solve a target over 120 with no parentheses."],"pop_lotr_shall_not_pass":["Don't Divide by Zero, Morty!","Try to divide by zero."],"pop_lotr_second_breakfast":["Second Breakfast","Solve 2 puzzles between 8 AM and 11 AM on one morning."],"pop_lotr_precious":["One Op to Rule Them All","Solve a puzzle with one die bigger than all the others added together."],"pop_lotr_my_axe":["And My Axe!","Use +, -, * and / all in one answer."],"pop_simp_doh":["Be a Goldfish","Submit your very first wrong answer."],"pop_simp_flanders":["Okily Dokily, Even Steven","Finish an 18-hole Golf round at exactly even par."],"pop_simp_cromulent":["A Perfectly Cromulent Equation","Solve a 3-digit target with no parentheses."],"pop_simp_monorail":["Monorail!","Use the same operator 3 times in one answer, like a+b+c+d."],"pop_sein_serenity":["Serenity Now!","Hit Clear 5 times on one puzzle before submitting anything."],"pop_sein_festivus":["Festivus for the Rest of Us","Solve a puzzle on December 23, or one whose target is 23."],"pop_sein_domain":["Gold, Jerry! Gold!","Solve 25 puzzles in a row with no wrong answers."],"pop_bb_cook":["Let Him Cook","Solve 15 puzzles in a row without a mistake."],"pop_bb_science":["Yeah, Science!","Use a negative or fraction exponent, like ^(1/2)."],"pop_bb_knocks":["I Am the One Who Knocks","Clear 5 Campaign or Qu0x9 levels in a row, each on your first try."],"pop_pr_treat":["Treat Yo' Self","Solve a puzzle on October 13, or unlock 5 achievements in one day."],"pop_pr_literally":["Literally.","Solve a target of 100."],"pop_pr_duke_silver":["Duke Silver","Solve a puzzle between 1 AM and 3 AM."],"pop_bttf_88":["88 Miles Per Hour!","Solve a target of 88."],"pop_bttf_121":["1.21 Gigawatts!","Solve a target of 121."],"pop_matrix_spoon":["I Don't Need It!","Use 3 or more operators and no parentheses."],"pop_jp_clever_girl":["Yo Dawg, I Heard You Like Parentheses","Put parentheses inside parentheses."],"pop_mp_scratch":["'Tis But a Scratch","Submit an answer off by exactly 1."],"pop_ad_banana":["There's Always Money in the Banana Stand","Solve a target of 250."],"pop_iasip_pepe":["Pepe Silvia","Use 3 or more pairs of parentheses and a factorial (!) in one answer."],"pop_iasip_implication":["I've Heard It Both Ways","Use ^ twice in one answer."],"pop_hg_happy":["Happy Gilmore","Score 3 albatrosses in one 18-hole Golf round."],"pop_hg_shooter":["Shooter McGavin's Finger Guns","Score 3 eagles in a row in one Golf round."],"pop_caddy_cinderella":["Cinderella Story","Be over par after the front 9, then finish the 18-hole round under par."],"pop_shrek_layers":["Ogres Have Layers","Use 3 or more pairs of parentheses."],"pop_mg_wednesday":["On Wednesdays We Wear Pink","Solve a puzzle on a Wednesday."],"pop_step_activities":["So Much Room for Activities!","Solve a puzzle in Sandbox."],"pop_b99_noice":["Cool Cool Cool Cool Cool","Solve 5 puzzles in a row with no wrong answers."],"pop_comm_six_seasons":["The Best of Both Worlds","Use both a 6 and a 1."],"pop_lasso_believe":["I Meant to Do That","Solve a Daily puzzle on your 3rd try or later."],"pop_futurama_bite":["Orange Is the New Pink","Solve two puzzles in a row that share no operators."],"pop_rm_wubba":["Everything Bagel","Use +, -, *, /, ^ and ! all in one answer."],"pop_lebowski_abides":["The Dude Abides","Make 12 or more pars in one 18-hole Golf round."],"pop_fight_club":["First Rule of Qu0x! Club","Unlock 25 secret achievements."],"pop_forrest_box":["Life Is Like a Box of Chocolates","Choose your own dice in Sandbox, then solve."],"pop_term_be_back":["I'll Be Back","Play on 2 different days."],"pop_thanos_balance":["Plus-Minus, as All Things Should Be","Use + and - the same number of times, at least twice each."],"pop_sparta_300":["This Is Sparta!","Solve a target of 300."],"num_777":["Jackie Robinson","Use the dice 4, 2 next to each other, in that order."],"num_404":["Error 404: Target Not Found","Solve a target of 404."],"num_314":["Sweet, Sweet Pi","Solve a target of 314."],"num_67":["Six Seven","In Qu0x9, use the dice 6, 7 next to each other, in that order."],"num_21":["What's 9 + 10?","Solve a target of 21."],"num_24":["Mamba Out","Solve a target of 24."],"num_911":["911 What's Your Emergency","In Qu0x9, use the dice 9, 1, 1 next to each other, in that order."],"num_747":["Cleared for Takeoff","In Qu0x9, use the dice 7, 4, 7 next to each other, in that order."],"num_350":["Tree Fiddy","Solve a target of 350."],"num_1984":["Malcolm in the Middle","Put a die in the middle that is smaller than all the others, on 3 puzzles."],"num_20":["Nat 20","Solve a target of 20."],"num_nat1":["Stranger Things: Vecna Rolls a 1","Submit an answer of 1 when the target isn’t 1."],"num_11":["These Go to Eleven","Solve a target of 11."],"num_blackjack":["Winner Winner Chicken Dinner","Use the dice 2, 1 next to each other, in that order."],"num_99":["99 Problems But Math Ain't One","Submit an answer of 99 when the target isn’t 99."],"num_512":["Lucky Number Slevin","Have two neighboring pairs of dice that each add up to 7, on 3 puzzles."],"num_1024":["Boom Goes the Dynamite","Use 4 different operators and solve within 20 seconds."],"num_2048":["Inside Out","Start and end your answer with a die, with parentheses in between."],"num_365":["Nailed It","Make 3 edits (Clear or Backspace) and still solve within 30 seconds."],"num_123":["ABC, Easy as 1-2-3","Use the dice 1, 2, 3 next to each other, in that order."],"num_321":["Houston, We Have Liftoff!","Use the dice 3, 2, 1 next to each other, in that order."],"num_720":["One of These Things Is Not Like the Others","Use exactly one odd die."],"num_50":["In da Club","Solve a target of 50."],"num_69_win":["Herbie: Fully Loaded","Use the dice 5, 3 next to each other, in that order."],"num_neg69":["Ice Ice Baby (-40)","Solve a target of -40."],"num_504":["Freaky Friday","The target must start with your last die and end with your first die."],"num_1999":["Party Like It's 1999","In Qu0x9, use the dice 1, 9 next to each other, in that order."],"num_47":["Agent 47","In Qu0x9, use the dice 4, 7 next to each other, in that order."],"num_86":["86'd","In Qu0x9, use the dice 8, 6 next to each other, in that order."],"op_only_plus":["Everything Is Awesome","Use + as your only operator."],"op_only_minus":["No, God! No!","Use - as your only operator."],"op_only_mul":["Begun, the Clone War Has","Use * as your only operator."],"op_only_div":["A House Divided","Use / as your only operator."],"op_4_plus":["All the Bacon and Eggs","Use 4 or more + signs in a single answer."],"op_4_minus":["Four for You, Glen Coco!","Use 4 or more - signs in a single answer."],"op_3_mul":["Spider-Men Pointing","Use 3 or more * signs in a single answer, on 3 puzzles."],"op_2_div":["Cowabunga! Pizza Time","Use 2 or more / signs in a single answer."],"op_two_facts":["LOUD NOISES!","Solve a puzzle using two separate factorials (e.g. 3! + 4!)."],"op_triple_fact":["Oh Baby a Triple!","Solve a puzzle using a triple factorial (!!!)."],"op_pow_and_fact":["The Catalina Wine Mixer","Use both ^ and ! in the same answer."],"op_gift_wrapped":["What's in the Box?!","Put parentheses around your whole answer, like (2+3*4)."],"op_chaos_agent":["Some Men Just Want to Watch the World Burn","Use +, -, *, /, and ^ all in the same answer."],"op_self_divided":["You Were the Chosen One!","Divide a die by the same number, like 4/4."],"op_identity_crisis":["Who Do You Think You Are? I Am!","Raise 1 to a power."],"op_power_of_one":["Let It Be","Raise a number to the power of 1."],"op_zero_power":["Zero to Hero","Raise a number to the power of (a-a), which is zero."],"op_ouroboros":["Be Kind, Rewind","Multiply and divide by the same number in one answer."],"op_sqrt_hack":["I Am (G)Root","Raise a number to the power of (1/2) to take a square root."],"op_neg_exp":["Upside Down and Power-less","Use a negative exponent, like 2^(1-2)."],"op_stairway_1":["There Can Be Only One","Submit an answer that equals 1 using 4 or more operators."],"op_minimalist":["31 Flavors","Use the dice 3, 1 next to each other, in that order."],"op_overcomplicated":["Modern Problems Require Modern Solutions","Solve a target under 10 using 5 or more operators and parentheses marks."],"op_hydrogen_bomb":["Hydrogen Bomb vs Coughing Baby","Solve a target under 20 while using ! or ^."],"op_descending":["It's Going Down, I'm Yelling Timber","Each die must be smaller than the one before it, left to right."],"op_boxcars":["They're the Same Picture","Use two 6s."],"op_yahtzee":["YAHTZEE!","Use the same die value 4 or more times."],"op_twin_brackets":["Shawn Spenstar & Gus T.T. Showbiz","Use two separate groups in parentheses, like (a+b)*(c+d)."],"op_md_balance":["Wax On, Wax Off","Use * and / the same number of times, at least twice each."],"op_no_mul_big":["No Soup for You!","Solve 3 targets over 50 without using *, ^, or !."],"op_no_plus_big":["Debbie Downer","Solve 3 targets over 50 without using +."],"op_no_minus_big":["I'll Never Let Go, Jack","Solve 3 targets over 50 without using -."],"op_pow_carry":["By the Power of Grayskull!","Solve a target over 100 using ^ without * or !."],"op_cube_it":["Ice Cube Says Cubed","Include ^3 in an answer."],"op_fourth_dim":["To the Fourth Power Awakens","Include ^4 in an answer."],"op_one_sided":["Smitty Werbenjagermanjensen Was #1","Start and end your answer with the die 1."],"op_mirror_ends":["Mirror, Mirror on the Wall","Start and end your answer with the same die."],"op_big_boom":["Great Odin's Raven!","Use 5! or 6! in an answer."],"op_baby_fact":["Boo!","Use 2! or 3! in an answer."],"op_useless_fact":["I'm Doing My Part!","Use 1! in an answer, on 10 puzzles."],"op_end_div":["Hot n Cold","Arrange your dice so they go up, down, up, down (or down, up, down, up), on 3 puzzles."],"op_alt_ops":["Never Gonna Repeat You Up","Use 4 or more operators, never the same one twice in a row."],"op_plus_then_minus":["I Want to Get Off Mr. Bones's Wild Ride","Use +, -, +, - in that order."],"op_div_by_1":["Cool Story, Bro","Include /1 in an answer."],"op_mul_by_1":["Just the Way You Are","Include *1 in an answer."],"op_paren_party":["Inception: A Dream Within a Dream","Submit an expression with 3-deep nested parentheses (((...)))."],"op_pow_tower_any":["Math Jenga","Submit a chained power tower (like 2^2^2) in any expression."],"op_fact_fan_any":["SNAAAKE!","Apply a factorial to a parenthesized group like (2+2)! in any expression."],"op_five_dim":["MURPH!!!","Include ^5 in an answer, on 10 puzzles."],"op_four_fact":["24K Magic","Include 4! in an answer, on 10 puzzles."],"op_end_minus1":["Cheaper by the Dozen","Solve 5 targets that divide evenly by 12."],"op_end_mul2":["American Pie","Use the dice 3, 1, 4 in that order."],"op_end_div2":["Hip to Be Square","Solve 5 targets that are perfect squares, 16 or higher."],"op_no_1s":["You Can't Sit With Us","Solve without using the die 1."],"op_prime_digits":["The Usual (Prime) Suspects","Solve a puzzle using only prime dice (2, 3, 5, 7)."],"op_high_rollers":["Vegas, Baby, Vegas!","Use only dice 4 or higher."],"op_consecutive_run":["One, Two, Five!","Use 4 different dice in a counting run, like 2, 3, 4, 5."],"op_sum_digits_20":["Do You Even Lift, Bro?","Use dice that add up to 25 or more."],"op_sum_digits_10":["Honey, I Shrunk the Dice","Use dice that add up to 10 or less."],"op_three_mul_div":["Math! Science! History!","Use at least 3 total * and / operators in an answer."],"op_exact_target_prime":["Prime Time, Optimus","Solve a puzzle whose target is a prime number over 50."],"op_exact_target_square":["Magic Johnson","Use the dice 3, 2 next to each other, in that order."],"goofy_neg_submit":["Under the Sea","Submit an answer below 0."],"goofy_huge_neg":["Sunken Place","Submit an answer below -100."],"double_it_next":["Double It and Give It to the Next Person","Submit an answer that is exactly double the target."],"blunder_clear_10":["Glass Case of Emotion","Hit Clear 10 times in a single session."],"blunder_clear_50":["Stop Trying to Make Fetch Happen","Hit Clear 50 times in a single session."],"blunder_q9_miss_3":["I'm Not Dead Yet!","Miss a puzzle 8 times, then solve it on your 9th try."],"blunder_golf_bogey_first":["Everybody Stay Calm!","Bogey hole 1 of an 18-hole Golf round."],"blunder_button_masher":["Confused Math Lady","Submit an answer that isn’t a whole number."],"easy_3_streak":["Charlie Hustle","Use the dice 1, 4 next to each other, in that order."],"easy_galaxy_brain":["Galaxy Brain","Get it on your first try using ^, ! and parentheses."],"easy_hold_beer":["Hold My Beer","Use ^ and end your answer with !."],"easy_plus_1000_aura":["Toit!","Solve 50 puzzles in a row without a single wrong submission."],"easy_um_actually":["Um, Actually","Get it on your first try with *1 or /1 in your answer."],"easy_main_char":["Main Character Syndrome","Solve 3 Daily puzzles in a row on the first attempt."],"easy_goat":["Unbreakable","Solve 100 puzzles in a row with zero wrong submissions."],"easy_too_spicy":["Rock Bottom","Solve 3 targets of -100 or lower."],"easy_one_punch":["True Story","Solve 20 puzzles on the first try (total)."],"easy_first_try_10_row":["You Know That's Right","Solve 10 puzzles in a row on the very first attempt."],"easy_no_backspace_25":["Unagi","Solve 25 puzzles on your first try without using Clear or Backspace."],"easy_quick_thinker":["Boom, Roasted","Submit an answer at least 10 times the target."],"easy_all_ops_first":["Welcome to the Upside Down","Solve a target below 0 on your first try."],"easy_big_target_no_edit":["Negative, Ghost Rider","Solve a target below 0 without using Clear or Backspace."],"easy_daily_bread":["Let's Get This Bread","Get the Countdown clock up to 1:30 or more."],"easy_rev_first":["Bruton Gaster","Solve a !x0uQ (Reverse) puzzle on the first try."],"easy_rev_10":["Uno Reverse Card","Solve 10 !x0uQ (Reverse) puzzles total."],"easy_elite_10":["X-Men: Days of Future Past","Solve 10 Daily Mutator puzzles total."],"golf_bogey_bob":["Well, At Least You're Consistent","Finish an 18-hole Golf course with ALL bogeys (+1 on every hole)."],"golf_all_albatross":["Goose, I Am the Albatross","Finish an 18-hole Golf course with ALL albatrosses (-3 on every hole)."],"golf_all_eagle":["Fly, Eagles, Fly","Finish an 18-hole Golf course with ALL eagles (-2 on every hole)."],"golf_all_birdie":["Bird Box","Finish an 18-hole Golf course with every hole a birdie or better."],"golf_round_minus_50":["Okay, Now You're Cheating","Score -50 or better in a single 18-hole Golf round."],"golf_round_minus_30":["Gold Jacket, Green Jacket, Who Gives a Hoot","Score -30 or better in a single 18-hole Golf round."],"golf_round_minus_20":["Are You Too Good for Your Home?!","Score -20 or better in a single 18-hole Golf round."],"golf_round_minus_10":["It's All in the Hips","Score -10 or better in a single 18-hole Golf round."],"golf_round_plus_18":["Forever Unclean!","Finish an 18-hole Golf round at +18 or worse."],"golf_front_nine":["They Had Us in the First Half","Finish the front 9 under par, then finish the back 9 over par."],"golf_cardio_only":["Average Joe's","Finish an 18-hole Golf round with zero Birdies, Eagles, or Albatrosses."],"golf_all_vibes":["The Full Monty","Score an albatross, eagle, birdie, par and bogey all in one round."],"golf_bunker":["I Don't Like Sand","Score 5 Bogeys in a row during a single Golf round."],"golf_jekyll_hyde":["Sometimes You Eat the Bear","Score an albatross and a bogey on two holes in a row."],"golf_bounce_back":["Parkour!","Score an Eagle (-2) immediately after a Bogey (+1)."],"golf_club_lake":["Boy, That Escalated Quickly","Bogey Holes 16, 17, and 18 in the same round."],"golf_eight_ball":["Outlook Not So Good","Finish an 18-hole Golf round at exactly +8."],"golf_double_bogey_energy":["Rainbow Road","Finish an 18-hole round with 10+ Bogeys."],"golf_fore":["Hello, Goodbye","Score a Bogey on Hole 1 and a Bogey on Hole 18 in the same round."],"golf_daily_albatross":["Rime of the Ancient Mariner","Score an Albatross (-3 or better) on a Daily Golf puzzle."],"golf_daily_eagle":["Lucky!","Score an Eagle (-2) on a Daily Golf puzzle."],"golf_daily_5":["Tap, Tap, Taparoo","Complete 5 Daily Golf puzzles."],"golf_back9_clean":["Closing Time","Play holes 10–18 with no bogeys."],"golf_front9_clean":["Here Comes the Sun","Play holes 1–9 with no bogeys."],"clk_1111":["When You Wish Upon a Star","Solve a puzzle at 11:11 (AM or PM)."],"clk_420":["1-2-3-4! I Declare a Math War!","Solve a puzzle at 12:34 (AM or PM)."],"clk_3am":["Oh Boy, 3 AM!","Solve a puzzle during the 3:00 AM hour."],"clk_night_owl":["Nothing Good Happens After 2 AM","Solve a puzzle between 2:00 AM and 4:59 AM."],"clk_cinderella":["Bibbidi-Bobbidi-Boo","Solve a puzzle between 11:55 PM and 12:05 AM."],"clk_lunch_bandit":["Who Ate Ross's Moist Maker?","Solve a Daily puzzle between 12:00 PM and 12:59 PM."],"clk_tgif":["Working for the Weekend","Solve a puzzle on a Friday evening after 5:00 PM."],"clk_fri13":["Not Today, Satan","Solve a puzzle on the 13th of any month."],"clk_buzzer_daily":["Dame Time","Solve a Countdown puzzle with 1 second or less left."],"clk_touch_grass":["Welcome Back, Kotter","Come back after 3 or more days away and solve a puzzle."],"clk_chronically_online":["Touch Some Grass","Solve 100 puzzles in a single calendar day."],"clk_midnight_snack":["Never Feed Them After Midnight","Solve 5 puzzles after 11:00 PM in one night."],"clk_halloween":["Spooky Scary Skeletons","Solve a puzzle on October 31, or one with a target of 31."],"clk_christmas":["SANTA! I Know Him!","Solve a puzzle on December 25 or a Sunday morning, or use the dice 2, 5 side by side."],"clk_pi_day_date":["Life of Pi","Solve a puzzle on March 14, or at 3:14."],"timed_pb":["New High Score? What Does That Mean?","Beat your previous best time in a Timed Sprint."],"timed_clean":["Flawless Victory","Finish a Timed Sprint with zero wrong submissions."],"timed_sub60":["I Am Speed","Finish a 5-puzzle Timed Sprint in under 60 seconds."],"timed_photo_finish":["Vin Diesel: Winning's Winning","Finish a Timed Sprint within 2 seconds of your previous best time."],"mode_w100_50":["I Just Felt Like Running","Solve 10 puzzles in Qu0x! 100 (Weekly) during a single session."],"mode_w100_100":["I Can Do This All Day","Solve 25 puzzles in Qu0x! 100 (Weekly) during a single session."],"mode_all_dailies_day":["Denny's Grand Slam","Solve Regular Daily, !x0uQ, Mutator, and Daily Golf on the same day."],"ui_comic_hero":["I'm Just Drawn That Way","Switch to the Comic theme and solve a puzzle."],"ui_fantasy_quest":["Roll for Initiative","Switch to the Fantasy theme and solve a puzzle."],"meta_50_secret":["Her Hair Is So Big, It's Full of Secrets","Unlock 50 secret achievements."],"meta_150_secret":["But Hey, That's Just a Theory!","Unlock 150 secret achievements."],"meta_200_secret":["Much Wow. Very Achieve.","Unlock 200 secret achievements."],"meta_512_all":["World's Best Boss","Unlock 500 total achievements."],"golf_par_course_meadows":["Follow the Yellow Brick Road","Finish 18 holes on Emerald Meadows at or under par."],"golf_par_course_casino":["Danny Ocean's Heist","Finish 18 holes on Royal Casino at or under par."],"golf_par_course_links":["How Far I'll Go","Finish 18 holes on Pebble Links at or under par."],"golf_par_course_highlands":["You Can Take Our Lives...","Finish 18 holes on Highland Heather at or under par."],"golf_par_course_canyon":["Ka-Chow! Radiator Springs","Finish 18 holes on Red Rock Canyon at or under par."],"golf_par_course_volcano":["The Floor Is Lava","Finish 18 holes on Caldera Crest at or under par."],"golf_par_course_skyline":["Friendly Neighborhood Golfer","Finish 18 holes on Metro Skyline at or under par."],"golf_par_course_atoll":["WIIILSOOON!","Finish 18 holes on Four-Die Atoll at or under par."],"golf_par_course_oasis":["A Whole New World","Finish 18 holes on Mirage Oasis at or under par."],"golf_par_course_glacier":["The Cold Never Bothered Me Anyway","Finish 18 holes on Frostbite Ridge at or under par."],"golf_par_course_zen":["Skadoosh!","Finish 18 holes on Bamboo Gardens at or under par."],"golf_par_course_graveyard":["Remember Me","Finish 18 holes on Reaper’s Graveyard at or under par."],"golf_par_course_savanna":["Hakuna Matata","Finish 18 holes on Serengeti Plains at or under par."],"golf_par_course_fjord":["Magnets, How Do They Work?","Finish 18 holes on Magnetic Poles at or under par."],"golf_par_course_dunes":["Lisan al-Gaib","Finish 18 holes on Sahara Dunes at or under par."],"golf_par_course_tundra":["Some People Are Worth Melting For","Finish 18 holes on Permafrost Peak at or under par."],"golf_par_course_cosmos":["Space Jam Session","Finish 18 holes on Astral Observatory at or under par."],"golf_par_course_bayou":["Get Out of My Swamp!","Finish 18 holes on Cypress Bayou at or under par."],"golf_par_course_harbor":["I'm the Captain Now","Finish 18 holes on Ironclad Harbor at or under par."],"golf_par_course_nebula":["Eee-va!","Finish 18 holes on Nebula Observatory at or under par."],"golf_par_course_citadel":["None Shall Pass","Finish 18 holes on Obsidian Citadel at or under par."],"golf_par_course_redwood":["Welcome to Endor","Finish 18 holes on Sequoia Grove at or under par."],"golf_par_course_alchemist":["Pull the Lever, Kronk!","Finish 18 holes on Alchemist Lab at or under par."],"golf_par_course_skeleton":["Why Is the Rum Gone?","Finish 18 holes on Skeleton Cove at or under par."],"golf_par_course_championship":["The Ocho World Champion","Finish 18 holes on Qu0x! National Championship at or under par."],"golf_underpar_10":["The Legend of Bagger Vance","Finish 10 different Golf courses at or under par."],"golf_underpar_15":["I've Played Worse Places","Finish 15 different Golf courses at or under par."],"golf_underpar_25":["I Am Inevitable","Finish 25 different Golf courses at or under par."],"ww_donna":["Donna!!!!","Use 4 factorials in a row (!!!!)."],"ww_whats_next":["What's Next?","Solve a puzzle within 8 seconds of finishing the previous puzzle."],"ww_let_bartlet":["Let Bartlet Be Bartlet","Get it on your first try with 5 or more operators and parentheses marks, without Clear or Backspace."],"ww_big_block_cheese":["Big Block of Cheese Day","Solve with 2 or more + signs on a Wednesday, or play on January 26."],"ww_the_jackal":["The Jackal","Solve a Daily or !x0uQ puzzle on the first try in under 15 seconds."],"ww_toby_ball":["Toby's Rubber Ball","Use Clear or Backspace 5 or more times and still get it on your first try."],"ww_18th_potomac":["18th and Potomac","Solve a target of 18 using both - and /."],"ww_two_gunmen":["Go Big or Go Home","Solve 3 targets of 100 or higher using two exponents or two separate factorials."],"ww_galileo_v":["Five-Head","Solve 3 targets over 100 divisible by 5, using a 5."],"ww_20_hours":["I Gotta Feeling","Solve a puzzle between 8 PM and 9 PM, or solve 20 in Timed or Countdown."],"monk_heres_what_happened":["Here's What Happened","Solve Weekly 100 targets 1 through 10 in exact ascending order."],"monk_gift_and_curse":["Wipe! Wipe! Wipe!","Solve Weekly 100 targets 1 through 25 in exact ascending order."],"monk_wipe_wipe_wipe":["It's a Gift... and a Curse","Solve all 100 Weekly 100 targets in exact order from 1 to 100."],"monk_ten_obsessed":["You'll Thank Me Later","Submit an answer that is 100 or higher and ends in 0."],"monk_clear_once":["Men in Black Neuralyzer","Hit Clear at least once, then solve with no wrong answers."],"inc_no_capes":["No Capes!","Solve a target over 40 without parentheses, ^ or !."],"inc_syndrome":["When Everyone's Super...","Record 5 or more Eagles/Albatrosses in a single 18-hole Golf round."],"inc_jack_jack":["Seven Nation Army","Solve 3 targets that are multiples of 7 and at least 70 away from 0."],"pix_coco_guitar":["Lose Yourself (in 6 Seconds)","Solve a puzzle in under 6 seconds using 2+ different operators."],"pix_coco_marigold":["Un Poco Loco","Use +, *, and ! together in a single answer."],"pix_rat_anyone":["Anyone Can Cook","Use 5 different die values."],"pix_rat_ego":["Nailed It!","Score a Birdie or better on a Daily Golf puzzle on attempt 1."],"dis_mulan_down_to_business":["Let's Get Down to Business","Solve a Timed or Countdown puzzle in under 7 seconds."],"dis_aladdin_street_rat":["Riffraff! Street Rat!","Solve a target of 30 or less using only - and /."],"dis_lk_scar":["Be Prepared","Wait at least 1 minute, then get it on your first try without Clear or Backspace."],"dis_moana_welcome":["You're Welcome!","Solve a target from 50 to 99 without using Clear or Backspace."],"dis_moana_shiny":["Chasing Maris '61","Use the dice 6, 1 next to each other, in that order."],"pix_mi_2319":["We Have a 23-19!","Solve a target of 23 or 19."],"pix_nemo_swimming":["Joe DiMaggio's Streak","Use the dice 5, 6 next to each other, in that order."],"pix_nemo_mine":["Mine! Mine! Mine!","Use the digit 3 at least twice in a single answer."],"pix_up_squirrel":["SQUIRREL!","Take 60 seconds or longer to solve a single puzzle."],"pix_up_adventure":["Adventure Is Out There!","Solve a Campaign puzzle using ^ or !."],"bway_ham_shot":["I Am Not Throwing Away My Shot","Solve 6 puzzles in a row on the very first attempt."],"bway_ham_wait":["The Room Where It Happens","Spend 20 to 45 seconds, then get it on your first try, on 3 puzzles."],"bway_ham_nonstop":["Okay, Just One More","Solve 15 puzzles in a single session."],"bway_wicked_gravity":["Defying Gravity","Solve a target over 200 using ^ and no /."],"bway_wicked_popular":["This Is a No-Subtraction Household","Solve a target under 50 using only + and *."],"bway_wicked_good":["I Walk the Line","Every pair of neighboring dice must differ by 1 or less."],"bway_lesmis_24601":["24601","Submit an answer of 246, or one of 24,601 or higher."],"bway_lesmis_oneday":["One Day More","Solve a puzzle between 11:00 PM and 11:59 PM."],"bway_phantom_music":["The Music of the Night","Solve a puzzle between 9:00 PM and 10:59 PM."],"bway_chi_razzle":["Razzle Dazzle","Use 4+ total * and ^ operators in a single answer."],"bway_lsoh_feed":["Feed Me, Seymour!","Solve 3 puzzles in a row, each with a bigger target than the last."],"bway_news_seize":["Why Are You Awake?","Solve a Daily puzzle before 9:00 AM local time."],"bway_hades_waydown":["Way Down Hadestown","Submit an expression evaluating to -50 or lower."],"bway_sor_stick":["Stick It to the Man","Solve a puzzle using ! without using + or -."],"mov_sky_hero":["Sidekick? No, HERO!","Solve a target over 100 with dice that add up to 12 or less."],"mov_anch_60":["60% of the Time, It Works Every Time","Solve 3 targets that divide evenly by 60."],"mov_anch_ron":["I'm Kind of a Big Deal","Solve a target of 200 or higher with no wrong answers and no Clear or Backspace."],"mov_anch_classy":["Stay Classy","Finish an 18-hole Golf round with at least 6 Birdies."],"mov_db_bold":["That's a Bold Strategy, Cotton","Use both ! and / in the same answer on attempt 1."],"mov_db_globo":["Double, Double Toil and Trouble","Multiply two parenthesized groups with the same value, like (2+3)*(4+1)."],"snl_dsp_questions":["60 Minutes","Solve between 58 and 62 seconds after the puzzle loads."],"mov_sb_boats":["Boats 'N Hoes","Solve a Sandbox or Weekly 100 target of 69, 88, or 90+."],"mov_sb_prestige":["Prestige Worldwide","Solve a puzzle in 6 different game modes total."],"mov_zoo_ants":["A Center for Ants?!","Solve a puzzle with a target of 5 or less."],"mov_zoo_bluesteel":["Do You Believe in Miracles?!","Use the dice 3, 4 next to each other, in that order."],"tv_b99_title":["Title of Your Sex Tape","Solve a target of 69, or use ! or ^ and solve within 4 seconds."],"tv_comm_troy_abed":["Troy and Abed in the Morning!","Solve a puzzle between 8:00 AM and 9:59 AM."],"tv_comm_paintball":["Modern Warfare","Solve a puzzle in both Sprint and Countdown in one visit."],"tv_tl_barbecue":["Lucky Number Slevin","Solve a target ending in 7 on your very first attempt."],"tv_tl_futbol":["Positive Mental Attitude","Solve 3 puzzles in a row using both + and *."],"tv_sc_fold_cheese":["Just Fold It In!","Put both + and - inside the same parentheses."],"tv_sc_best_wishes":["It's Five O'Clock Somewhere","Solve a puzzle during the 5:00 PM–6:59 PM hour."],"tv_sc_bebeh":["The Bébé","Solve a target of 3 or less."],"tv_pr_calc_zone":["Calzone Zone","Solve using at least 2 divisions (/) and 1 addition (+)."],"tv_pr_get_on_feet":["Get On Your Feet!","Score a Birdie or better immediately after scoring a Par or worse in Golf."],"math_two_pows_no_mul":["Don't Get Them Wet!","Use 2+ ^ operators and zero * in an answer, on 3 puzzles."],"math_pow_of_fact":["I See Sixth People","Make a 6 your final die."],"math_fact_of_pow":["Racecar!","Solve a 2- or 3-digit target that reads the same backwards."],"math_all_three_big":["You're Gonna Need a Bigger Boat","Use * and ^ on a target beyond 120 or below -120, on 3 puzzles."],"math_len_5_less":["Heads Shall Roll","Solve 3 puzzles in a row with your highest die first in each answer."],"math_ends_fact":["His Airness","Use the dice 2, 3 next to each other, in that order."],"math_starts_paren":["I'm a Cool Mom","Start your answer with a parenthesis and end it with a die."],"math_ends_pow3":["Say My Name","Sign in with a player name."],"math_ends_plus3":["Milk Was a Bad Choice","Finish a Golf hole 5 or more over par."],"math_ends_minus2":["Full House","Use three of one die value and two of another."],"math_ends_mul3":["Started from the Bottom, Now We're Here","Your first die must be 1 and your last die 6."],"math_target_cube":["Noah's Ark","Use two separate pairs of matching dice, each pair side by side."],"math_target_pow2":["The Odd Couple","Alternate odd and even dice the whole way across."],"math_target_fib":["The Da Vinci Code","Solve a target of 13, 21, 34, 55, 89, 144 or 233."],"math_target_mult11":["The Parent Trap","Solve a 2-digit target with matching digits (22, 33 and so on)."],"math_target_over_300":["This. Is. MATH!","Solve a target of 300 or higher."],"math_no_2s":["Come On Down!","Solve a target equal to the sum of your dice."],"math_three_5s":["Mambo No. 5","Use three or more 5s in an answer."],"math_three_4s":["Fantastic Four","Use three or more 4s in an answer."],"math_three_3s":["Three Little Birds","Use three or more 3s in an answer."],"math_three_2s":["Two and a Half Men","Use three or more 2s in an answer."],"math_div_chain":["The Parting of the Red Sea","Use / twice, with no + or -."],"math_q9_all_high":["Top Gun","In Qu0x9, use two dice that are 7, 8 or 9."],"math_q9_use_9":["Nine Inch Nails","In Qu0x9, solve a target over 100 using a 9."],"math_implicit_mul":["Do You Feel Lucky, Punk?","Use two 4s side by side, on 3 puzzles."],"num_49":["San Francisco 49ers","In Qu0x9, use the dice 4, 9 next to each other, in that order."],"camp_clear_5":["Take Five","Clear 5 Campaign levels."],"camp_clear_15":["Just Keep Swimming","Clear 15 Campaign levels."],"camp_clear_75":["Are We There Yet?","Clear 75 Campaign levels."],"camp_clear_250":["The Oregon Trail","Clear 250 Campaign levels."],"qu0x9_clear_5":["A Little Bit of Nine in My Life","Clear 5 Qu0x9 levels."],"qu0x9_clear_15":["Nein! Nein! Nein!","Clear 15 Qu0x9 levels."],"qu0x9_clear_75":["Seventy-Five Shades of Nine","Clear 75 Qu0x9 levels."],"daily_solve_3":["Three's Company","Solve 3 daily puzzles, counting all 4 daily games."],"daily_solve_15":["You Are 16 Going on 17","Solve with dice that add up to 16, then solve your very next puzzle with dice that add up to 17."],"daily_solve_30":["30 Days of Night","Solve 30 daily puzzles, counting all 4 daily games."],"daily_solve_500":["(500) Days of Summer","Solve 500 daily puzzles, counting all 4 daily games."],"weekly100_prog_1":["That Still Only Counts as One!","Reach 1/100 in Qu0x! 100 (Weekly)."],"weekly100_prog_5":["Five Nights at Qu0x!'s","Reach 5/100 in Qu0x! 100 (Weekly)."],"weekly100_prog_33":["Pippen's 33","Reach 33/100 in Qu0x! 100 (Weekly)."],"weekly100_full_1":["Like No One Ever Was","Complete 100/100 in a full Weekly 100 board."],"timed_solve_1":["Tick Tock Goes the Croc","Solve your very first puzzle in Timed mode."],"timed_solve_10":["Ten Points to Gryffindor!","Solve 10 puzzles in Timed mode."],"timed_solve_35":["There's a Snake in My Boot!","Solve 35 puzzles in Timed mode."],"timed_solve_250":["I've Come to Bargain (for Time)","Solve 250 puzzles in Timed mode."],"countdown_5":["Failure Is Not an Option","Drop below 5 seconds in Countdown, then climb back above 60."],"countdown_10":["Ten Things I Hate About You","Solve 10 puzzles in a single Countdown run."],"countdown_15":["This Message Will Self-Destruct","Press Clear with under 5 seconds left in Countdown, then still solve it."],"golf_course_2":["Round Two... Fight!","Complete 2 full 18-hole Golf rounds."],"golf_course_20":["Noonan!","Complete 20 full 18-hole Golf rounds."],"math_solve_5":["High Five! Very Nice!","Solve 5 total puzzles across all modes."],"math_solve_15":["Friends Don't Lie About Math","Solve 15 total puzzles across all modes."],"math_solve_250":["Mathletes, Assemble","Solve 250 total puzzles across all modes."],"meta_600_all":["We're Not Worthy!","Unlock 600 total achievements."],"meta_700_all":["We Are the Champions","Unlock 700 total achievements."],"mov_vb_give_it_ten":["No Whammies!","Press Random in Sandbox 10 times without solving."],"mov_vb_oop_de_oop":["Divide and Conquer","Solve a puzzle using both / and ^ in the same answer."],"mov_vb_just_football":["Omaha! Omaha!","Solve a target of 7, 14, 21 or 28 using only + and *."],"mov_mg_get_in_loser":["Get in loser, we're going shopping.","Solve 4 puzzles in one visit, in at least 2 game modes."],"mov_mg_october_3rd":["It's October 3rd.","Solve a puzzle on October 3, or one with a target of 103."],"mov_mg_cool_mom":["Cool as a Cucumber","Solve an Elite or Daily puzzle without using Clear or Backspace."],"mov_mg_already_raining":["There's a 30% chance that it's already raining.","Solve a positive target divisible by 30."],"mov_stm_chew_secret":["Chew like you have a secret.","Unlock 75 total secret achievements."],"mov_stm_first_string":["You're first string, Hastings!","Solve without using the dice 1 or 2."],"mov_stm_illyria":["Welcome to Illyria!","Solve a puzzle in !x0uQ (Reverse) mode with no Clear or Backspace."],"mov_bttf_heavy":["This is heavy.","Solve a target of 200 or higher using dice that add up to 22 or more."],"mov_bttf_tree":["Make like a tree and get outta here.","Leave a Countdown run before the clock runs out."],"mov_bttf_density":["Revolution 9","Solve a multiple of 9 that is 90 or higher."],"mov_bttf_clock_tower":["Save the clock tower!","Solve in Countdown with under 10 seconds left, or at 4 minutes past any hour."],"mov_sky_ron_wilson":["I'm Ron Wilson, bus driver!","Solve a target of 88 or higher within 15 seconds."],"mov_sky_i_glow":["I Can't Drive 55","Use two 5s side by side, on 10 puzzles."],"mov_sky_i_melt":["I melt!","Let the Countdown hit zero without solving anything."],"mov_sky_welcome":["Welcome to Sky High!","Solve a target of 100 or higher in Campaign mode."],"mov_mulan_stone_dragon":["I am the great stone dragon!","Solve a target over 150 using 4! or 5!."],"mov_mulan_not_lizard":["Easy Money Sniper","Use the dice 3, 5 side by side in that order, on 3 puzzles."],"mov_mulan_mountain":["I'll Make a Man Out of You","Complete an 18-hole Golf round with no hole worse than Bogey (+1)."],"meta_750_all":["Avengers: Endgame","Unlock every other achievement in the game!"],"n_are_we_there_yet_donkey_v2":["That'll Do, Donkey","Solve a puzzle where you spend at least 50 seconds on it and you use your dice from largest to smallest, left to right."],"n_i_am_speed_95":["Rust-eze 95","Solve a target of 95."],"n_february_29th_leap_day":["Leap Day William","Solve a target of 29."],"n_the_44th_president":["Yes We Can","Solve a target of 44."],"n_5_4_3_2_1_blast_off":["Ground Control to Major Tom","Solve a puzzle where you use the dice 5, 4, 3, 2, 1 side by side in that order."],"n_the_golden_ratio_1_618":["Donald in Mathmagic Land","Solve a puzzle in Qu0x9 where you use the dice 1, 6, 1, 8 side by side in that order."],"n_euler_s_number_e_2_718":["Mathematical!","Solve a puzzle in Qu0x9 where you use the dice 2, 7, 1, 8 side by side in that order."],"n_212_degrees_boiling_point":["Empire State of Mind","Solve a puzzle where you use the dice 2, 1, 2 side by side in that order."],"n_a_gross_of_eggs":["Eww, David","Solve a target of 144."],"n_dial_112_for_emergency":["Peaches & Cream","Solve a target of 112."],"n_dirty_thirty":["Thirty Seconds to Mars","Solve a target of 30."],"n_12_25_all_is_bright":["All I Want for Christmas Is You","Solve a puzzle where you use the dice 1, 2, 2, 5 side by side in that order."],"n_2_14_be_mine":["I Choo-Choo-Choose You","Solve a puzzle where you use the dice 2, 1, 4 side by side in that order."],"n_room_237":["Here's Johnny!","Solve a puzzle in Qu0x9 where you use the dice 2, 3, 7 side by side in that order."],"n_eat_my_shorts_w":["Few Word Do Trick","Solve a puzzle where your answer is 9 characters or shorter."],"n_101_dalmatians":["101 Dalmatians","Solve a target of 101."],"mode_vat_steve":["Where Would We Even Find a Vat...STEVE","Tap the toxic waste barrel in the Mutator."],"new_smelly_cat":["Smelly Cat","Solve a Daily Mutator puzzle."],"n_if_i_had_my_time_again":["Let's Do the Time Warp Again","Leave the game open past midnight, then solve the new day's Daily."],"n_i_am_iron_man_w":["I Love You 3000","Submit an answer that equals exactly 3,000."],"n_two_cathedrals_2":["Two Cathedrals","Clear a Campaign level and a Qu0x9 level back to back."],"n_p_sherman_42_wallaby_way_2_w":["P. Sherman, 42 Wallaby Way","Share a Sandbox board link."],"n_inconceivable":["Inconceivable!","Submit an answer over 1,000,000."],"n_no_vacancy":["One More Die Couldn't Hurt","Solve a puzzle with 6 dice."],"n_avengers_assemble":["Avengers, Assemble!","Try every theme in the theme menu."],"n_biscuits_with_the_boss":["Biscuits with the Boss","Solve a Daily puzzle on a Monday morning."],"n_it_s_like_i_have_espn_or_something_w":["It's Like I Have ESPN or Something","Solve a target that matches today’s date, like 22 on the 22nd."],"n_in_the_morning_i_m_making_waffles_2":["In the Morning, I'm Making Waffles!","Solve a puzzle on a Saturday morning."],"n_surprise_me_w":["Surprise Me!","Press Random in Sandbox, then solve a board."],"n_everything_the_light_touches_w":["Everything the Light Touches","Open the Campaign world map."],"n_psychic_vision":["I'm Getting a Vision!","Solve a puzzle in Campaign where you get it on your first try and you don't use Clear or Backspace."],"n_fist_bump":["Don't Leave Me Hanging","Solve a puzzle where you use at least two 5s and you get it on your first try."],"n_crushed_it":["Boom Shakalaka!","Solve a target of 100 or higher where you finish within 10 seconds."],"n_the_shot_w":["Kobe!","Solve a target of 20 or higher where you finish within 3 seconds and you get it on your first try."],"n_tuesday_the_17th":["17 Again","Solve a puzzle in Qu0x9 where you use the dice 1, 7 side by side in that order."],"new_the_question":["Final Answer?","Tap the ? answer box."],"n_seven_samurai":["The Magnificent Seven","Solve a target of 7."],"new_anybody_there":["Hello, Is It Me You're Looking For?","Tap an empty part of the screen 10 times in a row."],"ui_mute_enjoyer":["A Quiet Place","Toggle Sound Effects off or on."],"n_did_we_just_become_best_friends":["Did We Just Become Best Friends?","Open a Sandbox link a friend shared and solve it."],"n_time_machine_delorean":["A Time Machine... Out of a DeLorean?","Go back and solve a previous day's puzzle in any daily game."],"n_the_flying_v_w":["The Flying V","Arrange your dice to go down and then back up, like 6, 4, 1, 3, 5."],"n_lunch_has_been_canceled_due_to_lack_of_hustle_v2":["Lunch Has Been Canceled Due to Lack of Hustle","Finish a Timed Sprint 20 or more seconds slower than your best."],"n_i_immediately_regret_this_decision":["I Immediately Regret This Decision!","Switch themes, then switch straight back within 5 seconds."],"n_a_single_grain_of_rice_can_tip_the_scale":["A single grain of rice can tip the scale.","Submit a wrong answer that misses the target by less than 1."],"n_i_want_it_that_way":["I Want It That Way","Solve using your dice in the exact order they were dealt."],"n_platform_9_3_4_departs":["Platform 9 3/4 Departs","Solve a puzzle where one step of your answer makes a fraction."],"n_tk_421_why_aren_t_you_at_your_post":["Are You Still Watching?","Leave a Timed Sprint untouched for 60 seconds."],"n_cell_block_2187":["Déjà Vu","Get the same target on two different puzzles in one visit."],"n_experiment_626":["I've Been Everywhere","Solve puzzles in 5 different game modes in one visit."],"n_paradise_falls":["Paradise Falls","Let Countdown hit zero with a finished answer you never submitted."],"n_austin_3_16":["We Have to Go Back!","Leave a puzzle for another game mode, come back to it, then solve it."],"n_post_hoc_ergo_propter_hoc":["Post Hoc, Ergo Propter Hoc","Use the same operator just before and just after a parentheses group, like 2+(3*1)+4."],"n_dodge_duck_dip_dive_and_dodge":["Dodge, Duck, Dip, Dive and Dodge","Miss too high and too low on one puzzle, then solve it."],"n_troy_and_abed_in_the_morning_nights":["Troy and Abed in the Morning! (Nights)","Solve a target from 0 to 10 between 8 PM and 10 PM."],"n_shave_and_a_haircut":["I Love Lamp","Put one die alone in its own parentheses, like (5)."],"n_mic_check_1_2_1_2":["BORTLES!","Submit a correct answer within 1 second of placing the last die."],"n_domino_2":["That Rug Really Tied the Room Together","Use a parentheses group that equals your previous puzzle's target."],"n_quack_quack_quack":["Vote for Pedro","Solve 3 targets that match one of your dice."],"n_fahrenheit_451":["Bears. Beets. Battlestar Galactica.","Open Stats, tap the achievement search box, and open the Rules within 10 seconds."],"n_28_3":["TL;DR","Scroll to the bottom of the achievements list."],"math_solve_224":["He's Moving Like a Tremendous Machine","Solve 224 total puzzles across all modes."],"n_fly_you_fools":["Without Going Over","Miss under the target twice in a row on one puzzle, then solve it."],"n_it_was_a_run_by_fruiting_w":["Oops!... I Did It Again","Use the same operators in the same order on two puzzles in a row."],"n_hello_there_w":["I've Made a Huge Mistake","Make your second miss land farther from the target than your first, then solve it."],"ww_game_on":["Supersize Me","Use your largest die as an exponent."],"n_i_m_ready_i_m_ready":["Twins, Basil! Twins!","Make two separate parentheses groups that equal the same number."],"n_i_have_just_met_you_and_i_love_you_w":["It's a Trap!","Submit a wrong answer that equals your previous puzzle's target."],"n_fifteen_taylor_s_version":["15 Minutes Could Save You 15%","Solve a target of 15."],"n_nobody_cares":["Play It Again, Sam","Solve daily puzzles from two different days back to back, like yesterday's and today's."],"n_rex_manning_day":["Rex Manning Day","Solve a puzzle on April 8, or solve a target of 48."],"ww_party_time":["Party Time! Excellent!","Solve a puzzle on December 31, or use the dice 1, 2, 3, 1 side by side."],"n_jeremy_bearimy_baby_2":["Jeremy Bearimy, Baby","Solve a puzzle on a Tuesday in July, or solve a target of 72."],"new_football_life":["Fútbol Is Life!","Use the dice 4, 4, 2 side by side, like a 4-4-2 formation."],"n_1428_elm_street":["I've Got a Lifetime of Knowledge","Raise a die to its own power, like 3^3."],"n_dude_looks_like_a_lady":["Dude Looks Like a Lady","Dress a zero up as a one by using 0!, like (3-3)!."],"new_blocked_by_james":["BLOCKED BY JAMES!","Tap an operator that is blocked on the current puzzle."]};
ALL_750_ACHIEVEMENTS.forEach(a => { if (ACH_TEXT[a.id]) [a.title, a.desc] = ACH_TEXT[a.id]; });
const ACH_EMOJI_FIXES = {"camp_clear_1":"🐲","camp_clear_10":"🎒","camp_clear_400":"💍","camp_clear_800":"🧶","qu0x9_clear_10":"👗","qu0x9_clear_200":"🚁","daily_streak_60":"🏃","daily_streak_100":"👑","weekly100_prog_10":"👽","weekly100_prog_50":"🛟","golf_course_3":"🥫","golf_albatross_1":"🥥","golf_albatross_5":"🧐","golf_eagle_5":"🏨","golf_birdie_5":"🦤","golf_birdie_25":"🐦","golf_par_5":"👱‍♂️","golf_par_25":"😇","golf_bogey_1":"🎳","golf_bogey_5":"👵","golf_bogey_25":"⏰","math_solve_25":"🍎","math_solve_50":"🤓","math_solve_100":"🥅","math_solve_300":"✈️","math_solve_750":"🧀","math_solve_1500":"🍔","math_solve_3000":"🧠","math_solve_5000":"⚾","timed_solve_400":"🏃‍♂️","timed_solve_1000":"⌨️","pop_office_bears_beets":"🔀","pop_office_atrm":"😮‍💨","pop_office_tlm":"🌃","pop_game_sus":"🔪","pop_game_gotta_go_fast":"🏎️","pop_game_what_a_save":"🧤","pop_game_lag_blame":"🐌","pop_game_critical_hit":"🔥","pop_game_dark_mode":"🌑","pop_lotr_simply":"🚶","pop_lotr_shall_not_pass":"⚗️","pop_simp_doh":"🐠","pop_simp_flanders":"👨‍🦱","pop_sein_festivus":"🤼","pop_comm_six_seasons":"⚖️","pop_lasso_believe":"🚲","pop_futurama_bite":"🧡","num_777":"⚾","num_21":"🤷","num_1984":"🧒","num_nat1":"👹","num_99":"🎶","num_1024":"🧨","num_2048":"🔃","num_365":"💅","num_47":"🕴️","op_4_plus":"🥓","op_pow_and_fact":"🍷","op_identity_crisis":"🤨","op_minimalist":"🍨","op_twin_brackets":"🍍","op_no_minus_big":"🚢","op_fourth_dim":"4️⃣","op_baby_fact":"👻","op_five_dim":"📚","double_it_next":"✌️","blunder_clear_10":"📢","blunder_q9_miss_3":"⚰️","easy_3_streak":"🧢","easy_plus_1000_aura":"😄","easy_rev_first":"🤵","new_curtain":"🎩","new_talkin_to_me":"🪞","new_no_math":"🚫","golf_captain_jack":"🏴‍☠️","golf_bogey_bob":"📏","golf_round_minus_50":"🕵️","golf_round_minus_10":"💃","golf_cardio_only":"🏋️","golf_jekyll_hyde":"🐻","golf_club_lake":"🔥","golf_daily_albatross":"🚢","golf_daily_eagle":"🍀","clk_night_owl":"🌌","clk_cinderella":"🪄","clk_buzzer_daily":"🏀","clk_touch_grass":"🛋️","clk_chronically_online":"🌱","timed_pb":"❓","timed_clean":"🥋","ui_comic_hero":"🐰","meta_200_secret":"🐕","golf_par_course_graveyard":"🎸","golf_underpar_15":"⛳","ww_the_jackal":"🕵️","ww_toby_ball":"⚾","ww_galileo_v":"🧠","ww_20_hours":"🥁","monk_ten_obsessed":"🤙","pix_rat_anyone":"👨‍🍳","dis_moana_welcome":"🛶","bway_wicked_popular":"⛔","bway_news_seize":"🥱","mov_anch_60":"🐆","mov_anch_ron":"📚","mov_sb_prestige":"⛵","tv_comm_paintball":"🎨","tv_pr_get_on_feet":"🕺","math_two_pows_no_mul":"💧","math_ends_pow3":"🗣️","math_implicit_mul":"🔫","weekly100_prog_33":"🏀","weekly100_full_1":"⚡","math_solve_15":"🧇","new_stitious":"🐈‍⬛","mov_bttf_tree":"🌲","new_butter_carb":"🧈","n_suck_it":"🤘","n_bend_and_snap":"💁‍♀️","n_no_vacancy":"🎲","n_legend_of_the_rent_w":"🏠","n_the_price_is_wrong_bob_w":"🎡","n_eat_my_shorts_w":"🗣️","n_surprise_me_w":"🎁","n_paradise_falls":"🏞️","n_do_or_do_not_there_is_no_try_w_v2":"🟢","n_the_great_bambino_w":"⚾","n_again":"🏒","n_holy_forking_shirtballs_2":"😇","n_i_am_a_faithful":"🗡️","n_master_of_my_domain":"🏰","n_giggity":"😏","n_called_shot_2":"👉","n_not_slytherin_not_slytherin":"🐍","n_could_you_make_me_a_woman":"👗","n_dude_looks_like_a_lady":"💇","n_if_i_had_my_time_again":"⏪","n_experiment_626":"🗺️","n_little_and_broken_but_still_good":"👽","n_a_single_grain_of_rice_can_tip_the_scale":"⚖️","n_tk_421_why_aren_t_you_at_your_post":"📺","n_because_seven_ate_nine":"😋","n_4_8_15_16_23_42":"🏝️","n_mr_plow_klondike_5_3226":"🚜","n_212_degrees_boiling_point":"🗽","n_austin_3_16":"🏝️","n_tuesday_the_17th":"🏀","golf_albatross_25":"📻","math_solve_200":"⚛️","pop_lebowski_abides":"🥛","op_no_mul_big":"🍲","easy_quick_thinker":"🔥","clk_fri13":"😈"};
ALL_750_ACHIEVEMENTS.forEach(a => { a.icon = ACH_EMOJI_FIXES[a.id] || a.icon; });
delete ACH_REPEATS.ww_donna;
ALL_750_ACHIEVEMENTS.forEach(a => { a.desc = a.desc.replace(/ next to each other, in that order/g, " side by side in that order"); });
ALL_750_ACHIEVEMENTS.forEach(a => { if (ACH_REPEATS[a.id]) a.desc = refRepeatText(a.desc, ACH_REPEATS[a.id]); });

// Counts one per puzzle toward a repeat achievement; true once the goal is met
function addRepeatProgress(id) {
  const all = JSON.parse(localStorage.getItem("qu0xAchProgress") || "{}");
  const done = all[id] || [];
  const key = String(getCurrentPuzzleAchKey());
  if (!done.includes(key)) done.push(key);
  all[id] = done;
  localStorage.setItem("qu0xAchProgress", JSON.stringify(all));
  return done.length >= ACH_REPEATS[id];
}

function unlockAchievement(id, silent = false) {
  if (unlockedAchievements[id]) return false;
  if (ACH_REPEATS[id] && !addRepeatProgress(id)) return false;
  const ach = ALL_750_ACHIEVEMENTS.find(a => a.id === id);
  if (!ach) return false;
  unlockedAchievements[id] = Date.now();
  localStorage.setItem("qu0xUnlockedAchievements", JSON.stringify(unlockedAchievements));
  const todayAchKey = `ach_unlocked_${getLocalDateKey()}`;
  const todayAchCnt = incAchCounter(todayAchKey, 1);
  if (todayAchCnt >= 5 && id !== "pop_pr_treat") {
    unlockAchievement("pop_pr_treat", silent);
  }
  if (!silent) {
    showAchievementToast(ach);
    renderAchievementsUI();
  }
  if (!META_ACH_IDS.has(id)) {
    checkMetaSecretAchievements(silent);
  }
  return true;
}

function isPrimeNumber(n) {
  if (!Number.isInteger(n) || n < 2) return false;
  for (let i = 2; i * i <= n; i++) {
    if (n % i === 0) return false;
  }
  return true;
}

function checkMemeNumbers(rawVal, expr, isFirstTry = false, targetVal = null) {
  if (!Number.isFinite(rawVal)) return;
  const clean = (expr || "").replace(/\s+/g, "");
  const opCount = (clean.match(/[+\-*/^!]/g) || []).length;

  const exactNumMap = {
    3000: "num_69",
    1985: "num_420",
    666: "num_666",
    404: "num_404",
    314: "num_314",
    21: "num_21",
    25: "pop_sb_25",
    24: "num_24",
    13: "num_13",
    100: "pop_pr_literally",
    350: "num_350",
    20: "num_20",
    11: "num_11",
    "-273": "num_neg273",
    66: "pop_sw_order66",
    300: "pop_sparta_300",
    88: "pop_bttf_88",
    121: "pop_bttf_121",
    50: "num_50",
    "-40": "num_neg69",
    "-1": "num_neg1",
    144: "num_144",
    250: "pop_ad_banana",
    1000: "num_1000",
    9000: "num_4200",
    900: "num_900",
    1969: "num_1969",
    16: "num_16",
    32: "num_32",
    36: "num_36",
    55: "num_55",
    60: "num_60",
    128: "num_128",
    169: "num_169",
    243: "num_243",
    403: "num_403",
    502: "num_502",
  };

  const mapped = exactNumMap[String(rawVal)];
  if (mapped && rawVal === targetVal) unlockAchievement(mapped);

  if (rawVal === 777) unlockAchievement("pop_friends_seven");
  if (rawVal > 9000) unlockAchievement("num_over_9000");
  if (rawVal >= 9001 && !clean.includes("!")) unlockAchievement("num_9001");
  if (rawVal === 7 && opCount >= 3) unlockAchievement("num_007");
  if (rawVal === 1 && targetVal !== null && targetVal !== 1) unlockAchievement("num_nat1");
  if (rawVal === 1 && opCount >= 4) unlockAchievement("op_stairway_1");
  if (rawVal >= 50000) unlockAchievement("pop_game_motherlode");
  if (rawVal >= 1000000) unlockAchievement("pop_toy_infinity");
  if (rawVal >= 5000) unlockAchievement("tv_pr_lil_sebastian");
  if (rawVal >= 100 && rawVal % 10 === 0) unlockAchievement("monk_ten_obsessed");
  if (rawVal >= 24601 || rawVal === 246) unlockAchievement("bway_lesmis_24601");
  if (rawVal <= -50) unlockAchievement("bway_hades_waydown");
  if ((clean.match(/\//g) || []).length >= 2 && Number.isFinite(rawVal) && !Number.isInteger(rawVal)) {
    unlockAchievement("tv_st_illogical");
  }
  if (rawVal === 101 || rawVal === 110) unlockAchievement("num_binary");

  if (/\d+\^\d+\^\d+/.test(clean) || /\^\([^()]+\)\^/.test(clean)) unlockAchievement("op_pow_tower_any");
  if (/\)!/.test(clean)) unlockAchievement("op_fact_fan_any");
  {
    let pDepth = 0, maxPDepth = 0;
    for (const ch of clean) {
      if (ch === "(") { pDepth++; if (pDepth > maxPDepth) maxPDepth = pDepth; }
      else if (ch === ")") pDepth = Math.max(0, pDepth - 1);
    }
    if (maxPDepth >= 3) unlockAchievement("op_paren_party");
  }
  if (clean.length >= 3 && clean === clean.split("").reverse().join("")) {
    unlockAchievement("pop_game_barrel_roll");
    triggerBarrelRollEffect();
  }
}

function checkClockEasterEggs(isWin) {
  const now = new Date();
  const h = now.getHours();
  const m = now.getMinutes();
  const dow = now.getDay(); // 0=Sun..6=Sat
  const dom = now.getDate();
  const mon = now.getMonth() + 1; // 1..12

  if (!isWin) {
    if (dow === 1 && h < 10) unlockAchievement("blunder_mondays");
    return;
  }

  // Track return after 3+ days away ("We Were on a Break!") and 2+ days ("I'll Be Back")
  const todayStr = getLocalDateKey(now);
  const lastActiveStr = localStorage.getItem("qu0xLastActiveDate");
  if (lastActiveStr && lastActiveStr !== todayStr) {
    unlockAchievement("pop_term_be_back");
    const gapDays = daysBetweenDateKeys(lastActiveStr, todayStr);
      }
  localStorage.setItem("qu0xLastActiveDate", todayStr);

  // Weekend Warrior tracking
  if (dow === 6) setAchCounter("played_saturday", 1);
  if (dow === 0) setAchCounter("played_sunday", 1);
  if (getAchCounter("played_saturday") > 0 && getAchCounter("played_sunday") > 0) {
    unlockAchievement("clk_weekend_warrior");
  }

  if ((h === 11 || h === 23) && m === 11) unlockAchievement("clk_1111");
  if ((h === 12 || h === 0) && m === 34) unlockAchievement("clk_420");
  if (h === 0) unlockAchievement("pop_office_tlm");
  if (h === 1 || h === 2) unlockAchievement("pop_pr_duke_silver");
  if (h === 3) unlockAchievement("clk_3am");
  if (h >= 2 && h <= 4) unlockAchievement("clk_night_owl");
  if ((h === 23 && m >= 55) || (h === 0 && m <= 5)) unlockAchievement("clk_cinderella");
  if (h >= 5 && h < 7) unlockAchievement("clk_early_bird");
  if (h >= 6 && h < 8) unlockAchievement("pop_game_praise_sun");
  if (h >= 8 && h < 11) {
    achSession.morningSolves++;
    if (achSession.morningSolves >= 2) unlockAchievement("pop_lotr_second_breakfast");
  }
  if (dow >= 1 && dow <= 5 && h >= 9 && h < 17) unlockAchievement("clk_boss_dollar");
  if (h === 12 && (currentMode === "daily" || currentMode === "reverse" || currentMode === "elite" || currentMode === "dailygolf")) {
    unlockAchievement("clk_lunch_bandit");
  }
  if (dow === 3) unlockAchievement("pop_mg_wednesday");
  if ((dow === 5 && h >= 12 && h < 17) || (mon === 4 && dom === 26)) unlockAchievement("pop_office_pretzel_day");
  if (dow === 5 && h >= 17) unlockAchievement("clk_tgif");
  if (h === 13) unlockAchievement("clk_wuntch");
  if (dom === 1) unlockAchievement("clk_new_month");
  if (dom === 13) unlockAchievement("clk_fri13");
  if (mon === 5 && dom === 4) unlockAchievement("pop_sw_may4");
  if (mon === 10 && dom === 13) unlockAchievement("pop_pr_treat");
  if (mon === 10 && dom === 31) unlockAchievement("clk_halloween");
  if (mon === 12 && dom === 23) unlockAchievement("pop_sein_festivus");
  if ((mon === 12 && dom === 25) || (dow === 0 && h < 12)) unlockAchievement("clk_christmas");
  if ((mon === 3 && dom === 14) || ((h === 3 || h === 15) && m === 14)) unlockAchievement("clk_pi_day_date");
  if (h === 7) unlockAchievement("dis_lk_rafiki");
  if (h >= 8 && h < 10) unlockAchievement("tv_comm_troy_abed");
  if (h < 9 && (currentMode === "daily" || currentMode === "reverse" || currentMode === "elite" || currentMode === "dailygolf")) {
    unlockAchievement("bway_news_seize");
  }
  if (h >= 12 && h < 17) unlockAchievement("tv_iasip_dayman");
  if ((dow === 0 || dow === 6) && h >= 12 && h < 17) unlockAchievement("tv_iasip_rum_ham");
  if (h >= 17 && h < 19) unlockAchievement("tv_sc_best_wishes");
  if (h === 20) unlockAchievement("ww_20_hours");
  if (h >= 21 && h < 23) unlockAchievement("bway_phantom_music");
  if (h >= 22 && h < 24) unlockAchievement("tv_30r_night_cheese");
  if (h === 23) unlockAchievement("bway_lesmis_oneday");
  if (mon === 12 || mon === 1 || mon === 2) unlockAchievement("dis_froz_snowman");
  if (mon === 6 || mon === 7 || mon === 8 || h === 12 || h === 13) unlockAchievement("dis_froz_summer");
  if (dow === 2) unlockAchievement("mov_stm_tampons");
  if (mon === 1 && dom === 26) unlockAchievement("ww_big_block_cheese");

  if (h >= 23 && (currentMode === "daily" || currentMode === "reverse" || currentMode === "elite" || currentMode === "dailygolf")) {
    
  }
  if (h >= 23) {
    achSession.lateNightSolves++;
    if (achSession.lateNightSolves >= 5) unlockAchievement("clk_midnight_snack");
  }

  const todayKey = `day_solves_${now.getFullYear()}_${mon}_${dom}`;
  const todayCnt = incAchCounter(todayKey, 1);
  if (todayCnt >= 100) unlockAchievement("clk_chronically_online");
}

function recordWrongSubmission(diffAbs, rawVal, expr) {
  syncPuzzleSessionKey();
  const misses = incAchCounter("total_misses", 1);
  if (diffAbs >= 1000) unlockAchievement("mov_dd_samsonite");
  const elapsedMs = Date.now() - (achSession.puzzleStartMs || Date.now());

  if (misses >= 1) unlockAchievement("pop_simp_doh");
  if (diffAbs >= 20) achSession.hadBigMissOnPuzzle = true;
  if (Math.abs(diffAbs - 1) < 1e-9) achSession.hadOffByOneOnPuzzle = true;
  if (elapsedMs <= 10000) unlockAchievement("pop_game_leeroy");

  if (typeof target === "number" && currentMode !== "weekly100" && target <= 10 && achSession.cleanStreak >= 5) {
    unlockAchievement("pop_office_chili");
  }
  if (achSession.cleanStreak >= 10) {
    unlockAchievement("emotional_damage");
    achSession.brokeBigStreakPrev = true;
    achSession.brokeOnKey = achSession.puzzleKey;
  }
  if (achSession.cleanStreak >= 15) unlockAchievement("pop_game_arrow_knee");

  achSession.cleanStreak = 0;
  achSession.firstTryStreak = 0;
  achSession.noEditStreak = 0;
  achSession.wakaStreak = 0;
  achSession.timedFirstTryStreak = 0;
  achSession.campQ9CleanStreak = 0;
  achSession.postBlunderRecovery = 0;

  if (currentMode === "daily" || currentMode === "reverse" || currentMode === "elite" || currentMode === "dailygolf") {
    achSession.dailyFirstTryStreak = 0;
  }
  if (currentMode === "timed" && timedActive) {
    unlockAchievement("pop_game_lag_blame");
    achSession.timedRunMisses++;
    if (achSession.timedRunMisses >= 3) unlockAchievement("pop_sein_no_soup");
  }

  const wasFirstTry = achSession.puzzleMisses === 0;
  achSession.puzzleMisses++;

  if (currentMode === "daily" && achSession.puzzleMisses >= 3) unlockAchievement("blunder_daily_miss_3");
  if (achSession.puzzleMisses >= 3 && typeof target === "number" && currentMode !== "weekly100" && target <= 20) {
    unlockAchievement("fries_in_bag");
  }
  if (achSession.puzzleMisses >= 5) {
    unlockAchievement("pop_game_bad_time");
  }
  if (achSession.puzzleMisses >= 10) unlockAchievement("blunder_ten_misses_one");

  if (achSession.lastWrongVal !== null && rawVal === achSession.lastWrongVal) {
    achSession.sameWrongStreak++;
    if (achSession.sameWrongStreak >= 2) unlockAchievement("goofy_not_listening");
    if (achSession.sameWrongStreak >= 3) unlockAchievement("pop_office_no_god");
  } else {
    achSession.lastWrongVal = rawVal;
    achSession.sameWrongStreak = 1;
  }

  if (diffAbs === 1) {
    achSession.offByOneStreak++;
    if (achSession.offByOneStreak >= 2) unlockAchievement("pop_sw_trap");
    unlockAchievement("pop_mp_scratch");
    if (currentMode === "daily") unlockAchievement("pop_friends_sandwich");
  } else {
    achSession.offByOneStreak = 0;
  }

  if (achSession.lastWrongDiff === 1 && diffAbs > 1) unlockAchievement("gen_fumble");
  achSession.lastWrongDiff = diffAbs;

  achSession.sessionMisses++;
  if (achSession.sessionMisses >= 10) unlockAchievement("tv_st_redshirt");
  if (diffAbs === 2) unlockAchievement("blunder_off_2");
  if (diffAbs === 3 || diffAbs === 4) unlockAchievement("tv_b99_cheddar");
  if (diffAbs === 5) unlockAchievement("pix_ts_snake");
  if (diffAbs === 9) unlockAchievement("tv_psych_pluto");
  if (diffAbs >= 50 && currentMode === "daily") unlockAchievement("dis_mulan_dishonor");
  if (diffAbs >= 500) unlockAchievement("tv_ad_huge_mistake");
  if (rawVal < 0 && typeof target === "number" && target > 20) unlockAchievement("dis_eng_wrong_lever");
  if (typeof target === "number" && currentMode !== "weekly100") {
    if ((rawVal === -target && target !== 0) || diffAbs >= 100) unlockAchievement("tv_ad_blue_myself");
    if (target > 50 && achSession.puzzleMisses >= 4) unlockAchievement("tv_b99_bone");
    if (target <= 15 && achSession.puzzleMisses >= 2) unlockAchievement("mov_elf_cotton");
  }
  if (rawVal === 0) achSession.sawZeroWrongOnPuzzle = true;
  if (diffAbs === 10) unlockAchievement("blunder_off_10");
  if (diffAbs === 42) unlockAchievement("blunder_off_69");
  if (diffAbs === 100) unlockAchievement("blunder_off_100_exact");
  if (diffAbs >= 100) unlockAchievement("pop_hg_price_wrong");
  if (diffAbs >= 1000) unlockAchievement("goofy_off_1000");
  if (diffAbs >= 10000) unlockAchievement("pop_anchor_escalated");
  if (diffAbs >= 100000) unlockAchievement("goofy_off_100000");
  if (diffAbs >= 1000000) unlockAchievement("pop_game_press_f");

  if (rawVal < 0) unlockAchievement("goofy_neg_submit");
  if (rawVal < -100) unlockAchievement("goofy_huge_neg");
  if (rawVal < -1000) unlockAchievement("pop_game_nook_debt");
  if (rawVal <= -10000) unlockAchievement("pop_office_bankruptcy");
  if (rawVal === 0 && diffAbs !== 0) unlockAchievement("pop_game_cake_lie");
  if (Number.isFinite(rawVal) && !Number.isInteger(rawVal)) unlockAchievement("blunder_decimal_miss");

  if (typeof target === "number" && currentMode !== "weekly100") {
    if (target <= 10) unlockAchievement("brick_layup");
    if (target > 100 && rawVal < 0) unlockAchievement("blunder_neg_big_target");
    if (rawVal === -target && target !== 0) unlockAchievement("pop_game_sus");
    if (rawVal === target * 2 && target !== 0) unlockAchievement("double_it_next");
    if (rawVal === target * 3 && target !== 0) unlockAchievement("blunder_triple_target");
    if (target !== 0 && rawVal * 2 === target) unlockAchievement("half_baked");
  }

  if (misses >= 5) unlockAchievement("goofy_miss_5");
  if (misses >= 25) unlockAchievement("goofy_miss_25");
  if (misses >= 50) unlockAchievement("goofy_miss_50");
  if (misses >= 100) unlockAchievement("pop_office_shots");
  if (misses >= 250) unlockAchievement("pop_game_wasted");
  if (misses >= 500) unlockAchievement("goofy_miss_500");

  checkMemeNumbers(rawVal, expr, wasFirstTry, typeof target === "number" ? target : null);
  checkClockEasterEggs(false);
  checkRefWrong(diffAbs, rawVal);
  checkNewRuleWrong(rawVal);
  hiddenFeats.reloaded = false;
}

function recordExpressionErrorAchievements(expr, errMsg) {
  syncPuzzleSessionKey();
  achSession.hadExprErrorOnPuzzle = true;
  const clean = (expr || "").replace(/\s+/g, "");
  const msg = String(errMsg || "").toLowerCase();
  checkRefError(expr, msg);
  if (msg.includes("divide by zero") || msg.includes("division by zero") || /\/0(?!\d)/.test(clean)) {
    unlockAchievement("pop_lotr_shall_not_pass");
  }
  if (msg.includes("overflow") || msg.includes("too large") || msg.includes("infinity") || msg.includes("nan")) {
    unlockAchievement("pop_game_you_died");
  }
}

function recordWinExpressionAchievements(expr, solvedVal) {
  syncPuzzleSessionKey();
  const clean = (expr || "").replace(/\s+/g, "");
  const val = Number(solvedVal);
  const wasFirstTry = achSession.puzzleMisses === 0;
  const noEdits = !achSession.puzzleEdited;
  const puzzleMissesBeforeWin = achSession.puzzleMisses;
  const elapsedMs = Date.now() - (achSession.puzzleStartMs || Date.now());

  achSession.sessionSolves++;
  const solvedAt = new Date();
  
  if (activeConstraints?.blockedOps?.length) unlockAchievement("new_dodge_wrench");
  if (clean.length === 13) unlockAchievement("new_stitious");
  if (currentMode === "sandbox" && val >= 900) unlockAchievement("new_reach_sky");
  if (!isSlotMode() && usedDice.length > 1 && usedDice.length === diceValues.length &&
      usedDice.every((die, i) => die === diceValues.length - 1 - i)) unlockAchievement("new_flip_reverse");
  if (!soundEnabled) unlockAchievement("pix_encanto_bruno");
  if (clean.startsWith("-")) unlockAchievement("tv_sb_opposite_day");
  let answers = {};
  try { answers = JSON.parse(localStorage.getItem("qu0xAnswersByTarget")) || {}; } catch (e) {}
  if (answers[val] && answers[val] !== clean) unlockAchievement("mov_tbl_opinion");
  else answers[val] = clean;
  localStorage.setItem("qu0xAnswersByTarget", JSON.stringify(answers));
  modeHopsWithoutSolving = 0;
  if (achSession.clearedCorrectKey === achSession.puzzleKey) unlockAchievement("mov_db_bleed");
  checkRefWin(expr, val, puzzleMissesBeforeWin, !noEdits, elapsedMs / 1000);
  checkHiddenFeats(puzzleMissesBeforeWin);
  const d = (clean.match(/\d/g) || []).join("");
  const n = [...d].map(Number);
  const sum = n.reduce((t,x) => t + x, 0);
  const ops = clean.replace(/[\d()]/g, "");
  if (ops.length >= 3 && ops[0] === ops.at(-1) && !ops.slice(1,-1).includes(ops[0])) unlockAchievement("pop_game_diamonds");
  if (val > 0 && val * 2 === sum) unlockAchievement("pop_game_pokemon");
  if (val === sum * 2) unlockAchievement("pop_game_halo");
  if (n.length >= 4 && Math.min(n[0],n[1]) >= Math.max(...n.slice(2))) unlockAchievement("pop_game_war_never");
  if (n.length % 2 === 1 && n.every((x,i) => i === (n.length-1)/2 || x < n[(n.length-1)/2])) unlockAchievement("num_1337");
  if (n.length % 2 === 1 && n.every((x,i) => i === (n.length-1)/2 || x > n[(n.length-1)/2])) unlockAchievement("num_1984");
  if (n.some((x,i) => i > 1 && n[i-2] + n[i-1] === x)) unlockAchievement("num_2000");
  if (n.some((x,i) => i > 1 && n[i-2] > 1 && n[i-1] > 1 && n[i-2] * n[i-1] === x)) unlockAchievement("num_2026");
  if (n.filter((x,i) => i > 0 && n[i-1] + x === 7).length >= 2) unlockAchievement("num_512");
  if (elapsedMs <= 20000 && new Set(ops).size >= 4) unlockAchievement("num_1024");
  if (/^\d.*\(.*\).*\d$/.test(clean)) unlockAchievement("num_2048");
  if (achSession.puzzleEdits >= 3 && elapsedMs <= 30000) unlockAchievement("num_365");
  if (achSession.puzzleMisses >= 1 && noEdits) unlockAchievement("num_360");
  if (Math.abs(val) >= 10 && [...String(Math.abs(val))].every(c => d.includes(c))) unlockAchievement("num_180");
  if (Math.abs(val) >= 10 && [...String(Math.abs(val))].every(c => !d.includes(c))) unlockAchievement("num_500");
  if (d[0] === "1" && d.indexOf("1",1) === -1) unlockAchievement("num_8008");
  if (n.length >= 4 && (n.filter(x => x % 2).length === 1)) unlockAchievement("num_720");
  if (Math.abs(val) >= 10 && d.startsWith(String(Math.abs(val)))) unlockAchievement("num_1776");
  if (n.length > 0 && ops.length === n[0]) unlockAchievement("num_400");
  if (Math.abs(val) >= 10 && Math.abs(val) % 10 === n[0] && Math.floor(Math.abs(val) / 10) === n[n.length-1]) unlockAchievement("num_504");
  if (ops.length >= 2 && ops.length === new Set(n).size) unlockAchievement("num_808");
  if (currentMode === "qu0x9" && d.includes("99")) unlockAchievement("qu0x9_clear_1");
  if (currentMode === "qu0x9" && d.includes("47")) unlockAchievement("num_47");
  if (currentMode === "qu0x9" && d.includes("73")) unlockAchievement("num_73");
  if (currentMode === "qu0x9" && d.includes("86")) unlockAchievement("num_86");
  if (currentMode === "qu0x9" && d.includes("48")) unlockAchievement("num_108");
  if (currentMode === "qu0x9" && d.includes("237")) unlockAchievement("num_237");
  if (currentMode === "qu0x9" && d.includes("911")) unlockAchievement("num_911");
  if (currentMode === "qu0x9" && d.includes("747")) unlockAchievement("num_747");
  if (d.includes("123")) unlockAchievement("num_123");
  if (d.includes("321")) unlockAchievement("num_321");
  if (d.includes("222")) unlockAchievement("num_triple");
  if (currentMode === "qu0x9" && d.includes("182")) unlockAchievement("num_182");
  if (d.includes("451")) unlockAchievement("num_451");
  if (d.includes("51")) unlockAchievement("num_51");
  if (d.includes("212")) unlockAchievement("num_212");
  if (d.includes("616")) unlockAchievement("num_616");
  if (currentMode === "qu0x9" && d.includes("19")) unlockAchievement("num_1999");
  if (currentMode === "qu0x9" && d.includes("67")) unlockAchievement("num_67");
  if (currentMode === "qu0x9" && d.includes("27")) unlockAchievement("num_27");
  if (currentMode === "qu0x9" && d.includes("49")) unlockAchievement("num_49");
  if (currentMode === "qu0x9" && d.includes("81")) unlockAchievement("num_81");
  if (currentMode === "qu0x9" && d.includes("72")) unlockAchievement("num_72");
  if (d.includes("216")) unlockAchievement("num_216");
  if (d.includes("225")) unlockAchievement("num_225");
  if (d.includes("125")) unlockAchievement("num_125");
  if (currentMode === "qu0x9" && d.includes("289")) unlockAchievement("num_289");
  if (d.includes("625")) unlockAchievement("num_625");
  if (currentMode === "qu0x9" && d.includes("729")) unlockAchievement("num_729");
  if (d.includes("343")) unlockAchievement("num_343");
  if (d.includes("256")) unlockAchievement("num_256");
  if (currentMode === "qu0x9" && d.includes("418")) unlockAchievement("num_418");
  if (/(\d)\1.*(\d)\2/.test(d)) unlockAchievement("math_target_cube");
  if (d.length >= 4 && [...d].every((x,i,a) => i === 0 || x % 2 !== a[i-1] % 2)) unlockAchievement("math_target_pow2");
  if ([...d].filter((x,i,a) => i > 0 && i < a.length-1 && +x > +a[i-1] && +x > +a[i+1]).length >= 2) unlockAchievement("math_no_6s");
  if (val === [...d].reduce((t,x) => t + Number(x), 0)) unlockAchievement("math_no_2s");
  if (d.includes("36")) unlockAchievement("pop_sein_yada");
  if (d.includes("42")) unlockAchievement("num_777");
  if (d.includes("21")) unlockAchievement("num_blackjack");
  if (d.includes("53")) unlockAchievement("num_69_win");
  if (d.includes("31")) unlockAchievement("op_minimalist");
  if (d.includes("32")) unlockAchievement("op_exact_target_square");
  if (d.includes("14")) unlockAchievement("easy_3_streak");
  if (val <= -100) unlockAchievement("easy_too_spicy");
  if (val < 0 && wasFirstTry) unlockAchievement("easy_all_ops_first");
  if (d.includes("16")) unlockAchievement("mode_elite_1");
  if (Math.abs(val) >= 70 && val % 7 === 0) unlockAchievement("inc_jack_jack");
  if (d.includes("61")) unlockAchievement("dis_moana_shiny");
  if (d.includes("56")) unlockAchievement("pix_nemo_swimming");
  if (elapsedMs >= 58000 && elapsedMs <= 62000) unlockAchievement("snl_dsp_questions");
  if (d.includes("34")) unlockAchievement("mov_zoo_bluesteel");
  if (d.includes("45")) unlockAchievement("tv_ad_never_nude");
  if (d.includes("15")) unlockAchievement("tv_iasip_wildcard");
  if (d.endsWith("6")) unlockAchievement("math_pow_of_fact");
  if (d[0]==="6" && d.endsWith("1")) unlockAchievement("math_len_24_plus");
  if (d[0]==="1" && d.endsWith("6")) unlockAchievement("math_ends_mul3");
  if (d.includes("64")) unlockAchievement("math_digits_sum_30");
  if (Math.abs(val) % 100 === 85) unlockAchievement("math_digits_sum_7");
  if (val >= 90 && val % 9 === 0) unlockAchievement("mov_bttf_density");
  if (d.includes("35")) unlockAchievement("mov_mulan_not_lizard");
  const lastSolveDay = localStorage.getItem("qu0xLastSolveDay");
  if (lastSolveDay && Math.abs(daysBetweenDateKeys(lastSolveDay, getLocalDateKey())) >= 3) unlockAchievement("clk_touch_grass");
  localStorage.setItem("qu0xLastSolveDay", getLocalDateKey());
  if (achSession.sessionSolves === 1 && wasFirstTry) unlockAchievement("pop_friends_how_you_doin");
  if (achSession.sessionSolves >= 20) unlockAchievement("pop_game_one_more_turn");
  if (achSession.sessionSolves >= 50) unlockAchievement("easy_session_50");

  if (elapsedMs <= 3000) unlockAchievement("pop_game_speedrun_wr");
  

  // Theme Easter eggs on solve
  const activeTheme = document.getElementById("themeSelector")?.value || localStorage.getItem("qu0xTheme") || "default";
  if (activeTheme === "gameboy" || activeTheme === "terminal") unlockAchievement("pop_game_all_base");
  if (activeTheme === "dark") unlockAchievement("pop_game_dark_mode");
  if (activeTheme === "comic") unlockAchievement("ui_comic_hero");
  if (activeTheme === "fantasy") unlockAchievement("ui_fantasy_quest");

  // Session multi-mode tracker
  achSession.sessionModes.add(currentMode);
  if (achSession.sessionModes.size >= 3) unlockAchievement("pop_office_bears_beets");
  if (achSession.sessionModes.size >= 4) unlockAchievement("bway_ham_room");
  if (achSession.sessionSolves >= 15) unlockAchievement("bway_ham_nonstop");
  if (achSession.switchedThemeRecently) unlockAchievement("tv_comm_dean");
  if (achSession.sawZeroWrongOnPuzzle) unlockAchievement("dis_eng_llama");
  if (achSession.lastSolveMs > 0 && Date.now() - achSession.lastSolveMs <= 8000) unlockAchievement("ww_whats_next");
  achSession.lastSolveMs = Date.now();
  if (elapsedMs <= 12000) {
    achSession.fastSolveStreak++;
    if (achSession.fastSolveStreak >= 3) unlockAchievement("ww_walk_and_talk");
  } else {
    achSession.fastSolveStreak = 0;
  }
  if (elapsedMs >= 60000) unlockAchievement("pix_up_squirrel");
  if (elapsedMs >= 20000 && elapsedMs <= 45000 && wasFirstTry) unlockAchievement("bway_ham_wait");
  if (val >= 75 && elapsedMs <= 10000) unlockAchievement("inc_super_suit");
  if (val > 100 && elapsedMs <= 10000) unlockAchievement("mov_sor_melt_face");
  if ((currentMode === "daily" || currentMode === "reverse") && wasFirstTry && elapsedMs <= 15000) unlockAchievement("ww_the_jackal");
  if ((currentMode === "timed" || currentMode === "countdown") && elapsedMs <= 7000) unlockAchievement("dis_mulan_down_to_business");
  if (currentMode === "timed" || currentMode === "countdown") {
    if (incAchCounter("timed_cd_solves", 1) >= 20) unlockAchievement("ww_20_hours");
  }
  if (Number.isInteger(val)) {
    if (val % 2 === 0) {
      achSession.evenTargetStreak++;
      if (achSession.evenTargetStreak >= 3) unlockAchievement("monk_even_steven");
    } else {
      achSession.evenTargetStreak = 0;
    }
    if (achSession.lastSolvedTarget !== null && val > achSession.lastSolvedTarget) {
      achSession.ascTargetStreak++;
      if (achSession.ascTargetStreak >= 2) unlockAchievement("bway_lsoh_feed");
    } else {
      achSession.ascTargetStreak = 0;
    }
    achSession.lastSolvedTarget = val;
  }

  // Puzzle-level recovery & edit achievements
  if (achSession.puzzleClears >= 3) unlockAchievement("pop_friends_pivot");
  if (achSession.puzzleEdits >= 10) unlockAchievement("pop_office_start_sentence");
  if (achSession.puzzleClears >= 3 && puzzleMissesBeforeWin >= 1) unlockAchievement("pop_simp_steamed_hams");
  if (puzzleMissesBeforeWin === 1 && achSession.lastWrongDiff === 1) unlockAchievement("pop_game_another_castle");
  if (puzzleMissesBeforeWin === 4) unlockAchievement("pop_friends_smelly_cat");
  if (puzzleMissesBeforeWin >= 3) unlockAchievement("pop_game_git_gud");
  if (puzzleMissesBeforeWin >= 5) unlockAchievement("pop_jp_finds_way");

  // Clean streaks
  if (wasFirstTry) achSession.cleanStreak++;
  if (achSession.cleanStreak >= 5) unlockAchievement("pop_b99_noice");
  if (n.length >= 4 && n.every((x, i) => i === 0 || Math.abs(x - n[i - 1]) <= 1)) unlockAchievement("bway_wicked_good");
  if (achSession.cleanStreak >= 15) unlockAchievement("pop_bb_cook");
  if (achSession.cleanStreak >= 25) unlockAchievement("pop_sein_domain");
  if (achSession.cleanStreak >= 50) unlockAchievement("easy_plus_1000_aura");
  if (achSession.cleanStreak >= 100) unlockAchievement("easy_goat");

  if (wasFirstTry) {
    if (achSession.brokeBigStreakPrev) {
      unlockAchievement("pop_friends_im_fine");
      achSession.brokeBigStreakPrev = false;
    }
    achSession.firstTryStreak++;
    const ftTotal = incAchCounter("first_try_solves", 1);
    if (achSession.firstTryStreak >= 6) unlockAchievement("bway_ham_shot");
  if (achSession.firstTryStreak >= 10) unlockAchievement("easy_first_try_10_row");
    if (ftTotal >= 20) unlockAchievement("easy_one_punch");
    if (ftTotal >= 100) unlockAchievement("easy_one_punch_100");
    if (achSession.prevPuzzleMisses >= 3) unlockAchievement("easy_nah_id_win");
    if (val > 100) unlockAchievement("easy_cinema");
    if (val > 150) unlockAchievement("easy_stonks");
    if (val > 200) unlockAchievement("pop_game_falcon_punch");
    if (val > 250) unlockAchievement("pop_sw_high_ground");
    if (noEdits && val <= 15) unlockAchievement("pop_friends_could_this_be");
    if (wasFirstTry && val > 100 && isPrimeNumber(val)) unlockAchievement("pop_pr_know_more");
    if (noEdits && val < 0) unlockAchievement("easy_big_target_no_edit");
    if (currentMode === "timed" || currentMode === "countdown") {
      achSession.timedFirstTryStreak++;
      if (achSession.timedFirstTryStreak >= 4) unlockAchievement("pop_game_tetris");
    }
  } else {
    achSession.firstTryStreak = 0;
    achSession.timedFirstTryStreak = 0;
    // solving the puzzle that broke the streak doesn't use up the comeback
    if (achSession.brokeOnKey !== achSession.puzzleKey) achSession.brokeBigStreakPrev = false;
  }

  if (wasFirstTry && noEdits) {
    achSession.noEditStreak++;
    const neTotal = incAchCounter("no_edit_solves", 1);
    if (achSession.noEditStreak >= 3) unlockAchievement("pop_game_gg_ez");
    if (achSession.noEditStreak >= 5) unlockAchievement("easy_light_work");
    if (achSession.noEditStreak >= 10) unlockAchievement("pop_friends_unagi");
    if (neTotal >= 25) unlockAchievement("easy_no_backspace_25");
  } else {
    achSession.noEditStreak = 0;
  }

  if (achSession.prevPuzzleMisses >= 2 && wasFirstTry) unlockAchievement("tv_tl_goldfish");
  if (new Set((clean.match(/\d/g) || [])).size >= 5) unlockAchievement("pix_rat_anyone");
  if (achSession.prevPuzzleMisses >= 1 && wasFirstTry) unlockAchievement("mov_db_wrench");
  if (achSession.prevPuzzleMisses >= 3 || achSession.postBlunderRecovery > 0) {
    achSession.postBlunderRecovery++;
    if (achSession.postBlunderRecovery >= 5) unlockAchievement("pop_game_respawn");
  }

  

  // Mode tracking
  const modeMask = incAchCounter(`mode_played_${currentMode}`, 1);
  if (modeMask >= 1) {
    const allModes = ["daily", "reverse", "elite", "dailygolf", "weekly100", "campaign", "qu0x9", "golf", "timed", "countdown", "sandbox"];
    const playedCount = allModes.filter(m => getAchCounter(`mode_played_${m}`) > 0).length;
    if (playedCount >= 6) unlockAchievement("mov_sb_prestige");
  }

  // Daily Grand Slam tracking
  const todayStr = getLocalDateKey();
  if (["daily", "reverse", "elite", "dailygolf"].includes(currentMode)) {
    setAchCounter(`dgs_${todayStr}_${currentMode}`, 1);
    if (
      getAchCounter(`dgs_${todayStr}_daily`) > 0 &&
      getAchCounter(`dgs_${todayStr}_reverse`) > 0 &&
      getAchCounter(`dgs_${todayStr}_elite`) > 0 &&
      getAchCounter(`dgs_${todayStr}_dailygolf`) > 0
    ) {
      unlockAchievement("mode_all_dailies_day");
    }
  }

  if (currentMode === "daily") {
    if (wasFirstTry) {
      
      achSession.dailyFirstTryStreak++;
      if (achSession.dailyFirstTryStreak >= 3) unlockAchievement("easy_main_char");
    }
    if (puzzleMissesBeforeWin >= 2) unlockAchievement("pop_lasso_believe");
  } else if (currentMode === "reverse") {
    if (wasFirstTry) unlockAchievement("easy_rev_first");
    const revCnt = incAchCounter("reverse_solves", 1);
    if (revCnt >= 10) unlockAchievement("easy_rev_10");
  } else if (currentMode === "elite") {
    void 0;
    if (wasFirstTry) unlockAchievement("pop_game_rip_tear");
    const elCnt = incAchCounter("elite_solves", 1);
    unlockAchievement("new_smelly_cat");
    if (elCnt >= 10) unlockAchievement("easy_elite_10");
  } else if (currentMode === "dailygolf") {
    const dgCnt = incAchCounter("dailygolf_solves", 1);
    if (dgCnt >= 5) unlockAchievement("golf_daily_5");
  } else if (currentMode === "campaign") {
    unlockAchievement("pop_game_dangerous");
    if (puzzleMissesBeforeWin >= 10) unlockAchievement("pop_office_prison_mike");
    if (wasFirstTry) {
      achSession.campQ9CleanStreak++;
      if (achSession.campQ9CleanStreak >= 3) unlockAchievement("pix_ts_claw");
      if (achSession.campQ9CleanStreak >= 5) unlockAchievement("pop_bb_knocks");
    }
  } else if (currentMode === "qu0x9") {
    if (puzzleMissesBeforeWin === 8) unlockAchievement("blunder_q9_miss_3");
    if (clean.includes("7") && clean.includes("8") && clean.includes("9")) unlockAchievement("easy_q9_789");
    if (wasFirstTry) {
      achSession.campQ9CleanStreak++;
      if (achSession.campQ9CleanStreak >= 5) unlockAchievement("pop_bb_knocks");
    }
  } else if (currentMode === "sandbox") {
    unlockAchievement("pop_step_activities");
    const sbCnt = Math.max(incAchCounter("sandbox_solves", 1), Number(sandboxSolvedCount || 0));
    if (sbCnt >= 5) unlockAchievement("mode_sb_mad");
    if (sbCnt >= 10) unlockAchievement("pop_game_cheat_codes");
  }

  // Target-specific achievements
  if (val === 31) unlockAchievement("clk_halloween");
  if (val === 23) unlockAchievement("pop_sein_festivus");
  if (val >= 275) unlockAchievement("pop_game_final_boss");
  if (val === new Date().getDate()) unlockAchievement("pop_bb_say_name");
  if (val > 50 && isPrimeNumber(val)) unlockAchievement("op_exact_target_prime");

  checkMemeNumbers(val, clean, wasFirstTry, val);
  checkClockEasterEggs(true);

  // Operator & Expression Analysis
  const opsOnly = clean.match(/[+\-*/^!]/g) || [];
  const binOps = clean.match(/[+\-*/^]/g) || [];
  const uniqueOps = new Set(opsOnly);
  const plusCnt = (clean.match(/\+/g) || []).length;
  const minusCnt = (clean.match(/-/g) || []).length;
  const mulCnt = (clean.match(/\*/g) || []).length;
  const divCnt = (clean.match(/\//g) || []).length;
  const powCnt = (clean.match(/\^/g) || []).length;
  const factCnt = (clean.match(/!/g) || []).length;
  const parenCnt = (clean.match(/\(/g) || []).length;

  if (opsOnly.length > 0 && uniqueOps.size === 1) {
    
    if (uniqueOps.has("+")) unlockAchievement("op_only_plus");
    if (uniqueOps.has("-")) {
      unlockAchievement("op_only_minus");
    }
    if (uniqueOps.has("*")) unlockAchievement("op_only_mul");
    if (uniqueOps.has("/")) unlockAchievement("op_only_div");
    if (uniqueOps.has("^")) unlockAchievement("pop_sw_power");
  }

  // Waka Waka streak (+ and * only)
  if (opsOnly.length > 0 && [...uniqueOps].every(o => o === "+" || o === "*")) {
    achSession.wakaStreak++;
    if (achSession.wakaStreak >= 5) unlockAchievement("pop_game_waka");
  } else {
    achSession.wakaStreak = 0;
  }

  if (uniqueOps.size >= 4) unlockAchievement("pop_game_booyah");
  if (plusCnt >= 4) unlockAchievement("op_4_plus");
  if (minusCnt >= 4) unlockAchievement("op_4_minus");
  if (mulCnt >= 3) unlockAchievement("op_3_mul");
  if (divCnt >= 2) unlockAchievement("op_2_div");
  if (mulCnt + divCnt >= 3) unlockAchievement("op_three_mul_div");
  if (clean.includes("!!")) unlockAchievement("pop_game_double_jump");
  if (clean.includes("!!!")) unlockAchievement("op_triple_fact");
  if (clean.includes("!!!!")) unlockAchievement("ww_donna");
  if (factCnt >= 3) unlockAchievement("pop_game_fus_ro_dah");
  if ((clean.match(/!+/g) || []).length >= 2) unlockAchievement("op_two_facts");
  if (powCnt >= 1 && factCnt >= 1) unlockAchievement("op_pow_and_fact");
  if (powCnt >= 2) unlockAchievement("pop_iasip_implication");
  if (parenCnt >= 3) unlockAchievement("pop_shrek_layers");
  if (parenCnt >= 3 && factCnt >= 1) unlockAchievement("pop_iasip_pepe");
  if (parenCnt >= 4) unlockAchievement("pop_office_boboddy");

  if (/(\d)\)[+\-*\/^]\(\1/.test(clean)) unlockAchievement("pop_friends_break");
  if (/\(\d+\)/.test(clean)) unlockAchievement("op_start_paren");
  if (clean.startsWith("(") && clean.endsWith(")")) {
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < clean.length - 1; i++) {
      if (clean[i] === "(") depth++;
      else if (clean[i] === ")") depth--;
      if (depth === 0) { wrapsAll = false; break; }
    }
    if (wrapsAll) unlockAchievement("op_gift_wrapped");
  }

  if (opsOnly.length >= 3 && parenCnt === 0) unlockAchievement("pop_matrix_spoon");
  if (val >= 100 && parenCnt === 0) unlockAchievement("pop_simp_cromulent");
  if (val > 120 && parenCnt === 0) unlockAchievement("pop_lotr_simply");
  if (val < 10 && opsOnly.length > 0 && [...uniqueOps].every(o => o === "+" || o === "-")) {
    unlockAchievement("pop_game_poyo");
  }

  if (plusCnt > 0 && minusCnt > 0 && mulCnt > 0 && divCnt > 0) unlockAchievement("pop_lotr_my_axe");
  if (plusCnt > 0 && minusCnt > 0 && mulCnt > 0 && divCnt > 0 && powCnt > 0) unlockAchievement("op_chaos_agent");
  if (plusCnt > 0 && minusCnt > 0 && mulCnt > 0 && divCnt > 0 && powCnt > 0 && factCnt > 0) unlockAchievement("pop_rm_wubba");

  const hasCancel = /(\d)-\1(?!\d)/.test(clean);
  const hasDiv1 = /\/1(?!\d)/.test(clean);
  const hasMul1 = /\*1(?!\d)|(?<!\d)1\*/.test(clean);
  const hasPow1 = /\^1(?!\d)/.test(clean);
  const hasOnePow = /(?<!\d)1\^/.test(clean);
  const hasOneFact = /(?<!\d)1!/.test(clean);
  const hasId1 = hasDiv1 || hasMul1;
  const redundantMoves = [hasCancel, hasDiv1, hasMul1, hasPow1, hasOnePow, hasOneFact].filter(Boolean).length;
  if (hasCancel) unlockAchievement("op_cancel_culture");
  if (/(\d)\/\1(?!\d)/.test(clean)) unlockAchievement("op_self_divided");
  if (hasOnePow) unlockAchievement("op_identity_crisis");
  if (redundantMoves >= 2) unlockAchievement("pop_friends_moo_point");
  if (hasDiv1) unlockAchievement("op_div_by_1");
  if (hasMul1) unlockAchievement("op_mul_by_1");
  if (hasPow1) unlockAchievement("op_power_of_one");
  if (/\^\((\d)-\1\)/.test(clean)) unlockAchievement("op_zero_power");
  if (/\^(\(1\/2\))/.test(clean)) {
    unlockAchievement("op_sqrt_hack");
    unlockAchievement("pop_bb_science");
  }

  const expGroupMatch = clean.match(/\^\(([^()]+)\)/);
  if (expGroupMatch) {
    try {
      const expVal = evaluateExpressionSafe(expGroupMatch[1]);
      if (Number.isFinite(expVal) && expVal < 0) {
        unlockAchievement("op_neg_exp");
        unlockAchievement("pop_bb_science");
      }
    } catch (_) {}
  }

  const negSubMatch = clean.match(/-\(([^()]+)\)/);
  if (negSubMatch) {
    try {
      const subVal = evaluateExpressionSafe(negSubMatch[1]);
      if (Number.isFinite(subVal) && subVal < 0) unlockAchievement("op_double_neg");
    } catch (_) {}
  }

  for (let d = 1; d <= 9; d++) {
    const hasMulD = new RegExp(`(\\*${d}|${d}\\*)(?!\\d)`).test(clean);
    const hasDivD = new RegExp(`/${d}(?!\\d)`).test(clean);
    if (hasMulD && hasDivD) { unlockAchievement("op_ouroboros"); break; }
  }

  if (clean.length >= 20) unlockAchievement("pop_office_twss");
  if (clean.length > 0 && clean.length <= 7) unlockAchievement("pop_office_lot_word");
  if (val < 10 && opsOnly.length >= 5) unlockAchievement("op_overcomplicated");
  if (val < 20 && (powCnt > 0 || factCnt > 0)) unlockAchievement("op_hydrogen_bomb");

  const digits = (clean.match(/\d/g) || []).map(Number);
  if (digits.length >= 3) {
    const counts = {};
    let digitSum = 0;
    digits.forEach(d => {
      counts[d] = (counts[d] || 0) + 1;
      digitSum += d;
    });
    const maxFreq = Math.max(...Object.values(counts));
    if (maxFreq >= 3) unlockAchievement("pop_office_identity_theft");
    if (maxFreq >= 4) unlockAchievement("op_yahtzee");
    if ((counts[1] || 0) >= 2) unlockAchievement("pop_game_snake");
    if ((counts[6] || 0) >= 2) unlockAchievement("op_boxcars");
    if ((counts[4] || 0) >= 4) unlockAchievement("pop_sw_may4");
    if ((counts[7] || 0) >= 3) unlockAchievement("pop_friends_seven");
    if ((counts[6] || 0) >= 1 && (counts[1] || 0) >= 1) unlockAchievement("pop_comm_six_seasons");
    if (!counts[1]) unlockAchievement("op_no_1s");

    if (digitSum >= 25) unlockAchievement("op_sum_digits_20");
    if (digitSum <= 10) unlockAchievement("op_sum_digits_10");

    let inc = true, dec = true;
    for (let i = 1; i < digits.length; i++) {
      if (digits[i] <= digits[i - 1]) inc = false;
      if (digits[i] >= digits[i - 1]) dec = false;
    }
    if (inc) unlockAchievement("op_ascending");
    if (dec) unlockAchievement("op_descending");

    if (digits.every(d => d % 2 === 0)) unlockAchievement("op_all_evens");
    if (digits.every(d => d % 2 === 1)) unlockAchievement("pop_sw_odds");
    if (digits.every(d => d === 2 || d === 3 || d === 5 || d === 7)) unlockAchievement("op_prime_digits");
    if (digits.every(d => d >= 4)) unlockAchievement("op_high_rollers");
    if (digits.every(d => d <= 4)) unlockAchievement("op_low_ballers");

    const uniqSorted = [...new Set(digits)].sort((a, b) => a - b);
    let run = 1, maxRun = 1;
    for (let i = 1; i < uniqSorted.length; i++) {
      if (uniqSorted[i] === uniqSorted[i - 1] + 1) {
        run++;
        maxRun = Math.max(maxRun, run);
      } else {
        run = 1;
      }
    }
    if (maxRun >= 4) unlockAchievement("op_consecutive_run");
  }

  if (typeof hasNestedParentheses === "function" && hasNestedParentheses(clean)) {
    unlockAchievement("pop_jp_clever_girl");
  }
  if (/\([^()]+\)[+\-*/^]\([^()]+\)/.test(clean)) unlockAchievement("op_twin_brackets");
  if (plusCnt >= 2 && plusCnt === minusCnt) unlockAchievement("pop_thanos_balance");
  if (mulCnt >= 2 && mulCnt === divCnt) unlockAchievement("op_md_balance");

  if (val > 50 && mulCnt === 0 && powCnt === 0 && factCnt === 0) unlockAchievement("op_no_mul_big");
  if (val > 50 && plusCnt === 0) unlockAchievement("op_no_plus_big");
  if (val > 50 && minusCnt === 0) unlockAchievement("op_no_minus_big");
  if (val > 100 && divCnt === 0) unlockAchievement("pop_friends_joey_food");
  if (val > 100 && factCnt > 0 && mulCnt === 0 && powCnt === 0) unlockAchievement("pop_pb_inconceivable");
  if (val > 100 && powCnt > 0 && mulCnt === 0 && factCnt === 0) unlockAchievement("op_pow_carry");

  if (/\^2(?!\d)/.test(clean)) unlockAchievement("op_square_up");
  if (/\^3(?!\d)/.test(clean)) unlockAchievement("op_cube_it");
  if (/\^4(?!\d)/.test(clean)) unlockAchievement("op_fourth_dim");
  if (/\^5(?!\d)/.test(clean)) unlockAchievement("op_five_dim");
  if (clean.startsWith("1") && clean.endsWith("1")) unlockAchievement("op_one_sided");
  if (/^\d/.test(clean) && /\d$/.test(clean) && clean[0] === clean[clean.length - 1]) unlockAchievement("op_mirror_ends");
  if (/[56]!/.test(clean)) unlockAchievement("op_big_boom");
  if (/4!/.test(clean)) unlockAchievement("op_four_fact");
  if (/[23]!/.test(clean)) unlockAchievement("op_baby_fact");
  if (/1!/.test(clean)) unlockAchievement("op_useless_fact");
  if ([...(clean.match(/\d/g) || []).join("")].every((x,i,a) => i<2 || (a[i-2]-a[i-1])*(a[i-1]-x) < 0)) unlockAchievement("op_end_div");
  if ((clean.match(/\d/g) || []).join("").includes("13")) unlockAchievement("op_end_pm1");
  if (/\+1$/.test(clean)) unlockAchievement("pop_game_1up");
  if (val !== 0 && val % 12 === 0) unlockAchievement("op_end_minus1");
  if ((clean.match(/\d/g) || []).join("").includes("314")) unlockAchievement("op_end_mul2");
  if (val >= 16 && Number.isInteger(Math.sqrt(val))) unlockAchievement("op_end_div2");

  if (binOps.length >= 4) {
    let allAlt = true;
    for (let i = 1; i < binOps.length; i++) {
      if (binOps[i] === binOps[i - 1]) { allAlt = false; break; }
    }
    if (allAlt) unlockAchievement("op_alt_ops");
  }
  for (let i = 0; i <= binOps.length - 3; i++) {
    if (binOps[i] === binOps[i + 1] && binOps[i + 1] === binOps[i + 2]) {
      unlockAchievement("pop_simp_monorail");
      break;
    }
  }
  if (binOps.join("").includes("+-+-")) unlockAchievement("op_plus_then_minus");

  if (wasFirstTry) {
    if (powCnt > 0 && factCnt > 0 && parenCnt > 0) unlockAchievement("easy_galaxy_brain");
    if (powCnt > 0 && factCnt > 0) unlockAchievement("pop_game_hadouken");
    if (powCnt > 0 && val > 150) unlockAchievement("pop_game_critical_hit");
    if (uniqueOps.size === 2 && uniqueOps.has("+") && uniqueOps.has("*")) unlockAchievement("easy_gigachad");
    if (uniqueOps.size === 2 && uniqueOps.has("/") && uniqueOps.has("*")) unlockAchievement("easy_noscope");
    if (uniqueOps.size === 2 && uniqueOps.has("-") && uniqueOps.has("/")) unlockAchievement("easy_silent_assassin");
    if (factCnt > 0) unlockAchievement("easy_wait_worked");
    if (powCnt > 0 && clean.endsWith("!")) unlockAchievement("easy_hold_beer");
    if (hasId1) unlockAchievement("easy_um_actually");
    if (divCnt > 0) unlockAchievement("easy_built_diff");
  }
  // --- EXPANSION PACK EXPRESSION, TARGET & PATTERN TRIGGERS (512 -> 750) ---
  if (achSession.puzzleEdits >= 5 && wasFirstTry) unlockAchievement("ww_toby_ball");
  if (divCnt >= 3) unlockAchievement("tv_30r_blerg");
  if (achSession.puzzleClears >= 1 && wasFirstTry) unlockAchievement("monk_clear_once");
  if (puzzleMissesBeforeWin >= 2 && val > 100) unlockAchievement("ww_two_cathedrals");
  if (puzzleMissesBeforeWin >= 1 && val < 15) unlockAchievement("tv_30r_good_god");
  if (puzzleMissesBeforeWin >= 1 && uniqueOps.size >= 2) unlockAchievement("inc_math_is_math");
  if (puzzleMissesBeforeWin >= 1 && Number.isInteger(val) && val % 10 === 0) unlockAchievement("inc_cookie_num_num");
  if (opsOnly.length >= 5 && wasFirstTry && noEdits) unlockAchievement("ww_let_bartlet");
  if (elapsedMs <= 6000 && uniqueOps.size >= 2) unlockAchievement("pix_coco_guitar");
  if (new Date().getDay() === 3 && plusCnt >= 2) unlockAchievement("ww_big_block_cheese");
  if (val === 18 && minusCnt >= 1 && divCnt >= 1) unlockAchievement("ww_18th_potomac");
  if (val >= 100 && (powCnt >= 2 || (clean.match(/!+/g) || []).length >= 2)) unlockAchievement("ww_two_gunmen");
  if (val > 100 && val % 5 === 0 && clean.includes("5")) unlockAchievement("ww_galileo_v");
  if (val >= 100 && val % 10 === 0) unlockAchievement("monk_ten_obsessed");
  if (parenCnt >= 2 && plusCnt >= 1 && plusCnt === minusCnt) unlockAchievement("monk_equal_ops");
  if (val === 10 && opsOnly.length >= 3) unlockAchievement("monk_exact_10");
  if (val > 40 && parenCnt === 0 && powCnt === 0 && factCnt === 0) unlockAchievement("inc_no_capes");
  if (val >= 100 && wasFirstTry && minusCnt >= 1) unlockAchievement("inc_frozone");
  if (clean.length >= 15 && parenCnt >= 2) unlockAchievement("inc_elastigirl");
  if (plusCnt > 0 && mulCnt > 0 && factCnt > 0) unlockAchievement("pix_coco_marigold");
  if (val > 180 && powCnt > 0 && plusCnt > 0) unlockAchievement("dis_aladdin_wish");
  if (val <= 30 && opsOnly.length > 0 && [...uniqueOps].every(o => o === "-" || o === "/")) unlockAchievement("dis_aladdin_street_rat");
  if (wasFirstTry && noEdits && elapsedMs >= 60000) unlockAchievement("dis_lk_scar");
  if (noEdits && val >= 50 && val <= 99) unlockAchievement("dis_moana_welcome");
  if (val === 23 || val === 19) unlockAchievement("pix_mi_2319");
  if (val === 32) unlockAchievement("dis_froz_snowman");
  if (currentMode === "campaign" && (powCnt > 0 || factCnt > 0)) unlockAchievement("pix_up_adventure");
  if ((currentMode === "campaign" || currentMode === "qu0x9") && val >= 150) unlockAchievement("mov_sky_save_world");
  if (val > 200 && powCnt > 0 && divCnt === 0) unlockAchievement("bway_wicked_gravity");
  if (val < 50 && opsOnly.length > 0 && [...uniqueOps].every(o => o === "+" || o === "*")) unlockAchievement("bway_wicked_popular");
  if (plusCnt >= 2 && minusCnt === 0) unlockAchievement("bway_bom_hello");
  if (mulCnt + powCnt >= 4) unlockAchievement("bway_chi_razzle");
  if (factCnt > 0 && plusCnt === 0 && minusCnt === 0) unlockAchievement("bway_sor_stick");
  if (clean.length >= 12 && clean.length <= 16) unlockAchievement("mov_sor_cell");
  if (val > 0 && val % 60 === 0) unlockAchievement("mov_anch_60");
  if (val >= 200 && wasFirstTry && noEdits) unlockAchievement("mov_anch_ron");
  if (opsOnly.length >= 4 && [...uniqueOps].every(o => o === "+" || o === "-")) unlockAchievement("mov_anch_brick");
  if (wasFirstTry && factCnt > 0 && divCnt > 0) unlockAchievement("mov_db_bold");
  
  if ((val % 4 === 0 && val > 0) || /\+4$/.test(clean)) unlockAchievement("mov_stm_gouda");
  if (factCnt > 0) {
    achSession.sessionFactsUsed++;
    if (achSession.sessionFactsUsed >= 2) unlockAchievement("snl_dsp_skeletons");
  }
  if ((currentMode === "sandbox" || currentMode === "weekly100") && (val === 69 || val === 88 || val >= 90)) unlockAchievement("mov_sb_boats");
  if (val <= 5) unlockAchievement("mov_zoo_ants");
  if (val <= 3) unlockAchievement("tv_sc_bebeh");
  if (val === 69 || (elapsedMs <= 4000 && (factCnt > 0 || powCnt > 0))) unlockAchievement("tv_b99_title");
  if (wasFirstTry && val % 10 === 7) unlockAchievement("tv_tl_barbecue");
  if (plusCnt > 0 && mulCnt > 0) {
    achSession.plusMulStreak = (achSession.plusMulStreak || 0) + 1;
    if (achSession.plusMulStreak >= 3) unlockAchievement("tv_tl_futbol");
  } else {
    achSession.plusMulStreak = 0;
  }
  if (/\([^()]*\+[^()]*-[^()]*\)|\([^()]*-[^()]*\+[^()]*\)/.test(clean)) unlockAchievement("tv_sc_fold_cheese");
  if (divCnt >= 2 && plusCnt >= 1) unlockAchievement("tv_pr_calc_zone");
  if (elapsedMs <= 5000 && powCnt > 0) unlockAchievement("tv_st_engage");
  if (powCnt >= 2 && mulCnt === 0) unlockAchievement("math_two_pows_no_mul");
  if (Math.abs(val) > 10 && String(Math.abs(val)) === [...String(Math.abs(val))].reverse().join("")) unlockAchievement("math_fact_of_pow");
  if (Math.abs(val) > 120 && mulCnt > 0 && powCnt > 0) unlockAchievement("math_all_three_big");
  if (opsOnly.length > 0 && plusCnt === 0 && minusCnt === 0) unlockAchievement("math_no_add_sub");
  if (typeof hasNestedParentheses === "function" && hasNestedParentheses(clean) && parenCnt >= 2 && binOps.length >= 1) unlockAchievement("math_three_parens");
  if ((clean.match(/\d/g) || []).join("").includes("23")) unlockAchievement("math_ends_fact");
  if (clean.startsWith("(") && /\d$/.test(clean)) unlockAchievement("math_starts_paren");
  if ((clean.match(/\d/g) || []).join("").includes("24")) unlockAchievement("math_ends_pow2");
  if ([..."123456"].map(n => (clean.match(/\d/g) || []).join("").split(n).length - 1).includes(3) && [..."123456"].map(n => (clean.match(/\d/g) || []).join("").split(n).length - 1).includes(2)) unlockAchievement("math_ends_minus2");
  if (val >= 8 && Number.isInteger(val)) {
    const cr = Math.round(Math.cbrt(val));
  }
  if ([13, 21, 34, 55, 89, 144, 233, 377].includes(val)) unlockAchievement("math_target_fib");
  if (val >= 22 && val <= 99 && val % 11 === 0) unlockAchievement("math_target_mult11");
  if (val >= 25 && val % 25 === 0) unlockAchievement("math_target_mult25");
  if (val >= 300) unlockAchievement("math_target_over_300");
  if (plusCnt >= 2 && plusCnt === mulCnt) unlockAchievement("math_plus_eq_mul");
  if (divCnt >= 2 && plusCnt === 0 && minusCnt === 0) unlockAchievement("math_div_chain");
  if (opsOnly.length >= 5 && parenCnt === 0) unlockAchievement("math_zero_parens_5ops");
  if ((clean.match(/\d/g) || []).join("").includes("44")) unlockAchievement("math_implicit_mul");
  {
    const exDigits = (clean.match(/\d/g) || []).map(Number);
    if (exDigits.length >= 3) {
      const exCounts = {};
      let exSum = 0;
      for (const d of exDigits) { exCounts[d] = (exCounts[d] || 0) + 1; exSum += d; }
      if (noEdits && wasFirstTry && exDigits.every(d => d % 2 === 0)) unlockAchievement("monk_no_edits_5");
      if (exDigits.length >= 4 && exDigits.every((d, idx) => idx === 0 || d >= exDigits[idx - 1])) unlockAchievement("monk_sorted_dice");
      if (exDigits.filter(d => d >= 4).length >= 3 && new Set(exDigits.filter(d => d >= 4)).size >= 3) unlockAchievement("pix_mi_mike");
      if ((exCounts[3] || 0) >= 2) unlockAchievement("pix_nemo_mine");
      if ((exCounts[2] || 0) >= 2) unlockAchievement("mov_stm_tampons");
      if (currentMode === "daily" && new Date().getDay() === 5) unlockAchievement("tv_psych_pineapple");
      if (new Set(exDigits).size >= 3 && parenCnt === 0) unlockAchievement("tv_psych_magic_head");
      if ((exCounts[5] || 0) >= 3) unlockAchievement("math_three_5s");
      if ((exCounts[4] || 0) >= 3) unlockAchievement("math_three_4s");
      if ((exCounts[3] || 0) >= 3) unlockAchievement("math_three_3s");
      if ((exCounts[2] || 0) >= 3) unlockAchievement("math_three_2s");
      if (currentMode === "qu0x9" && exDigits.filter(d => d >= 7).length >= 2) unlockAchievement("math_q9_all_high");
      if (currentMode === "qu0x9" && val > 100 && (exCounts[9] || 0) >= 1) unlockAchievement("math_q9_use_9");
      if (!exCounts[1] && !exCounts[2]) unlockAchievement("mov_stm_first_string");
      if (val >= 200 && exSum >= 22) unlockAchievement("mov_bttf_heavy");
    }
  }

  // --- MOVIE QUOTES PACK TRIGGERS (750 -> 777) ---
  if ((currentMode === "campaign" || currentMode === "qu0x9") && parenCnt === 0 && puzzleMissesBeforeWin >= 1) unlockAchievement("mov_vb_dont_want_life");
  if (divCnt > 0 && powCnt > 0) unlockAchievement("mov_vb_oop_de_oop");
  if (currentMode === "campaign" && achSession.puzzleClears >= 4 && wasFirstTry) unlockAchievement("mov_vb_not_play");
  if ([7, 14, 21, 28].includes(val) && opsOnly.length > 0 && [...uniqueOps].every(o => o === "+" || o === "*")) unlockAchievement("mov_vb_just_football");

  if (achSession.sessionSolves >= 4 && achSession.sessionModes.size >= 2) unlockAchievement("mov_mg_get_in_loser");
  const _nowMq = new Date();
  if ((_nowMq.getMonth() === 9 && _nowMq.getDate() === 3) || val === 103) unlockAchievement("mov_mg_october_3rd");
  if ((currentMode === "daily" || currentMode === "elite") && noEdits) unlockAchievement("mov_mg_cool_mom");
  if (val > 0 && val % 30 === 0) unlockAchievement("mov_mg_already_raining");

  if (achSession.hadBigMissOnPuzzle) unlockAchievement("mov_stm_ugly");
  if (currentMode === "reverse" && noEdits) unlockAchievement("mov_stm_illyria");

  if (wasFirstTry && elapsedMs >= 600000) unlockAchievement("mov_bttf_chicken");
  
  const _cdLeft = (typeof countdownEndTime === "number") ? (countdownEndTime - Date.now()) : -1;
  if (_nowMq.getMinutes() === 4 || (currentMode === "countdown" && _cdLeft > 0 && _cdLeft < 10000)) unlockAchievement("mov_bttf_clock_tower");

  if (val >= 88 && elapsedMs <= 15000) unlockAchievement("mov_sky_ron_wilson");
  if ((clean.match(/\d/g) || []).join("").includes("55")) unlockAchievement("mov_sky_i_glow");
  
  if (currentMode === "campaign" && val >= 100) unlockAchievement("mov_sky_welcome");

  if (puzzleMissesBeforeWin >= 1 && elapsedMs >= 300000) unlockAchievement("mov_mulan_flower");
  if (achSession.hadOffByOneOnPuzzle && /(\+1|-1)(?!\d)/.test(clean)) unlockAchievement("mov_mulan_grain_rice");
  if (val > 150 && /(4!|5!)/.test(clean)) unlockAchievement("mov_mulan_stone_dragon");

}

function recordTimedSprintComplete(formatStr, finalMs, prevBestMs, isNewRecord) {
  if (isNewRecord && prevBestMs !== null) unlockAchievement("timed_pb");
  if (achSession.timedRunMisses === 0) {
    unlockAchievement("timed_clean");
    
  }
  if (formatStr === "5" && finalMs < 60000) unlockAchievement("timed_sub60");
  if (formatStr === "5" && finalMs < 35000) unlockAchievement("pop_game_gotta_go_fast");
  if (prevBestMs !== null && Math.abs(finalMs - prevBestMs) <= 2000) unlockAchievement("timed_photo_finish");
  if (prevBestMs !== null && !isNewRecord && (finalMs - prevBestMs) <= 1000 && finalMs >= prevBestMs) {
    unlockAchievement("pop_office_atrm");
  }
}

function recordGolfHoleAchievements(diff) {
  if (diff >= 5) unlockAchievement("math_ends_plus3");
  let key = null;
  if (diff <= -3) key = "albatross";
  else if (diff === -2) key = "eagle";
  else if (diff === -1) key = "birdie";
  else if (diff === 0) key = "par";
  else if (diff === 1) key = "bogey";

  if (currentMode === "dailygolf") {
    if (diff <= -3) unlockAchievement("golf_daily_albatross");
    if (diff === -2) unlockAchievement("golf_daily_eagle");
    if (diff <= -1 && achSession.puzzleMisses === 0) unlockAchievement("pix_rat_ego");
  }
  
  if (currentMode === "golf" && achSession.prevGolfHoleDiff !== undefined && achSession.prevGolfHoleDiff >= 0 && diff <= -1) {
    unlockAchievement("tv_pr_get_on_feet");
  }
  if (currentMode === "golf") achSession.prevGolfHoleDiff = diff;

  if (key) {
    const c = incAchCounter(`golf_${key}`, 1);
    for (const n of [1, 5, 25]) {
      if (c >= n) unlockAchievement(`golf_${key}_${n}`);
    }
  }
}

function recordGolfRoundAchievements(roundDiffs, totalRelative, courseId = null) {
  const coursesDone = incAchCounter("golf_courses_done", 1);
  for (const n of [1, 2, 3, 5, 10, 15, 20, 25, 50]) {
    if (coursesDone >= n) unlockAchievement(`golf_course_${n}`);
  }
  if (courseId && totalRelative <= 0) {
    if (typeof golfStats === "object" && golfStats) {
      if (!golfStats.courseUnderPar) golfStats.courseUnderPar = {};
      golfStats.courseUnderPar[courseId] = true;
      localStorage.setItem("qu0xGolfStats", JSON.stringify(golfStats));
    }
    unlockAchievement(`golf_par_course_${courseId}`);
    const underParCount = Object.keys((golfStats && golfStats.courseUnderPar) || {}).length;
    for (const n of [5, 10, 15, 25]) {
      if (underParCount >= n) unlockAchievement(`golf_underpar_${n}`);
    }
  }
  if (totalRelative < 0) unlockAchievement("pop_friends_the_one");
  if (totalRelative < 0 && (roundDiffs || []).filter(x => x >= 1).length >= 3) refUnlockKind("golfbroken");
  if (totalRelative <= -50) unlockAchievement("golf_round_minus_50");
  if (totalRelative <= -40) unlockAchievement("golf_round_minus_40");
  if (totalRelative <= -30) unlockAchievement("golf_round_minus_30");
  if (totalRelative <= -20) unlockAchievement("golf_round_minus_20");
  if (totalRelative <= -10) unlockAchievement("golf_round_minus_10");
  if (totalRelative === 0) unlockAchievement("pop_simp_flanders");
  if (totalRelative >= 18) unlockAchievement("golf_round_plus_18");
  if (totalRelative === -7) unlockAchievement("golf_lucky_7");
  if (totalRelative === 8) unlockAchievement("golf_eight_ball");

  if (Array.isArray(roundDiffs) && roundDiffs.length === 18) {
    if (roundDiffs.every(d => d === 1)) unlockAchievement("golf_bogey_bob");
    if (roundDiffs.every(d => d <= -3)) unlockAchievement("golf_all_albatross");
    if (roundDiffs.every(d => d === -2)) unlockAchievement("golf_all_eagle");
    if (roundDiffs.every(d => d <= -1)) unlockAchievement("golf_all_birdie");
    if (roundDiffs.every(d => d === 0)) unlockAchievement("golf_all_par");

    const albs = roundDiffs.filter(d => d <= -3).length;
    const eags = roundDiffs.filter(d => d === -2).length;
    const birds = roundDiffs.filter(d => d === -1).length;
    const pars = roundDiffs.filter(d => d === 0).length;
    const bogs = roundDiffs.filter(d => d >= 1).length;

    if (albs >= 1 && bogs >= 1) unlockAchievement("golf_good_round");
    if (bogs === 0) unlockAchievement("pop_game_victory_royale");
    if (albs === 0 && eags === 0 && birds === 0) unlockAchievement("golf_cardio_only");
    if (albs >= 1 && eags >= 1 && birds >= 1 && pars >= 1 && bogs >= 1) unlockAchievement("golf_all_vibes");
    if (albs >= 3) unlockAchievement("pop_hg_happy");
    if (albs + eags >= 5) unlockAchievement("inc_syndrome");
    if (birds >= 6) unlockAchievement("mov_anch_classy");
    if (bogs >= 10) unlockAchievement("golf_double_bogey_energy");
    if (pars >= 12) unlockAchievement("pop_lebowski_abides");

    const front9Arr = roundDiffs.slice(0, 9);
    const back9Arr = roundDiffs.slice(9);
    const front9 = front9Arr.reduce((a, b) => a + b, 0);
    const back9 = back9Arr.reduce((a, b) => a + b, 0);
    if (front9 < 0 && back9 > 0) unlockAchievement("golf_front_nine");
    if (front9 > 0 && totalRelative < 0) unlockAchievement("pop_caddy_cinderella");
    if (front9Arr.every(d => d <= 0)) unlockAchievement("golf_front9_clean");
    if (back9Arr.every(d => d <= 0)) unlockAchievement("golf_back9_clean");

    const thru17 = roundDiffs.slice(0, 17).reduce((a, b) => a + b, 0);
    if (thru17 < 0 && totalRelative > 0) unlockAchievement("pop_office_scotts_tots");
    if (thru17 < 0 && roundDiffs[17] >= 1) unlockAchievement("pop_game_blue_shell");

    if (roundDiffs[0] >= 1) unlockAchievement("blunder_golf_bogey_first");
    if (roundDiffs[16] >= 1 && roundDiffs[17] <= -1) unlockAchievement("pop_game_what_a_save");
    if (roundDiffs[15] >= 1 && roundDiffs[16] >= 1 && roundDiffs[17] >= 1) unlockAchievement("golf_club_lake");
    if (roundDiffs[0] >= 1 && totalRelative <= -10) unlockAchievement("golf_frosty_start");
    if (roundDiffs[17] <= -3) unlockAchievement("pop_game_finish_him");
    if (roundDiffs[0] >= 1 && roundDiffs[17] >= 1) unlockAchievement("golf_fore");

    let parkourCount = 0;
    let bogStreak = 0, eagStreak = 0, birdStreak = 0, parStreak = 0;
    for (let i = 0; i < 18; i++) {
      const d = roundDiffs[i];
      if (i > 0) {
        const prev = roundDiffs[i - 1];
        if (prev >= 1 && d <= -1) parkourCount++;
        if (prev >= 1 && d === -2) unlockAchievement("golf_bounce_back");
        if ((prev <= -3 && d >= 1) || (prev >= 1 && d <= -3)) unlockAchievement("golf_jekyll_hyde");
      }
      bogStreak = d >= 1 ? bogStreak + 1 : 0;
      eagStreak = d === -2 ? eagStreak + 1 : 0;
      birdStreak = d === -1 ? birdStreak + 1 : 0;
      parStreak = d === 0 ? parStreak + 1 : 0;
      if (bogStreak >= 5) unlockAchievement("golf_bunker");
      if (eagStreak >= 3) unlockAchievement("pop_hg_shooter");
      if (birdStreak >= 5) unlockAchievement("golf_twitter");
      if (parStreak >= 6) unlockAchievement("pop_game_npc_energy");
    }
    if (parkourCount >= 3) unlockAchievement("pop_office_parkour");
    if (roundDiffs.every(d => d <= 1)) unlockAchievement("mov_mulan_mountain");
  }
}

function syncAllProgressAchievements(silent = true) {
  let changed = false;
  const tryUnlock = (id) => {
    if (unlockAchievement(id, silent)) changed = true;
  };

  const campMilestones = [1, 5, 10, 15, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900, 1000];

  const campCleared = typeof campaignStars === "object" && campaignStars ? Object.keys(campaignStars).length : 0;
  for (const n of campMilestones) {
    if (campCleared >= n) tryUnlock(`camp_clear_${n}`);
  }

  const q9Cleared = typeof qu0x9ClearedLevels === "object" && qu0x9ClearedLevels ? Object.keys(qu0x9ClearedLevels).length : 0;
  for (const n of campMilestones) {
    if (n > 1 && q9Cleared >= n) tryUnlock(`qu0x9_clear_${n}`);
  }

  let dailyTotal = 0;
  if (typeof getValidDailyCount === "function") {
    dailyTotal =
      getValidDailyCount(bestScores, true) +
      getValidDailyCount(lockedReverseDays, false) +
      getValidDailyCount(bestEliteScores, true) +
      getValidDailyCount(lockedDailyGolfDays, false);
  }
  const dailyEffective = Math.max(dailyTotal, getAchCounter("daily_solves"));
  for (const n of [1, 3, 5, 10, 25, 30, 50, 75, 100, 150, 200, 365, 500]) {
    if (dailyEffective >= n) tryUnlock(`daily_solve_${n}`);
  }

  if (typeof computeDailyStreaks === "function") {
    const { currentStreak, bestStreak } = computeDailyStreaks();
    const maxStreak = Math.max(currentStreak || 0, bestStreak || 0);
    for (const n of [3, 7, 14, 21, 30, 45, 60, 75, 100, 365]) {
      if (maxStreak >= n) tryUnlock(`daily_streak_${n}`);
    }
  }

  let bestWeeklyCount = 0;
  let fullWeeksCompleted = 0;
  if (typeof weekly100Data === "object" && weekly100Data) {
    for (const wk of Object.values(weekly100Data)) {
      if (wk && typeof wk === "object") {
        const cnt = Object.keys(wk).length;
        bestWeeklyCount = Math.max(bestWeeklyCount, cnt);
        if (cnt >= 100) fullWeeksCompleted++;
      }
    }
  }
  for (const n of [1, 5, 10, 25, 33, 50, 75, 90, 100]) {
    if (bestWeeklyCount >= n) tryUnlock(`weekly100_prog_${n}`);
  }
  if (fullWeeksCompleted >= 1) tryUnlock("weekly100_full_1");
  if (fullWeeksCompleted >= 3) tryUnlock("weekly100_full_3");
  if (fullWeeksCompleted >= 10) tryUnlock("weekly100_full_10");

  if (typeof golfStats === "object" && golfStats) {
    const coursesDone = Math.max(
      getAchCounter("golf_courses_done"),
      Number(golfStats.rounds || 0),
      golfStats.courseBests ? Object.keys(golfStats.courseBests).length : 0
    );
    for (const n of [1, 2, 3, 5, 10, 15, 20, 25, 50]) {
      if (coursesDone >= n) tryUnlock(`golf_course_${n}`);
    }
    if (golfStats.courseUnderPar && typeof golfStats.courseUnderPar === "object") {
      const upKeys = Object.keys(golfStats.courseUnderPar).filter(k => golfStats.courseUnderPar[k]);
      for (const cid of upKeys) {
        tryUnlock(`golf_par_course_${cid}`);
      }
      for (const n of [5, 10, 15, 25]) {
        if (upKeys.length >= n) tryUnlock(`golf_underpar_${n}`);
      }
    }
    const golfPairs = [
      ["albatross", Math.max(getAchCounter("golf_albatross"), Number(golfStats.albatrosses || 0))],
      ["eagle", Math.max(getAchCounter("golf_eagle"), Number(golfStats.eagles || 0))],
      ["birdie", Math.max(getAchCounter("golf_birdie"), Number(golfStats.birdies || 0))],
      ["par", getAchCounter("golf_par")],
      ["bogey", getAchCounter("golf_bogey")]
    ];
    for (const [k, cnt] of golfPairs) {
      for (const n of [1, 5, 25]) {
        if (cnt >= n) tryUnlock(`golf_${k}_${n}`);
      }
    }
  }

  const globalSolved = typeof getGlobalTotalQu0xSolved === "function" ? getGlobalTotalQu0xSolved() : 0;
  const totalSolved = Math.max(getAchCounter("total_solves"), globalSolved);
  for (const n of [5, 10, 15, 25, 50, 100, 200, 224, 250, 300, 500, 750, 1000, 1500, 2000, 3000, 5000]) {
    if (totalSolved >= n) tryUnlock(`math_solve_${n}`);
  }

  const ts = getAchCounter("timed_solves");
  for (const n of [1, 5, 10, 15, 25, 35, 50, 75, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500]) {
    if (ts >= n) tryUnlock(`timed_solve_${n}`);
  }

  checkMetaSecretAchievements(silent);

  if (changed && silent) {
    renderAchievementsUI();
  }
}

function checkProgressAchievements(incrementSolve = true, solvedExpr = null, solvedVal = null) {
  if (incrementSolve) {
    incAchCounter("total_solves", 1);
    if (currentMode === "daily" || currentMode === "reverse" || currentMode === "elite" || currentMode === "dailygolf") {
      incAchCounter("daily_solves", 1);
    }
    if (currentMode === "timed") {
      incAchCounter("timed_solves", 1);
    }
    const exprToUse = solvedExpr !== null ? solvedExpr : (typeof isSlotMode === "function" && isSlotMode() ? buildStringFromSlotTokens() : (expressionBox ? expressionBox.innerText : ""));
    const valToUse = solvedVal !== null ? solvedVal : (currentMode === "weekly100" ? Number(evaluationBox ? evaluationBox.innerText : NaN) : target);
    if (exprToUse) {
      recordWinExpressionAchievements(exprToUse, valToUse);
    }
  }
  syncAllProgressAchievements(false);
}

// Saves from older versions may hold "true" instead of a time, so those show no date
function achEarnedLine(when) {
  if (typeof when !== "number" || when < 1e12) return "";
  const date = new Date(when).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  return `<div class="ach-card-date">Earned ${date}</div>`;
}

function renderAchievementsUI() {
  const grid = document.getElementById("achGrid");
  const label = document.getElementById("achProgressLabel");
  if (label) {
    const count = countUnlockedAchievements();
    label.innerText = `(${count} / ${ALL_750_ACHIEVEMENTS.length})`;
  }
  if (!grid) return;
  const q = (document.getElementById("achSearchInput")?.value || "").trim().toLowerCase();
  const cat = document.getElementById("achCatFilter")?.value || "all";
  const state = document.getElementById("achStateFilter")?.value || "all";

  const filtered = ALL_750_ACHIEVEMENTS.filter(a => {
    const isU = Boolean(unlockedAchievements[a.id]);
    if (cat !== "all" && a.cat !== cat && !(cat === "popculture" && a.cat === "pop")) return false;
    if (state === "unlocked" && !isU) return false;
    if (state === "locked" && isU) return false;
    if (q) {
      const hay = (a.title + " " + (isU ? a.desc : "")).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Newest first: unlocked by date earned, then the locked ones in their usual order
  if (document.getElementById("achSortSelect")?.value === "newest") {
    filtered.sort((a, b) => (Number(unlockedAchievements[b.id]) || 0) - (Number(unlockedAchievements[a.id]) || 0));
  }

  grid.innerHTML = "";
  for (const a of filtered) {
    const isU = Boolean(unlockedAchievements[a.id]);
    const card = document.createElement("div");
    card.className = "ach-card" + (isU ? " unlocked" : " mystery");
    card.innerHTML = `
      <div class="ach-card-icon">${isU ? a.icon : "❓"}</div>
      <div>
        <div class="ach-card-title">${a.title}</div>
        <div class="ach-card-desc">${isU ? a.desc : "??? — Secret achievement (unlock to reveal)"}</div>
        ${isU ? achEarnedLine(unlockedAchievements[a.id]) : ""}
      </div>
    `;
    // Tapping an earned card replays its pop-up, so pop-ups can always be stacked
    if (isU) card.onclick = () => showAchievementToast(a);
    grid.appendChild(card);
  }
}

// ==================== FIRST-VISIT INTRO ====================
function showIntroOnce() {
  try {
    if (localStorage.getItem("qu0xSeenIntro")) return;
    const returning = localStorage.length > 0 && Object.keys(unlockedAchievements).length > 0;
    localStorage.setItem("qu0xSeenIntro", "1");
    if (returning) return;
  } catch (e) { return; }
  const box = document.createElement("div");
  box.className = "intro-overlay";
  box.innerHTML = `
    <div class="intro-card" role="dialog" aria-label="How to play">
      <h2>How to play Qu0x!</h2>
      <ol>
        <li><strong>Tap the dice</strong> to use them. Use every die exactly once.</li>
        <li><strong>Add operators</strong> (+ - * / ^ ! and parentheses) between them.</li>
        <li><strong>Hit the target</strong>, then press Submit. Exactly right is a Qu0x!</li>
      </ol>
      <button type="button" class="action-pill-btn">Let's play</button>
    </div>`;
  box.querySelector("button").onclick = () => box.remove();
  document.body.appendChild(box);
}

// Sandbox settings fold away on phones so the dice and buttons stay on screen.
function foldSandboxSettings() {
  const panel = document.getElementById("sandboxPanel");
  if (!panel || panel.querySelector(".sb-fold")) return;
  const fold = document.createElement("details");
  fold.className = "sb-fold";
  fold.open = !window.matchMedia || window.matchMedia("(min-width: 601px)").matches;
  const sum = document.createElement("summary");
  sum.textContent = "⚙️ Board settings";
  while (panel.firstChild) fold.appendChild(panel.firstChild);
  fold.prepend(sum);
  panel.appendChild(fold);
}

showIntroOnce();
foldSandboxSettings();

// Konami Code & UI Easter Egg Listeners
(function initEasterEggListeners() {
  const konamiSeq = [
    "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown",
    "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"
  ];
  let konamiIdx = 0;
  // Phones have no arrow keys: swipe up up down down left right left right, then tap twice
  let swipeIdx = 0, touchStart = null;
  document.addEventListener("touchstart", (e) => {
    touchStart = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null;
  }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (!touchStart) return;
    const dx = e.changedTouches[0].clientX - touchStart[0], dy = e.changedTouches[0].clientY - touchStart[1];
    touchStart = null;
    const move = Math.max(Math.abs(dx), Math.abs(dy)) < 30 ? "tap"
      : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : (dy > 0 ? "ArrowDown" : "ArrowUp");
    const want = swipeIdx < 8 ? konamiSeq[swipeIdx] : "tap";
    swipeIdx = move === want ? swipeIdx + 1 : move === "ArrowUp" ? (swipeIdx === 2 ? 2 : 1) : 0;
    if (swipeIdx === 10) {
      swipeIdx = 0;
      unlockAchievement("pop_game_konami");
      triggerBarrelRollEffect();
    }
  }, { passive: true });

  document.addEventListener("keydown", (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === konamiSeq[konamiIdx]) {
      konamiIdx++;
      if (konamiIdx === konamiSeq.length) {
        konamiIdx = 0;
        unlockAchievement("pop_game_konami");
        triggerBarrelRollEffect();
      }
    } else {
      konamiIdx = k === konamiSeq[0] ? 1 : 0;
    }
  });
})();

document.addEventListener("DOMContentLoaded", () => {
  ["achSearchInput", "achCatFilter", "achStateFilter", "achSortSelect"].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", renderAchievementsUI);
      el.addEventListener("change", renderAchievementsUI);
    }
  });
  const openStatsBtn = document.getElementById("openStatsBtn");
  if (openStatsBtn) {
    openStatsBtn.addEventListener("click", () => {
      syncAllProgressAchievements(true);
      renderAchievementsUI();
    });
  }
  const soundBtn = document.getElementById("soundToggleBtn");
  if (soundBtn) {
    soundBtn.addEventListener("click", () => {
      unlockAchievement("ui_mute_enjoyer");
    });
  }
  const helpBtn = document.getElementById("openHelpBtn");
  if (helpBtn) {
    helpBtn.addEventListener("click", () => {
      let modes = [];
      try { modes = JSON.parse(localStorage.getItem("qu0xRulesModes")) || []; } catch (e) {}
      if (!modes.includes(currentMode)) modes.push(currentMode);
      localStorage.setItem("qu0xRulesModes", JSON.stringify(modes));
      if (modes.length >= 5) unlockAchievement("new_odoyle");
    });
  }
  const themeSel = document.getElementById("themeSelector");
  if (themeSel) {
    themeSel.addEventListener("change", () => {
      achSession.switchedThemeRecently = true;
      achSession.sessionThemes.add(themeSel.value);
    });
  }
  syncAllProgressAchievements(true);
  renderAchievementsUI();
  updateModeRulesList(currentMode);
});


// ==================== NEW DAY ROLLOVER ====================
// Moves a tab that was left open over midnight on to the new puzzle
(function () {
  let seenDay = getDayIndex(new Date());
  let seenWeek = getWeekIndex(new Date());

  function checkNewDay() {
    const today = getDayIndex(new Date());
    const week = getWeekIndex(new Date());
    if (today === seenDay && week === seenWeek) return;
    const dayMode = ["daily", "reverse", "elite", "dailygolf"].includes(currentMode);
    const weekMode = currentMode === "weekly100";
    // Don't wipe an answer that's half typed; try again after it's submitted or cleared
    if ((dayMode || weekMode) && usedDice.length > 0 && !isCurrentPuzzleLocked()) return;

    const wasOnLatestDay = currentDay === seenDay;
    const wasOnLatestWeek = currentWeekIdx === seenWeek;
    seenDay = today;
    seenWeek = week;
    maxDay = today;
    maxWeekIdx = week;
    if (wasOnLatestDay) currentDay = today;
    if (wasOnLatestWeek) currentWeekIdx = week;

    if (dayMode) {
      dailyGolfReplayingDay = null;
      populateDropdown();
      renderGame(currentDay);
    } else if (weekMode) {
      lastWeekly100SolvedNum = null;
      renderGame(currentDay);
      renderWeekly100UI();
    }
  }

  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkNewDay(); });
  window.addEventListener("pageshow", checkNewDay);
  window.addEventListener("focus", checkNewDay);
  setInterval(checkNewDay, 15000);
})();

// ==================== HIDDEN ACTION ACHIEVEMENTS ====================
const hiddenFeats = {
  reloaded: performance.getEntriesByType?.("navigation")[0]?.type === "reload",
  awayKey: null
};

function hiddenPuzzleKey() {
  return `${currentMode}|${currentDay}|${diceValues.join("")}|${target}`;
}

function checkHiddenFeats(misses) {
  const key = hiddenPuzzleKey();
  if (hiddenFeats.reloaded && misses === 0) unlockAchievement("new_off_and_on");
  hiddenFeats.reloaded = false;
  if (hiddenFeats.awayKey === key) unlockAchievement("new_be_right_back");
  hiddenFeats.awayKey = null;
}

(function () {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && usedDice.length > 0 && !isCurrentPuzzleLocked()) {
      hiddenFeats.awayKey = hiddenPuzzleKey();
    }
  });

  function tapCount(selector, needed, id) {
    let count = 0, last = 0;
    document.addEventListener("click", (e) => {
      if (!e.target.closest(selector)) return;
      count = Date.now() - last < 2000 ? count + 1 : 1;
      last = Date.now();
      if (count >= needed) unlockAchievement(id);
    }, true);
  }
  tapCount(".brand-logo", 3, "new_beetlejuice");
  tapCount("#creatorName", 1, "new_curtain");
  tapCount("#targetBox", 5, "new_talkin_to_me");
  tapCount("#achGrid .ach-card.mystery", 1, "new_spoilers");

  tapCount("#headerStreakBadge", 1, "new_thats_hot");
  tapCount(".brand-tagline", 1, "new_no_math");

  let asked = 0, askedAt = 0, emptyTaps = 0, emptyAt = 0, turns = 0, turnedAt = 0, lastArrow = null;
  document.addEventListener("click", (e) => {
    const now = Date.now();

    // The answer box only counts while it still shows "?"
    if (e.target.closest("#evaluationBox") && evaluationBox.innerText.trim() === "?") {
      asked = now - askedAt < 2000 ? asked + 1 : 1;
      askedAt = now;
      if (asked >= 1) unlockAchievement("new_the_question");
    }

    const key = e.target.closest("#buttonGrid button");
    if (key && key.textContent.trim() === "Back" && !isSlotMode() && !expressionBox.innerText.trim()) {
      unlockAchievement("new_nothing_here");
    }

    // Empty space: nothing to press there and no text of its own
    const blank = !e.target.closest("button, a, input, select, textarea, label, summary, .die, #toxicBarrel, #targetBox, #expressionBox, #evaluationBox, .brand-badge, .modal-backdrop, .ach-toast") &&
      ![...e.target.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    emptyTaps = blank ? (now - emptyAt < 2000 ? emptyTaps + 1 : 1) : 0;
    emptyAt = now;
    if (emptyTaps >= 10) unlockAchievement("new_anybody_there");

    const arrow = e.target.closest("#prevDay, #nextDay")?.id;
    if (arrow) {
      turns = arrow !== lastArrow && now - turnedAt < 5000 ? turns + 1 : 1;
      lastArrow = arrow;
      turnedAt = now;
      if (turns >= 10) unlockAchievement("new_stay_or_go");
    }
  }, true);
  // iPhones only report taps on plain areas when something around them listens for clicks
  [...document.body.children].forEach(el => { if (!el.onclick) el.onclick = () => {}; });

  let holdTimer = null, startX = 0, startY = 0;
  const stopHold = () => clearTimeout(holdTimer);
  diceContainer.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".die")) return;
    stopHold();
    startX = e.clientX;
    startY = e.clientY;
    holdTimer = setTimeout(() => unlockAchievement("new_hold_the_door"), 3000);
  });
  diceContainer.addEventListener("pointermove", (e) => {
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 12) stopHold();
  });
  ["pointerup", "pointercancel"].forEach(type => document.addEventListener(type, stopHold));
  diceContainer.addEventListener("contextmenu", (e) => e.preventDefault());
})();

(function () {
  document.getElementById("achSearchInput").addEventListener("input", (e) => {
    if (e.target.value.trim().toLowerCase() === "waldo") unlockAchievement("new_waldo");
  });

  // Game #1, reached with the arrows or the day picker (not while it is still today's puzzle)
  function checkFirstDaily() {
    if (currentDay === 0 && maxDay > 0) unlockAchievement("new_long_time_ago");
  }
  dropdown.addEventListener("change", checkFirstDaily);
  document.getElementById("prevDay").addEventListener("click", checkFirstDaily);

  let swiped = null;
  diceContainer.addEventListener("pointerdown", () => { swiped = new Set(); });
  document.addEventListener("pointermove", (e) => {
    if (!swiped || !e.buttons) return;
    const die = document.elementFromPoint(e.clientX, e.clientY)?.closest("#diceContainer .die");
    if (!die) return;
    swiped.add(die.dataset.index);
    if (diceValues.length > 1 && swiped.size === diceValues.length) {
      swiped = null;
      unlockAchievement("new_swiper");
    }
  });
  ["pointerup", "pointercancel"].forEach(type => document.addEventListener(type, () => { swiped = null; }));
  diceContainer.addEventListener("dragstart", (e) => e.preventDefault());
})();

// ==================== ON-SCREEN MESSAGES ====================
let noticeTimer = null;
function showNotice(message) {
  let el = document.getElementById("gameNotice");
  if (!el) {
    el = document.createElement("div");
    el.id = "gameNotice";
    el.setAttribute("role", "status");
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add("show");
  // Just under the answer box when it's on screen, otherwise near the bottom
  const box = expressionBox.getBoundingClientRect();
  const modalOpen = document.querySelector(".modal-backdrop:not(.hidden)");
  const under = !modalOpen && box.height && box.bottom > 0 && box.bottom < window.innerHeight - 90;
  el.style.top = under ? `${box.bottom + 8}px` : "auto";
  el.style.bottom = under ? "auto" : "24px";
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => el.classList.remove("show"), Math.min(7000, 2200 + String(message).length * 40));
}

// ==================== NEXT DAILY COUNTDOWN ====================
(function () {
  const note = document.createElement("div");
  note.id = "nextPuzzleNote";
  note.className = "hidden";
  document.getElementById("dayNavPanel").appendChild(note);

  function updateNextPuzzleNote() {
    const now = new Date();
    const dayMode = ["daily", "reverse", "elite", "dailygolf"].includes(currentMode);
    const solved = dayMode && currentDay === getDayIndex(now) &&
      (currentMode === "dailygolf" ? isDailyGolfBeaten(lockedDailyGolfDays[currentDay]) : isCurrentPuzzleLocked());
    note.classList.toggle("hidden", !solved);
    if (!solved) return;
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const mins = Math.max(1, Math.ceil((midnight - now) / 60000));
    const h = Math.floor(mins / 60);
    note.textContent = `⏳ Next puzzle in ${h ? `${h}h ` : ""}${mins % 60}m`;
  }
  setInterval(updateNextPuzzleNote, 1000);
  updateNextPuzzleNote();
})();
