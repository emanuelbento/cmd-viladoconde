// Hero "Fio": uma fita de fios finos torce-se no espaço; o cursor enrola-a como um tecido;
// com o scroll os fios juntam-se numa só linha. WebGL puro, uma só draw call.
// Sem WebGL fica o SVG estático do Designer. Arranca quando o browser está livre, para não atrasar o primeiro ecrã.

import { $ } from "../lib/dom.js";
import { gsap, onReady } from "../lib/motion.js";

const VERTEX = `attribute vec2 a;uniform float uT,uAsp,uProg,uMob,uMA,uScr,uVel,uDir;uniform vec2 uM,uB;varying float vT,vZ,vS;
const float PI=3.14159265;
vec3 C(float t){vec3 c;
 if(uMob>.5){c.x=mix(-uAsp*1.5,uAsp*1.5,t);c.y=uB.x+uB.y*(.55*sin(t*PI*1.4+uT*.22)+.2*sin(t*PI*3.2-uT*.15));}
 else{c.x=mix(-uAsp*1.08,uAsp*1.08,t);c.y=mix(-.5,.86,t)+.2*sin(t*PI*1.5+uT*.18)-.1*sin(t*PI*3.+uT*.11);}
 c.y+=uVel*.22*sin(t*PI*3.+uT*.6+uScr*.5);c.z=.32*sin(t*PI*2.+uT*.16+uScr*.35);c.y=mix(c.y,uMob>.5?uB.x:-.2,uProg*.6);return c;}
void main(){float t=a.x,s=a.y;vec3 c=C(t),d=normalize(C(t+.002)-c);vec2 n=normalize(vec2(-d.y,d.x));
 float w=(uMob>.5?uB.y*.75:.42)*(.28+.72*sin(PI*t))*(1.-uProg*uProg*(3.-2.*uProg))*(1.+abs(uVel)*.9);
 float tw=t*PI*(uMob>.5?2.:2.6)+uT*.14+uScr;
 float r=s*w*(1.+.05*sin(t*11.+uT*.9+s*4.));
 vec3 p=c+vec3(n*cos(tw)*r,sin(tw)*r);
 vec2 dm=p.xy-uM;float f=exp(-dot(dm,dm)/(uMob>.5?.05:.2))*uMA;
 float ang=f*(uMob>.5?.55:.95)*uDir;float ca=cos(ang),sa=sin(ang);dm=vec2(ca*dm.x-sa*dm.y,sa*dm.x+ca*dm.y);
 p.xy=uM+dm*(1.+f*.12);p.z+=f*.3;
 float k=1./(1.+p.z*.42);vT=t;vZ=p.z;vS=s;
 gl_Position=vec4(p.x*k/uAsp,p.y*k,0.,1.);}`;

const FRAGMENT = `precision mediump float;uniform float uRev,uA;varying float vT,vZ,vS;
void main(){float e=smoothstep(0.,.12,vT)*smoothstep(1.,.86,vT);
 float rv=1.-smoothstep(uRev-.14,uRev,vT+(vS*.5+.5)*.12);
 float dz=clamp(vZ*1.4+.5,0.,1.);
 vec3 col=mix(vec3(.49,.17,.12),vec3(.918,.435,.306),dz);
 float al=uA*e*rv*(.95-.55*dz);gl_FragColor=vec4(col*al,al);}`;

const UNIFORMS = ["uT", "uAsp", "uRev", "uProg", "uMob", "uMA", "uM", "uA", "uB", "uScr", "uVel", "uDir"];
const isMobile = () => innerWidth < 768;

export function initHeroGL() {
  const host = $("[data-hero-gl]");
  if (!host) return;
  const start = () => run(host);
  if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 1500 });
  else setTimeout(start, 300);
}

