/* Hi! WRLD — scènes génératives, défilement, menu, heure de Marseille. */
{
  const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Scènes WebGL ---------- */

  const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";

  const FRAG = `
precision mediump float;
uniform vec2 r;
uniform float t;
uniform float k;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.02+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/r;
  vec2 p=(gl_FragCoord.xy-.5*r)/min(r.x,r.y);
  vec3 c;
  if(k<.5){
    /* chrome liquide, reflet outremer */
    vec2 q=vec2(fbm(p*1.4+t*.05),fbm(p*1.4+vec2(5.2,1.3)-t*.04));
    float v=fbm(p*1.7+2.6*q+t*.03);
    float b=pow(.5+.5*sin(v*15.),3.);
    c=mix(vec3(0.),vec3(.88,.9,1.),b);
    c+=vec3(.18,.18,1.)*smoothstep(.45,.95,q.x)*.55;
    c*=smoothstep(1.25,.2,length(p));
  } else if(k<1.5){
    /* nacre */
    vec2 q=vec2(fbm(p*1.2+t*.04),fbm(p*1.2+vec2(3.1,7.7)-t*.035));
    float v=fbm(p*1.5+2.2*q);
    vec3 irid=.5+.5*cos(6.2831*(v*1.4+vec3(0.,.14,.3))+t*.15);
    vec3 base=vec3(.23,.07,.25);
    vec3 perle=vec3(.96,.84,.87);
    c=mix(base,mix(perle,irid,.32),smoothstep(.32,.78,v));
    c+=vec3(.85,.66,.42)*pow(.5+.5*sin(v*22.+t*.2),14.)*.6;
  } else if(k<2.5){
    /* fils de soie */
    vec2 w=p;
    w.y+=.18*sin(p.x*1.6+t*.22)+.14*fbm(p*1.3+t*.04);
    float rang=floor(w.y*30.);
    float d=abs(fract(w.y*30.)-.5);
    float fil=smoothstep(.5,.05,d);
    float lum=.5+.5*sin(w.x*2.2+t*.4+rang*.35);
    vec3 fond=vec3(.03,.13,.11);
    vec3 ocre=vec3(.86,.58,.2);
    vec3 soie=vec3(.98,.92,.82);
    vec3 teinte=mix(ocre,soie,step(.82,h(vec2(rang,3.))));
    c=mix(fond,teinte*(.25+.85*lum),fil*fil);
    c+=soie*pow(lum,14.)*fil*.45;
  } else {
    /* brume et soleil d'argile */
    float f=fbm(p*1.3+vec2(t*.035,0.))+.5*fbm(p*3.2-vec2(t*.025,t*.01));
    vec3 ciel=mix(vec3(.55,.7,.86),vec3(.86,.92,.98),uv.y);
    float d=length(p-vec2(.2,-.02+.03*sin(t*.2)));
    c=mix(ciel,vec3(.93,.62,.5),smoothstep(.3,.0,d));
    c=mix(c,vec3(.98,.99,1.),smoothstep(.62,1.05,f)*.85);
    c=mix(c,vec3(.06,.17,.36),smoothstep(.45,.0,uv.y)*.45);
  }
  c*=1.-.25*pow(length(uv-.5)*1.3,2.);
  gl_FragColor=vec4(c,1.);
}`;

  const TYPES = { chrome: 0, nacre: 1, bobine: 2, brume: 3 };
  const scenes = [];

  function creer(boite) {
    const toile = document.createElement("canvas");
    const gl = toile.getContext("webgl", { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) return;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    const tampon = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    boite.prepend(toile);
    const s = {
      boite, toile, gl,
      ur: gl.getUniformLocation(prog, "r"),
      ut: gl.getUniformLocation(prog, "t"),
      k: TYPES[boite.dataset.scene] || 0,
      depart: Math.random() * 40,
      visible: false,
    };
    gl.uniform1f(gl.getUniformLocation(prog, "k"), s.k);
    taille(s);
    scenes.push(s);
    dessiner(s, 0);
  }

  function taille(s) {
    const ech = Math.min(window.devicePixelRatio || 1, 1.5) * 0.6;
    const w = Math.max(1, Math.round(s.boite.clientWidth * ech));
    const h = Math.max(1, Math.round(s.boite.clientHeight * ech));
    if (s.toile.width !== w || s.toile.height !== h) {
      s.toile.width = w;
      s.toile.height = h;
      s.gl.viewport(0, 0, w, h);
      return true;
    }
    return false;
  }

  function dessiner(s, temps) {
    s.gl.uniform2f(s.ur, s.toile.width, s.toile.height);
    s.gl.uniform1f(s.ut, s.depart + temps);
    s.gl.drawArrays(s.gl.TRIANGLES, 0, 3);
  }

  document.querySelectorAll(".scene[data-scene]").forEach(creer);

  const observeurScenes = new IntersectionObserver((entrees) => {
    entrees.forEach((e) => {
      const s = scenes.find((x) => x.boite === e.target);
      if (s) s.visible = e.isIntersecting;
    });
  }, { rootMargin: "100px" });
  scenes.forEach((s) => observeurScenes.observe(s.boite));

  const observeurTaille = new ResizeObserver(() => {
    scenes.forEach((s) => { if (taille(s)) dessiner(s, calme ? 0 : performance.now() / 1000); });
  });
  scenes.forEach((s) => observeurTaille.observe(s.boite));

  if (!calme) {
    const boucle = (ms) => {
      const temps = ms / 1000;
      scenes.forEach((s) => { if (s.visible) dessiner(s, temps); });
      requestAnimationFrame(boucle);
    };
    requestAnimationFrame(boucle);
  }

  /* ---------- Défilement : héros qui grandit, mots qui s'allument ---------- */

  const heros = document.querySelector(".heros");
  const phrase = document.querySelector(".manifeste-phrase");
  let mots = [];

  if (phrase && !calme) {
    const texte = phrase.textContent.trim().split(/\s+/);
    phrase.setAttribute("aria-label", texte.join(" "));
    phrase.textContent = "";
    texte.forEach((m, i) => {
      const span = document.createElement("span");
      span.className = "mot";
      span.setAttribute("aria-hidden", "true");
      span.textContent = m;
      phrase.append(span);
      if (i < texte.length - 1) phrase.append(" ");
    });
    mots = [...phrase.querySelectorAll(".mot")];
  }

  let prevu = false;
  function defiler() {
    prevu = false;
    const vh = window.innerHeight;
    if (heros && !calme) {
      const r = heros.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - vh)));
      heros.style.setProperty("--p", p.toFixed(4));
    }
    if (mots.length) {
      const r = phrase.getBoundingClientRect();
      const avance = (vh * 0.85 - r.top) / (r.height + vh * 0.35);
      const n = avance * mots.length;
      mots.forEach((m, i) => m.style.setProperty("--o", Math.min(1, Math.max(0.18, n - i)).toFixed(2)));
    }
  }
  window.addEventListener("scroll", () => {
    if (!prevu) { prevu = true; requestAnimationFrame(defiler); }
  }, { passive: true });
  window.addEventListener("resize", defiler);
  defiler();

  /* ---------- Menu ---------- */

  const bouton = document.querySelector(".menu-bouton");
  const menu = document.getElementById("menu");
  const fermer = menu && menu.querySelector(".menu-fermer");

  function basculer(ouvrir) {
    if (!menu) return;
    menu.classList.toggle("ouvert", ouvrir);
    menu.setAttribute("aria-hidden", String(!ouvrir));
    bouton.setAttribute("aria-expanded", String(ouvrir));
    document.body.style.overflow = ouvrir ? "hidden" : "";
    if (ouvrir) menu.querySelector(".menu-liens a").focus();
    else bouton.focus();
  }
  if (bouton && menu) {
    bouton.addEventListener("click", () => basculer(true));
    fermer.addEventListener("click", () => basculer(false));
    menu.querySelectorAll(".menu-liens a").forEach((a) => a.addEventListener("click", () => {
      menu.classList.remove("ouvert");
      menu.setAttribute("aria-hidden", "true");
      bouton.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
    }));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menu.classList.contains("ouvert")) basculer(false);
    });
  }

  /* ---------- Heure de Marseille ---------- */

  const heures = document.querySelectorAll("[data-heure]");
  if (heures.length) {
    const format = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
    const maj = () => heures.forEach((el) => { el.textContent = format.format(new Date()).replace(":", " h "); });
    maj();
    setInterval(maj, 20000);
  }
}
