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
  "qu0x9Cleared",
  "qu0x9CurrentLevel",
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
let qu0x9ClearedLevels = JSON.parse(localStorage.getItem("qu0x9Cleared") || "{}");
for (const k of Object.keys(qu0x9ClearedLevels)) if (Number(k) >= TOTAL_QU0X9_LEVELS) delete qu0x9ClearedLevels[k];
let currentQu0x9LevelIdx = (() => {
  const savedRaw = localStorage.getItem("qu0x9CurrentLevel");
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
  localStorage.setItem("qu0x9CurrentLevel", String(currentQu0x9LevelIdx));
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

  const puz = generateSolvablePuzzle({
    seed: seed + 99,
    diceCount: diceValues.length,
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

  target = puz.target;
}

function renderQu0x9LevelGrid(worldIdxOverride) {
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
  const clearedCount = Object.keys(qu0x9ClearedLevels).length;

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
  { id: "meadows", name: "🌿 3. Emerald Meadows", desc: "Two-Club Challenge • Use at most 2 distinct operator types (+, -, *, /, ^, !, ( )) per hole (targets 15–95).", ruleTag: "🏌️ Two-Club (Max 2 Distinct Ops)", seedBase: 10177, diceCount: 5, minTarget: 15, maxTarget: 95, blockedOps: [], requiredOps: [], maxOps: {}, maxDistinctOps: 2, parOffset: 3 },
  { id: "casino", name: "🎰 4. Royal Casino", desc: "High-Stakes Sevens • Every target is a clean multiple of 7 (21–210) AND Addition (+) is blocked — hit sevens without nudging!", ruleTag: "🃏 Multiples of 7 (21–210) • 🚫 No +", seedBase: 20297, diceCount: 5, minTarget: 21, maxTarget: 210, blockedOps: ["+"], requiredOps: [], maxOps: {}, targetMultipleOf: 7, parOffset: 3 },
  { id: "links", name: "🌬️ 5. Pebble Links", desc: "Coastal Winds • Must Use Parentheses ( ) on every hole — grouped shots required!", ruleTag: "⭐ Must Use ( )", seedBase: 20233, diceCount: 5, minTarget: 15, maxTarget: 105, blockedOps: [], requiredOps: ["("], maxOps: {}, parOffset: 3 },
  { id: "highlands", name: "⛰️ 6. Highland Heather", desc: "High Country • The dice go all the way up to 9, with every operator open (targets 18–150).", ruleTag: "🎲 Dice 1–9", seedBase: 70713, diceCount: 5, dieMax: 9, minTarget: 18, maxTarget: 150, blockedOps: [], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "canyon", name: "🏜️ 7. Red Rock Canyon", desc: "Power Shot Mesa • Must Use Exponent (^) on every hole (targets 60–210).", ruleTag: "⭐ Must Use ^", seedBase: 30347, diceCount: 5, minTarget: 60, maxTarget: 210, blockedOps: [], requiredOps: ["^"], maxOps: {}, parOffset: 3 },
  { id: "volcano", name: "🌋 8. Caldera Crest", desc: "Magma Vents • Must Use Factorial (!) on every hole (targets 24–160).", ruleTag: "⭐ Must Use !", seedBase: 80831, diceCount: 5, minTarget: 24, maxTarget: 160, blockedOps: [], requiredOps: ["!"], maxOps: {}, parOffset: 3 },
  { id: "skyline", name: "🏙️ 9. Metro Skyline", desc: "Double-Tap Towers • Must repeat at least one operator 2+ times per hole (targets 20–135).", ruleTag: "🔁 Double-Tap (Repeat an Op)", seedBase: 11131, diceCount: 5, minTarget: 20, maxTarget: 135, blockedOps: [], requiredOps: [], maxOps: {}, mustRepeatOp: true, parOffset: 3 },
  { id: "groundhog", name: "🦫 10. Punxsutawney Pines", desc: "Same Day Again • Your first and last dice must have the same value (targets 10–110).", ruleTag: "🔁 First Die = Last Die", seedBase: 0, diceCount: 5, minTarget: 10, maxTarget: 110, blockedOps: [], requiredOps: [], maxOps: {}, parOffset: 3, holes: GOLF_FIXED_HOLES.groundhog, matchEnds: true },
  { id: "atoll", name: "🏝️ 11. Four-Die Atoll", desc: "Island Sprint • 4 dice per hole & Max 1 Subtraction (-) for crisp precision (targets 8–72).", ruleTag: "🎲 4 Dice • ⚠️ Max 1 -", seedBase: 50581, diceCount: 4, minTarget: 8, maxTarget: 72, blockedOps: [], requiredOps: [], maxOps: { "-": 1 }, parOffset: 3 },
  { id: "oasis", name: "🌴 12. Mirage Oasis", desc: "Exact Ratios • Must Use Division (/) on every hole (targets 10–95).", ruleTag: "⭐ Must Use /", seedBase: 16579, diceCount: 5, minTarget: 10, maxTarget: 95, blockedOps: [], requiredOps: ["/"], maxOps: {}, parOffset: 3 },
  { id: "glacier", name: "❄️ 13. Frostbite Ridge", desc: "Frozen Bunker • Multiplication (*) is blocked — rely on +, -, /, and ^ (targets 12–95).", ruleTag: "🚫 No *", seedBase: 40459, diceCount: 5, minTarget: 12, maxTarget: 95, blockedOps: ["*"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "graveyard", name: "💀 14. Reaper's Graveyard", desc: "Cursed Catacombs • Every target is below zero (-130 to -18). Dig deep!", ruleTag: "⚰️ Negative Targets", seedBase: 23417, diceCount: 5, minTarget: -130, maxTarget: -18, blockedOps: [], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "savanna", name: "🦁 15. Serengeti Plains", desc: "6-Die Safari • Six dice per hole with Max 1 Division (/) & wide targets (40–190).", ruleTag: "🎲 6 Dice • ⚠️ Max 1 /", seedBase: 12163, diceCount: 6, minTarget: 40, maxTarget: 190, blockedOps: [], requiredOps: [], maxOps: { "/": 1 }, parOffset: 3 },
  { id: "dunes", name: "🐪 16. Sahara Dunes", desc: "Product Quota • Max 1 Multiplication (*) on giant desert targets (80–240).", ruleTag: "⚠️ Max 1 *", seedBase: 14387, diceCount: 5, minTarget: 80, maxTarget: 240, blockedOps: [], requiredOps: [], maxOps: { "*": 1 }, parOffset: 3 },
  { id: "eightmile", name: "🎤 17. 8 Mile Municipal", desc: "Rhyme Scheme • Use exactly 4 operators: the 1st and 2nd must match, and so must the 3rd and 4th. ! and ( ) are free (targets 10–120).", ruleTag: "🎤 Rhyme Scheme (AABB)", seedBase: 0, diceCount: 5, minTarget: 10, maxTarget: 120, blockedOps: [], requiredOps: [], maxOps: {}, parOffset: 3, holes: GOLF_FIXED_HOLES.eightmile, rhymeOps: true },
  { id: "tundra", name: "🧊 18. Permafrost Peak", desc: "Sub-Zero Grouping • No Exponents (^) & Max 1 Multiplication (*) (targets 20–145).", ruleTag: "🚫 No ^ • ⚠️ Max 1 *", seedBase: 17681, diceCount: 5, minTarget: 20, maxTarget: 145, blockedOps: ["^"], requiredOps: [], maxOps: { "*": 1 }, parOffset: 3 },
  { id: "cosmos", name: "🪐 19. Astral Observatory", desc: "Dual-Op Orbit • 5 dice & Must Use BOTH Multiplication (*) and Division (/) on every hole (targets 20–135).", ruleTag: "⚖️ Must Use Both * & /", seedBase: 19961, diceCount: 5, minTarget: 20, maxTarget: 135, blockedOps: [], requiredOps: ["*", "/"], maxOps: {}, parOffset: 3 },
  { id: "bayou", name: "🐊 20. Cypress Bayou", desc: "Swiss-Army Swamp • Unique Ops Only: use +, -, *, /, ^, and ! at most ONCE each per hole (targets 15–115).", ruleTag: "⚠️ Max 1 of Each Op (+ - * / ^ !)", seedBase: 60779, diceCount: 5, minTarget: 15, maxTarget: 115, blockedOps: [], requiredOps: [], maxOps: { "+": 1, "-": 1, "*": 1, "/": 1, "^": 1, "!": 1 }, parOffset: 3 },
  { id: "harbor", name: "⚓ 21. Ironclad Harbor", desc: "6-Die Gauntlet • 6 dice with No Parentheses ( ) allowed (targets 30–210).", ruleTag: "🎲 6 Dice • 🚫 No ( )", seedBase: 18797, diceCount: 6, minTarget: 30, maxTarget: 210, blockedOps: ["(", ")"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "nebula", name: "🌌 22. Nebula Observatory", desc: "Deep-Space Reactor • 6 dice & Must Use BOTH Factorial (!) and Division (/) on every hole (targets 30–180).", ruleTag: "🌠 6 Dice • ⭐ Must Use ! & /", seedBase: 24571, diceCount: 6, minTarget: 30, maxTarget: 180, blockedOps: [], requiredOps: ["!", "/"], maxOps: {}, parOffset: 3 },
  { id: "avalanche", name: "🎿 23. Avalanche Alley", desc: "Downhill Run • Use your dice from highest to lowest (targets 10–150).", ruleTag: "⛷️ Dice High → Low", seedBase: 0, diceCount: 5, minTarget: 10, maxTarget: 150, blockedOps: [], requiredOps: [], maxOps: {}, parOffset: 3, holes: GOLF_FIXED_HOLES.avalanche, descDice: true },
  { id: "citadel", name: "🏰 24. Obsidian Citadel", desc: "Strict Rationing • Max 1 Addition (+), Max 1 Multiplication (*) & No ( ) (targets 15–110).", ruleTag: "🚫 No ( ) • ⚠️ Max 1 + & *", seedBase: 20983, diceCount: 5, minTarget: 15, maxTarget: 110, blockedOps: ["(", ")"], requiredOps: [], maxOps: { "+": 1, "*": 1 }, parOffset: 3 },
  { id: "redwood", name: "🌲 25. Sequoia Grove", desc: "Timber Trail • Left-to-Right Dice Order Lock: play all 5 dice in exact left-to-right order (targets 12–110).", ruleTag: "🔒 Left-to-Right Dice Order", seedBase: 15601, diceCount: 5, minTarget: 12, maxTarget: 110, blockedOps: [], requiredOps: [], maxOps: {}, diceOrderLocked: true, parOffset: 3 },
  { id: "alchemist", name: "🧪 26. Alchemist Lab", desc: "Potion Synthesis • Only !, /, and + allowed (No *, -, ^, or ( )) on targets 10–110!", ruleTag: "⚗️ Only !, /, + Allowed", seedBase: 25693, diceCount: 5, minTarget: 10, maxTarget: 110, blockedOps: ["*", "-", "^", "(", ")"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "skeleton", name: "🏴‍☠️ 27. Skeleton Cove", desc: "Cursed Waters • No +, *, or ( ) allowed — survive using only -, /, ^, and ! (targets 15–120).", ruleTag: "☠️ No +, *, or ( )", seedBase: 26813, diceCount: 5, minTarget: 15, maxTarget: 120, blockedOps: ["+", "*", "(", ")"], requiredOps: [], maxOps: {}, parOffset: 3 },
  { id: "fjord", name: "🧲 28. Magnetic Poles", desc: "Polarity Shift • Must alternate Even & Odd dice values in order (Even→Odd→Even… or Odd→Even→Odd…) on targets 15–115!", ruleTag: "🧲 Alternating Even/Odd Dice", seedBase: 13367, diceCount: 5, minTarget: 15, maxTarget: 115, blockedOps: [], requiredOps: [], maxOps: {}, alternateParityDice: true, parOffset: 3 },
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
const GOLF_SCENES = {"windmill":["data:image/png;base64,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","#5a9fea","#49ab3f"],"zen":["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAADwCAMAAABG801ZAAAATlBMVEX/////6ND/2Lz/yKj08Nzu7u7o7+jL5Jy/5v+oyXp93FqMyFqfuKiavWz/mrhfqLhfnjovjzr/ilzAOStPijA/ijo/biYvangrKysUJA/I1dYkAAAL4UlEQVR42u3b6YLiOA4AYMNWpcYzcg+1k2a23v9FF3I6tizLVwgg/UqHlBN/WL5Cq/9IFIUSAgEUQAEUQAkBFEABFEAJARRAARRACQEUQAEUQAkBFEABFEAJARRAATxw/HcOASzRKzFUwldGqISvjFCJX5mgEr8yQSV+ZYJK/MoElfiVCSrxKxMUQAGs7pckKIACWN8vRVAABVAAj+eXICiApYDntwo2ILtEARRAARRAARRAARTAQwmeBVAABfCJBc8CKICPFDwLoAA+UvAsgEWCZwEsEjwLYJHgWQCLBM8CWCR43gPwr8vl8pqEOcWodJQXAfQI8wp5Z0DbMLuENwcsDx/wfngRwD0BewH0Afuw2haw73tpgT5gf2YB9kMIYBLgdYiVr5c+cIti9YGTWo8B9r34eYADiAM4EW2baN+/rl90kjEAXfwUnkU4gJd7sxRApA/s+6uVziMg1knOcC+YwGWAczaP6fzXOpwEAM8CGPBZsnk7csyjzAsPHVUAL+uAbAO6rO8B2IcBb4fkUg4fet8KEBkm+YDu7LAfC3wfQHyekQzoNrvXBowutK7WPIWRwkjevgVgeKFwteYp3D4wCBjd+nrOFKYXWuNmwdysEgaR9wG8kDtNax8ogJFBBO+snEHkNMT95Gk9vKBnT9S1LxN4TZ0LxvP3rlAADwbYP6/aJRnwlJXC4yCOAt463dN7AgZQkgDHUeu1AfsagJ7ldeXrT68KOO5RVUlhBHCZdp4E0G5VvEHEmrafXgiwt/Ny2kw5NQG8PH0H6AOOdbHzy610agq7nSQ2jelPLwZ4cjZTWgM+cdijodPbTfnlAfY1BpGXA1zepEUrzWqBRLN7taWc8ybtJIC5fWCPV9pK8auV75LCJ2arsVJcAHMn0pvfvtRZiUzX9u8BaA/IccCeD9if3giQO4j0JwGMAxIbqizAqTXfDzsB9FHsdbVf1tqf3v26TlLYRfGWhdaIvhmQBr8nFywFRFBIwPuUaBmQuingzQGHqeEGEFtXb/YWpynlLNjJKGyVRa+rccBOACeU0Lq6xzZnu+75BZP38Dg70h5gYG+xewFBCrDP3o0hht7xbOcDdq+WwvgYkArYu6PM6OcCAjzpYEy8CKoAGNpmvHltAeEeT9kIUUBqEOVvqPah8WTwGq4Fi28kfIEUjmxOT5dwd6SRskavERA2fnfCJ99Q9VuN1UKd//GRux8INuCNDLbxAjvSNOB4ST4gOIBeHJaq22slUgh4UMLQTOuIgHBUP0zwOID9gQWJ6X71HWmiAAgD3vrd47bBjlox7QgIIcBxYD9sFncdJcgE7ItT+IYyDuIuYI/5HYeww6LiDyy5P/EFHHD5heVBh5IuFHsDrmrjkb13GPA7gmDXRQUjb9KoX6h+DHE/+bEeXtCzgAIOrZEAhI/HxrTMdOnmc2ilb3VZ67+s6mygy3zoAU4oLMDtKDz6/a9dFPC5hNbORxcEdJfFrQGnOJbf5tF8v+HkBnB6k7ZSfAxt0APsQ4B4Crsjx3MAdl534vGNZ+dKL2/SUBVeCywGhKP44T1yh51036R91Ab01Mi18JH98Lha2RoBnH/exgFcSoXnA4S0CE89NofWDyxTACEREB7uB5ADCJtW43VhU4pfrWGWl8KQDPhP/WjrN1eEBJxSPBUQVzsyIEA24J2w9iDybIAARYDj4RsDggCWAALsCjhsqL4QIEAtQKgCSKkdERAqAkKFFA6p4TvSwVgI2Btce01dSMDhIfmA7uTnQsyeKwBCdUCA6oC3pywBjOStu6GaCAiVAaEJIBSkMDQGhJqAAEcCtFFyBxEGIFQDBGgFiK/qjgIYJkwDhKMBfhBl1QWECoAADQHnw8MCQilgLT6IpV0KICQMIjHAxhNo2A0Q+IA2CtHsDgAINYPVajiA8CyAAI0A8Upb4wm1ocr/Mh4NCIcEhGcBBGgHSFaaTmF4EkCAhwEuWww7AcamMfh0JpK+bJTPz3/qA8IhAYEPmNCqboCx+2YATtdiG6oPBNwQEoBJaTkBsgxLAeHhgMABhEzA+O3zAJcUhhTAGhuqpGAIMHVg2ALSj1AGGETZFRBowPSR1QcMP0U6IKyAkAZYZ0OVEEQBoRJg4EkyAGEGJPq1nQEhCJg1t8MBq7XAaYtBUSh7DiIroQeYOTlGAL9ukbqhSgBCDuDX1/3wa4zqgIAAQiXAr000A6TKWtVsQOyBsgHBBcxfntmAtwfUU6CKeSmcBaj1/ez0MBZg6PtNBYQNYC7e/RkWQI3F5knT+60UwKWtWWo2oP/F2uFmULzyFmCO2xIjoKZifqZGgFbe6igg/v36gHFGTpv9isT9GW6AOh5eZ14fEFOLAa6xcHi0OYAMtyU+PzUz5s48tqFqp/s1BkjnbT4g0gOxAAmpQPAB7c68EmAsb0sBKUQfMA0uG1Bjkwz8cGqud8DQ1IRWqwEYQtwAZtHlAi6HHMDpMAAYU6sFiPWK/rCjs6IAMF7psbneASmUfQDdSdAGUOdHY8BbDBuqxwC0GVP+QgCr/MWjAO+HygxxP2nWw0BZw+fjIO5d68ZUmlk4hn/R1zp/wbh2DhyQf+1QEZQiBDhfoIZH8lDG2/gFoNeSKltAjuDTAWoU0OBNeHOHaUpJqhwOUNcHvD2Vm8LjnbACMEDDBzRNADUfUPMB8T7QYIAaQSEL8LFDdX0KQIMB6lECzUAeINGEXcCwiwsYF2wKGCgTAdQYoIkDumWNn7tlPQGgwQBDRfqA6CBq2gEGH20PQF0EiKTddCE6jQsDagIwmsLBZ/MATREgvwFigKESPcBopVFAK8Wt7pALGHg6HqDeBTB85+RWEwDUCKCpDWhqA2r9jQUP0K0I3mqsFnpdm6tGdmO4/SkCiD9fU8BvKj4/56P4fbMANQao8RGdGpBomVaAG6s/sVgBR0WquFgKGySFNQ6ITsoDy+JMQFMKSMOtgPPRcn0uoEEAdQqgIZbFF1qGCajZgAw6F9BmxG9qTWhjGwDG2c7iARoeoGkNyNZDAH1D4wNSueYBDhuq6BjB25jIBjSZgAl6OOBs6HUb1BaUiQGaXEDtA5qWgEl8IcCRMAHQhAGXHWlkmz4M6I7zF3quhQKaDMBEvjDgTGh8QHrGGwb0Jj8XNPGzAPHJL+uqMj8C8E9rcuhtrccANRMQGXoMPr28ltpwAVP0fn5+Pj9/fghBH1BzAImXSu4LKh/QcABNZhOkr0n3GwC5gmxAHQW8rq0xCoil8CEAfxbAnwJA902RtarlASLfAAfQ5OUwrewDKqUigj+FLdAHjLwXRt8xm+3L4HaAiU1QKY5gSR9IjQGBF+sMQMMArNYEqVE4AkiHOwq7aYev3xi/TAgCEsvii94F0BUsAfRmMQigYQAa/6cdDEATB+ToZCBvCbP9PD4shQ0D0CCAxv+dTRyQI1jlku/02TS+FvZulFzpy5zjqk3jybmEY/xdZviN8hU9rdqt7rUKyTac97Lq1lg1qnzTRsrbkXbpkE2YCrVRLZrPv6GoeJf4OxELzt5GrVxbhf1FXpH/pkSdZvzNi5bZpHQFQQfn73A4V9bqBwJwdb4l+gKlCwU5bCRlu7phV1S/hyp6tCw6n7EdYPuvQOXfuhRvg8h6BnPAC1Tud1NJbzVsAZjcANOBVV7huXp/TIEatgesXoDWKuuvUb4/1shshgf0iX6uMv6eaH6/fsXP4OfGRrh7/Ys/VxklBP1+//7163fkDH4Ob4MHA0Q/VulFEH5DkGfwcwHBQoDGvhoD5DxDCPD3b9fGP4OfqwS4r6/GARl3OUwLfKjvfFqZ2oL4GWuIZvtVqmLbj1VqSQWTQMZ0uiGBqfmxtgEzimoi6M+kWwoVla23gFmC/9Zvfs0qWcxrIoA5pbVYC+9oUA1f5ZdXfzfmME0s4VNVVGDd/cAdG1G9T1VpkRV3pL3b7oVQUrDi/RldZvY7kaK7tvrTNF1V41tBXy1F38rVVWilGytX5f0lXWyQrWFd9tH1P1S7P+/jP6zp5/w2Zo/bHo2h8HnUDvd93lIZf6gedeNj/mH6t6L0Dt/5gx2aFvp/29ML31ahx+IAAAAASUVORK5CYII=","#ffc8a8","#9abd6c"],"meadows":["data:image/png;base64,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","#5a9fea","#49ab3f"],"casino":["data:image/png;base64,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","#1a0410","#0b5a32"],"links":["data:image/png;base64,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","#7aa8c8","#c9bd72"],"highlands":["data:image/png;base64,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","#a894cc","#5f9042"],"canyon":["data:image/png;base64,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","#f07838","#cc7c3e"],"volcano":["data:image/png;base64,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","#160604","#342826"],"skyline":["data:image/png;base64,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","#0c1230","#286a40"],"groundhog":["data:image/png;base64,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","#a8c0dc","#e2eaf2"],"atoll":["data:image/png;base64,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","#5a9fea","#2ec4c6"],"oasis":["data:image/png;base64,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","#ff9a6a","#f0c882"],"glacier":["data:image/png;base64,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","#7ab8e4","#dcecfa"],"graveyard":["data:image/png;base64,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","#0a0a12","#2b2e32"],"savanna":["data:image/png;base64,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","#e85a3a","#cc9a36"],"dunes":["data:image/png;base64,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","#6ab8e8","#eebc6c"],"eightmile":["data:image/png;base64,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","#0a0a14","#34343a"],"tundra":["data:image/png;base64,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","#0e1c3c","#e4eef8"],"cosmos":["data:image/png;base64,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","#06061c","#2c215c"],"bayou":["data:image/png;base64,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","#14241c","#38522f"],"harbor":["data:image/png;base64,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","#2a4258","#4a3420"],"nebula":["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAADwCAMAAABG801ZAAAAP1BMVEX////u7u7o6PT/sC6ftP9P2P862LD/WsgqergaaoCKOrgaOoroKDygKpBaGnoUJA8zGGAqElAeBkAUBDAKAiDLvnJRAAANu0lEQVR42u2c6UKrOBSATzvMqOki3N73f9ap0iIkZ80Coeb8UoQ0+XL2UOFvHQKw1geVHQ/+Ntl2QxrA2cU0uN3v0CwopZfQTLhJA9gANoCJnwe/ASD8atWAZk4NYKWb1tA2DdwxQPg1+wZNYdfWwMaw4chJC/ayU9A08DXXCfWv5Vj1hsMKSBNHPL6Aam/Znj8e1yPYraAdUDnAyvtz63/+8fgguMOuWVfDPkwANwYCO01jjse1CTaA0gq7qDdPAGCPAI/HWlRwpxrYAGbiV4Ag7Kw5BbUBzDRdqDlRPB5VBKF1Y9IAtnbWTK6jhPxqJVgXQLhO8gT475c0gBbte8oPv9UJwmYAIR+/64zfSLBpYDw/G0FoANMAJq1rryflV8YD1hxHYPUHf9IU2ABgtx8T7nhF04TgAODx1weR65UiiAI8evyO9bGASBeFq5FpFO4DpvJjya9CFYRoeEsMELELzB+PS4Jr1HNQ6LGrKFojJcdiAdZeEEMyvxkpga4whA4g7ArgVSmyfv39e7lchDF+foYX0cDrVU9QwHsZRTveawBU45OV63KxETwT/M7VZXeQzk+BRglwageeSYDnSt6A6tYFOPG7dDoFjAFYmwkb+SEEAQF40fGjAZ5/EcBrA2gFCDJABcUzC/Bc0+uVd4C3ucx/u0b4QC1AluFZAHi+1SRA/sUO8PsVJjXBEOHjM9cCCKVHudrzQLjqVZBSwrMIMCTYbaR+XSaASNyNUsEffjzA89bWqbwpkRnLDyiCmQB22/vAOB20mPCF5ne+//iPL/cZnVdVwXQ1Tce1MsCYwHD6kmJ2nkHZLD5woncNCT5mlFkFT08p5SjV4Do23CoAwoPfdAEH+ECYm18sQVAATfZ1F70CLn7F+Y0Ms/OLJKh1GmkAlTnM2fudBnhHmJ1fHEGz1y2HLxQOYAF+UQQhG7+LRa5mgiYkewR4uRQgaARoRNGdENkKIINqLYBmEidctvGBfpU2I5XFhkvY4+lEIoSCPR17rRZvyzc9wJMohkcKN8UMBYjGPdL47hKvgDKaUw6CUDQIKwMMPvjNAvCkFt0jJQCmNFzMSvj8UCXAk0VUj2jR5KxE0KChMmQa4E3D72SXm9ljpgG09FNJNjqA3RKhDPBURnICTOlnaQAyQQQFeFpDtAAhN78rygaYVg0bhm8ev1geoL+1y6yBCS3V2JMlEiC64PdR1tBAiAAY29JHXKS1Fnl4QRW+99wYs2lg5KGIoJyagW8ewKWJ4fysBMlH1m/pW7RTM7Yy2r6nEGSeSWnhFwSoHh2ZoBmgBNN7CiR+UIMGKj7CmO9RAGV9ZPR2i1O5eIDRHXgUoWSd00XR8uv0gSUIPpb7zeF5HwFmdlnjOreKwoUAsj3Q5W0Emfnld9DEnhcDSCAM3jIAnMySmC52vxpA+jiccouJAAWEJQBCaYAiVCq38S/pcsfX00BkEQI/hKBQiWgJlmgmlAMIkfr3QAaI/jH9mCoBlnmR9KQCeA+73fOH95Ol9CsPEDa0YEV1N1L7Etq6IxlCfEP6lqSAUAaeoIHv0QBnCIEFqH5BMMrAsyHjkmorwPe8LValDlJ3dlp+kL2YkwkSGMsDvJlQqPh1heB1MsEtAHpUoqjfivURrDrI8QNjGAH7ex2R7zKsiC/stKQrYNlv3GWEXoTfScNP3etZFWCxXIWzN4wRcs3DF/eeJtyqp3tKVUCxAb39l2br4nea5SrAtfnr+dZxXfzUR52rAISXAJh2eP4iGgiJaWARfgLAbp8mrANY039euJX7pwTFAN5+BcB8KlgG3y4S6RwA+RekkwD+oaX7U4fE6qD2zGiUyMlB7tVCLQR1b2glM4Q/e5DTWvKqANdDWBnAbncEmwaqvsLQAMbyiVZAeEWA3WLhm4SQcgC7VVUwh61XlLatb8MmYw/vSQG3G4AMGZu73EHhUOrTVUSAuhFK4EsA2FWihBbYJfRoRyYcorHgrsOImjSAs6VDA1hy6dAACvoHvAo2gElLF/nio0DtBV1OZYAsZKAFxAbQaHQRW8CM3TQwcWzYmZ9LAQjbAdyJnnatEml+49fNE17exgrzgqblr7q4rgFsQaRJA/jyAKG2KUPFAOEVFR6awTWAXdPAHW9ri8KJqt/2usCsoNHa6iSrAaxkxBwHRL98p+F3vWGTf+GwFx/S0pjW0m++JoMcDm8NYCLAL2kAEwFuwPDlAK4N8SUBohAL0TUDFCdaCcBpam+4bADwjZUKAS5leEjmSYMV3uBJHTgZgAMuuWYKengDK29KWRHgIEqGOYGO3mCU0hj98XyA9pmWABgJT4s2BzgMYPycsgIsQi9hyryGTQDTNzYDwLey8OwQZe0aAeazDr0zB2PwWhuicj53gPl9jEpgM3aCV7RN6HAYhm2mDUMV8pZoCBsAfIgM0Dn+d8WFQbzgfIzGIb4AOvEJl37BCNA5bwQX4lTgU/IzIV9e+dbAiJnI63GOhwg9KuiT9wvebd8X8Cku75mNiyyjd8EEnDfuhGdxyySjCfsD98GEv67gUOe3uOV8AxTzAWH562wQdCO8e+af4q8AWeZjZ0Jdwvj5BAOA86GfPnA5tr99j2kPmBr6y/dnMCPSewCHEJ4TH15oI24gPTZ/3BbjAM4ITkHEBYqCzMBhvkrUIUyJRoALe/sZCfcKPcYFdYbY9t+vYb4sEuAEZxaFERtwfehEfGPHJousaXA+alhgcTKWoUd2q8ccLYavx+7TARycCuCAWBpiLUs17LH1o6iD+4AiiyoxquuYZ6a4hLFhXDDGTwHwSXCRBzrO2NGQjAYQNDCHlgqTbYf0kDWEPgALxeSdSix6gM87l4k0sicOG9Khe4Lc6bA7R4jgwsRjvhFYKME+D09mErEo7uzH3fMqEdM+YylIP4jO73ErYJ4gyNw8X4B6FyzFxR2WFBoIgCgWHCAW2HFHjfsk1Hv1mPf3KhH0FixDJZ0ungwuUA9a1CqAY8od1MIolgEjiMZf/Zq/TPgF5HDY6pPB83Aqf0DsMFayYvUIVs7Ga+B3ahRoIJJB91S2T2U6pN+fR1hg6xSHO6OvWaAVNOo5grUMdNLLAkQzIxogUkUSxcoSoSaf+PGSgJcaVE4020Slk8arKW4lPbESCuDXdR9gz+4bpfhooKbizCP9A0JpiAAxx61IkomWCFH46wB+YIIDpAyTSLMoHcDi7zQSmNZMRFg680BbLXEAPzg5HJ4/kT0vlWHSXghtn4z9QK3Gkg6YSqfpjAwJNxzABav/MPkB+C06ddatcuDdJATKTTg4bG/4dJp1W1S4DtbMg/sB+PwpgEhvLW0blHdG3CQQ7lUfIcgcheoU4G1BtPBXoPMBzjHSFTiRQcuePihSgOrcqOIT0kcTi3WqJggAqukhABcM8VSWi9NcruFpKJC9QzlDYsMNWadRbUEPoIEeDvDJkP84Kk6T2a6voUA39FQf0VMfQZYZIyMJoAkfBXBEKCk8rR4Dqx4jwzprYSM+GuCIsGgtTJUbuIGqPFyYC4hnlvOQblY/FuB/j+SQTsGmnpic/yEqCr3NQJkDYCZJ0Ux3WAC00Pv8/DwcPj8ZgmzlSOUYmiz33pGm9cuR6sX0AYgYK3b25wDt/L4BGghqsly5nf19D8ToF2+gWNDTFH2RCvg5AfwUADJpAVtasjoKUiau2CxTjO0ZcyAB3r+/LhD8VGggdYCAtQrVOgp8mmjXL0Lb2QNGv6zxCX7/BwCRoMyP7CGoDS/0oyCrquIMWG2gaoAfBoC8fMwB4sW5IrUgEYOigR90XWQD7ZkYy97xU4ZkAujxw9prioMDusQDTbSWk3aLfvWcE5wXwkofaMKHEZSzN6bEA6xki1i9WPWFxTvf/f+wZ9N4LSw2YeT6gWvyA9ZTIZr86sXnueMjjeGjGxO5j+o7ANXaiE0hD8HIg0YF4miGUy8r1phEZ/1E+DiVE9yC6HmR13QH8x0oYl1H2kc3dVNjnbUiIoy3ABG35Vdw8iMmdVQ+E5mB+26/iHh6GQ+RclAvF3GNrzjE1ugXugH9qZx/nuR6XgF1eLC2kb+I/b0bQ4Db/N0YQoMc08IQ3lHrxWNEycjNAUAqiMSivRfeSA//DklPL5scLCA3yEauA0gHALFnJpX1Vh3yv6kklcUR47PnmyUBavxXqoaEX/Wyz2DgZiC9nrs9QL5PLRxxYt+VE4KUdD6e5iUHRZ6jB9g7DT+uTy2kGfiXDYUs0uhENDZgB0glKZtMDoRaUcqTbJucF6CoYUnmIVSzP28mCN0KIRUdFLvsFE6yAEDBvwjvugktBub1NqFtIKRagp9eF6AuQuBJqta1ha+3KYdaYxVCIbvi3tH5JSDphoqg61WeXG9HuQEaQmyYQXEZugsB9vyrw0JLUlhHPoC9HSAZv/hGkFABuvAr/3xJYQozfC6REaAqAaCSFGWIkK0KcFMzOQy+Hhi0BN2gBoi9XsMnKboQoeQ3VzYg6l6LpvAlvQXgsA3ACNcwIQQqo2P7KhZN2QYg3wey+Aa+0TwerLte/xxWV2eZTyLA3rDjfIy1mSKQx+WsT7akikpNcXpLw1SbXWivd9p81AuLDqAPw9m8SrVS11tUezWAwo46Nb+vebzI94W3E4jdG1lXnHLUSA0c9KbGvhKRaGegnXGQ6UgPOsOMjdmGMUEfzLPBSzL0QRgK7fmmAJO3c3BKfv3/lulWiLrz+wcAAAAASUVORK5CYII=","#0a0220","#331860"],"avalanche":["data:image/png;base64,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","#5a9fea","#ffffff"],"citadel":["data:image/png;base64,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","#08060e","#262232"],"redwood":["data:image/png;base64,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","#1f4a2a","#467c32"],"alchemist":["data:image/png;base64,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","#372458","#43322a"],"skeleton":["data:image/png;base64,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","#04141c","#7e6e50"],"fjord":["data:image/png;base64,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","#c83848","#ccdcf0"],"moonshot":["data:image/png;base64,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","#02030a","#9a9eb0"],"championship":["data:image/png;base64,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","#ffc83a","#49ab3f"]};
// The same kind of picture for Campaign (one per world) and the other arcade games.
const MODE_SCENES = {"reverse":["data:image/png;base64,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","#1a2234","#43342b"],"elite":["data:image/png;base64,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","#0e1c14","#334224"],"weekly100":["data:image/png;base64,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","#161638","#bcb8d2"],"campaign0":["data:image/png;base64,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","#5a9fea","#bd8f50"],"campaign1":["data:image/png;base64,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","#3a4256","#424856"],"campaign2":["data:image/png;base64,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","#ff9a5a","#cca262"],"campaign3":["data:image/png;base64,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","#5a9fea","#49ab3f"],"campaign4":["data:image/png;base64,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","#4a2a24","#332420"],"campaign5":["data:image/png;base64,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","#5a9fea","#62b046"],"campaign6":["data:image/png;base64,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","#9ad0f8","#2a6a34"],"campaign7":["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAADwBAMAAACDA6BYAAAAMFBMVEX////m8v//8qDu7u7U6PzE3vrMzN3/0j+ayPhqmug6asjoSDzoKDyKWjJVRDMaOooZMtxaAAAGGElEQVR42u2dMY+zNhjH/wZapUMl+ALV6X23dkHKF6BStluydO/WtWNGxoxd389wy6nVbRkYur4V0rtHUfsBkirLSQdJh1wSMLYxBhz37vFwCgbsH//nsYHH2MeOcDt5IEACJEACJEACJEACJEACJEACJEBpCpyg+Ajg29xZBfcfr39dBNzHFR1dBIwFv1wC3At/OgQYS367AriXbjgCGCu2XADcKzcdAIxbtjveSYrVn8lqNnP2VrcqshmSFYJkJAsLMrwu8iEDAGTFysWnmSJDgQAIUAArBwEzvApY+zlwG2nmaAOugAJIACQogCJzTMECVdWyU4ZLgHWkOq4LgDyRPQk9bQEvvWZQzxu7o37QOYqFnGIFgOJhDKCXBxMFww65tzAxa1o0O2c7ARh2zNdPaWuOdkddAKd++vS3cOlWxzrveDuhj0lrhqfrgpmoZwzffvAobWs1Xg8XHMIJJy0Wvv1rZ9rS7XiaLlgIu50BnHCiFrCbgsEYMcVUKaADsZmJUkANQGa8s7OEqZvxwcmZa+lqCHiyvP41jiw0H5+zZDjEZZ87SdhjLw3kECABEiABEiABvgPAXY+9FhVMNHLIxP9TwKPxTlIQ4miCveClJuBO+HIV2Oll3oSJj33ayJ3rCno2CtiJbhyJngtu+koYbDUuQvp23n6yf7cdX8FD5x3XVFrzkQA4R2iyTkHM2ALgpmN+NeW+BcBDs5UkehbuL6GeiTeiSuKNXhW+BcDDF87rAsD/S+vUsqeEmo1kU3lMKDp4YH8JNQFf4roTJsAPmjXk1m5FAUy/vo4tAP5Ra8cJ4D9qnln2s7G2FusPCE6R8wwBcPinSy3f/yrO//rnwQBf5r/fIckuAm7mugriF0s+eNicvswrEABr995JnnBYnz+qOKzx1SMc/ER07SVZks2M5Zue200+AuDL/BE4/P3d+sMaAO4f9Tzum98EHXbu+EtTOY6Jn6obchf81N5f546+dvpGD9nsk/ah1Z5vbtCIP3NNxVUfnI72sPCk44KtTcN3NvSRmz3ZdAB8mV9+3lsT0LoPxmMCPvVxwdzw6d+ze/eIRwW8OOE9evbV43TUmFWnbhj10lO4auLS+P3Ts9kJxo7HqKdwFrA0DzB49iwcuwvYQ0CLPhg7DJj3CHEFzjZfGtB+L4BBh4GgB1KQAAmQAAmQAAmQAAmQAAmQAAmQAAmQAAmQAAmQAPE+VrJ9TgHl/HsAAFveFK8d8VaACwhWghgaUGyjRWudHJ/o6GvRbKn2BvkusY0WbbIsoFpNo1k0W6q8QbGLt9FCa/mJBTTWq1jUTazwhtquRSotBJNnrQUynlOdJTUWqvVYJmnFrAvdQtSSXLyklQ+YpHzRrHFEazGTVKeq8+VeD011Tno1FAZYfkVLwlv1ssYLk1GiRImSc8lw6TEWApW5p9ymVooA4LgbFPBcJgtr02O5Tf2iFIiXS2b6FxaJCjruavnCE5v6srA+B5g/onLJTPfCmGSS8ZHxwNITt5KydvwRkczE/IVp8IkkrVlBoK+irOOONxWTQ2xN+IBt1GDlCCP19UWyF3ceIjJb4u16Got4Fha2LmgYMmkrjuTW+jfELSMLJ+l2gi4o6mzg4Tvq8Ibq6CSPuc1H4TcCJEACJEC87yj/FOg2Ibt5L24+nPkxcJ3L2qeyyzf8HRGrNTUA/ZifbmtamR+LZ4W1FVCviUV1zaoTFyolCSrrxAd8Vlxj1WZ8TSyqaVafWHEpqFlZqyA+P8EljwW4Zc7ZjK/JZz+qZqKUX+JG2U2xhYi6c0hKv1lfrZEY/eOvMm8zuh/jlv2gzwFMh14rqq+CElX7TxAas6P2p2U+ON6wtzp/Cn/q9q1ucDx6miFAAiRAS4/8OkMCJkMNQwCGl5grixSI5yBY1G9wxACw+szPom1rXBevlyEg7jJgw12d3ITsJygXLhWFD/ngeCU03qhDPK7BDU2oRnV4wDqhJLp53EXS0PxxVxFHMq5RvzrF4IcIEJIxju5pKx6w2aqL3XIeIAYUjXHYStuaB0Se/IX+NnwIEYUVZ/A0BmTsJhbRrY4ACZAACZAACZAA3xDgf+3/mWR0L9iYAAAAAElFTkSuQmCC","#1a3a8a","#c4defa"],"campaign8":["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAADwBAMAAACDA6BYAAAAJFBMVEX/4Ir80JjguHj4tHD0lFDweDjYkFo7kuC5RypqSiqUMx9aJBgEJYdzAAAEFElEQVR42u2dMW7bMBSGf1uKAW09QSC4cwEBuoAHHyBLlkyebKBTxhwho7fCnjxlSIbmAB16AQPauglCLpBuQp3I7WA7oR3LFEUyYuNfCIxIJMKP/yMf3xMtpXUOt482CEhAAhKQgAQkIAEJSEACEpCABCQgAQlIQAISkIAfFNA3++fuAJycOavg093rp4uAT/eCjg4CvvAZJawwBk/OxLbLD7HOveI4LG/DnIJPpSd6Cj5Kq3SAv/Ja+LF19r2nhFHehjEFnw+eOjBJfkrOmwZ8ll7gWqxmYWM2PhYFnytdooJNHK2+xMUPsJipLiPrRarqYnKwDZqYgATUiag7AyymlgFkbdDEjgD2Kl6jgi7NYqUp7Ne761OhjaMxcc/SHDkeBX1bNx6NKdizY+Gyjqqvwr6ygNXaMDcGe1YENAjo27n1bXAW92wIaBJQyOL6bq7FL4R9V4MFv//66ehGTh9gRE1AHNfdLSr4/ydNj1SQgAQkIAEJSEACEpCABCQgAQlIQAISkIAEJODHBByiyrZwg4BTKWHnYqYHqPcA0kBG2LmY6Snon5y/eZ5GUcOpFf3OdzcTN6B36oTlX+EdLpT5dp8p88vIt0C9CADmJVbuDEowhlMMZjXBpNuxImi8+jUukr1VFzdvMLwIQDzVAKu8X7wBTQF48bwS4UrweB6XiA6FxwMrb2h3V59759JgdiNOlXgFOUeUxF6UlPTY0o77Zi79GQMAlun65+r6aovA+7IWz4u9WOih8tG61vJSnz4jC5GFAFKRYPkQAquiIvvtwlqcoZtu82VuBAvCCOumG6b0Idxbo+lvfXSXWYhdYzes4OLbpWDl9mm25hPtu5jOmgMcb58+nGZIu9nBOs0GrO3TXfsWaHQMDhH/GgWXAuFOj/OvnWHDCo41SvmWAADJBNi2smDfUTCZu6Dg2JZ9j+ZFEHutnI+CiQsKFmXWHBtxg8fzro8dKxuyLwA/zEz1dQzko+ASyEdBbk7B9uHYaCnlT6Jdxhwq0aAkNmvdavVvma1TuNUxQpAjyBG8zJl57WRko2Cq1b+3I3EETFT7qDNJJPzhPkblUWLRzWQST1cAmtkTbwETUCk1ViqjggQ0BVjUKqKCBDQImFh0gzSxPmDoelannZMc8HZF9Q2Y2hG1AX6XcpKaede75iRwLic54O4SoQ79IAFtAhbWokGamIDVDk/pMhUkoHnASPE6FSSgYUBPuYAKMi82mxeXu7soYV7MvPgd8mJP4iGZFxPQNmBUs4wKEtAQoFe7kAoS0AxgpFFKBQloANDTKqaCzIv18+Jo3795EV4LLE2NmRczL9bLiz25n2ReTECrgJGBGjQxAe1FgwYiQpqYgPpOLqKCBLQH6BmrRBMT0J4b1HSEziv4D8UQBCVxYft3AAAAAElFTkSuQmCC","#f07838","#b9472a"],"campaign9":["data:image/png;base64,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","#140a2a","#33254f"],"campaign10":["data:image/png;base64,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","#f0a860","#5e8c50"],"campaign11":["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAADwBAMAAACDA6BYAAAAG1BMVEX////28uzv6+To5NzY1MzIyMi4tKzoSDwiIiLdW/rJAAACa0lEQVR42u3aPXaCQBDA8WEfeXqMvFzBC1h4gDS5Qmq7pKRMOu9BwxFyhJyAlxvYxke+WtldZBF0RvPfQhAUf87sLMuDbCG2mxOAAAECBAgQIECAAAECBAgQIECAADtarvjbKxH5euv5ULbQ5Ek/0Wn7JF+aBK72etnSIDBPrgMdoBe0lTngsue9NjAfMNg5CwE8FEJn4+SQcy4el+EDOXZGTv85KR6X4e4cE8HU3pYTQYC6Rdy5nQgCBNg3rm8nOUzs8v/7fdAhfrek+CQtu5vkMHXsv99GP3pzHz9ESRUDPFNrBm0mgpFWDdhKBJN7W2OpiqsBGf5390nmhcjzETlubA3UVXqGdYBNegCV+mCVHEAlYFOlzLQ0q7hJTPARVbw47orD/1750BVOK+NgmeZTvF9cykM/7whgefiKY8j3SmbUAAECvL4J6+czKQYIECBAgADlf9/IGftQ7tDraVJ89hTXYyNyS4oBAgQIkAd7xrTfLSkGCBAgQIAAAQIECBAgQIAAAcoVPwWsGMF5ISIvhoHF3qtF4Ly1MAgsvKU14DxYMQYsImtTDzOztbzqjnu+wPl75Wl0hsfkOBA4f+8I4TTx8wQt4Lq10GihwJ2iRqaskn3gzFsqZDgUXNR0ax2sKHXBfQETVoCWgJtg5dwtIrioCO685flbRHBZRbJR7oIxQQu424iI6ow1FLhgv+6MOhA4v5fulPucL+BMAhAgQIAArxyYPbbf3/18KIs8gf37JLXvr9UjWFMkAAECBAgQIECAAAECBAgQIECAAK8DmK2IIECAAAECBAgQIECAAAECBAgQIMCO9geAZmdjRhzhKQAAAABJRU5ErkJggg==","#e8e4dc","#d8d4cc"],"campaign12":["data:image/png;base64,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","#0c1420","#252d3e"],"campaign13":["data:image/png;base64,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","#6ab8e8","#ecbc6c"],"campaign14":["data:image/png;base64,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","#000000","#100c18"],"campaign15":["data:image/png;base64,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","#e87a5a","#7e9a58"],"campaign16":["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAADwBAMAAACDA6BYAAAALVBMVEX////P5vq/5Pya0Pj0yKB4uPJan+paqEo7kuAqeMh6alqKWjLoKDxaTEAiIiItgt3lAAAE8UlEQVR42u2du27bMBSGDxWjCpCFfIPATxAgr5DsWbp3SlZt7eile9dm6twpa6ElL2AgL1BBcxdqSeEEjdTBF0mk7OhCUozyE4gTyI74+ZA8PP+hJLJr8rsEBEAAAhCAAAQgAAEIQAACEIAABCAAAQhAAAIQgAAEIAABCEAvy0zCggAEIAABCEAAAhCAAATggIja3KkkMe6zBQuiwusmzjY/vgIWuxdPAbPKK9wMAAHYUHjl1UtAtnvxtYm5FQManIu/ENHTNwwSADoC/OR7wPqhvEfh1kvAWx3VTkBN7KOpM30mSRbMalCTkNj5wUoPeP7hD2BZnm+NDSfrbuYH/ODYwj0xebY8wVQ3ZcA5zb0GvKEbijxv4qs7nwFPHu24mYsDb/67dzMQLjCKN+XxxDFgt0F51Rsi6htuncRERI/tar677E4Wr3899QX8ek9EFMdERJft/MxVJ7LNd7/oCxhSiRZTa8xDbbLxlJd6NfsAzw+9+6v887Js8z6YjWTbct475I+UXMvjfsx9fvogWYux2EeTVDHrI6jqZ1qQDRdNYR/MuPp+ixJaVXVrjDjegsWt3VJb4f7z4NudEn53Vz0Vv6upzqjlWgKG9qOBcOKaJLJOEE3cguHIXXACEXU0bhdE6mM44Nm4o+TV08+ONtHi0jPLHW0sx37Xj788DIoXDEQKSng9W9aBxzPokdLZlvV48GVZ5z/fGTS03QXPD7ahGrAum7+Oi7LsElFvDXrWoJxMu2m923fwgw8OLPcw1FGHI3rBiUx10WiRwlQuEQ1t3Zh1/G4WchaWKl9gKQyAAATgm/GDeZKQz34wT4kST3Xxlm8swla6ON38Oh1B5M1Ik3EjlwG6OPdTF1dKYuXCE6O6OJmTf7q4Pl7MDxSzujj3UBcrjZx4PxenvgPm3kczqW+6+K+pyvK07khXnsWDvWKiwC1fd8I+gD1HSdqrB0OTaHbPfbiWv2kG6hkTBc75Og6UwG37dnf1bZqYCVLuGxk6+eSe9cGk4cjcogWN+M22kW/gYM0rHeLtHawX70F5xYTt14vXt5UOnoP1tjslOl7QO1gvdp1KcL9enLbsmmZ0sYUy/fVi5KhdzsWqbvMNME8bEmBzuedeWvdNbCOXPbMQFaizrMBCjl3dNriJV2RNt61cWrC3bnMEmFtK0QWWYpbcMzczRLe5sGBuLxEbjK/bHADmFnPZwQjXgppfL6YRr6Oe1HrxYN32XnXxwiLcYgFd/O51sZFgYZhug3A3ZSuoOgACEICeAq5sVr9CEwPw7d9fDF0MXYz14rd/fzF08dRnkoXV+heYiwEIQBe5mWtLlbd52ncw+Nlnbi1YZNqz4cOIhNSzWYWyHQ7j2iFifNDt+0VGQrFgkek1R3p6ja2BSNlcQz3EOAmhXW4qBDU8IF9KqX4ZmRHJugXXbIWyfxUREc/qFWt7kYh17VL7WN3YjG8+K8qDu7+k0FgoCxTkkqmy/ZLylbmetdzSVi3GS6tx0k7D1FqrmygVcnu0CGRpY/2D5X+zhnRqhaasWGxpmGbM+gYromaBmi0rzDSjjJPa8YqMa31RkBRUZHXDbdtP1LuZ1Pooa8gU80yvWGtBmlGRcVL7ZyGbE9ENV1QzUWTqUSG13WiE1HbQYfyP9jgSKRQ+mu2h6VAaqEWrPDvjYaTvKad+6DvmYgCOW/4D37l7orhZRRwAAAAASUVORK5CYII=","#5a9fea","#2a78c8"],"campaign17":["data:image/png;base64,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","#3a2438","#2c1e26"],"campaign18":["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAADwBAMAAACDA6BYAAAALVBMVEX/////8Mjo3MD/0j/YyKCftP+giGCKemJqaoo6SnpKOipCMyQiMFoQGjQREREHprOnAAAGEElEQVR42u2dv27bOBzHf2QdXBFYgPwGh+QFDCQPoMG33dAlnT21640ZPV62WzNdxuLyCM3gB2gAv0CCvoEJ2Gf40F7YQdKZoiiRlEiKzv2IopZkSfzw94f8ilYk8gT9ymYK+Sk2CTgr0xUAwDkkKyB9AZ2CFeUcklXJSSHC8pTzAYALwMQf6Aqgj4v3b0NYs4cFg/DFGYMI6Adw09hruqxv2h0waUt2pz2HusybADdaEw7s4iQOkN1OG4PT87iTJFk9+apEEzzz/L+5MhKbu5mFO0BNFO2Ui3XAxBugSQiq4KLpqOctfc3RDnXTgAx3u9x0c9jBnSngKlAa7yuenQ8Vg0kj41she3eDJkli0NHs4pVb80a94BNwE7tgTVDym5eFH/86AJw2AVr491S56AhwhVd1IboKn4CDX7GQJ5xZcAm4j45vgS7uqytGtlPvbsuluPLrIr4srgB+wQlMH2W0Pixny+DVX4gr6/AWzJy6+HJrc76tCcqyP60A+GVs4+KxdVXLsBaUuott5j+LCwt2qqli/a3fbqZ/Ko9dpgx1hLb0FYQ4kiCgm7KNHXDsGjCLxsUjl8OSUfmlUc1EkSRZLxdn/nGWvQCXEF8ZgddLIoVI/yCuPOot6DNf7RRmA2CMbg2XxcsYAP+I3YK/HbtY+Cd2wJ98AW6Hzt9MAzgeGnCJihoBX7+aUYroD+hiBAwfgxfoYgREwP9zN/MYD8sjuhgBERDVjHm5RjWDgAPHoOVMNLoYAREQAREQAREQAYdXM9c9ZqLRxRiDMPBMNLoYAREQAREQARHwGP7oauiyNlQz9yfvTE95g2rmCAG/3cO3+1ejqJ3NRL8mF59cwckVJkkfwEXoR269Ngvu97DfowVf99TH1X4VswUXsFjElMYYg64B9+W/o1UzN15mojEGwwEuhnhCp9MYvEAXIyACIiACIiACIuCx/eJ+g2oGAQeOwQAz0ehiBERABERABAw+1D0Xn2euLSLcmTDpDvjyLIManq+tnNXvojgTz29nwVnx+SDdlXFWNzLo7uIQyUbZYfmh+O7ZFPCw42gmg1ZZi3rXaqueqW8xmak2lJAvXxsAn81dJFfwUFhJhKQ/twA1nfQBAGiDt4ko9mbvD8und0bQDyYtMSnflw0WnPUL/JkEKYaYXXcy83cf9QwAR5J4C/lL3vLeJkcCDHUT9e1xZKLYqt7X71b90JgeFpnF1m6FCyYqY1B3fqI8vGNAtaGoG0uBs+qeefD9aY5tYRXQ2F1BTStb0/JFP6fANA3sVHRtFSpNhW6GaVyQGm/sZNb201MA0ckTv32a0lbtG2mNvHx1nDMfM1O3K62aj8UsrcOIuzPrLCGmLJXWzwpRc3Akz4c6wclpq8F5BxOZHsJhVBhMhCalHL8tPj/mspF+Ktrxsdj+exGk5fpt0ahr8XjOquvV40laP5+w/xpmAFC+IuG2GFioZTOZt7zhufXGUq5Tyx6WOwYUIyqrPZ6XCYClaV6ED2adBvbdtM4a/wFy5t9cba1UVc8qgpWHgzE0KpMUdd6Gr+KLKllnj3VnlixGWx3K/eQDtD26NqsajLZ3IcxplmiYv4P4CGJev2jiAPA3VN6WyoNHpZy0VLLXu6Z3HaceaFKDUYJqQo51PH/nucpx63Ux85gmabcgpsY4ad9uo1tgSHMz7LOsNjyWVPkI72Vl+imlxh4lnezF+x1OgHwukrpRxxXXV4Jl6zpxIus8kjbqvrqOXBfr+Qv1/l0BrA/f0w7B008TMs1D2N9U/UjleGDBJQ1vbQOVA4Lrm8z94dR3od5FvTFxKaWnFQKqtw93EZXEfNdqfdTA5MyrkZluJBn4D4x57U0KI3moYw583F+tCldzmQTIrT3IHUpBZiAWtCZkMOzPEFog+x1S3bibmg7Mo+rkVqjrYUWMXlbGbtI0P+hj9O0iHNPqSMIsgbjrJCaN61RZIfctGFLjdWl+UNaF8voagq5zJosF0rPllqGhW2faXzuJ39zVxD5XyC2NiUhf8We1e2X6jYUwGdMDyV9TTWOJ59kEm/nBLn0z8WhQeX6Q+R/ueIfx6gcFVpu7RLURKQAAAABJRU5ErkJggg==","#101a34","#e8dcc0"],"campaign19":["data:image/png;base64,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","#08081a","#2a1652"],"timed":["data:image/png;base64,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","#5a9fea","#c8503a"],"sandbox":["data:image/png;base64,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","#5a9fea","#f0d58a"],"qu0x9":["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAADwBAMAAACDA6BYAAAAMFBMVEX////06v//8qD/4GbwuODo3PzczfhqyP964Hr/sFqwmvCwiv+ftP+KeuD/ampqWsh7XA2zAAANLElEQVR42u1dv4/cxhX+yONa0gmSSMe9DvE/cIFcGKooeFUYQZBtLgGEFEoRqwuuMSwgjUo71QUIBEiNN0CUAL4i26QIboFsESBqhBzcy7jGMBDFWZ6Ek3y7d8cUJGfe/OTwx+6tEbI4kHvc4cfve+/NmzfkrJei6ubhWoKlbX71r6TLxFcH4HK200KvFKu9+egArhjAw1UEePg9YvAw9FYPIAV1LTGHhbCOHK2EmcNr+v1VlDhsGV8XqKvRv9oAD90YDM8N4DXvMFxxGwyTri9uEKABJP/XYSY8P4CHteVpYwvOXcN3ceZf2QcQJhYv3l9iAiVsr97lf+s6Sdv5iYBvEzg7wA+B54bh9vkCfLUJAGc+ADwPk9XLZjJlM4BXDpLzCNSnVgIphldJtTDTUlxbs/1z03JUCnAJ9ZdX1sMVSBY2S47PG+Cr0g+6dKuawnqNOwbdTVBvhB2D31+Am26frTyDQYNES8qPpjRJCpcC8JrrMCSVe+50CiBqBeBXtb+ahCVsTUVWHbazr9ocNGW47DRFKrnLHdWVq+hFzSAGi4XXHGKDMONFLZ951i7AKGx28kiDZVQm8ea+MynqFeek+S2VxOlSbVDWbFdz3BuIX6lniYE4THWjUKJvV3/WfFfEKJF4Wf0G++jVFb0NPr+y7zCMEfHNd3fNdyL9s07X4j2vbIMU33xUfv6Wob8+Gshn7pXa4H4183OBB+wSiNwQiYoNnSQJTfh2XWXa5bboFSnQFdUIL9eLgyZ88113QyLnEgMZlUbG6mEmstB3j+w/MpPIOJQZu+zgJM74ZOu7eRd4Ro5vAPjTxOAszA5FN9lrDtCAbzYEoAIE8FEJwtuUwFFjgMx8XlBuHhc7GoDAW3fJp7dDKdpQCvfQFCDDt6uDZwAoQmSGqCLca5xu6fDdfFz+vdnjWA2ckazrnltPUg1fbnslDIq2qHCI22b7qwQwUvDJ7FkAEp0LhK65jStABV/wUAb3PrH4+zLI9V/UROi7PtQo4Zs9VM4Z2Bp4/Vi2Q6/NMUlhgAzfTWp+61tb2ixm6w49ZL5SIIxazKhzfC/YxR5rQoemC96iLn+nMMR5nn+ESVsM5mrMJ6p79LYG9mRwC6rX71UQ2XcXmAUxgq8EnnQKQ7jrLrLvLrCK78mWCwe9raGCcOQ8neU7C7yr4NsauTki/jqQEeZqeG0AzAV+IePrKfRN2ZYoJCoIE0eRXTPqwkEYvicDTbWN5VOqJQ4lhHuOIvuOAudq3tTKO9VWDUQimcyzmLboNQYoCDy7qxtKGosaKYXI4uUdQeSwIcCICsyccMsFngyRIXxMRS6rZvsVBA5UfGlpSYicwRD+sYLIfgWBHyr4pi6dFT+pQPh66C6y70BgLvBNZezjWFHj5xUIc0fZc6DQng9GJEQXBsjw/VRMqPGZ9OVPyP4vR1Iq8xEBbM0MfQcCswMZ31TA1+/3bS19nkgcDknTXm2JQwBIR1TgJ7o6VaBFJ3zIWOoNqch/KbVCv5TA/9AI2MsV6k0pvNjQAIWYHhURm0bDk6SMQr+MwNxDsvtezwXq/dsBngRxdiQG6iHxEwuFwTPzv2IerNazj36c3xXH1y9z4f5JkebOTq9mhjcYAcAsS6hHAwDeszoMxtyMZzsAgI/z/3zL6XMYVLBzTnM77G0DAH5L/CSuATAg0T6To3cg+cd7sVMc7G9KnvI1FXlkHxoFTgQK48qpQd497jiemCu+E08KhJm15SJTCidVGSQEekMq8HUtvnQ6teSDQUF1ukFF/oMDhb4DgZeowGleaF/rG1M/TUcdfJDv/IuKfByWW6HvQOAOEdjPr7p2qzzjormWVyB8Sc3ld+UU+q4Efiw4MMFnSwgJxAJh7sqZyA4UWrs6QmAu8HUZX1lGw/9fIMzN8GuZwmoMBjKBA8EAb1VICNkpXiyY4UCiMKgEkHciWYzugT7n0ddlDGYSE8mXc5FJtB6ZNQ7Mn56QbjIj8HoG6D07vp8B+EJEmPe1QTYXmG4c8GAYJsWlggoMxgDwd2KBVOAgrJZQkzPfoSL3uBWmEyOFfslzO5cA4MKASFMIVWl+eioG9+yrP+dWmFRzEu4iGYG/ph5cBx9HGBNPPttmFJrdxLe7SEbgAQD4+9QAK8/vTwszBAB8CQD4hlNodBPfmcBvBQOs/vxBQs0wC9cuFBptcAIAx5zAVBC4xiMcBecxSSe+YRdBlWwmZjc85AQmVOBaj5jkCHORCYVDdhw7xUGucJawEQJzgVNj/IMcAwWEVOSUtz2zaezbXGTIw1VC5an7KNaUipzwxocWNzHY4AkfDQ4IgU3fQ0hIMylv3eMdlwPAgH37WCJwLa5vgIIZfiBReMwuGTgAlBQmBP7IYoCuCLO8ZlOi0KKxXmLuIpTAsIUXTbJv/0CicEZqQGUAAxaUQgDY5vd6q6nAXOQsNcya3WbXmug09s1BcIfFgUQ27cYiB5zCA3YtbSgMHBRO5eCg376o8vBwPCkaLtHYNwLmLrLRIoEihRuim+gY802DJQ8ALvA0Jm7tVSwS879kF/FMgydfY4JzFpvO2Ktxa214CPWTNdb0GbvcXGOExmyGK5ywGNjSW4wpj4WJqrGdwUBQmLvIWtjmu3YJi4XcTZjGgRVgXHSKxyxEbbCvt/YaaMp7+o3iOsesP47LJE4Z4wdA/lRm3O7Lijzi7bPrDPUU+HqFISoctEqg0mhPiB+Bi5PMmMKJvULbZOOybPMqqZ1BFmTCgnmfx5g2X0flkcZnGofaQGNgcKcg/rR9FxHd5JRpvFPOIDNBncLtvs+bGDRWjNBS+mAKB60TSN2Ea1xe3cpN8B6AtU2u8OYiXohOwvzJd67x8G5hhGSQHNCnAPsA8GYbAE6fvc9ghYD6tGDT7cJ20XISqg9t6iVeB4A/b+dHT4W63XHbMeZYrEMOqBGu22xwm+09yANBbHaxJttO0fZapcfzXvLd73C/kKJ9AmmTSSgboYHBYdF5gz/niePfA0t/c3NolPilevLRYCEK523uFyFHMEI9g+uGho4WojDN6JRt3cjghu70waI1TlgkBPDayKAp6cbRQhQmdiPUjXoilqDMBAHgdh8L0zj+EMDFB9m0yawkWXi5YWhqvDCJjz4EgO/uG1/M8YlhGvEtCuEOfxvifibtSPESv8xDAGuNu+E2oP1W7i5zU6R8aWvpZCFGeET7rWcoplb1Eg83rI1NFktg3m+92ZZDyrkuY6CR5c225CUrt87CG5PE65a0e1EjT63ZbItuTBi8uhpLsL0R3diXRknLJNAQGe4JR16fFHDNkXoRfd2JMTD8F8Druxon+dvOSuDD20YvvvTI/oDdwj1E7dN8qfN7dEOFF2N5Bsg6tXWNd86LV+J+8gD85Z7PFuOs9p5p48AUPuYAcPHTrF4exAvK9lF/KY100bGlLsChnHQreTkWUL2EpXA1VBkcwfZOzTLXMrpqlni4tO4tdhlO6bOZgbZA0TqFZoSPVBtcP4f1EY0IH1FIvhwGl+jE+h7q0iMBSqCZfliGExd9vDxcXNssd6aeqV/vLwTihV8xm/9Us7yEBuDTp0BRFxTSjrEO4rjM4ku3y3vZJSJbOBoqb6off3a5r4zZxzKQ4p8n4yYQ9QFteBc4mfhinD4l700c3QaOJSMRk7iTsX6/ZqVV6TNOxpMM+xhvA7i0w4eledFoTzHiHEdfk3KOK9mo3jTCJGOOn+L1rXWX0cBs3WpK3K8IL4P4SbHmx8UHmI+yJQ96gyKv9uK6JYPgxBp+Fc8nH4i3tseXJLn4mxHw1j916xO03EMQCH3ZePuW0Qhu4Jl+AYV2g9tYBry4AuPiurRu67Zu67ZuQ5WleM55i4yPuDcFmC+TMJX3a64olx7KbXiVb8mwVuKU7ttblG5EvxTE1AowMi9DTKFHtqdAxVuMjCBMS1XkT1x7pWtwTo3QLWuxpJ5wIQsI81Ia2Re98iVWp02XmZ7aQNjuMvFCjcRqa9P2l8F2vLMot0HBaqMaRCwyDkaS+3nn92NhLgsdW21iFQCiW5e/A9gB7AB2ADuAHUCszg+ooNkMCGCvZDoVQysmC3mBd+wIz1YLdrxJL6pwa6QmP64wTzjWfOAsghe531pfnjEx3Zky3SN/MHESoq8unzTWGkt+LJkrOZZPRY3pCJMM0vpOY9VY+u4X6td7/shg2H3dAlQF+ey6rlNw47oTiif/iDWN8D3PvhjtxPmizWYTNe314QKw60k6gB3ADmCXD0oVZbl2Xbtw3hZAVo2LMOW1w+L3ycT/ngfAyLCf/SqU8N+8LJ0mywRoS7ejaaSbcdH++FsDQwiUnxcgjUW10Cu/W9bIEAJPREgbqz0LJSKMtL9oZp4pEv8TiHX+qOEve2kQSoaQ8SF5m2ZyyIuySZRA+A2J1urBYVJc1FMsSJy88bgte1ExVUeq00Fh3e1W99loVjMPI18qsk4UBdntLnPyIaocZjxEK94XR12y0AHsAHYAO4AdwA7geW3/AwbVRqo5Ij+CAAAAAElFTkSuQmCC","#6a5ac8","#dccdf8"],"countdown":["data:image/png;base64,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","#0a0a1e","#2a2a3a"]};
function golfScene(c) { return GOLF_SCENES[c.id] || GOLF_SCENES.meadows; }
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
    localStorage.setItem("qu0x9Cleared", JSON.stringify(qu0x9ClearedLevels));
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
  if (!endedEarly && countdownSolves === 0) unlockAchievement("mov_sky_i_melt");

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
  [5, 10, 15, 25, 40, 50, 75, 100].forEach((threshold) => {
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
  const q9Cleared = Object.keys(qu0x9ClearedLevels).length;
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
  const q9StatEl = document.getElementById("statQu0x9Cleared"); if (q9StatEl) q9StatEl.innerText = `${Object.keys(qu0x9ClearedLevels).length} / ${TOTAL_QU0X9_LEVELS}`;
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

  themeSelector.addEventListener('change', (e) => applyTheme(e.target.value));

  const savedTheme = localStorage.getItem('qu0xTheme') || 'default';
  themeSelector.value = savedTheme;
  applyTheme(savedTheme);
});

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
  push("num_42", "goofy", "🌌", "Don't Panic", "Submit an expression that evaluates to 42.", true);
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
  push("new_thats_hot", "goofy", "🥵", "That's Hot", "Tap the 🔥 streak badge 5 times in a row.", true);
  push("new_no_math", "goofy", "🧮", "I Was Told There Would Be No Math", "Tap the words DICE MATH next to the logo.", true);
  push("new_the_question", "goofy", "❔", "That Is the Question", "Tap the ? answer box 5 times in a row.", true);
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
  push("math_len_5_less", "math", "✂️", "Sum 41", "Put a 4 then a 1 next in line among your dice (41).", true);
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
  push("daily_solve_15", "daily", "📅", "15 Going on 30", "Solve 15 Daily puzzles.", true);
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
  push("countdown_40", "countdown", "⏳", "40-Year-Old Calculator", "Solve 40 puzzles in a single Countdown run.", true);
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
Party Time! Excellent!|Wayne's World|date=12-31|1|ww_party_time
Game On!|Wayne's World|in=campaign t<=10|1|ww_game_on
Suck It|Psych|T<=1 P2|1|n_suck_it
C'mon Son!|Psych|T>=50 o+2|1|n_c_mon_son
I Have a Fifth Sense|Mean Girls|sum=5|1|n_i_have_a_fifth_sense
It's Like I Have ESPN or Something|Mean Girls|custom|1|n_it_s_like_i_have_espn_or_something_w
Dodge, Duck, Dip, Dive and Dodge|Dodgeball|k5|1|n_dodge_duck_dip_dive_and_dodge
ESPN 8: The Ocho|Dodgeball|T=8 k3|1|n_espn_8_the_ocho
Where We're Going, We Don't Need Roads|Back to the Future|o^2 ft|1|n_where_we_re_going_we_don_t_need_roads_w
Biff Tannen's Sports Almanac|Back to the Future Part II|clean10|1|n_biff_tannen_s_sports_almanac_w
I'm a Man! I'm 40!|She's the Man|T=40|1|n_i_am_a_man_w
Save the Citizen|Sky High|in=countdown t<=5|1|n_save_the_citizen_w
Put That Thing Back Where It Came From|Monsters, Inc.|putback|1|n_put_that_thing_back_where_it_came_from_2
Mike Wazowski!|Monsters, Inc.|s=11 o/1|3|n_mike_wazowski
Everything the Light Touches|The Lion King|custom|1|n_everything_the_light_touches_w
I Serve at the Pleasure of the President|The West Wing|in=daily ft|1|n_i_serve_at_the_pleasure_of_the_president_w
What, Like It's Hard?|Legally Blonde|T>=200 ft t<=20|1|n_what_like_it_s_hard_2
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
I Have Just Met You and I Love You|Up|ft t<=5|1|n_i_have_just_met_you_and_i_love_you_w
Paradise Falls|Up|desc distinct T>=50|1|n_paradise_falls
Float Like a Cadillac, Sting Like a Beemer|Cars|in=timed k3|1|n_float_like_a_cadillac_sting_like_a_beemer
Surface Pressure|Encanto|sum>=30 in=qu0x9|1|n_surface_pressure
Swish and Flick|Harry Potter|o-1 o/1 o^1|1|n_swish_and_flick
Mischief Managed|Harry Potter|ne ft o^1 o!1|1|n_mischief_managed
Fly, You Fools!|The Lord of the Rings|t<=4 ft|1|n_fly_you_fools
You Have My Sword|The Lord of the Rings|o+1 o*1 o^1 T>=50|1|n_you_have_my_sword
Did We Just Become Best Friends?|Step Brothers|s=66 ft|3|n_did_we_just_become_best_friends
Welcome to Good Burger, Home of the Good Burger|Good Burger|in=timed ft|1|n_welcome_to_good_burger_home_of_the_good_burger
Wolf Pack|The Hangover|T=4|1|n_one_man_wolf_pack_v2
Lunch Has Been Canceled Due to Lack of Hustle|Heavyweights|t>=60|1|n_lunch_has_been_canceled_due_to_lack_of_hustle_v2
The Blob|Heavyweights|sum>=32 in=qu0x9|1|n_the_blob
Quack! Quack! Quack!|The Mighty Ducks|s=222|1|n_quack_quack_quack
The Flying V|D2: The Mighty Ducks|s=535|1|n_the_flying_v_w
Triple Deke|The Mighty Ducks|o!3 ft|1|n_triple_deke
It's Just a Flesh Wound|Monty Python and the Holy Grail|o-2|1|n_it_s_just_a_flesh_wound
Rex Manning Day|Empire Records|date=4-8|1|n_rex_manning_day
Shave and a Haircut|Who Framed Roger Rabbit|s=25|3|n_shave_and_a_haircut
Do or Do Not, There Is No Try|Star Wars|clean3|1|n_do_or_do_not_there_is_no_try_w_v2
Hello There|Star Wars|ft t<=10|1|n_hello_there_w
I Love You 3000|Iron Man|custom|1|n_i_am_iron_man_w
Avengers, Assemble!|Avengers: Endgame|custom|1|n_avengers_assemble
We Have a Hulk|The Avengers|T>=240|1|n_we_have_a_hulk_w
I Understood That Reference|The Avengers|s=1945 in=qu0x9|1|n_i_understood_that_reference
The Chokey|Matilda|in=qu0x9 t>=60|1|n_the_chokey_2_v2
It Was a Run-By Fruiting|Mrs. Doubtfire|t<=6|1|n_it_was_a_run_by_fruiting_w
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
I Want It That Way|Brooklyn Nine-Nine|s=546 ft|1|n_i_want_it_that_way
Biscuits with the Boss|Ted Lasso|custom|1|n_biscuits_with_the_boss
Meat Tornado|Parks and Recreation|o*4|1|n_meat_tornado
I'm Ready! I'm Ready!|SpongeBob SquarePants|t<=2|1|n_i_m_ready_i_m_ready
The Krabby Patty Secret Formula|SpongeBob SquarePants|k5 T>=100 P2|1|n_the_krabby_patty_secret_formula
Holy Forking Shirtballs!|The Good Place|T>=200 o-2|1|n_holy_forking_shirtballs_2
Ya Basic|The Good Place|only=+ T<=15 ne|1|n_ya_basic
Jeremy Bearimy, Baby|The Good Place|tuejuly|1|n_jeremy_bearimy_baby_2
I Am a Faithful|The Traitors|clean8|1|n_i_am_a_faithful
Why Are You the Way That You Are?|The Office|ne o!2|1|n_why_are_you_the_way_that_you_are
Yada, Yada, Yada|Seinfeld|len>=30|1|n_yada_yada_yada_2
Master of My Domain|Seinfeld|clean40|1|n_master_of_my_domain
Puffy Shirt|Seinfeld|len>=24 no=+|1|n_puffy_shirt
Giggity|Family Guy|s=69 in=qu0x9|1|n_giggity
True American|New Girl|s=1776 in=qu0x9|1|n_true_american
Douchebag Jar|New Girl|m>=1 tend=5|1|n_douchebag_jar_2
Waving Through a Window|Dear Evan Hansen|P1 T>=30 ne|5|n_waving_through_a_window
Domino|& Juliet|s=1111|1|n_domino_2
To Be, or Not to Be|Hamlet|s=22|1|n_to_be_or_not_to_be_w
99 Luftballons|Nena|T=99 ft|1|n_99_luftballons
Bowling for Soup's 1985|Bowling for Soup|s=1985 in=qu0x9|1|n_bowling_for_soup_s_1985
Don't Stop Believin'|Journey|clean30|1|n_don_t_stop_believin_w
Tik Tok|Kesha|in=countdown ft|1|n_tik_tok
28-3|NFL, Super Bowl LI|s=283 in=qu0x9|1|n_28_3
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
I Immediately Regret This Decision!|Anchorman|clear1|1|n_i_immediately_regret_this_decision
You Heard About Pluto?|Psych|s=91 o-1 in=qu0x9|1|n_you_heard_about_pluto
Should I Slice This Up for the Road?|Psych|o/2 distinct|1|n_should_i_slice_this_up_for_the_road
Welcome to the Pods|Love Is Blind|juxt|1|n_welcome_to_the_pods
Help Is on the Way, Dear!|Mrs. Doubtfire|clear2|1|n_help_is_on_the_way_dear
Could You Make Me a Woman?|Mrs. Doubtfire|theme|1|n_could_you_make_me_a_woman
I Do Voices|Mrs. Doubtfire|modes4|1|n_i_do_voices
Dude Looks Like a Lady|Mrs. Doubtfire|s=96 in=qu0x9|1|n_dude_looks_like_a_lady
That's Okay, I Make Lamb|My Big Fat Greek Wedding|no=- no=/|1|n_that_s_okay_i_make_lamb
If I Had My Time Again|Groundhog Day|pastdaily|1|n_if_i_had_my_time_again
Nobody Cares|Groundhog Day|k4 in=sandbox|1|n_nobody_cares
Nobody Gets Left Behind|Lilo & Stitch|ne|10|n_nobody_gets_left_behind
Experiment 626|Lilo & Stitch|s=626|1|n_experiment_626
Little and Broken, but Still Good|Lilo & Stitch|golfbroken|1|n_little_and_broken_but_still_good
Inconceivable!|The Princess Bride|custom|1|n_inconceivable
As You Wish|The Princess Bride|sandreq|1|n_as_you_wish
I Am Not Left-Handed|The Princess Bride|asc|1|n_i_am_not_left_handed
Legen... Wait for It... Dary!|How I Met Your Mother|t>=60 o!2|1|n_legen_wait_for_it_dary_v2
Suit Up!|How I Met Your Mother|k4|1|n_suit_up
Challenge Accepted|How I Met Your Mother|ft in=qu0x9|1|n_challenge_accepted
Troy and Abed in the Morning! (Nights)|Community|hr=20-21|1|n_troy_and_abed_in_the_morning_nights
I'm Still Standing|Elton John|noclr20|1|n_i_m_still_standing
Please Excuse My Dear Aunt Sally|Math|P1 k4|1|n_please_excuse_my_dear_aunt_sally
A single grain of rice can tip the scale.|Mulan|pm1|1|n_a_single_grain_of_rice_can_tip_the_scale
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
TK-421, Why Aren't You at Your Post?|Star Wars|s=421|1
Because Seven Ate Nine|Joke|in=qu0x9 s=789|1
Five, Six, Seven, Eight!|Dance counts|in=qu0x9 s=5678|1
4 8 15 16 23 42|Lost|in=qu0x9 s=4815|1
1-1-2-3-5 Lateralus|Tool|s=11235|1
Mr. Plow: Klondike 5-3226|The Simpsons|s=53226|1
143 Means I Love You|Internet|s=143|1
Mic Check, 1-2, 1-2|Hip hop|s=1212|1
THX 1138|Star Wars|in=qu0x9 s=1138|1
Room 237|The Shining|in=qu0x9 s=237|1
867-5309/Jenny|Tommy Tutone|in=qu0x9 s=8675|1
Platform 9 3/4 Departs|Harry Potter|in=qu0x9 s=934|1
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
November 5, 1955|Back to the Future|in=qu0x9 s=1155|1
Cell Block 2187|Star Wars|in=qu0x9 s=2187|1
Vault 713|Harry Potter|in=qu0x9 s=713|1
1428 Elm Street|A Nightmare on Elm Street|in=qu0x9 s=1428|1
The Golden Ratio 1.618|Math|in=qu0x9 s=1618|1
1729: The Taxicab Number|Futurama|in=qu0x9 s=1729|1
In 1492, Columbus Sailed|History|in=qu0x9 s=1492|1
The Year 2525|Zager and Evans|s=2525|1
Three Billboards|Three Billboards|ev=3|1
108: Push the Button|Lost|ev=108|1
Fifteen (Taylor's Version)|Taylor Swift|ev=15|1
Fahrenheit 451|Fahrenheit 451|s=451|1
Love Potion No. 9|The Clovers|ev=9|1
One Shining Moment|March Madness|ev=1|1
I Would Walk 500 Miles|The Proclaimers|ev=500|1
4-3 Defense|NFL|s=43|1
Austin 3:16|WWE|s=316|1
2/14, Be Mine|Valentine's Day|s=214|1
12/25, All Is Bright|Christmas|s=1225|1
6-4-3 Double Play|MLB|s=643|1
5-4-3-2-1, Blast Off!|Countdown|s=54321|1
The Fifth Element|The Fifth Element|ev=5|1
February 29th, Leap Day|Calendar|ev=29|1
Two Cathedrals|The West Wing|custom|1|n_two_cathedrals_2
Post Hoc, Ergo Propter Hoc|The West Wing|asc o+2|1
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
function checkNewRuleWin(clean, val) {
  const now = new Date(), dice = (clean.match(/\d/g) || []).map(Number);
  const sum = dice.reduce((a, b) => a + b, 0), top = Math.max(0, ...dice);
  if (now.getDate() === 1) unlockAchievement("math_solve_1");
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
}
function checkNewRuleWrong(val) {
  if (val === 3000) unlockAchievement("n_i_am_iron_man_w");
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
    if (achSession.sessionClears >= 10) unlockAchievement("blunder_clear_10");
    if (achSession.sessionClears >= 50) unlockAchievement("blunder_clear_50");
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

const ACH_ICONS = {"ww_party_time":"🎉","ww_game_on":"🏒","golf_captain_jack":"🦜","tv_tk_financially":"🐅","tv_comm_ringworm":"🪱","goofy_not_listening":"🙉","mode_vat_steve":"☣️","ui_all_chickens":"🐔","clk_wuntch":"🥗","pop_game_leeroy":"🍗","pop_game_lag_blame":"📡","pop_office_atrm":"⏱️","ui_mute_enjoyer":"🤫","golf_par_course_windmill":"🎡","golf_par_course_groundhog":"🦫","golf_par_course_eightmile":"🍝","golf_par_course_avalanche":"🛷","golf_par_course_moonshot":"🌕","camp_clear_1":"🐲","camp_clear_10":"🏔️","camp_clear_25":"🧙","camp_clear_50":"🪖","camp_clear_100":"💯","camp_clear_200":"🚀","camp_clear_300":"🏃","camp_clear_400":"🐉","camp_clear_500":"🎸","camp_clear_600":"🌪️","camp_clear_700":"🏟️","camp_clear_800":"🏈","camp_clear_1000":"♾️","qu0x9_clear_1":"👮","qu0x9_clear_10":"👔","qu0x9_clear_25":"🛸","qu0x9_clear_50":"☁️","qu0x9_clear_150":"💍","qu0x9_clear_200":"👽","daily_solve_1":"🦫","daily_solve_5":"🎙️","daily_solve_10":"🍍","daily_solve_50":"🌴","daily_solve_75":"📺","daily_solve_200":"📅","daily_streak_3":"🤠","daily_streak_7":"📼","daily_streak_14":"⏰","daily_streak_21":"🏫","daily_streak_30":"🎬","daily_streak_60":"💑","daily_streak_75":"💎","daily_streak_100":"🤓","daily_streak_365":"🌍","weekly100_prog_10":"⌚","weekly100_prog_25":"🍔","weekly100_prog_50":"☎️","weekly100_prog_75":"🏹","weekly100_prog_90":"🔋","weekly100_full_3":"🕺","weekly100_full_10":"⚡","golf_course_1":"⛳","golf_course_3":"🥫","golf_course_5":"🏌️","golf_course_25":"🌺","golf_course_50":"🕕","golf_albatross_1":"❄️","golf_albatross_5":"🔥","golf_albatross_25":"🌈","golf_eagle_1":"🦅","golf_eagle_5":"🦅","golf_eagle_25":"🦅","golf_birdie_1":"🐦","golf_birdie_5":"🐤","golf_birdie_25":"🥧","golf_par_5":"🥓","golf_par_25":"📏","golf_bogey_1":"🐿️","golf_bogey_5":"🎩","golf_bogey_25":"😡","math_solve_1":"🩸","math_solve_10":"🧛","math_solve_25":"🧠","math_solve_50":"🧮","math_solve_100":"👩‍🚀","math_solve_200":"⚾","math_solve_300":"💈","math_solve_750":"🧪","math_solve_1000":"🧠","math_solve_1500":"🏛️","math_solve_2000":"🦾","math_solve_3000":"🔵","math_solve_5000":"🧑‍🦲","timed_solve_5":"🚗","timed_solve_15":"🏎️","timed_solve_25":"🛞","timed_solve_50":"🏁","timed_solve_75":"🏎️","timed_solve_100":"🏎️","timed_solve_150":"🦔","timed_solve_200":"🐦","timed_solve_300":"💨","timed_solve_400":"⏳","timed_solve_500":"⚡","timed_solve_750":"🔄","timed_solve_1000":"🚀","timed_solve_1500":"🌌","countdown_25":"🎺","countdown_50":"⏱️","countdown_75":"🌙","countdown_100":"⏳","pop_friends_break":"💔","pop_friends_pivot":"🛋️","pop_friends_how_you_doin":"😏","pop_friends_could_this_be":"🪑","pop_friends_joey_food":"🍕","pop_friends_moo_point":"🐄","pop_friends_im_fine":"😭","pop_friends_the_one":"⛳","pop_office_parkour":"✂️","pop_office_bears_beets":"📺","pop_office_identity_theft":"🆔","pop_office_twss":"😏","pop_office_scotts_tots":"🎟️","pop_office_pretzel_day":"🥨","pop_office_start_sentence":"📝","pop_office_tlm":"🎥","pop_office_dundie":"🏆","pop_game_secret_everybody":"🤫","pop_game_barrel_roll":"🛩️","pop_game_konami":"🎮","pop_game_hey_listen":"🧚","pop_game_cake_lie":"🎂","pop_game_you_died":"💀","pop_game_finish_him":"👊","pop_game_pokemon":"🫰","pop_game_sus":"📮","pop_game_blue_shell":"🐢","pop_game_1up":"🍄","pop_game_halo":"🌈","pop_game_another_castle":"🏰","pop_game_praise_sun":"☀️","pop_game_all_base":"👾","pop_game_fus_ro_dah":"🗣️","pop_game_gotta_go_fast":"🦔","pop_game_tetris":"🧱","pop_game_what_a_save":"🚙","pop_game_victory_royale":"👑","pop_game_speedrun_wr":"🏁","pop_game_npc_energy":"🤖","pop_game_final_boss":"🎵","pop_game_double_jump":"🦘","pop_game_critical_hit":"💥","pop_game_dark_mode":"🔫","pop_game_platinum":"🏆","pop_sw_order66":"☠️","pop_sw_odds":"🎲","pop_sw_power":"⚡","pop_sw_high_ground":"⛰️","pop_sw_may4":"🪐","pop_lotr_simply":"🧝","pop_lotr_shall_not_pass":"🧪","pop_lotr_second_breakfast":"🥞","pop_lotr_precious":"💍","pop_lotr_my_axe":"🪓","pop_simp_doh":"🍩","pop_simp_flanders":"👨","pop_simp_cromulent":"📖","pop_simp_monorail":"🚝","pop_sein_serenity":"🧘","pop_sein_festivus":"🪩","pop_sein_domain":"🥇","pop_bb_cook":"🍳","pop_bb_science":"⚗️","pop_bb_knocks":"🚪","pop_pr_treat":"🧖","pop_pr_literally":"📚","pop_pr_duke_silver":"🎷","pop_bttf_88":"🚘","pop_bttf_121":"🔌","pop_matrix_spoon":"🥄","pop_jp_clever_girl":"🐶","pop_mp_scratch":"⚔️","pop_ad_banana":"🍌","pop_iasip_pepe":"📌","pop_iasip_implication":"👂","pop_hg_happy":"🏒","pop_hg_shooter":"👉","pop_caddy_cinderella":"🌷","pop_shrek_layers":"🧅","pop_mg_wednesday":"🎀","pop_step_activities":"🛏️","pop_b99_noice":"😎","pop_comm_six_seasons":"📺","pop_lasso_believe":"🙏","pop_futurama_bite":"🚌","pop_rm_wubba":"🥯","pop_lebowski_abides":"🥤","pop_fight_club":"🤫","pop_forrest_box":"🍫","pop_term_be_back":"🕶️","pop_thanos_balance":"⚖️","pop_sparta_300":"🛡️","num_777":"⚾","num_42":"🐬","num_314":"🥧","num_67":"🔢","num_21":"😤","num_24":"🐍","num_911":"🚨","num_747":"🛫","num_1984":"🍩","num_20":"🎲","num_nat1":"🕰️","num_11":"🎸","num_blackjack":"🍗","num_99":"🎶","num_512":"🎰","num_1024":"🕵️","num_2048":"🙃","num_365":"🕺","num_123":"🔤","num_321":"🚀","num_720":"🧩","num_50":"🪙","num_69_win":"🚘","num_neg69":"🧊","num_504":"🔁","num_1999":"🎉","num_47":"🔫","num_86":"🚫","op_only_plus":"➕","op_only_minus":"➖","op_only_mul":"✖️","op_only_div":"➗","op_4_plus":"🔌","op_4_minus":"💅","op_3_mul":"🕷️","op_2_div":"🍕","op_two_facts":"📢","op_triple_fact":"👶","op_pow_and_fact":"☢️","op_gift_wrapped":"📦","op_chaos_agent":"🔥","op_self_divided":"⚔️","op_identity_crisis":"1️⃣","op_power_of_one":"🕯️","op_zero_power":"🦸","op_ouroboros":"↩️","op_sqrt_hack":"🌳","op_neg_exp":"🙃","op_stairway_1":"🗡️","op_minimalist":"🍦","op_overcomplicated":"💡","op_hydrogen_bomb":"💣","op_descending":"🪵","op_boxcars":"🎲","op_yahtzee":"🎲","op_twin_brackets":"🍬","op_md_balance":"🥋","op_no_mul_big":"✖️","op_no_plus_big":"🌧️","op_no_minus_big":"🟰","op_pow_carry":"⚔️","op_cube_it":"🧊","op_fourth_dim":"🌅","op_one_sided":"🪣","op_mirror_ends":"🪞","op_big_boom":"💥","op_baby_fact":"🍼","op_useless_fact":"🪖","op_end_div":"🎢","op_alt_ops":"🕺","op_plus_then_minus":"🎠","op_div_by_1":"🤝","op_mul_by_1":"🧸","op_paren_party":"🌀","op_pow_tower_any":"🗼","op_fact_fan_any":"❗","op_five_dim":"🧊","op_four_fact":"🕛","op_end_minus1":"🥚","op_end_mul2":"🍰","op_end_div2":"🟥","op_no_1s":"🚷","op_prime_digits":"🕵️","op_high_rollers":"🎰","op_consecutive_run":"🎤","op_sum_digits_20":"🏋️","op_sum_digits_10":"🧍","op_three_mul_div":"📚","op_exact_target_prime":"🤖","op_exact_target_square":"🏀","goofy_neg_submit":"🐠","goofy_huge_neg":"🕳️","double_it_next":"👉","blunder_clear_10":"🔥","blunder_clear_50":"💅","blunder_q9_miss_3":"🐱","blunder_golf_bogey_first":"😩","blunder_button_masher":"🤔","easy_3_streak":"⚾","easy_galaxy_brain":"🌌","easy_hold_beer":"🍺","easy_plus_1000_aura":"✨","easy_um_actually":"☝️","easy_main_char":"🌟","easy_goat":"🐐","easy_too_spicy":"🕳️","easy_one_punch":"👊","easy_first_try_10_row":"👍","easy_no_backspace_25":"🍣","easy_quick_thinker":"👛","easy_all_ops_first":"🙃","easy_big_target_no_edit":"✈️","easy_daily_bread":"🍞","easy_rev_first":"🤵","easy_rev_10":"🔄","easy_elite_10":"⏪","golf_bogey_bob":"🏌️","golf_all_albatross":"🕊️","golf_all_eagle":"🦅","golf_all_birdie":"🐦","golf_round_minus_50":"🐅","golf_round_minus_30":"🧥","golf_round_minus_20":"🏡","golf_round_minus_10":"🕺","golf_round_plus_18":"🧼","golf_front_nine":"📰","golf_cardio_only":"🏃","golf_all_vibes":"🃏","golf_bunker":"🏖️","golf_jekyll_hyde":"🧪","golf_bounce_back":"🤸","golf_club_lake":"🎮","golf_eight_ball":"🎱","golf_double_bogey_energy":"🌈","golf_fore":"🏌️","golf_daily_albatross":"🦅","golf_daily_eagle":"🦅","golf_daily_5":"🐊","golf_back9_clean":"🕙","golf_front9_clean":"🌞","clk_1111":"🌠","clk_420":"⚔️","clk_3am":"🕒","clk_night_owl":"🌃","clk_cinderella":"👠","clk_lunch_bandit":"🥪","clk_tgif":"💼","clk_fri13":"🔪","clk_buzzer_daily":"⌚","clk_touch_grass":"🌱","clk_chronically_online":"💻","clk_midnight_snack":"🍪","clk_halloween":"💀","clk_christmas":"🎅","clk_pi_day_date":"🐅","timed_pb":"🕹️","timed_clean":"⛽","timed_sub60":"🏎️","timed_photo_finish":"🚗","mode_w100_50":"🏃","mode_w100_100":"🛡️","mode_all_dailies_day":"🍳","ui_comic_hero":"💥","ui_fantasy_quest":"🎲","meta_50_secret":"💇","meta_150_secret":"🧵","meta_200_secret":"👑","meta_512_all":"☕","golf_par_course_meadows":"👠","golf_par_course_casino":"🎰","golf_par_course_links":"⛵","golf_par_course_highlands":"⚔️","golf_par_course_canyon":"🏎️","golf_par_course_volcano":"🌋","golf_par_course_skyline":"🕷️","golf_par_course_atoll":"🏐","golf_par_course_oasis":"🧞","golf_par_course_glacier":"❄️","golf_par_course_zen":"🐼","golf_par_course_graveyard":"💀","golf_par_course_savanna":"🦁","golf_par_course_fjord":"🧲","golf_par_course_dunes":"🏜️","golf_par_course_tundra":"🧊","golf_par_course_cosmos":"🏀","golf_par_course_bayou":"🧅","golf_par_course_harbor":"🏴‍☠️","golf_par_course_nebula":"🛰️","golf_par_course_citadel":"🐺","golf_par_course_redwood":"🌲","golf_par_course_alchemist":"🦙","golf_par_course_skeleton":"🥃","golf_par_course_championship":"🏆","golf_underpar_10":"🏌️","golf_underpar_15":"🎙️","golf_underpar_25":"🫰","ww_donna":"👩‍💼","ww_whats_next":"❓","ww_let_bartlet":"🏛️","ww_big_block_cheese":"🧀","ww_the_jackal":"🦅","ww_toby_ball":"🔴","ww_18th_potomac":"🚆","ww_two_gunmen":"🔫","ww_galileo_v":"🔭","ww_20_hours":"🕗","monk_heres_what_happened":"🔍","monk_gift_and_curse":"🧽","monk_wipe_wipe_wipe":"🎁","monk_ten_obsessed":"🙏","monk_clear_once":"🕶️","inc_no_capes":"🦸","inc_syndrome":"🦹","inc_jack_jack":"🥁","pix_coco_guitar":"🎤","pix_coco_marigold":"🎸","pix_rat_anyone":"🐀","dis_mulan_down_to_business":"💪","dis_aladdin_street_rat":"🐒","dis_lk_scar":"🦁","dis_moana_welcome":"🌊","dis_moana_shiny":"⚾","pix_mi_2319":"🚨","pix_nemo_swimming":"⚾","pix_nemo_mine":"🐠","pix_up_squirrel":"🐿️","pix_up_adventure":"🎈","bway_ham_shot":"🔫","bway_ham_wait":"⏳","bway_ham_nonstop":"🛑","bway_wicked_gravity":"🧹","bway_wicked_popular":"💖","bway_wicked_good":"🚶","bway_lesmis_24601":"🔒","bway_lesmis_oneday":"🚩","bway_phantom_music":"🎭","bway_chi_razzle":"💃","bway_lsoh_feed":"🌱","bway_news_seize":"📰","bway_hades_waydown":"🚂","bway_sor_stick":"🤘","mov_sky_hero":"🦸","mov_anch_60":"🧴","mov_anch_ron":"🥃","mov_anch_classy":"📺","mov_db_bold":"🏋️","mov_db_globo":"👨‍👨‍👦","snl_dsp_questions":"⏱️","mov_sb_prestige":"🌐","mov_zoo_ants":"🐜","mov_zoo_bluesteel":"🎄","tv_b99_title":"📼","tv_comm_troy_abed":"🎒","tv_comm_paintball":"🪖","tv_sc_fold_cheese":"🧀","tv_sc_best_wishes":"🍻","tv_sc_bebeh":"👶","tv_pr_calc_zone":"🥟","tv_pr_get_on_feet":"🦶","math_two_pows_no_mul":"📈","math_pow_of_fact":"👁️","math_fact_of_pow":"🔄","math_all_three_big":"🔫","math_len_5_less":"🎸","math_ends_fact":"🐐","math_starts_paren":"👨‍👩‍👧","math_ends_pow3":"🐦","math_ends_plus3":"🏈","math_ends_minus2":"🏠","math_ends_mul3":"📈","math_target_cube":"🚢","math_target_pow2":"🧦","math_target_fib":"🖼️","math_target_mult11":"👯","math_target_over_300":"🛡️","math_no_2s":"💲","math_three_5s":"🖐️","math_three_4s":"4️⃣","math_three_3s":"🐦","math_three_2s":"👨‍👦","math_div_chain":"🌊","math_q9_all_high":"✈️","math_q9_use_9":"🔨","math_implicit_mul":"🎼","num_49":"🏈","camp_clear_5":"🎷","camp_clear_15":"🐟","camp_clear_75":"🚗","camp_clear_250":"🐂","qu0x9_clear_5":"💃","qu0x9_clear_15":"9️⃣","qu0x9_clear_75":"👠","daily_solve_3":"🏢","daily_solve_15":"👗","daily_solve_30":"🌃","daily_solve_500":"🌞","weekly100_prog_1":"💍","weekly100_prog_5":"🌙","weekly100_prog_33":"⚪","weekly100_full_1":"✝️","timed_solve_1":"🐊","timed_solve_10":"🏎️","timed_solve_35":"🤠","timed_solve_250":"⏳","countdown_5":"🚀","countdown_10":"💔","countdown_15":"🔥","countdown_40":"👴","golf_course_2":"⛳","golf_course_20":"🏌️","math_solve_5":"🖐️","math_solve_15":"🚲","math_solve_250":"➗","meta_600_all":"🏛️","meta_700_all":"🥇","mov_vb_give_it_ten":"🪩","mov_vb_oop_de_oop":"➗","mov_vb_just_football":"🏈","mov_mg_get_in_loser":"🛍️","mov_mg_october_3rd":"📆","mov_mg_already_raining":"🌧️","mov_stm_chew_secret":"🍬","mov_stm_first_string":"🏈","mov_stm_illyria":"🎭","mov_bttf_heavy":"😳","mov_bttf_tree":"🌳","mov_bttf_density":"🔔","mov_bttf_clock_tower":"🕰️","mov_sky_ron_wilson":"🚌","mov_sky_i_glow":"🪙","mov_sky_i_melt":"🫠","mov_sky_welcome":"🏫","mov_mulan_stone_dragon":"🐲","mov_mulan_not_lizard":"🏀","mov_mulan_mountain":"⛰️","meta_750_all":"🛡️","n_suck_it":"😜","n_c_mon_son":"✊","n_i_have_a_fifth_sense":"🔮","n_it_s_like_i_have_espn_or_something_w":"🧠","n_dodge_duck_dip_dive_and_dodge":"🤸","n_espn_8_the_ocho":"📺","n_where_we_re_going_we_don_t_need_roads_w":"🛣️","n_biff_tannen_s_sports_almanac_w":"📕","n_i_am_a_man_w":"👨","n_save_the_citizen_w":"🦸","n_put_that_thing_back_where_it_came_from_2":"🚪","n_mike_wazowski":"👁️","n_everything_the_light_touches_w":"🌅","n_i_serve_at_the_pleasure_of_the_president_w":"🫡","n_what_like_it_s_hard_2":"⚖️","n_bend_and_snap":"🙇","n_no_vacancy":"🏨","n_read_between_the_lines":"🤘","n_legend_of_the_rent_w":"🎸","n_mark_it_zero":"🎳","n_t_t_today_junior_v2":"🕰️","n_the_price_is_wrong_bob_w":"💵","n_go_to_your_happy_place":"🧘","n_eat_my_shorts_w":"🩳","n_don_t_you_forget_about_me_v2":"🐂","n_demented_and_sad_but_social_v2":"🥗","n_surprise_me_w":"🐀","n_you_are_a_toy":"🚀","n_p_sherman_42_wallaby_way_2_w":"🐠","n_sharkbait_ooh_ha_ha":"🦈","n_i_have_just_met_you_and_i_love_you_w":"🐶","n_paradise_falls":"🎈","n_float_like_a_cadillac_sting_like_a_beemer":"🏎️","n_surface_pressure":"💪","n_swish_and_flick":"🪄","n_mischief_managed":"🗺️","n_fly_you_fools":"🧙","n_you_have_my_sword":"🗡️","n_did_we_just_become_best_friends":"🤝","n_welcome_to_good_burger_home_of_the_good_burger":"🍔","n_one_man_wolf_pack_v2":"🐺","n_lunch_has_been_canceled_due_to_lack_of_hustle_v2":"🥪","n_the_blob":"🫧","n_quack_quack_quack":"🦆","n_the_flying_v_w":"🦆","n_triple_deke":"🏒","n_it_s_just_a_flesh_wound":"🐇","n_rex_manning_day":"💿","n_shave_and_a_haircut":"🐰","n_do_or_do_not_there_is_no_try_w_v2":"🪐","n_hello_there_w":"👋","n_i_am_iron_man_w":"❤️","n_avengers_assemble":"🦸","n_we_have_a_hulk_w":"💚","n_i_understood_that_reference":"🇺🇸","n_the_chokey_2_v2":"🔒","n_it_was_a_run_by_fruiting_w":"🚒","n_you_re_killin_me_smalls_w":"⚾","n_for_ev_er_v2":"♾️","n_the_great_bambino_w":"🍼","n_two_yutes_w":"👨‍⚖️","n_put_some_windex_on_it":"🧴","n_crushed_it":"🔨","n_i_m_fat_amy":"🧜‍♀️","n_the_riff_off":"🎤","n_juuust_a_bit_outside_2":"⚾","n_if_you_ain_t_first_you_re_last":"🏁","n_dear_eight_pound_six_ounce_baby_jesus":"👶","n_again":"🏒","n_better_out_than_in_w":"🧅","n_in_the_morning_i_m_making_waffles_2":"🧇","n_are_we_there_yet_donkey_v2":"🫏","n_noice_smort":"👮","n_i_want_it_that_way":"🎤","n_biscuits_with_the_boss":"🍪","n_meat_tornado":"🌪️","n_i_m_ready_i_m_ready":"🧽","n_the_krabby_patty_secret_formula":"🦀","n_holy_forking_shirtballs_2":"🍴","n_ya_basic":"👟","n_jeremy_bearimy_baby_2":"🥨","n_i_am_a_faithful":"🕯️","n_why_are_you_the_way_that_you_are":"📎","n_yada_yada_yada_2":"🥱","n_master_of_my_domain":"🏆","n_puffy_shirt":"👕","n_giggity":"🍗","n_true_american":"🇺🇸","n_douchebag_jar_2":"🫙","n_waving_through_a_window":"🪟","n_domino_2":"🁣","n_to_be_or_not_to_be_w":"💀","n_99_luftballons":"🎈","n_bowling_for_soup_s_1985":"🥣","n_don_t_stop_believin_w":"🎤","n_tik_tok":"⏰","n_28_3":"🐐","n_the_shot_w":"🏀","n_threes_rain":"🌧️","n_called_shot_2":"⚾","n_immaculate_inning":"🧹","n_the_cycle":"🚴","n_it_ain_t_much_but_it_s_honest_work":"🌾","n_ight_imma_head_out":"🚪","n_nobody_me_factorials":"❗","n_not_slytherin_not_slytherin":"🎩","n_hold_on_to_your_butts":"🦖","n_i_immediately_regret_this_decision":"😬","n_you_heard_about_pluto":"🪐","n_should_i_slice_this_up_for_the_road":"🍕","n_welcome_to_the_pods":"💞","n_help_is_on_the_way_dear":"🧓","n_could_you_make_me_a_woman":"🎭","n_i_do_voices":"🎙️","n_dude_looks_like_a_lady":"👵","n_that_s_okay_i_make_lamb":"🐑","n_if_i_had_my_time_again":"⏰","n_nobody_cares":"🤷","n_nobody_gets_left_behind":"🤙","n_experiment_626":"👽","n_little_and_broken_but_still_good":"💔","n_inconceivable":"🤯","n_as_you_wish":"🌾","n_i_am_not_left_handed":"🤺","n_legen_wait_for_it_dary_v2":"🍺","n_suit_up":"👔","n_challenge_accepted":"🎯","n_troy_and_abed_in_the_morning_nights":"🌙","n_i_m_still_standing":"🧍","n_please_excuse_my_dear_aunt_sally":"👵","n_a_single_grain_of_rice_can_tip_the_scale":"🍚","n_101_dalmatians":"🐕","n_12_angry_men":"⚖️","n_apollo_13":"🚀","n_only_seventeen":"👑","n_catch_22":"🪤","n_27_dresses":"👗","n_28_days_later":"🧟","n_the_39_steps":"🪜","n_48_hrs":"🚓","n_area_51":"🛸","n_52_pickup":"🃏","n_heinz_57":"🥫","n_gone_in_60_seconds":"🚗","n_when_i_m_sixty_four":"👴","n_that_70s_show":"🕺","n_the_75th_hunger_games":"🏹","n_76_trombones":"🎺","n_around_the_world_in_80_days":"🎈","n_90_day_fiance":"💍","n_i_am_speed_95":"🏎️","n_98_degrees":"🌡️","n_i_m_giving_it_110_percent":"💪","n_master_chief_spartan_117":"🪖","n_127_hours":"🧗","n_gotta_catch_all_151":"🔴","n_one_hundred_and_eighty":"🎯","n_do_not_pass_go_collect_200":"🎩","n_221b_baker_street":"🔎","n_the_sixth_sense":"👻","n_seven_samurai":"⚔️","n_crazy_eights":"🎴","n_the_ten_duel_commandments":"🤺","n_sweet_sixteen":"🏀","n_25_or_6_to_4":"🎵","n_dirty_thirty":"🎂","n_i_can_t_drive_55":"🚙","n_three_hundred_sixty_no_scope":"🔭","n_toy_story_s_a113":"💡","n_tk_421_why_aren_t_you_at_your_post":"🪖","n_because_seven_ate_nine":"7️⃣","n_five_six_seven_eight":"💃","n_4_8_15_16_23_42":"✈️","n_1_1_2_3_5_lateralus":"🌀","n_mr_plow_klondike_5_3226":"❄️","n_143_means_i_love_you":"💌","n_mic_check_1_2_1_2":"🎤","n_thx_1138":"🎞️","n_room_237":"🪓","n_867_5309_jenny":"📞","n_platform_9_3_4_departs":"🚂","n_euler_s_number_e_2_718":"📐","n_so_that_s_37":"🛒","n_four_score_and_seven_years_ago":"🎩","n_220_221_whatever_it_takes":"🚼","n_36_chambers":"🐝","n_47_ronin":"🥷","n_the_72_10_bulls":"🐂","n_73_9_but_no_ring":"🏀","n_kobe_drops_81":"🐍","n_the_92_dream_team":"🇺🇸","n_162_game_season":"⚾","n_147_maximum_break":"🎱","n_212_degrees_boiling_point":"♨️","n_the_office_26_mile_fun_run":"🏃","n_19_by_adele":"💿","n_a_gross_of_eggs":"🥚","n_1234_feist":"🔢","n_1313_mockingbird_lane":"🦇","n_124_conch_street":"🐚","n_4_5_6_head_crack":"🎲","n_411_on_the_down_low":"ℹ️","n_311_is_in_the_house":"🎶","n_742_evergreen_terrace":"🏠","n_taylor_s_version_of_1989":"🎤","n_november_5_1955":"⚡","n_cell_block_2187":"🚀","n_vault_713":"💰","n_1428_elm_street":"🔪","n_the_golden_ratio_1_618":"🌀","n_1729_the_taxicab_number":"🚕","n_in_1492_columbus_sailed":"⛵","n_the_year_2525":"🤖","n_three_billboards":"🪧","n_the_44th_president":"🖊️","n_77_sunset_strip":"🕶️","n_108_push_the_button":"🔘","n_dial_112_for_emergency":"🆘","n_the_33_miners":"⛏️","n_fifteen_taylor_s_version":"🧣","n_65_million_years_ago":"☄️","n_fahrenheit_451":"📕","n_10_4_good_buddy":"🚚","n_84_lumber":"🪚","n_love_potion_no_9":"🧪","n_38_special":"🎸","n_46_2":"☯️","n_96_tears":"😢","n_93_til_infinity":"🎶","n_74_jailbreak":"⛓️","n_one_shining_moment":"🌟","n_i_would_walk_500_miles":"🚶","n_the_4_4_2":"⚽","n_4_3_defense":"🛡️","n_austin_3_16":"🍻","n_2_14_be_mine":"💘","n_12_25_all_is_bright":"🎄","n_6_4_3_double_play":"⚾","n_5_4_3_2_1_blast_off":"🚀","n_the_fifth_element":"🔥","n_i_m_eighteen":"🎓","n_february_29th_leap_day":"🐸","n_35mm_film":"📷","n_45_rpm_single":"💿","n_78_rpm_record":"📀","n_82_game_season":"🏀","n_120_minutes":"📺","n_168_hours_in_a_week":"🗓️","n_blink_182":"💊","n_stuck_on_i_95":"🚧","n_two_cathedrals_2":"⛪","n_post_hoc_ergo_propter_hoc":"🐓","n_the_stackhouse_filibuster":"🗣️","n_five_votes_down":"🖐️","n_tuesday_the_17th":"🔪","n_you_know_that_s_right":"🔮","n_fist_bump":"👊","n_i_know_you_know":"🎵"};
for (const a of ALL_750_ACHIEVEMENTS) a.icon = ACH_ICONS[a.id] || a.icon;
const ACH_REPEATS = {"new_dodge_wrench":10,"pix_encanto_bruno":10,"pop_game_speedrun_wr":3,"pix_up_squirrel":3,"bway_ham_wait":3,"inc_super_suit":3,"mov_sor_melt_face":3,"ww_the_jackal":3,"dis_mulan_down_to_business":3,"easy_cinema":5,"easy_stonks":5,"pop_game_falcon_punch":5,"pop_sw_high_ground":5,"pop_friends_could_this_be":3,"easy_big_target_no_edit":3,"pix_rat_anyone":10,"easy_rev_first":3,"mode_elite_1":3,"pop_game_rip_tear":3,"pop_game_dangerous":10,"easy_q9_789":3,"pop_step_activities":10,"pop_game_final_boss":5,"op_4_plus":3,"op_4_minus":3,"op_3_mul":3,"op_2_div":5,"op_three_mul_div":3,"pop_game_double_jump":10,"op_triple_fact":10,"ww_donna":10,"pop_game_fus_ro_dah":3,"op_two_facts":10,"op_pow_and_fact":3,"pop_iasip_implication":5,"pop_shrek_layers":3,"pop_iasip_pepe":3,"pop_office_boboddy":3,"op_start_paren":10,"pop_simp_cromulent":3,"pop_lotr_simply":3,"pop_lotr_my_axe":3,"op_chaos_agent":3,"pop_rm_wubba":3,"op_self_divided":10,"op_zero_power":10,"op_sqrt_hack":10,"pop_sein_yada":3,"pop_office_twss":10,"op_minimalist":3,"pop_office_lot_word":3,"op_hydrogen_bomb":3,"op_twin_brackets":10,"pop_thanos_balance":3,"op_md_balance":3,"op_no_mul_big":3,"op_no_plus_big":3,"op_no_minus_big":3,"pop_friends_joey_food":3,"pop_pb_inconceivable":3,"op_pow_carry":3,"op_square_up":10,"op_cube_it":10,"op_fourth_dim":10,"op_five_dim":10,"op_one_sided":3,"op_mirror_ends":3,"op_big_boom":10,"op_four_fact":10,"op_baby_fact":10,"op_useless_fact":10,"pop_game_1up":10,"easy_galaxy_brain":3,"pop_game_hadouken":3,"pop_game_critical_hit":3,"easy_all_ops_first":3,"easy_wait_worked":10,"easy_hold_beer":3,"easy_built_diff":10,"easy_too_spicy":3,"tv_30r_blerg":3,"pix_nemo_swimming":3,"ww_two_gunmen":3,"ww_galileo_v":3,"monk_ten_obsessed":3,"monk_equal_ops":3,"inc_no_capes":3,"inc_frozone":3,"inc_elastigirl":3,"pix_coco_marigold":3,"dis_aladdin_wish":3,"dis_lk_scar":3,"dis_moana_shiny":3,"dis_moana_welcome":3,"pix_up_adventure":3,"mov_sky_save_world":3,"bway_wicked_gravity":3,"bway_bom_hello":3,"bway_chi_razzle":3,"bway_sor_stick":3,"mov_sor_cell":3,"mov_anch_60":3,"mov_anch_ron":3,"mov_db_bold":3,"mov_stm_gouda":3,"mov_zoo_ants":5,"tv_sc_bebeh":5,"mov_zoo_bluesteel":3,"tv_tl_barbecue":3,"tv_sc_fold_cheese":10,"tv_ad_never_nude":3,"tv_pr_calc_zone":3,"tv_iasip_wildcard":3,"tv_st_engage":3,"math_two_pows_no_mul":3,"math_all_three_big":3,"math_len_5_less":3,"math_starts_paren":3,"math_target_fib":5,"math_target_mult11":3,"math_target_mult25":3,"math_target_over_300":5,"math_plus_eq_mul":3,"math_div_chain":3,"mov_vb_oop_de_oop":3,"mov_mg_cool_mom":3,"mov_mg_already_raining":3,"mov_stm_illyria":3,"mov_bttf_chicken":3,"mov_bttf_tree":3,"mov_sky_ron_wilson":3,"mov_sky_i_glow":10,"mov_sky_welcome":3,"mov_mulan_stone_dragon":3,"mov_mulan_not_lizard":3,"math_ends_fact":3,"math_ends_pow2":3,"math_ends_pow3":3,"math_ends_plus3":3,"math_ends_minus2":3,"math_ends_mul3":3,"math_len_24_plus":3,"math_implicit_mul":3,"math_fact_of_pow":3,"op_end_div":3,"op_end_pm1":3,"op_end_minus1":5,"op_end_div2":5,"num_777":3,"num_blackjack":3,"num_69_win":3,"op_exact_target_square":3,"easy_3_streak":3,"inc_jack_jack":3,"snl_dsp_questions":3,"math_pow_of_fact":3,"math_digits_sum_30":3,"math_digits_sum_7":3,"mov_vb_give_it_ten":3,"mov_bttf_density":3,"qu0x9_clear_1":3,"num_47":3,"num_73":3,"num_86":3,"num_108":3,"num_51":3,"num_1999":3,"num_67":3,"pop_friends_break":3,"num_27":3,"num_49":3,"num_81":3,"num_72":3,"math_target_cube":3,"math_target_pow2":3,"math_no_6s":3,"math_no_2s":3,"pop_game_diamonds":3,"pop_game_pokemon":3,"pop_game_halo":3,"pop_game_war_never":3,"num_1337":3,"num_1984":3,"num_2000":3,"num_2026":3,"num_512":3,"num_1024":3,"num_2048":3,"num_365":3,"num_360":3,"num_180":3,"num_500":3,"num_8008":3,"num_720":3,"num_1776":3,"num_400":3,"num_504":3,"num_808":3};
REF_ACHIEVEMENTS.forEach(a => { if (a.times > 1) ACH_REPEATS[a.id] = a.times; });
// Clearer titles and descriptions for the original achievements
const ACH_TEXT = {"camp_clear_1":["Hey You, You're Finally Awake","Clear 1 Campaign level."],"camp_clear_10":["I'm Going on an Adventure!","Clear 10 Campaign levels."],"camp_clear_25":["You're a Wizard, Harry","Clear 25 Campaign levels."],"camp_clear_50":["This Is the Way","Clear 50 Campaign levels."],"camp_clear_100":["Keeping It 100","Clear 100 Campaign levels."],"camp_clear_200":["To Infinity and Beyond!","Clear 200 Campaign levels."],"camp_clear_300":["Run, Forrest, Run!","Clear 300 Campaign levels."],"camp_clear_400":["There and Back Again","Clear 400 Campaign levels."],"camp_clear_500":["Whoa-oh, Living on a Prayer","Clear 500 Campaign levels."],"camp_clear_600":["We're Not in Kansas Anymore","Clear 600 Campaign levels."],"camp_clear_700":["Are You Not Entertained?","Clear 700 Campaign levels."],"camp_clear_800":["Clear Eyes, 800 Levels","Clear 800 Campaign levels."],"camp_clear_1000":["The Limit Does Not Exist!","Clear 1000 Campaign levels."],"qu0x9_clear_1":["NINE-NINE!","In Qu0x9, place two 9s next to each other."],"qu0x9_clear_10":["Dressed to the Nines","Clear 10 Qu0x9 levels."],"qu0x9_clear_25":["Plan 9 from Outer Space","Clear 25 Qu0x9 levels."],"qu0x9_clear_50":["Cloud Nine","Clear 50 Qu0x9 levels."],"qu0x9_clear_150":["Nine Rings for Mortal Men","Clear 150 Qu0x9 levels."],"qu0x9_clear_200":["Get to the Choppa!","Clear 200 Qu0x9 levels."],"qu0x9_clear_300":["9 to 5","Clear 300 Qu0x9 levels."],"qu0x9_clear_400":["The Whole Nine Yards","Clear 400 Qu0x9 levels."],"qu0x9_clear_500":["Platform 9 and 3/4","Clear 500 Qu0x9 levels."],"qu0x9_clear_600":["Nine Lives, No Regrets","Clear 600 Qu0x9 levels."],"qu0x9_clear_700":["Ocean's Nine","Clear 700 Qu0x9 levels."],"qu0x9_clear_800":["Deep Space Nine","Clear 800 Qu0x9 levels."],"qu0x9_clear_900":["A Stitch in Time Saves Nine","Clear 900 Qu0x9 levels."],"qu0x9_clear_1000":["Lord of the Nines","Clear 1000 Qu0x9 levels."],"daily_solve_1":["Groundhog Day","Solve 1 puzzle in any of the 4 daily games."],"daily_solve_5":["Good Morning, Vietnam!","Solve 5 daily puzzles, counting all 4 daily games."],"daily_solve_10":["Pineapple Sighting","Solve 10 daily puzzles, counting all 4 daily games."],"daily_solve_50":["50 First Dates","Solve 50 daily puzzles, counting all 4 daily games."],"daily_solve_75":["Good Morning, and Good Night","Solve 75 daily puzzles, counting all 4 daily games."],"daily_solve_200":["It's Been 84 Years","Solve 200 daily puzzles, counting all 4 daily games."],"daily_streak_3":["Three Amigos","Reach a Daily Streak of 3 days."],"daily_streak_7":["It's Been One Week","Reach a Daily Streak of 7 days."],"daily_streak_14":["Two Weeks! TWO WEEKS!","Reach a Daily Streak of 14 days."],"daily_streak_21":["21 Jump Street","Reach a Daily Streak of 21 days."],"daily_streak_30":["30 Rock","Reach a Daily Streak of 30 days."],"daily_streak_60":["Sixty Days Fiancé","Reach a Daily Streak of 60 days."],"daily_streak_75":["Diamond Hands","Reach a Daily Streak of 75 days."],"daily_streak_100":["I Am Beyoncé, Always","Reach a Daily Streak of 100 days."],"daily_streak_365":["Around the World in 365 Days","Reach a Daily Streak of 365 days."],"weekly100_prog_10":["Ben 10","Reach 10/100 in Qu0x! 100 (Weekly)."],"weekly100_prog_25":["Quarter Pounder with Cheese","Reach 25/100 in Qu0x! 100 (Weekly)."],"weekly100_prog_50":["Fifty-Fifty Lifeline","Reach 50/100 in Qu0x! 100 (Weekly)."],"weekly100_prog_75":["Third Quarter Quell","Reach 75/100 in Qu0x! 100 (Weekly)."],"weekly100_prog_90":["Over 90% Power Level","Reach 90/100 in Qu0x! 100 (Weekly)."],"weekly100_full_3":["Hat Trick Swayze","Complete 100/100 in 3 different Weekly 100 boards."],"weekly100_full_10":["God of Thunder","Complete 100/100 in 10 different Weekly 100 boards."],"golf_course_1":["Just Tap It In","Complete 1 full 18-hole Golf round."],"golf_course_3":["Tin Cup","Complete 3 full 18-hole Golf rounds."],"golf_course_5":["Caddyshack VIP","Complete 5 full 18-hole Golf rounds."],"golf_course_25":["A Tradition Unlike Any Other","Complete 25 full 18-hole Golf rounds."],"golf_course_50":["Dad, It's Been Six Hours","Complete 50 full 18-hole Golf rounds."],"golf_albatross_1":["African or European?","Score 1 total Albatross in Golf."],"golf_albatross_5":["Moltres Rising","Score 5 total Albatrosses in Golf."],"golf_albatross_25":["Ho-Oh of the Links","Score 25 total Albatrosses in Golf."],"golf_eagle_1":["The Eagles Are Coming!","Score 1 total Eagle in Golf."],"golf_eagle_5":["Eaaagle!","Score 5 total Eagles in Golf."],"golf_eagle_25":["Captain Falcon","Score 25 total Eagles in Golf."],"golf_birdie_1":["Angry Birds","Score 1 total Birdie in Golf."],"golf_birdie_5":["Kevin's a Girl?!","Score 5 total Birdies in Golf."],"golf_birdie_25":["Sweet Dee's Favorite","Score 25 total Birdies in Golf."],"golf_par_5":["Ron Swanson Approved","Score 5 total Pars in Golf."],"golf_par_25":["Welcome! Everything Is Fine.","Score 25 total Pars in Golf."],"golf_bogey_1":["This Aggression Will Not Stand, Man","Score 1 total Bogey in Golf."],"golf_bogey_5":["You're in My World Now, Grandma","Score 5 total Bogeys in Golf."],"golf_bogey_25":["I Hate This Place!","Score 25 total Bogeys in Golf."],"math_solve_1":["First Blood","Solve a puzzle on the 1st of any month."],"math_solve_10":["Count von Count","Solve 10 total puzzles across all modes."],"math_solve_25":["Good Will Hunting","Solve 25 total puzzles across all modes."],"math_solve_50":["So You Agree? You're Really Smart?","Solve 50 total puzzles across all modes."],"math_solve_100":["You Miss 100% of the Shots","Solve 100 total puzzles across all modes."],"math_solve_200":["Pop! Pop!","Solve 200 total puzzles across all modes."],"math_solve_300":["Definitely 300. Definitely.","Solve 300 total puzzles across all modes."],"math_solve_750":["Dexter's Laboratory","Solve 750 total puzzles across all modes."],"math_solve_1000":["Big Brain Time","Solve 1000 total puzzles across all modes."],"math_solve_1500":["Sherlock's Mind Palace","Solve 1500 total puzzles across all modes."],"math_solve_2000":["Tony Stark Built This in a Cave","Solve 2000 total puzzles across all modes."],"math_solve_3000":["Megamind","Solve 3000 total puzzles across all modes."],"math_solve_5000":["Legends Never Die","Solve 5000 total puzzles across all modes."],"timed_solve_5":["Fast & Furious","Solve 5 puzzles in Timed mode."],"timed_solve_15":["2 Fast 2 Furious","Solve 15 puzzles in Timed mode."],"timed_solve_25":["Tokyo Drift","Solve 25 puzzles in Timed mode."],"timed_solve_50":["Ricky Bobby: Shake & Bake","Solve 50 puzzles in Timed mode."],"timed_solve_75":["Speed Racer","Solve 75 puzzles in Timed mode."],"timed_solve_100":["Lightning McQueen","Solve 100 puzzles in Timed mode."],"timed_solve_150":["Sonic the Hedgehog","Solve 150 puzzles in Timed mode."],"timed_solve_200":["Road Runner: Meep Meep","Solve 200 puzzles in Timed mode."],"timed_solve_300":["Dash Parr","Solve 300 puzzles in Timed mode."],"timed_solve_400":["Doctor Who: Time Lord","Solve 400 puzzles in Timed mode."],"timed_solve_500":["The Flash","Solve 500 puzzles in Timed mode."],"timed_solve_750":["Time Is a Flat Circle","Solve 750 puzzles in Timed mode."],"timed_solve_1000":["Millennium Falcon Kessel Run","Solve 1000 puzzles in Timed mode."],"timed_solve_1500":["Ludicrous Speed!","Solve 1500 puzzles in Timed mode."],"countdown_25":["The Final Countdown","Solve 25 puzzles in a single Countdown run."],"countdown_50":["24: Jack Bauer Mode","Solve 50 puzzles in a single Countdown run."],"countdown_75":["Majora's Mask: Dawn of the Final Day","Solve 75 puzzles in a single Countdown run."],"countdown_100":["Wait for iiiiit!","Solve 100 puzzles in a single Countdown run."],"pop_friends_break":["We Were on a Break!","End one group in parentheses and start the next with the same die, like (2+3)*(3+1)."],"pop_friends_pivot":["PIVOT! Then Solve","Hit Clear at least 3 times on a single puzzle, then solve it."],"pop_friends_how_you_doin":["How You Doin'?","Get the first puzzle of your visit right on the first try."],"pop_friends_could_this_be":["Could This Target BE Any Smaller?","Solve a target of 15 or lower on your first try, without using Clear or Backspace."],"pop_friends_joey_food":["Joey Doesn't Share (or Divide)","Solve a target over 100 without using /."],"pop_friends_moo_point":["It's a Moo Point","Include two different steps that change nothing, such as *1, /1, ^1 or d-d."],"pop_friends_im_fine":["I'm FINE!","Break a streak of 10 or more with a miss, then get the very next puzzle on your first try."],"pop_friends_the_one":["The One Under Par","Finish an 18-hole Golf round under par."],"pop_office_parkour":["Snip Snap Snip Snap","In one Golf round, score a birdie or better right after a bogey, 3 times."],"pop_office_bears_beets":["What Is This, a Crossover Episode?","Solve puzzles in 3 different game modes in one visit."],"pop_office_identity_theft":["Identity Theft Is Not a Joke, Jim!","Use the same die value 3 or more times."],"pop_office_twss":["That's What She Said","Solve with an answer that is 20 characters or longer."],"pop_office_scotts_tots":["Scott's Tots","Be under par when you start hole 18, then finish the round over par."],"pop_office_pretzel_day":["These Pretzels Are Making Me Thirsty","Solve on a Friday between 12 PM and 5 PM, or on April 26."],"pop_office_start_sentence":["Sometimes I'll Start a Sentence...","Hit Clear or Backspace 10 or more times on one puzzle, then solve it."],"pop_office_tlm":["Threat Level Midnight","Solve a puzzle between midnight and 1 AM."],"pop_office_dundie":["You've Earned a Dundie","Unlock 100 total achievements."],"pop_game_secret_everybody":["It's a Secret to Everybody","Unlock your first secret achievement."],"pop_game_barrel_roll":["Do a Barrel Roll!","Submit an answer that reads the same forwards and backwards."],"pop_game_konami":["Up Up Down Down...","Enter the Konami Code (↑↑↓↓←→←→BA), or on a phone swipe it and tap twice."],"pop_game_hey_listen":["Hey! Listen!","Press Dismiss all on a stack of achievement popups."],"pop_game_cake_lie":["The Cake Is a Lie","Submit an answer that equals 0 when the target isn’t 0."],"pop_game_you_died":["You Died","Submit an answer too big or too broken to calculate (overflow or infinity)."],"pop_game_finish_him":["Finish Him!","Score an albatross (3 under) on hole 18 in Golf."],"pop_game_pokemon":["Thanos Snap","Solve 3 targets that are exactly half the sum of your dice."],"pop_game_sus":["Sus","Submit the negative of the target (-24 when the target is 24)."],"pop_game_blue_shell":["Blue Shell","Bogey hole 18 while you are under par for the round."],"pop_game_1up":["1-Up","Solve with an answer that ends in +1."],"pop_game_halo":["Double Rainbow","Solve 3 targets that are exactly double the sum of your dice."],"pop_game_another_castle":["Sorry, Our Princess Is in Another Castle","Miss by exactly 1 on your first try, then get it on your second."],"pop_game_praise_sun":["Praise the Sun!","Solve a puzzle between 6 AM and 8 AM."],"pop_game_all_base":["All Your Base Are Belong to Us","Switch to the GameBoy or Terminal theme, then solve a puzzle."],"pop_game_fus_ro_dah":["Fus Ro Dah!","Use 3 or more factorials (!) in one answer."],"pop_game_gotta_go_fast":["Gotta Go Fast","Finish a 5-puzzle Timed Sprint in under 35 seconds."],"pop_game_tetris":["Boom! Tetris for Jeff!","Get 4 puzzles in a row on your first try in Timed or Countdown."],"pop_game_what_a_save":["What a Save!","In Golf, bogey hole 17, then score a birdie or better on hole 18."],"pop_game_victory_royale":["Victory Royale","Finish an 18-hole Golf round with no bogeys."],"pop_game_speedrun_wr":["Any% World Record","Solve a puzzle within 3 seconds."],"pop_game_npc_energy":["NPC Energy","Score 6 pars in a row in one Golf round."],"pop_game_final_boss":["Why Do I Hear Boss Music?","Solve a target of 275 or higher."],"pop_game_double_jump":["Double Jump!!","Use a double factorial (!!)."],"pop_game_critical_hit":["It's Super Effective!","Solve a target over 150 on your first try, using ^."],"pop_game_dark_mode":["What About That Shadowy Place?","Switch to the Dark theme and solve a puzzle."],"pop_game_platinum":["My Precious","Unlock 400 total achievements."],"pop_sw_order66":["Execute Order 66","Solve a target of 66."],"pop_sw_odds":["Never Tell Me the Odds","Use only odd dice (1, 3, 5, 7, 9)."],"pop_sw_power":["UNLIMITED POWER!","Use ^ as your only operator."],"pop_sw_high_ground":["I Have the High Ground","Solve a target over 250 on your first try."],"pop_sw_may4":["May the 4th Be With You","Solve a puzzle on May 4, or use four 4s."],"pop_lotr_simply":["One Does Not Simply...","Solve a target over 120 with no parentheses."],"pop_lotr_shall_not_pass":["Don't Divide by Zero, Morty!","Try to divide by zero."],"pop_lotr_second_breakfast":["Second Breakfast","Solve 2 puzzles between 8 AM and 11 AM on one morning."],"pop_lotr_precious":["One Op to Rule Them All","Solve a puzzle with one die bigger than all the others added together."],"pop_lotr_my_axe":["And My Axe!","Use +, -, * and / all in one answer."],"pop_simp_doh":["Be a Goldfish","Submit your very first wrong answer."],"pop_simp_flanders":["Okily Dokily, Even Steven","Finish an 18-hole Golf round at exactly even par."],"pop_simp_cromulent":["A Perfectly Cromulent Equation","Solve a 3-digit target with no parentheses."],"pop_simp_monorail":["Monorail!","Use the same operator 3 times in one answer, like a+b+c+d."],"pop_sein_serenity":["Serenity Now!","Hit Clear 5 times on one puzzle before submitting anything."],"pop_sein_festivus":["Festivus for the Rest of Us","Solve a puzzle on December 23, or one whose target is 23."],"pop_sein_domain":["Gold, Jerry! Gold!","Solve 25 puzzles in a row with no wrong answers."],"pop_bb_cook":["Let Him Cook","Solve 15 puzzles in a row without a mistake."],"pop_bb_science":["Yeah, Science!","Use a negative or fraction exponent, like ^(1/2)."],"pop_bb_knocks":["I Am the One Who Knocks","Clear 5 Campaign or Qu0x9 levels in a row, each on your first try."],"pop_pr_treat":["Treat Yo' Self","Solve a puzzle on October 13, or unlock 5 achievements in one day."],"pop_pr_literally":["Literally.","Solve a target of 100."],"pop_pr_duke_silver":["Duke Silver","Solve a puzzle between 1 AM and 3 AM."],"pop_bttf_88":["88 Miles Per Hour!","Solve a target of 88."],"pop_bttf_121":["1.21 Gigawatts!","Solve a target of 121."],"pop_matrix_spoon":["I Don't Need It!","Use 3 or more operators and no parentheses."],"pop_jp_clever_girl":["Yo Dawg, I Heard You Like Parentheses","Put parentheses inside parentheses."],"pop_mp_scratch":["'Tis But a Scratch","Submit an answer off by exactly 1."],"pop_ad_banana":["There's Always Money in the Banana Stand","Solve a target of 250."],"pop_iasip_pepe":["Pepe Silvia","Use 3 or more pairs of parentheses and a factorial (!) in one answer."],"pop_iasip_implication":["I've Heard It Both Ways","Use ^ twice in one answer."],"pop_hg_happy":["Happy Gilmore","Score 3 albatrosses in one 18-hole Golf round."],"pop_hg_shooter":["Shooter McGavin's Finger Guns","Score 3 eagles in a row in one Golf round."],"pop_caddy_cinderella":["Cinderella Story","Be over par after the front 9, then finish the 18-hole round under par."],"pop_shrek_layers":["Ogres Have Layers","Use 3 or more pairs of parentheses."],"pop_mg_wednesday":["On Wednesdays We Wear Pink","Solve a puzzle on a Wednesday."],"pop_step_activities":["So Much Room for Activities!","Solve a puzzle in Sandbox."],"pop_b99_noice":["Cool Cool Cool Cool Cool","Solve 5 puzzles in a row with no wrong answers."],"pop_comm_six_seasons":["Six Seasons and a (1) Movie","Use both a 6 and a 1."],"pop_lasso_believe":["BELIEVE","Solve a Daily puzzle on your 3rd try or later."],"pop_futurama_bite":["Orange Is the New Pink","Solve two puzzles in a row that share no operators."],"pop_rm_wubba":["Everything Bagel","Use +, -, *, /, ^ and ! all in one answer."],"pop_lebowski_abides":["The Dude Abides","Make 12 or more pars in one 18-hole Golf round."],"pop_fight_club":["First Rule of Qu0x! Club","Unlock 25 secret achievements."],"pop_forrest_box":["Life Is Like a Box of Chocolates","Play 5 different game modes."],"pop_term_be_back":["I'll Be Back","Play on 2 different days."],"pop_thanos_balance":["Plus-Minus, as All Things Should Be","Use + and - the same number of times, at least twice each."],"pop_sparta_300":["This Is Sparta!","Solve a target of 300."],"num_777":["Jackie Robinson","Use the dice 4, 2 next to each other, in that order."],"num_404":["Error 404: Target Not Found","Solve a target of 404."],"num_42":["Don't Panic","Solve a target of 42."],"num_314":["Sweet, Sweet Pi","Solve a target of 314."],"num_67":["Six Seven","In Qu0x9, use the dice 6, 7 next to each other, in that order."],"num_21":["What's 9 + 10?","Solve a target of 21."],"num_24":["Mamba Out","Solve a target of 24."],"num_911":["911 What's Your Emergency","In Qu0x9, use the dice 9, 1, 1 next to each other, in that order."],"num_747":["Cleared for Takeoff","In Qu0x9, use the dice 7, 4, 7 next to each other, in that order."],"num_350":["Tree Fiddy","Solve a target of 350."],"num_1984":["Mmm... Donuts (Hole in the Middle)","Put a die in the middle that is smaller than all the others."],"num_20":["Nat 20","Solve a target of 20."],"num_nat1":["Stranger Things: Vecna Rolls a 1","Submit an answer of 1 when the target isn’t 1."],"num_11":["These Go to Eleven","Solve a target of 11."],"num_blackjack":["Winner Winner Chicken Dinner","Use the dice 2, 1 next to each other, in that order."],"num_99":["99 Problems But Math Ain't One","Submit an answer of 99 when the target isn’t 99."],"num_512":["Lucky Number Slevin","Have two neighboring pairs of dice that each add up to 7, on 3 puzzles."],"num_1024":["Boom Goes the Dynamite","Use 4 different operators and solve within 20 seconds."],"num_2048":["Inside Out","Start and end your answer with a die, with parentheses in between."],"num_365":["Nailed It","Make 3 edits (Clear or Backspace) and still solve within 30 seconds."],"num_123":["ABC, Easy as 1-2-3","Use the dice 1, 2, 3 next to each other, in that order."],"num_321":["Houston, We Have Liftoff!","Use the dice 3, 2, 1 next to each other, in that order."],"num_720":["One of These Things Is Not Like the Others","Use exactly one odd die."],"num_50":["Fifty Cent","Solve a target of 50."],"num_69_win":["Herbie: Fully Loaded","Use the dice 5, 3 next to each other, in that order."],"num_neg69":["Ice Ice Baby (-40)","Solve a target of -40."],"num_504":["Freaky Friday","The target must start with your last die and end with your first die."],"num_1999":["Party Like It's 1999","In Qu0x9, use the dice 1, 9 next to each other, in that order."],"num_47":["Agent 47","In Qu0x9, use the dice 4, 7 next to each other, in that order."],"num_86":["86'd","In Qu0x9, use the dice 8, 6 next to each other, in that order."],"op_only_plus":["Everything Is Awesome","Use + as your only operator."],"op_only_minus":["No, God! No!","Use - as your only operator."],"op_only_mul":["Begun, the Clone War Has","Use * as your only operator."],"op_only_div":["A House Divided","Use / as your only operator."],"op_4_plus":["All the Bacon and Eggs","Use 4 or more + signs in a single answer."],"op_4_minus":["Four for You, Glen Coco!","Use 4 or more - signs in a single answer."],"op_3_mul":["Spider-Men Pointing (x x x)","Use 3 or more * signs in a single answer."],"op_2_div":["Cowabunga! Pizza Time","Use 2 or more / signs in a single answer."],"op_two_facts":["LOUD NOISES!","Solve a puzzle using two separate factorials (e.g. 3! + 4!)."],"op_triple_fact":["Oh Baby a Triple!","Solve a puzzle using a triple factorial (!!!)."],"op_pow_and_fact":["The Catalina Wine Mixer","Use both ^ and ! in the same answer."],"op_gift_wrapped":["What's in the Box?!","Put parentheses around your whole answer, like (2+3*4)."],"op_chaos_agent":["Some Men Just Want to Watch the World Burn","Use +, -, *, /, and ^ all in the same answer."],"op_self_divided":["You Were the Chosen One!","Divide a die by the same number, like 4/4."],"op_identity_crisis":["Who Am I? I'm 1.","Raise 1 to a power."],"op_power_of_one":["Let It Be","Raise a number to the power of 1."],"op_zero_power":["Zero to Hero","Raise a number to the power of (a-a), which is zero."],"op_ouroboros":["Be Kind, Rewind","Multiply and divide by the same number in one answer."],"op_sqrt_hack":["I Am (G)Root","Raise a number to the power of (1/2) to take a square root."],"op_neg_exp":["Upside Down and Power-less","Use a negative exponent, like 2^(1-2)."],"op_stairway_1":["There Can Be Only One","Submit an answer that equals 1 using 4 or more operators."],"op_minimalist":["31 Flavors","Use the dice 3, 1 next to each other, in that order."],"op_overcomplicated":["Modern Problems Require Modern Solutions","Solve a target under 10 using 5 or more operators and parentheses marks."],"op_hydrogen_bomb":["Hydrogen Bomb vs Coughing Baby","Solve a target under 20 while using ! or ^."],"op_descending":["It's Going Down, I'm Yelling Timber","Each die must be smaller than the one before it, left to right."],"op_boxcars":["They're the Same Picture","Use two 6s."],"op_yahtzee":["YAHTZEE!","Use the same die value 4 or more times."],"op_twin_brackets":["Shawn Spenstar & Gus T.T. Showbiz","Use two separate groups in parentheses, like (a+b)*(c+d)."],"op_md_balance":["Wax On, Wax Off","Use * and / the same number of times, at least twice each."],"op_no_mul_big":["No Soup for You!","Solve 3 targets over 50 without using *, ^, or !."],"op_no_plus_big":["Debbie Downer","Solve 3 targets over 50 without using +."],"op_no_minus_big":["I'll Never Let Go, Jack","Solve 3 targets over 50 without using -."],"op_pow_carry":["By the Power of Grayskull!","Solve a target over 100 using ^ without * or !."],"op_cube_it":["Ice Cube Says Cubed","Include ^3 in an answer."],"op_fourth_dim":["To the Fourth Power Awakens","Include ^4 in an answer."],"op_one_sided":["Smitty Werbenjagermanjensen Was #1","Start and end your answer with the die 1."],"op_mirror_ends":["Mirror, Mirror on the Wall","Start and end your answer with the same die."],"op_big_boom":["Great Odin's Raven!","Use 5! or 6! in an answer."],"op_baby_fact":["Boo!","Use 2! or 3! in an answer."],"op_useless_fact":["I'm Doing My Part (1! = 1)","Use 1! in an answer."],"op_end_div":["Hot n Cold","Arrange your dice so they go up, down, up, down (or down, up, down, up), on 3 puzzles."],"op_alt_ops":["Never Gonna Repeat You Up","Use 4 or more operators, never the same one twice in a row."],"op_plus_then_minus":["I Want to Get Off Mr. Bones's Wild Ride","Use +, -, +, - in that order."],"op_div_by_1":["Cool Story, Bro","Include /1 in an answer."],"op_mul_by_1":["Just the Way You Are","Include *1 in an answer."],"op_paren_party":["Inception: A Dream Within a Dream","Submit an expression with 3-deep nested parentheses (((...)))."],"op_pow_tower_any":["Tower of Sauron","Submit a chained power tower (like 2^2^2) in any expression."],"op_fact_fan_any":["Metal Gear Solid Alert (!)","Apply a factorial to a parenthesized group like (2+2)! in any expression."],"op_five_dim":["Interstellar Tesseract","Include ^5 in an answer."],"op_four_fact":["24K Magic","Include 4! in an answer, on 10 puzzles."],"op_end_minus1":["Cheaper by the Dozen","Solve 5 targets that divide evenly by 12."],"op_end_mul2":["A Slice of Pi","Use the dice 3, 1, 4 in that order."],"op_end_div2":["Hip to Be Square","Solve 5 targets that are perfect squares, 16 or higher."],"op_no_1s":["You Can't Sit With Us","Solve without using the die 1."],"op_prime_digits":["The Usual (Prime) Suspects","Solve a puzzle using only prime dice (2, 3, 5, 7)."],"op_high_rollers":["Vegas, Baby, Vegas!","Use only dice 4 or higher."],"op_consecutive_run":["One, Two, Five!","Use 4 different dice in a counting run, like 2, 3, 4, 5."],"op_sum_digits_20":["Do You Even Lift, Bro?","Use dice that add up to 25 or more."],"op_sum_digits_10":["Honey, I Shrunk the Dice","Use dice that add up to 10 or less."],"op_three_mul_div":["Math! Science! History!","Use at least 3 total * and / operators in an answer."],"op_exact_target_prime":["Prime Time, Optimus","Solve a puzzle whose target is a prime number over 50."],"op_exact_target_square":["Magic Johnson","Use the dice 3, 2 next to each other, in that order."],"goofy_neg_submit":["Under the Sea (Level)","Submit an answer below 0."],"goofy_huge_neg":["Sunken Place","Submit an answer below -100."],"double_it_next":["Double It and Give It to the Next Person","Submit an answer that is exactly double the target."],"blunder_clear_10":["Glass Case of Emotion","Hit Clear 10 times in a single session."],"blunder_clear_50":["Stop Trying to Make Fetch Happen","Hit Clear 50 times in a single session."],"blunder_q9_miss_3":["I'm Not Dead Yet!","Miss a puzzle 8 times, then solve it on your 9th try."],"blunder_golf_bogey_first":["Everybody Stay Calm!","Bogey hole 1 of an 18-hole Golf round."],"blunder_button_masher":["Confused Math Lady","Submit an answer that isn’t a whole number."],"easy_3_streak":["Charlie Hustle","Use the dice 1, 4 next to each other, in that order."],"easy_galaxy_brain":["Galaxy Brain","Get it on your first try using ^, ! and parentheses."],"easy_hold_beer":["Hold My Beer","Use ^ and end your answer with !."],"easy_plus_1000_aura":["Toit!","Solve 50 puzzles in a row without a single wrong submission."],"easy_um_actually":["Um, Actually","Get it on your first try with *1 or /1 in your answer."],"easy_main_char":["Main Character Syndrome","Solve 3 Daily puzzles in a row on the first attempt."],"easy_goat":["Unbreakable","Solve 100 puzzles in a row with zero wrong submissions."],"easy_too_spicy":["Below Rock Bottom","Solve a target of -100 or lower."],"easy_one_punch":["True Story","Solve 20 puzzles on the first try (total)."],"easy_first_try_10_row":["You Know That's Right","Solve 10 puzzles in a row on the very first attempt."],"easy_no_backspace_25":["Unagi","Solve 25 puzzles on your first try without using Clear or Backspace."],"easy_quick_thinker":["Boom, Roasted","Submit an answer at least 10 times the target."],"easy_all_ops_first":["Welcome to the Upside Down","Solve a target below 0 on your first try."],"easy_big_target_no_edit":["Negative, Ghost Rider","Solve a target below 0 without using Clear or Backspace."],"easy_daily_bread":["Let's Get This Bread","Get the Countdown clock up to 1:30 or more."],"easy_rev_first":["Bruton Gaster","Solve a !x0uQ (Reverse) puzzle on the first try."],"easy_rev_10":["Uno Reverse Card","Solve 10 !x0uQ (Reverse) puzzles total."],"easy_elite_10":["X-Men: Days of Future Past","Solve 10 Daily Mutator puzzles total."],"golf_bogey_bob":["Charles Barkley's Golf Swing","Finish an 18-hole Golf course with ALL bogeys (+1 on every hole)."],"golf_all_albatross":["Goose, I Am the Albatross","Finish an 18-hole Golf course with ALL albatrosses (-3 on every hole)."],"golf_all_eagle":["Fly, Eagles, Fly","Finish an 18-hole Golf course with ALL eagles (-2 on every hole)."],"golf_all_birdie":["The Birds","Finish an 18-hole Golf course with ALL birdies (-1 on every hole)."],"golf_round_minus_50":["Tiger Woods 2000 Masters","Score -50 or better in a single 18-hole Golf round."],"golf_round_minus_30":["Gold Jacket, Green Jacket, Who Gives a Hoot","Score -30 or better in a single 18-hole Golf round."],"golf_round_minus_20":["Are You Too Good for Your Home?!","Score -20 or better in a single 18-hole Golf round."],"golf_round_minus_10":["It's All in the Hips","Score -10 or better in a single 18-hole Golf round."],"golf_round_plus_18":["Forever Unclean!","Finish an 18-hole Golf round at +18 or worse."],"golf_front_nine":["They Had Us in the First Half","Finish the front 9 under par, then finish the back 9 over par."],"golf_cardio_only":["Average Joe's","Finish an 18-hole Golf round with zero Birdies, Eagles, or Albatrosses."],"golf_all_vibes":["The Full Monty","Score an albatross, eagle, birdie, par and bogey all in one round."],"golf_bunker":["I Don't Like Sand","Score 5 Bogeys in a row during a single Golf round."],"golf_jekyll_hyde":["Sometimes You Eat the Bear","Score an albatross and a bogey on two holes in a row."],"golf_bounce_back":["Parkour!","Score an Eagle (-2) immediately after a Bogey (+1)."],"golf_club_lake":["Boy, That Escalated Quickly","Bogey Holes 16, 17, and 18 in the same round."],"golf_eight_ball":["Outlook Not So Good","Finish an 18-hole Golf round at exactly +8."],"golf_double_bogey_energy":["Rainbow Road","Finish an 18-hole round with 10+ Bogeys."],"golf_fore":["Hello, Goodbye","Score a Bogey on Hole 1 and a Bogey on Hole 18 in the same round."],"golf_daily_albatross":["Rime of the Ancient Mariner","Score an Albatross (-3 or better) on a Daily Golf puzzle."],"golf_daily_eagle":["Lucky!","Score an Eagle (-2) on a Daily Golf puzzle."],"golf_daily_5":["Tap, Tap, Taparoo","Complete 5 Daily Golf puzzles."],"golf_back9_clean":["Closing Time","Play holes 10–18 with no bogeys."],"golf_front9_clean":["Here Comes the Sun","Play holes 1–9 with no bogeys."],"clk_1111":["When You Wish Upon a Star","Solve a puzzle at 11:11 (AM or PM)."],"clk_420":["1-2-3-4! I Declare a Math War!","Solve a puzzle at 12:34 (AM or PM)."],"clk_3am":["Oh Boy, 3 AM!","Solve a puzzle during the 3:00 AM hour."],"clk_night_owl":["Nothing Good Happens After 2 AM","Solve a puzzle between 2:00 AM and 4:59 AM."],"clk_cinderella":["Bibbidi-Bobbidi-Boo","Solve a puzzle between 11:55 PM and 12:05 AM."],"clk_lunch_bandit":["Who Ate Ross's Moist Maker?","Solve a Daily puzzle between 12:00 PM and 12:59 PM."],"clk_tgif":["Working for the Weekend","Solve a puzzle on a Friday evening after 5:00 PM."],"clk_fri13":["Jason Voorhees: Friday the 13th","Solve a puzzle on the 13th of any month."],"clk_buzzer_daily":["Damian Lillard: Dame Time","Solve a Daily puzzle after 11:00 PM local time."],"clk_touch_grass":["Welcome Back, Kotter","Come back after 3 or more days away and solve a puzzle."],"clk_chronically_online":["Touch Some Grass","Solve 100 puzzles in a single calendar day."],"clk_midnight_snack":["Cookie Monster After Hours","Solve 5 puzzles after 11:00 PM in one night."],"clk_halloween":["Spooky Scary Skeletons","Solve a puzzle on October 31, or one with a target of 31."],"clk_christmas":["Buddy the Elf: SANTA!","Solve a puzzle on December 25, or on a Sunday morning."],"clk_pi_day_date":["Life of Pi","Solve a puzzle on March 14, or at 3:14."],"timed_pb":["New High Score? What Does That Mean?","Beat your previous best time in a Timed Sprint."],"timed_clean":["Flawless Victory","Finish a Timed Sprint with zero wrong submissions."],"timed_sub60":["I Am Speed","Finish a 5-puzzle Timed Sprint in under 60 seconds."],"timed_photo_finish":["Vin Diesel: Winning's Winning","Finish a Timed Sprint within 2 seconds of your previous best time."],"mode_w100_50":["I Just Felt Like Running","Solve 10 puzzles in Qu0x! 100 (Weekly) during a single session."],"mode_w100_100":["I Can Do This All Day","Solve 25 puzzles in Qu0x! 100 (Weekly) during a single session."],"mode_all_dailies_day":["Denny's Grand Slam","Solve Regular Daily, !x0uQ, Mutator, and Daily Golf on the same day."],"ui_comic_hero":["I'm Just Drawn That Way","Switch to the Comic theme and solve a puzzle."],"ui_fantasy_quest":["Roll for Initiative","Switch to the Fantasy theme and solve a puzzle."],"meta_50_secret":["Her Hair Is So Big, It's Full of Secrets","Unlock 50 secret achievements."],"meta_150_secret":["MatPat: But Hey, That's Just a Theory!","Unlock 150 secret achievements."],"meta_200_secret":["Much Wow. Very Achieve.","Unlock 200 secret achievements."],"meta_512_all":["World's Best Boss","Unlock 500 total achievements."],"golf_par_course_meadows":["Follow the Yellow Brick Road","Finish 18 holes on Emerald Meadows at or under par."],"golf_par_course_casino":["Danny Ocean's Heist","Finish 18 holes on Royal Casino at or under par."],"golf_par_course_links":["How Far I'll Go","Finish 18 holes on Pebble Links at or under par."],"golf_par_course_highlands":["You Can Take Our Lives...","Finish 18 holes on Highland Heather at or under par."],"golf_par_course_canyon":["Ka-Chow! Radiator Springs","Finish 18 holes on Red Rock Canyon at or under par."],"golf_par_course_volcano":["The Floor Is Lava","Finish 18 holes on Caldera Crest at or under par."],"golf_par_course_skyline":["Friendly Neighborhood Golfer","Finish 18 holes on Metro Skyline at or under par."],"golf_par_course_atoll":["WIIILSOOON!","Finish 18 holes on Four-Die Atoll at or under par."],"golf_par_course_oasis":["A Whole New World","Finish 18 holes on Mirage Oasis at or under par."],"golf_par_course_glacier":["The Cold Never Bothered Me Anyway","Finish 18 holes on Frostbite Ridge at or under par."],"golf_par_course_zen":["Skadoosh!","Finish 18 holes on Bamboo Gardens at or under par."],"golf_par_course_graveyard":["Remember Me","Finish 18 holes on Reaper’s Graveyard at or under par."],"golf_par_course_savanna":["Hakuna Matata","Finish 18 holes on Serengeti Plains at or under par."],"golf_par_course_fjord":["Magnets, How Do They Work?","Finish 18 holes on Magnetic Poles at or under par."],"golf_par_course_dunes":["Lisan al-Gaib","Finish 18 holes on Sahara Dunes at or under par."],"golf_par_course_tundra":["Some People Are Worth Melting For","Finish 18 holes on Permafrost Peak at or under par."],"golf_par_course_cosmos":["Space Jam Session","Finish 18 holes on Astral Observatory at or under par."],"golf_par_course_bayou":["Get Out of My Swamp!","Finish 18 holes on Cypress Bayou at or under par."],"golf_par_course_harbor":["I'm the Captain Now","Finish 18 holes on Ironclad Harbor at or under par."],"golf_par_course_nebula":["Eee-va!","Finish 18 holes on Nebula Observatory at or under par."],"golf_par_course_citadel":["None Shall Pass","Finish 18 holes on Obsidian Citadel at or under par."],"golf_par_course_redwood":["Welcome to Endor","Finish 18 holes on Sequoia Grove at or under par."],"golf_par_course_alchemist":["Pull the Lever, Kronk!","Finish 18 holes on Alchemist Lab at or under par."],"golf_par_course_skeleton":["Why Is the Rum Gone?","Finish 18 holes on Skeleton Cove at or under par."],"golf_par_course_championship":["The Ocho World Champion","Finish 18 holes on Qu0x! National Championship at or under par."],"golf_underpar_10":["The Legend of Bagger Vance","Finish 10 different Golf courses at or under par."],"golf_underpar_15":["The Masters: Hello, Friends","Finish 15 different Golf courses at or under par."],"golf_underpar_25":["I Am Inevitable","Finish 25 different Golf courses at or under par."],"ww_donna":["Donna!!!!","Use 4 factorials in a row (!!!!)."],"ww_whats_next":["What's Next?","Solve a puzzle within 8 seconds of finishing the previous puzzle."],"ww_let_bartlet":["Let Bartlet Be Bartlet","Get it on your first try with 5 or more operators and parentheses marks, without Clear or Backspace."],"ww_big_block_cheese":["Big Block of Cheese Day","Solve with 2 or more + signs on a Wednesday, or play on January 26."],"ww_the_jackal":["The Jackal","Solve a Daily or !x0uQ puzzle on the first try in under 15 seconds."],"ww_toby_ball":["Toby's Rubber Ball","Use Clear or Backspace 5 or more times and still get it on your first try."],"ww_18th_potomac":["18th and Potomac","Solve a target of 18 using both - and /."],"ww_two_gunmen":["In the Shadow of Two Gunmen","Solve a target of 100 or higher using two exponents or two separate factorials."],"ww_galileo_v":["Galileo V","Solve a target over 100 divisible by 5, using a 5."],"ww_20_hours":["20 Hours in America","Solve a puzzle between 8 PM and 9 PM, or solve 20 in Timed or Countdown."],"monk_heres_what_happened":["Here's What Happened","Solve Weekly 100 targets 1 through 10 in exact ascending order."],"monk_gift_and_curse":["Wipe! Wipe! Wipe!","Solve Weekly 100 targets 1 through 25 in exact ascending order."],"monk_wipe_wipe_wipe":["It's a Gift... and a Curse","Solve all 100 Weekly 100 targets in exact order from 1 to 100."],"monk_ten_obsessed":["You'll Thank Me Later","Submit an answer that is 100 or higher and ends in 0."],"monk_clear_once":["Men in Black Neuralyzer","Hit Clear at least once, then solve with no wrong answers."],"inc_no_capes":["No Capes!","Solve a target over 40 without parentheses, ^ or !."],"inc_syndrome":["When Everyone's Super...","Record 5 or more Eagles/Albatrosses in a single 18-hole Golf round."],"inc_jack_jack":["Seven Nation Army","Solve 3 targets that are multiples of 7 and at least 70 away from 0."],"pix_coco_guitar":["Lose Yourself (in 6 Seconds)","Solve a puzzle in under 6 seconds using 2+ different operators."],"pix_coco_marigold":["Un Poco Loco","Use +, *, and ! together in a single answer."],"pix_rat_anyone":["Anyone Can Cook","Use 5 different die values."],"pix_rat_ego":["Nailed It!","Score a Birdie or better on a Daily Golf puzzle on attempt 1."],"dis_mulan_down_to_business":["Let's Get Down to Business","Solve a Timed or Countdown puzzle in under 7 seconds."],"dis_aladdin_street_rat":["Riffraff! Street Rat!","Solve a target of 30 or less using only - and /."],"dis_lk_scar":["Be Prepared","Wait at least 1 minute, then get it on your first try without Clear or Backspace."],"dis_moana_welcome":["You're Welcome!","Solve a target from 50 to 99 without using Clear or Backspace."],"dis_moana_shiny":["Chasing Maris '61","Use the dice 6, 1 next to each other, in that order."],"pix_mi_2319":["We Have a 23-19!","Solve a target of 23 or 19."],"pix_nemo_swimming":["Joe DiMaggio's Streak","Use the dice 5, 6 next to each other, in that order."],"pix_nemo_mine":["Mine! Mine! Mine!","Use the digit 3 at least twice in a single answer."],"pix_up_squirrel":["SQUIRREL!","Take 60 seconds or longer to solve a single puzzle."],"pix_up_adventure":["Adventure Is Out There!","Solve a Campaign puzzle using ^ or !."],"bway_ham_shot":["I Am Not Throwing Away My Shot","Solve 6 puzzles in a row on the very first attempt."],"bway_ham_wait":["The Room Where It Happens","Spend 20 to 45 seconds, then get it on your first try, on 3 puzzles."],"bway_ham_nonstop":["Non-Stop","Solve 15 puzzles in a single session."],"bway_wicked_gravity":["Defying Gravity","Solve a target over 200 using ^ and no /."],"bway_wicked_popular":["Popular","Solve a target under 50 using only + and *."],"bway_wicked_good":["I Walk the Line","Every pair of neighboring dice must differ by 1 or less."],"bway_lesmis_24601":["24601","Submit an answer of 246, or one of 24,601 or higher."],"bway_lesmis_oneday":["One Day More","Solve a puzzle between 11:00 PM and 11:59 PM."],"bway_phantom_music":["The Music of the Night","Solve a puzzle between 9:00 PM and 10:59 PM."],"bway_chi_razzle":["Razzle Dazzle","Use 4+ total * and ^ operators in a single answer."],"bway_lsoh_feed":["Feed Me, Seymour!","Solve 3 puzzles in a row, each with a bigger target than the last."],"bway_news_seize":["Seize the Day","Solve a Daily puzzle before 9:00 AM local time."],"bway_hades_waydown":["Way Down Hadestown","Submit an expression evaluating to -50 or lower."],"bway_sor_stick":["Stick It to the Man","Solve a puzzle using ! without using + or -."],"mov_sky_hero":["Sidekick? No, HERO!","Solve a target over 100 with dice that add up to 12 or less."],"mov_anch_60":["60% of the Time, It Works Every Time","Solve 3 targets that divide evenly by 60."],"mov_anch_ron":["I'm Kind of a Big Deal","Solve a target of 200 or higher with no wrong answers and no Clear or Backspace."],"mov_anch_classy":["Stay Classy","Finish an 18-hole Golf round with at least 6 Birdies."],"mov_db_bold":["That's a Bold Strategy, Cotton","Use both ! and / in the same answer on attempt 1."],"mov_db_globo":["Double, Double Toil and Trouble","Multiply two parenthesized groups with the same value, like (2+3)*(4+1)."],"snl_dsp_questions":["60 Minutes","Solve between 58 and 62 seconds after the puzzle loads."],"mov_sb_boats":["Boats 'N Hoes","Solve a Sandbox or Weekly 100 target of 69, 88, or 90+."],"mov_sb_prestige":["Prestige Worldwide","Solve a puzzle in 6 different game modes total."],"mov_zoo_ants":["A Center for Ants?!","Solve a puzzle with a target of 5 or less."],"mov_zoo_bluesteel":["Do You Believe in Miracles?!","Use the dice 3, 4 next to each other, in that order."],"tv_b99_title":["Title of Your Sex Tape","Solve a target of 69, or use ! or ^ and solve within 4 seconds."],"tv_comm_troy_abed":["Troy and Abed in the Morning!","Solve a puzzle between 8:00 AM and 9:59 AM."],"tv_comm_paintball":["Modern Warfare","Solve a puzzle in both Sprint and Countdown in one visit."],"tv_tl_barbecue":["Lucky Number Slevin","Solve a target ending in 7 on your very first attempt."],"tv_tl_futbol":["Positive Mental Attitude","Solve 3 puzzles in a row using both + and *."],"tv_sc_fold_cheese":["Just Fold It In!","Put both + and - inside the same parentheses."],"tv_sc_best_wishes":["It's Five O'Clock Somewhere","Solve a puzzle during the 5:00 PM–6:59 PM hour."],"tv_sc_bebeh":["The Bébé","Solve a target of 3 or less."],"tv_pr_calc_zone":["Calzone Zone","Solve using at least 2 divisions (/) and 1 addition (+)."],"tv_pr_get_on_feet":["Get On Your Feet!","Score a Birdie or better immediately after scoring a Par or worse in Golf."],"math_two_pows_no_mul":["Don't Get Them Wet!","Use 2+ ^ operators and zero * in an answer, on 3 puzzles."],"math_pow_of_fact":["I See Sixth People","Make a 6 your final die."],"math_fact_of_pow":["Racecar!","Solve a 2- or 3-digit target that reads the same backwards."],"math_all_three_big":["You're Gonna Need a Bigger Boat","Use * and ^ on a target beyond 120 or below -120, on 3 puzzles."],"math_len_5_less":["Sum 41","Use the dice 4, 1 next to each other, in that order."],"math_ends_fact":["His Airness","Use the dice 2, 3 next to each other, in that order."],"math_starts_paren":["I'm a Cool Mom","Start your answer with a parenthesis and end it with a die."],"math_ends_pow3":["Larry Legend","Use the dice 3, 3 next to each other, in that order."],"math_ends_plus3":["R-E-L-A-X","Use the dice 1, 2 next to each other, in that order."],"math_ends_minus2":["Full House","Use three of one die value and two of another."],"math_ends_mul3":["Started from the Bottom, Now We're Here","Your first die must be 1 and your last die 6."],"math_target_cube":["Noah's Ark","Use two separate pairs of matching dice, each pair side by side."],"math_target_pow2":["The Odd Couple","Alternate odd and even dice the whole way across."],"math_target_fib":["The Da Vinci Code","Solve a target of 13, 21, 34, 55, 89, 144 or 233."],"math_target_mult11":["The Parent Trap","Solve a 2-digit target with matching digits (22, 33 and so on)."],"math_target_over_300":["This. Is. MATH!","Solve a target of 300 or higher."],"math_no_2s":["Come On Down!","Solve a target equal to the sum of your dice."],"math_three_5s":["Mambo No. 5","Use three or more 5s in an answer."],"math_three_4s":["Fantastic Four","Use three or more 4s in an answer."],"math_three_3s":["Three Little Birds","Use three or more 3s in an answer."],"math_three_2s":["Two and a Half Men","Use three or more 2s in an answer."],"math_div_chain":["The Parting of the Red Sea","Use / twice, with no + or -."],"math_q9_all_high":["Top Gun","In Qu0x9, use two dice that are 7, 8 or 9."],"math_q9_use_9":["Nine Inch Nails","In Qu0x9, solve a target over 100 using a 9."],"math_implicit_mul":["Do You Feel Lucky, Punk?","Use two 4s side by side, on 3 puzzles."],"num_49":["San Francisco 49ers","In Qu0x9, use the dice 4, 9 next to each other, in that order."],"camp_clear_5":["Take Five","Clear 5 Campaign levels."],"camp_clear_15":["Just Keep Swimming","Clear 15 Campaign levels."],"camp_clear_75":["Are We There Yet?","Clear 75 Campaign levels."],"camp_clear_250":["The Oregon Trail","Clear 250 Campaign levels."],"qu0x9_clear_5":["A Little Bit of Nine in My Life","Clear 5 Qu0x9 levels."],"qu0x9_clear_15":["Nein! Nein! Nein!","Clear 15 Qu0x9 levels."],"qu0x9_clear_75":["Seventy-Five Shades of Nine","Clear 75 Qu0x9 levels."],"daily_solve_3":["Three's Company","Solve 3 daily puzzles, counting all 4 daily games."],"daily_solve_15":["15 Going on 30","Solve 15 daily puzzles, counting all 4 daily games."],"daily_solve_30":["30 Days of Night","Solve 30 daily puzzles, counting all 4 daily games."],"daily_solve_500":["(500) Days of Summer","Solve 500 daily puzzles, counting all 4 daily games."],"weekly100_prog_1":["That Still Only Counts as One!","Reach 1/100 in Qu0x! 100 (Weekly)."],"weekly100_prog_5":["Five Nights at Qu0x!'s","Reach 5/100 in Qu0x! 100 (Weekly)."],"weekly100_prog_33":["Pippen's 33","Reach 33/100 in Qu0x! 100 (Weekly)."],"weekly100_full_1":["Like No One Ever Was","Complete 100/100 in a full Weekly 100 board."],"timed_solve_1":["Tick Tock Goes the Croc","Solve your very first puzzle in Timed mode."],"timed_solve_10":["Ten Points to Gryffindor!","Solve 10 puzzles in Timed mode."],"timed_solve_35":["There's a Snake in My Boot!","Solve 35 puzzles in Timed mode."],"timed_solve_250":["I've Come to Bargain (for Time)","Solve 250 puzzles in Timed mode."],"countdown_5":["Failure Is Not an Option","Solve 5 puzzles in a single Countdown run."],"countdown_10":["Ten Things I Hate About You","Solve 10 puzzles in a single Countdown run."],"countdown_15":["Fifteen Minutes of Flame","Solve 15 puzzles in a single Countdown run."],"countdown_40":["40-Year-Old Calculator","Solve 40 puzzles in a single Countdown run."],"golf_course_2":["Round Two... Fight!","Complete 2 full 18-hole Golf rounds."],"golf_course_20":["Noonan!","Complete 20 full 18-hole Golf rounds."],"math_solve_5":["High Five! Very Nice!","Solve 5 total puzzles across all modes."],"math_solve_15":["Friends Don't Lie About Math","Solve 15 total puzzles across all modes."],"math_solve_250":["Mathletes, Assemble","Solve 250 total puzzles across all modes."],"meta_600_all":["We're Not Worthy!","Unlock 600 total achievements."],"meta_700_all":["We Are the Champions","Unlock 700 total achievements."],"mov_vb_give_it_ten":["Studio 54","Use the dice 5, 4 next to each other, in that order."],"mov_vb_oop_de_oop":["Divide and Conquer","Solve a puzzle using both / and ^ in the same answer."],"mov_vb_just_football":["It's just football.","Solve a target of 7, 14, 21 or 28 using only + and *."],"mov_mg_get_in_loser":["Get in loser, we're going shopping.","Solve 4 puzzles in one visit, in at least 2 game modes."],"mov_mg_october_3rd":["It's October 3rd.","Solve a puzzle on October 3, or one with a target of 103."],"mov_mg_cool_mom":["Cool as a Cucumber","Solve an Elite or Daily puzzle without using Clear or Backspace."],"mov_mg_already_raining":["There's a 30% chance that it's already raining.","Solve a positive target divisible by 30."],"mov_stm_chew_secret":["Chew like you have a secret.","Unlock 75 total secret achievements."],"mov_stm_first_string":["You're first string, Hastings!","Solve without using the dies 1 or 2."],"mov_stm_illyria":["Welcome to Illyria!","Solve a puzzle in !x0uQ (Reverse) mode with no Clear or Backspace."],"mov_bttf_heavy":["This is heavy.","Solve a target of 200 or higher using dice that add up to 22 or more."],"mov_bttf_tree":["Make like a tree and get outta here.","Solve a puzzle in under 4 seconds with no Clear or Backspace."],"mov_bttf_density":["Revolution 9","Solve a multiple of 9 that is 90 or higher."],"mov_bttf_clock_tower":["Save the clock tower!","Solve in Countdown with under 10 seconds left, or at 4 minutes past any hour."],"mov_sky_ron_wilson":["I'm Ron Wilson, bus driver!","Solve a target of 88 or higher within 15 seconds."],"mov_sky_i_glow":["Double Nickel","Use two 5s side by side."],"mov_sky_i_melt":["I melt!","Let the Countdown hit zero without solving anything."],"mov_sky_welcome":["Welcome to Sky High!","Solve a target of 100 or higher in Campaign mode."],"mov_mulan_stone_dragon":["I am the great stone dragon!","Solve a target over 150 using 4! or 5!."],"mov_mulan_not_lizard":["Kevin Durant: Easy Money Sniper","Use the dice 3, 5 next to each other, in that order."],"mov_mulan_mountain":["No matter how the wind howls, the mountain cannot bow to it.","Complete an 18-hole Golf round with no hole worse than Bogey (+1)."],"meta_750_all":["Avengers: Endgame","Unlock every other achievement in the game!"],"n_are_we_there_yet_donkey_v2":["That'll Do, Donkey","Solve a puzzle where you spend at least 50 seconds on it and you use your dice from largest to smallest, left to right."],"n_i_am_speed_95":["Rust-eze 95","Solve a target of 95."],"n_february_29th_leap_day":["Leap Day William","Solve a target of 29."],"n_the_44th_president":["Yes We Can","Solve a target of 44."],"n_5_4_3_2_1_blast_off":["Ground Control to Major Tom","Solve a puzzle where you use the dice 5, 4, 3, 2, 1 side by side in that order."],"n_the_golden_ratio_1_618":["Donald in Mathmagic Land","Solve a puzzle in Qu0x9 where you use the dice 1, 6, 1, 8 side by side in that order."],"n_euler_s_number_e_2_718":["Mathematical!","Solve a puzzle in Qu0x9 where you use the dice 2, 7, 1, 8 side by side in that order."],"n_212_degrees_boiling_point":["Empire State of Mind","Solve a puzzle where you use the dice 2, 1, 2 side by side in that order."],"n_a_gross_of_eggs":["Eww, David","Solve a target of 144."],"n_dial_112_for_emergency":["Peaches & Cream","Solve a target of 112."],"n_dirty_thirty":["Thirty Seconds to Mars","Solve a target of 30."],"n_12_25_all_is_bright":["All I Want for Christmas Is You","Solve a puzzle where you use the dice 1, 2, 2, 5 side by side in that order."],"n_2_14_be_mine":["I Choo-Choo-Choose You","Solve a puzzle where you use the dice 2, 1, 4 side by side in that order."],"n_room_237":["Here's Johnny!","Solve a puzzle in Qu0x9 where you use the dice 2, 3, 7 side by side in that order."],"n_eat_my_shorts_w":["Few Word Do Trick","Solve a puzzle where your answer is 9 characters or shorter."],"n_101_dalmatians":["Welcome to Qu0x! 101","Solve a target of 101."],"mode_vat_steve":["Where Would We Even Find a Vat...STEVE","Tap the toxic waste barrel in the Mutator."],"new_smelly_cat":["Smelly Cat","Solve a Daily Mutator puzzle."],"n_if_i_had_my_time_again":["Let's Do the Time Warp Again","Solve a Daily puzzle from an earlier day."],"n_i_am_iron_man_w":["I Love You 3000","Submit an answer that equals exactly 3,000."],"n_two_cathedrals_2":["Two Cathedrals","Clear a Campaign level and a Qu0x9 level back to back."],"n_p_sherman_42_wallaby_way_2_w":["P. Sherman, 42 Wallaby Way","Share a Sandbox board link."],"n_inconceivable":["Inconceivable!","Submit an answer over 1,000,000."],"n_no_vacancy":["No Vacancy","Solve a puzzle with 6 dice."],"n_avengers_assemble":["Avengers, Assemble!","Try every theme in the theme menu."],"n_biscuits_with_the_boss":["Biscuits with the Boss","Solve a Daily puzzle on a Monday morning."],"n_it_s_like_i_have_espn_or_something_w":["It's Like I Have ESPN or Something","Solve a target that matches today’s date, like 22 on the 22nd."],"n_in_the_morning_i_m_making_waffles_2":["In the Morning, I'm Making Waffles!","Solve a puzzle on a Saturday morning."],"n_surprise_me_w":["Surprise Me!","Press Random in Sandbox, then solve a board."],"n_everything_the_light_touches_w":["Everything the Light Touches","Open the Campaign world map."]};
ALL_750_ACHIEVEMENTS.forEach(a => { if (ACH_TEXT[a.id]) [a.title, a.desc] = ACH_TEXT[a.id]; });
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
    42: "num_42",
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
    unlockAchievement("clk_buzzer_daily");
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

  if (misses === 1) unlockAchievement("pop_simp_doh");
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
  if (solvedAt.getDay() === 0 && solvedAt.getMonth() === 0 && solvedAt.getHours() >= 12 && solvedAt.getHours() < 18) unlockAchievement("new_football_life");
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
  if (d.includes("41")) unlockAchievement("math_len_5_less");
  if (d.includes("33")) unlockAchievement("math_ends_pow3");
  if (d.includes("12")) unlockAchievement("math_ends_plus3");
  if (d[0]==="1" && d.endsWith("6")) unlockAchievement("math_ends_mul3");
  if (d.includes("64")) unlockAchievement("math_digits_sum_30");
  if (Math.abs(val) % 100 === 85) unlockAchievement("math_digits_sum_7");
  if (d.includes("54")) unlockAchievement("mov_vb_give_it_ten");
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
    if (playedCount >= 5) unlockAchievement("pop_forrest_box");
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
  if (elapsedMs <= 4000 && noEdits) unlockAchievement("mov_bttf_tree");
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
    if (roundDiffs.every(d => d === -1)) unlockAchievement("golf_all_birdie");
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
  for (const n of [1, 3, 5, 10, 15, 25, 30, 50, 75, 100, 150, 200, 365, 500]) {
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
  for (const n of [5, 10, 15, 25, 50, 100, 200, 250, 300, 500, 750, 1000, 1500, 2000, 3000, 5000]) {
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

  tapCount("#headerStreakBadge", 5, "new_thats_hot");
  tapCount(".brand-tagline", 1, "new_no_math");

  let asked = 0, askedAt = 0, emptyTaps = 0, emptyAt = 0, turns = 0, turnedAt = 0, lastArrow = null;
  document.addEventListener("click", (e) => {
    const now = Date.now();

    // The answer box only counts while it still shows "?"
    if (e.target.closest("#evaluationBox") && evaluationBox.innerText.trim() === "?") {
      asked = now - askedAt < 2000 ? asked + 1 : 1;
      askedAt = now;
      if (asked >= 5) unlockAchievement("new_the_question");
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