function run(host) {
  const section = host.closest("[data-hero]") || host.parentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  canvas.className = "hero_gl-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return;

  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  host.appendChild(canvas);

  /* Geometria: S fios, cada um com P pontos, desenhados como segmentos de linha. */
  const buffer = gl.createBuffer();
  const attribute = gl.getAttribLocation(program, "a");
  let vertexCount = 0;
  let builtForMobile = null;
  const buildGeometry = () => {
    const strands = isMobile() ? 30 : 60;
    const points = isMobile() ? 140 : 200;
    const data = new Float32Array(strands * (points - 1) * 4);
    let i = 0;
    for (let s = 0; s < strands; s++) {
      const side = (s / (strands - 1)) * 2 - 1;
      for (let j = 0; j < points - 1; j++) {
        data[i++] = j / (points - 1);
        data[i++] = side;
        data[i++] = (j + 1) / (points - 1);
        data[i++] = side;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    vertexCount = data.length / 2;
  };

  const U = {};
  UNIFORMS.forEach((name) => (U[name] = gl.getUniformLocation(program, name)));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  let aspect = 1;
  // No mobile a fita passa no intervalo entre o título e o texto.
  let band = [0, 0.1];
  const measureBand = () => {
    const r = section.getBoundingClientRect();
    const title = section.querySelector(".hero_title");
    const bottom = section.querySelector(".hero_bottom");
    if (!title || !bottom) return;
    const y0 = title.getBoundingClientRect().bottom - r.top;
    const y1 = bottom.getBoundingClientRect().top - r.top;
    const mid = (y0 + y1) / 2;
    const half = Math.max(30, (y1 - y0) / 2);
    band = [1 - (2 * mid) / r.height, (2 * half) / r.height];
  };

  const resize = () => {
    const r = host.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, isMobile() ? 2 : 1.75);
    const W = Math.max(1, r.width);
    const H = Math.max(1, r.height);
    aspect = W / H;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (isMobile() !== builtForMobile) {
      builtForMobile = isMobile();
      buildGeometry();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
    }
    measureBand();
  };
  resize();
  let resizeTimer = 0;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resize();
      if (reduced) draw(4);
    }, 120);
  });
  document.fonts && document.fonts.ready.then(measureBand);

  /* Cursor: posição, força e sentido do enrolamento, todos suavizados. */
  const mouse = { x: 9, y: 9, tx: 9, ty: 9, a: 0, ta: 0, d: 1, td: 1, px: null };
  const toGL = (cx, cy) => {
    const r = host.getBoundingClientRect();
    return [(((cx - r.left) / r.width) * 2 - 1) * aspect, -(((cy - r.top) / r.height) * 2 - 1)];
  };
  addEventListener(
    "pointermove",
    (e) => {
      const [x, y] = toGL(e.clientX, e.clientY);
      if (mouse.px !== null && Math.abs(x - mouse.px) > 0.002) mouse.td = x > mouse.px ? 1 : -1;
      mouse.px = x;
      mouse.tx = x;
      mouse.ty = y;
      mouse.ta = 1;
    },
    { passive: true },
  );
  section.addEventListener("pointerleave", () => (mouse.ta = 0));
  addEventListener("pointerup", (e) => e.pointerType !== "mouse" && (mouse.ta = 0));

  const t0 = performance.now();
  const reveal = { r: reduced ? 1.2 : 0 };
  const scroll = { y: scrollY, v: 0, phase: 0 };

  const draw = (time) => {
    const r = section.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, -r.top / (r.height * 0.7)));
    // O scroll torce a fita e abre os fios; a velocidade decai suavemente.
    const dy = scrollY - scroll.y;
    scroll.y = scrollY;
    scroll.v += (Math.max(-1.4, Math.min(1.4, dy / 38)) - scroll.v) * 0.12;
    scroll.phase += dy * 0.0045;
    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;
    mouse.a += (mouse.ta - mouse.a) * 0.04;
    mouse.d += (mouse.td - mouse.d) * 0.03;

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(U.uT, time);
    gl.uniform1f(U.uAsp, aspect);
    gl.uniform1f(U.uRev, reveal.r);
    gl.uniform1f(U.uProg, progress);
    gl.uniform1f(U.uMob, isMobile() ? 1 : 0);
    gl.uniform1f(U.uMA, mouse.a);
    gl.uniform2f(U.uM, mouse.x, mouse.y);
    gl.uniform2f(U.uB, band[0], band[1]);
    gl.uniform1f(U.uA, isMobile() ? 0.58 : 0.62);
    gl.uniform1f(U.uScr, scroll.phase);
    gl.uniform1f(U.uVel, scroll.v);
    gl.uniform1f(U.uDir, mouse.d);
    gl.drawArrays(gl.LINES, 0, vertexCount);
  };

  host.classList.add("is-live");
  if (reduced) return draw(4);

  // Só desenha enquanto a hero está visível.
  let visible = true;
  const loop = (now) => {
    if (!visible) return;
    draw((now - t0) / 1000);
    requestAnimationFrame(loop);
  };
  new IntersectionObserver((entries) => {
    const nowVisible = entries[0].isIntersecting;
    if (nowVisible && !visible) {
      visible = true;
      requestAnimationFrame(loop);
    }
    visible = nowVisible;
  }).observe(section);
  requestAnimationFrame(loop);

  // Os fios desenham-se quando a intro termina (ou ao fim de 4,5 s, se algo falhar).
  let revealed = false;
  const startReveal = () => {
    if (revealed) return;
    revealed = true;
    if (gsap) gsap.to(reveal, { r: 1.2, duration: 2.8, ease: "power2.inOut", delay: 0.2 });
    else reveal.r = 1.2;
  };
  onReady(startReveal);
  setTimeout(startReveal, 4500);
}
