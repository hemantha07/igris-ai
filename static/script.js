/* ============================================
   IGRIS AI Assistant — Client-Side Logic
   ============================================ */

// ---- State ----
let isProcessing = false;
let messageCount = 0;
let isContinuousMode = false;

// ---- DOM Elements ----
const chatContainer = document.getElementById('chatContainer');
const messagesWrapper = document.getElementById('messagesWrapper');
const welcomeScreen = document.getElementById('welcomeScreen');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const sidebar = document.getElementById('sidebar');

// ============================================
// GRIDSCAN BACKGROUND  (ported from React Bits)
// Requires: Three.js loaded via CDN
// ============================================

const GRIDSCAN_VERT = `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const GRIDSCAN_FRAG = `
precision highp float;
uniform vec3  iResolution;
uniform float iTime;
uniform vec2  uSkew;
uniform float uTilt;
uniform float uYaw;
uniform float uLineThickness;
uniform vec3  uLinesColor;
uniform vec3  uScanColor;
uniform float uGridScale;
uniform float uLineStyle;
uniform float uLineJitter;
uniform float uScanOpacity;
uniform float uScanDirection;
uniform float uNoise;
uniform float uBloomOpacity;
uniform float uScanGlow;
uniform float uScanSoftness;
uniform float uPhaseTaper;
uniform float uScanDuration;
uniform float uScanDelay;
varying vec2  vUv;

uniform float uScanStarts[8];
uniform float uScanCount;

const int MAX_SCANS = 8;

float smoother01(float a, float b, float x){
  float t = clamp((x-a)/max(1e-5,(b-a)),0.0,1.0);
  return t*t*t*(t*(t*6.0-15.0)+10.0);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord){
  vec2 p = (2.0*fragCoord - iResolution.xy) / iResolution.y;
  vec3 ro = vec3(0.0);
  vec3 rd = normalize(vec3(p, 2.0));

  float cR=cos(uTilt), sR=sin(uTilt);
  rd.xy = mat2(cR,-sR,sR,cR)*rd.xy;
  float cY=cos(uYaw),  sY=sin(uYaw);
  rd.xz = mat2(cY,-sY,sY,cY)*rd.xz;

  vec2 skew = clamp(uSkew,vec2(-0.7),vec2(0.7));
  rd.xy += skew * rd.z;

  vec3 color = vec3(0.0);
  float minT = 1e20;
  float gridScale = max(1e-5, uGridScale);
  float fadeStrength = 2.0;
  vec2 gridUV = vec2(0.0);
  float hitIsY = 1.0;

  for(int i=0;i<4;i++){
    float isY = float(i<2);
    float pos = mix(-0.2,0.2,float(i))*isY + mix(-0.5,0.5,float(i-2))*(1.0-isY);
    float num = pos-(isY*ro.y+(1.0-isY)*ro.x);
    float den = isY*rd.y+(1.0-isY)*rd.x;
    float t = num/den;
    vec3 h = ro+rd*t;
    float depthBoost = smoothstep(0.0,3.0,h.z);
    h.xy += skew*0.15*depthBoost;
    bool use = t>0.0 && t<minT;
    gridUV  = use ? mix(h.zy,h.xz,isY)/gridScale : gridUV;
    minT    = use ? t : minT;
    hitIsY  = use ? isY : hitIsY;
  }

  vec3 hit  = ro + rd * minT;
  float dist = length(hit - ro);

  float jitterAmt = clamp(uLineJitter,0.0,1.0);
  if(jitterAmt>0.0){
    vec2 j=vec2(sin(gridUV.y*2.7+iTime*1.8),cos(gridUV.x*2.3-iTime*1.6))*(0.15*jitterAmt);
    gridUV+=j;
  }
  float fx=fract(gridUV.x), fy=fract(gridUV.y);
  float ax=min(fx,1.0-fx),  ay=min(fy,1.0-fy);
  float wx=fwidth(gridUV.x), wy=fwidth(gridUV.y);
  float halfPx=max(0.0,uLineThickness)*0.5;
  float tx=halfPx*wx, ty=halfPx*wy;
  float lineX=1.0-smoothstep(tx,tx+wx,ax);
  float lineY=1.0-smoothstep(ty,ty+wy,ay);
  if(uLineStyle>0.5){
    float dr=4.0,dd=0.5;
    float vy=fract(gridUV.y*dr), vx=fract(gridUV.x*dr);
    float dmY=step(vy,dd), dmX=step(vx,dd);
    if(uLineStyle<1.5){ lineX*=dmY; lineY*=dmX; }
    else{
      float dr2=6.0,dw=0.18;
      float cy=abs(fract(gridUV.y*dr2)-0.5), cx=abs(fract(gridUV.x*dr2)-0.5);
      lineX*=1.0-smoothstep(dw,dw+fwidth(gridUV.y*dr2),cy);
      lineY*=1.0-smoothstep(dw,dw+fwidth(gridUV.x*dr2),cx);
    }
  }
  float primaryMask=max(lineX,lineY);

  vec2 gridUV2=(hitIsY>0.5?hit.xz:hit.zy)/gridScale;
  if(jitterAmt>0.0){
    vec2 j2=vec2(cos(gridUV2.y*2.1-iTime*1.4),sin(gridUV2.x*2.5+iTime*1.7))*(0.15*jitterAmt);
    gridUV2+=j2;
  }
  float fx2=fract(gridUV2.x),fy2=fract(gridUV2.y);
  float ax2=min(fx2,1.0-fx2),ay2=min(fy2,1.0-fy2);
  float wx2=fwidth(gridUV2.x),wy2=fwidth(gridUV2.y);
  float tx2=halfPx*wx2,ty2=halfPx*wy2;
  float lineX2=1.0-smoothstep(tx2,tx2+wx2,ax2);
  float lineY2=1.0-smoothstep(ty2,ty2+wy2,ay2);
  if(uLineStyle>0.5){
    float dr2=4.0,dd2=0.5;
    float vy2=fract(gridUV2.y*dr2),vx2=fract(gridUV2.x*dr2);
    float dmy2=step(vy2,dd2),dmx2=step(vx2,dd2);
    if(uLineStyle<1.5){ lineX2*=dmy2; lineY2*=dmx2; }
    else{
      float dr3=6.0,dw2=0.18;
      float cy2=abs(fract(gridUV2.y*dr3)-0.5),cx2=abs(fract(gridUV2.x*dr3)-0.5);
      lineX2*=1.0-smoothstep(dw2,dw2+fwidth(gridUV2.y*dr3),cy2);
      lineY2*=1.0-smoothstep(dw2,dw2+fwidth(gridUV2.x*dr3),cx2);
    }
  }
  float altMask=max(lineX2,lineY2);
  float edgeDistX=min(abs(hit.x-(-0.5)),abs(hit.x-0.5));
  float edgeDistY=min(abs(hit.y-(-0.2)),abs(hit.y-0.2));
  float edgeDist=mix(edgeDistY,edgeDistX,hitIsY);
  altMask*=1.0-smoothstep(gridScale*0.5,gridScale*2.0,edgeDist);
  float lineMask=max(primaryMask,altMask);
  float fade=exp(-dist*fadeStrength);

  float dur=max(0.05,uScanDuration), del=max(0.0,uScanDelay);
  float scanZMax=2.0;
  float widthScale=max(0.1,uScanGlow);
  float sigma=max(0.001,0.18*widthScale*uScanSoftness);
  float sigmaA=sigma*2.0;
  float combinedPulse=0.0, combinedAura=0.0;

  float cycle=dur+del;
  float tCycle=mod(iTime,cycle);
  float scanPhase=clamp((tCycle-del)/dur,0.0,1.0);
  float phase=scanPhase;
  if(uScanDirection>0.5&&uScanDirection<1.5) phase=1.0-phase;
  else if(uScanDirection>1.5){
    float t2=mod(max(0.0,iTime-del),2.0*dur);
    phase=(t2<dur)?(t2/dur):(1.0-(t2-dur)/dur);
  }
  float scanZ=phase*scanZMax;
  float dz=abs(hit.z-scanZ);
  float lineBand=exp(-0.5*(dz*dz)/(sigma*sigma));
  float taper=clamp(uPhaseTaper,0.0,0.49);
  float headFade=smoother01(0.0,taper,phase);
  float tailFade=1.0-smoother01(1.0-taper,1.0,phase);
  float phaseWindow=headFade*tailFade;
  combinedPulse+=lineBand*phaseWindow*clamp(uScanOpacity,0.0,1.0);
  float auraBand=exp(-0.5*(dz*dz)/(sigmaA*sigmaA));
  combinedAura+=(auraBand*0.25)*phaseWindow*clamp(uScanOpacity,0.0,1.0);

  for(int i=0;i<MAX_SCANS;i++){
    if(float(i)>=uScanCount) break;
    float tA=iTime-uScanStarts[i];
    float phI=clamp(tA/dur,0.0,1.0);
    if(uScanDirection>0.5&&uScanDirection<1.5) phI=1.0-phI;
    else if(uScanDirection>1.5) phI=(phI<0.5)?(phI*2.0):(1.0-(phI-0.5)*2.0);
    float szI=phI*scanZMax;
    float dzI=abs(hit.z-szI);
    float lbI=exp(-0.5*(dzI*dzI)/(sigma*sigma));
    float hfI=smoother01(0.0,taper,phI);
    float tfI=1.0-smoother01(1.0-taper,1.0,phI);
    combinedPulse+=lbI*hfI*tfI*clamp(uScanOpacity,0.0,1.0);
    float abI=exp(-0.5*(dzI*dzI)/(sigmaA*sigmaA));
    combinedAura+=(abI*0.25)*hfI*tfI*clamp(uScanOpacity,0.0,1.0);
  }

  float lineVis=lineMask;
  vec3 gridCol = uLinesColor * lineVis * fade;
  vec3 scanCol  = uScanColor * combinedPulse;
  vec3 scanAura = uScanColor * combinedAura;
  color = gridCol + scanCol + scanAura;

  float n=fract(sin(dot(gl_FragCoord.xy+vec2(iTime*123.4),vec2(12.9898,78.233)))*43758.5453123);
  color += (n-0.5)*uNoise;
  color  = clamp(color,0.0,1.0);

  float alpha=clamp(max(lineVis,combinedPulse),0.0,1.0);
  float gx=1.0-smoothstep(tx*2.0,tx*2.0+wx*2.0,ax);
  float gy=1.0-smoothstep(ty*2.0,ty*2.0+wy*2.0,ay);
  float halo=max(gx,gy)*fade;
  alpha=max(alpha,halo*clamp(uBloomOpacity,0.0,1.0));
  fragColor=vec4(color,alpha);
}

void main(){
  vec4 c;
  mainImage(c, vUv * iResolution.xy);
  gl_FragColor = c;
}
`;

// ---- Utility functions ----
function gsSmooth01(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / Math.max(1e-5, b - a)));
    return t * t * t * (t * (t * 6 - 15) + 10);
}
function gsSmoothDampFloat(current, target, velRef, smoothTime, dt) {
    smoothTime = Math.max(0.0001, smoothTime);
    const omega = 2 / smoothTime;
    const x = omega * dt;
    const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const change = current - target;
    const temp = (velRef.v + omega * change) * dt;
    velRef.v = (velRef.v - omega * temp) * exp;
    const out = target + (change + temp) * exp;
    return { value: out, v: velRef.v };
}
function gsSmoothDampVec2(current, target, vel, smoothTime, dt) {
    smoothTime = Math.max(0.0001, smoothTime);
    const omega = 2 / smoothTime;
    const x = omega * dt;
    const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const cx = current.x - target.x, cy = current.y - target.y;
    const tempX = (vel.x + omega * cx) * dt;
    const tempY = (vel.y + omega * cy) * dt;
    vel.x = (vel.x - omega * tempX) * exp;
    vel.y = (vel.y - omega * tempY) * exp;
    return new THREE.Vector2(target.x + (cx + tempX) * exp, target.y + (cy + tempY) * exp);
}

class GridScanBackground {
    constructor(container, options = {}) {
        this.container = container;
        const s = Math.max(0, Math.min(1, options.sensitivity ?? 0.55));
        this.opt = {
            lineThickness:       options.lineThickness       ?? 1,
            linesColor:          options.linesColor          ?? '#2F293A',
            scanColor:           options.scanColor           ?? '#FF9FFC',
            scanOpacity:         options.scanOpacity         ?? 0.4,
            gridScale:           options.gridScale           ?? 0.1,
            lineStyle:           options.lineStyle           ?? 'solid',
            lineJitter:          options.lineJitter          ?? 0.1,
            scanDirection:       options.scanDirection       ?? 'pingpong',
            bloomIntensity:      options.bloomIntensity      ?? 0.6,
            noiseIntensity:      options.noiseIntensity      ?? 0.01,
            scanGlow:            options.scanGlow            ?? 0.5,
            scanSoftness:        options.scanSoftness        ?? 2,
            scanPhaseTaper:      options.scanPhaseTaper      ?? 0.9,
            scanDuration:        options.scanDuration        ?? 2.0,
            scanDelay:           options.scanDelay           ?? 2.0,
            snapBackDelay:       options.snapBackDelay       ?? 250,
        };
        // Sensitivity-derived constants
        this.skewScale  = 0.06 + 0.14 * s;
        this.tiltScale  = 0.12 + 0.18 * s;
        this.yawScale   = 0.10 + 0.18 * s;
        this.smoothTime = 0.45 - 0.33 * s;   // 0.45 → 0.12
        this.yBoost     = 1.2  + 0.4  * s;

        // Smooth-damp state
        this.lookTarget  = new THREE.Vector2(0, 0);
        this.lookCurrent = new THREE.Vector2(0, 0);
        this.lookVel     = new THREE.Vector2(0, 0);
        this.tiltTarget = 0; this.tiltCurrent = 0; this.tiltVelObj = { v: 0 };
        this.yawTarget  = 0; this.yawCurrent  = 0; this.yawVelObj  = { v: 0 };

        this.MAX_SCANS  = 8;
        this.scanStarts = [];
        this.leaveTimer = null;
        this.rafId      = null;
        this.renderer   = null;
        this.material   = null;
        this._lastTime  = performance.now();

        this._init();
        this._bindEvents();
    }

    _color(hex) {
        const c = new THREE.Color(hex);
        if (typeof c.convertSRGBToLinear === 'function') c.convertSRGBToLinear();
        return c;
    }

    _init() {
        const { container, opt } = this;
        const w = window.innerWidth, h = window.innerHeight;

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h);
        if (THREE.SRGBColorSpace)  renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.autoClear   = false;
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;';
        container.appendChild(renderer.domElement);
        this.renderer = renderer;

        const lineStyleVal = opt.lineStyle === 'dashed' ? 1 : opt.lineStyle === 'dotted' ? 2 : 0;
        const scanDirVal   = opt.scanDirection === 'backward' ? 1 : opt.scanDirection === 'pingpong' ? 2 : 0;

        this.material = new THREE.ShaderMaterial({
            vertexShader:   GRIDSCAN_VERT,
            fragmentShader: GRIDSCAN_FRAG,
            transparent: true, depthWrite: false, depthTest: false,
            uniforms: {
                iResolution:    { value: new THREE.Vector3(w, h, renderer.getPixelRatio()) },
                iTime:          { value: 0 },
                uSkew:          { value: new THREE.Vector2(0, 0) },
                uTilt:          { value: 0 },
                uYaw:           { value: 0 },
                uLineThickness: { value: opt.lineThickness },
                uLinesColor:    { value: this._color(opt.linesColor) },
                uScanColor:     { value: this._color(opt.scanColor) },
                uGridScale:     { value: opt.gridScale },
                uLineStyle:     { value: lineStyleVal },
                uLineJitter:    { value: Math.max(0, Math.min(1, opt.lineJitter)) },
                uScanOpacity:   { value: opt.scanOpacity },
                uNoise:         { value: opt.noiseIntensity },
                uBloomOpacity:  { value: opt.bloomIntensity },
                uScanGlow:      { value: opt.scanGlow },
                uScanSoftness:  { value: opt.scanSoftness },
                uPhaseTaper:    { value: opt.scanPhaseTaper },
                uScanDuration:  { value: opt.scanDuration },
                uScanDelay:     { value: opt.scanDelay },
                uScanDirection: { value: scanDirVal },
                uScanStarts:    { value: new Array(this.MAX_SCANS).fill(0) },
                uScanCount:     { value: 0 },
            }
        });

        const scene = new THREE.Scene();
        this._camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this._mesh   = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
        scene.add(this._mesh);
        this._scene  = scene;

        this._tick();
    }

    _tick() {
        const now = performance.now();
        const dt  = Math.max(0, Math.min(0.1, (now - this._lastTime) / 1000));
        this._lastTime = now;

        // Smooth-damp all inputs
        const lk = gsSmoothDampVec2(this.lookCurrent, this.lookTarget, this.lookVel, this.smoothTime, dt);
        this.lookCurrent.copy(lk);

        const ts = gsSmoothDampFloat(this.tiltCurrent, this.tiltTarget, this.tiltVelObj, this.smoothTime, dt);
        this.tiltCurrent = ts.value; this.tiltVelObj.v = ts.v;

        const ys = gsSmoothDampFloat(this.yawCurrent, this.yawTarget, this.yawVelObj, this.smoothTime, dt);
        this.yawCurrent = ys.value; this.yawVelObj.v = ys.v;

        const u = this.material.uniforms;
        u.uSkew.value.set(
            this.lookCurrent.x * this.skewScale,
           -this.lookCurrent.y * this.yBoost * this.skewScale
        );
        u.uTilt.value = this.tiltCurrent * this.tiltScale;
        u.uYaw.value  = Math.max(-0.6, Math.min(0.6, this.yawCurrent * this.yawScale));
        u.iTime.value = now / 1000;

        this.renderer.clear(true, true, true);
        this.renderer.render(this._scene, this._camera);
        this.rafId = requestAnimationFrame(() => this._tick());
    }

    _bindEvents() {
        this._onResize = () => {
            if (!this.renderer || !this.material) return;
            const w = window.innerWidth, h = window.innerHeight;
            this.renderer.setSize(w, h);
            this.material.uniforms.iResolution.value.set(w, h, this.renderer.getPixelRatio());
        };

        // Mouse move: compute normalized coords from full viewport
        this._onMouseMove = e => {
            if (this.leaveTimer) { clearTimeout(this.leaveTimer); this.leaveTimer = null; }
            const nx =  (e.clientX / window.innerWidth)  * 2 - 1;
            const ny = -(e.clientY / window.innerHeight)  * 2 + 1;
            this.lookTarget.set(nx, ny);
        };

        this._onMouseLeave = () => {
            if (this.leaveTimer) clearTimeout(this.leaveTimer);
            this.leaveTimer = setTimeout(() => {
                this.lookTarget.set(0, 0);
                this.tiltTarget = 0;
                this.yawTarget  = 0;
            }, Math.max(0, this.opt.snapBackDelay));
        };

        window.addEventListener('resize',     this._onResize,     { passive: true });
        window.addEventListener('mousemove',  this._onMouseMove,  { passive: true });
        window.addEventListener('mouseleave', this._onMouseLeave);
    }

    destroy() {
        cancelAnimationFrame(this.rafId);
        window.removeEventListener('resize',     this._onResize);
        window.removeEventListener('mousemove',  this._onMouseMove);
        window.removeEventListener('mouseleave', this._onMouseLeave);
        if (this.renderer) {
            this.renderer.dispose();
            this.renderer.forceContextLoss();
            if (this.container.contains(this.renderer.domElement))
                this.container.removeChild(this.renderer.domElement);
        }
        if (this.material) this.material.dispose();
        if (this._mesh)    this._mesh.geometry.dispose();
    }
}

// Initialize GridScan background
const particlesCanvas = document.getElementById('particles-canvas');
if (particlesCanvas && typeof THREE !== 'undefined') {
    new GridScanBackground(particlesCanvas, {
        sensitivity:    0.55,
        lineThickness:  1,
        linesColor:     '#162a5b',
        scanColor:      '#00e5ff',
        gridScale:      0.12,
        scanOpacity:    0.9,
        bloomIntensity: 1.2,
        noiseIntensity: 0.012,
        scanDirection:  'pingpong',
        scanDuration:   2.0,
        scanDelay:      1.5,
        scanGlow:       0.6,
        scanSoftness:   2.5,
        scanPhaseTaper: 0.9,
        lineJitter:     0.08,
        lineStyle:      'solid',
        snapBackDelay:  250,
    });
}


// ============================================
// VOICE / TEXT-TO-SPEECH
// ============================================
function speakText(text) {
    if (!window.speechSynthesis) {
        console.warn('SpeechSynthesis API not supported in this browser.');
        return;
    }

    // Stop any ongoing speech to avoid Queue bugs
    window.speechSynthesis.cancel();

    // Clean text: keep only letters, numbers, punctuation
    const cleanText = text.replace(/[*#_`~]/g, '').trim();
    if (!cleanText) return;

    console.log("Speaking:", cleanText);

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.pitch = 1.0;
    utterance.rate = 1.0;
    utterance.volume = 1.0;

    // Try to find a male English voice, otherwise use default
    const voices = window.speechSynthesis.getVoices();
    const deepVoice = voices.find(v => (v.name.includes('David') || v.name.includes('Mark') || v.name.includes('Male')) && v.lang.startsWith('en'));

    if (deepVoice) {
        utterance.voice = deepVoice;
    }

    // UI State
    utterance.onstart = () => {
        const stopBtn = document.getElementById('stopBtn');
        if (stopBtn) stopBtn.style.display = 'flex';

        // If continuous mode is active, make sure we are listening to catch "stop"
        if (isContinuousMode && !isListening) {
            setTimeout(() => {
                if (!isListening && isContinuousMode) {
                    try { recognition.start(); } catch (e) { }
                }
            }, 300);
        }
    };

    utterance.onend = () => {
        const stopBtn = document.getElementById('stopBtn');
        if (stopBtn) stopBtn.style.display = 'none';

        // The utterance ended organically.
        // If the mic was on, it captured the echo of the AI's voice.
        // We must ABORT the current recognition to clear the echo buffer.
        // It will automatically restart via `recognition.onend` if continuous mode is true.
        if (typeof recognition !== 'undefined' && isListening) {
            try { recognition.abort(); } catch (e) { }
        } else if (isContinuousMode && !isProcessing) {
            setTimeout(() => {
                if (!isListening && isContinuousMode && !isProcessing) {
                    try { recognition.start(); } catch (e) { console.log(e); }
                }
            }, 300);
        }
    };

    // Fallback bug-fix for some browsers (keeps garbage collection from killing utterance)
    window.speechUtterance = utterance;

    window.speechSynthesis.speak(utterance);
}

function stopSpeaking() {
    if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const stopBtn = document.getElementById('stopBtn');
        if (stopBtn) stopBtn.style.display = 'none';
        console.log("Speech stopped by user.");

        // Clear echo buffer and restart
        if (typeof recognition !== 'undefined') {
            if (isListening) {
                try { recognition.abort(); } catch (e) { }
            } else if (isContinuousMode && !isProcessing) {
                setTimeout(() => {
                    if (!isListening && isContinuousMode) {
                        try { recognition.start(); } catch (e) { }
                    }
                }, 300);
            }
        }
    }
}

// Pre-load voices immediately
if (window.speechSynthesis) {
    let voices = window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => {
        voices = window.speechSynthesis.getVoices();
    };
}

function getCurrentTime() {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function createMessageElement(role, content, isHtml = false) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;

    const isUser = role === 'user';
    const avatarContent = isUser
        ? '👑'
        : '<img src="/static/images/igris_avatar.png?v=5" alt="IGRIS" onerror="this.parentElement.textContent=\'⚔️\'" />';
    const senderName = isUser ? 'You' : 'IGRIS';

    messageDiv.innerHTML = `
        <div class="message-avatar">${avatarContent}</div>
        <div class="message-content">
            <div class="message-header">
                <span class="message-sender">${senderName}</span>
                <span class="message-time">${getCurrentTime()}</span>
            </div>
            <div class="message-bubble">${isHtml ? content : escapeHtml(content)}</div>
        </div>
    `;

    return messageDiv;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showTypingIndicator() {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'typing-indicator';
    typingDiv.id = 'typingIndicator';
    typingDiv.innerHTML = `
        <div class="message-avatar" style="background: linear-gradient(135deg, var(--accent-primary), var(--energy-cyan)); box-shadow: 0 0 12px rgba(0, 229, 255, 0.3);">
            <img src="/static/images/igris_avatar.png" alt="IGRIS" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" onerror="this.parentElement.textContent='⚔️'" />
        </div>
        <div class="typing-bubble">
            <div class="typing-dot"></div>
            <div class="typing-dot"></div>
            <div class="typing-dot"></div>
        </div>
    `;
    messagesWrapper.appendChild(typingDiv);
    scrollToBottom();
}

function removeTypingIndicator() {
    const indicator = document.getElementById('typingIndicator');
    if (indicator) indicator.remove();
}

function scrollToBottom() {
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

function hideWelcomeScreen() {
    if (welcomeScreen) {
        welcomeScreen.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
        welcomeScreen.style.opacity = '0';
        welcomeScreen.style.transform = 'translateY(-20px)';
        setTimeout(() => {
            welcomeScreen.style.display = 'none';
        }, 400);
    }
}

let attachedFileData = null;
let attachedFileName = null;
let isImageAttachment = false;

function handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;

    attachedFileName = file.name;
    const isPdf = file.name.toLowerCase().endsWith('.pdf');
    const isDocx = file.name.toLowerCase().endsWith('.docx');
    isImageAttachment = file.type.startsWith('image/');

    document.getElementById('attachmentName').textContent = attachedFileName;
    document.getElementById('attachmentBadge').style.display = 'flex';

    if (isImageAttachment) {
        const reader = new FileReader();
        reader.onload = function (e) {
            attachedFileData = e.target.result.split(',')[1];
        };
        reader.readAsDataURL(file);
    } else if (isPdf) {
        // Read PDF
        const reader = new FileReader();
        reader.onload = async function (e) {
            try {
                const typedarray = new Uint8Array(e.target.result);
                const pdf = await pdfjsLib.getDocument(typedarray).promise;
                let text = "";
                // Limit to 50 pages to prevent memory overload
                const maxPages = Math.min(pdf.numPages, 50);
                for (let i = 1; i <= maxPages; i++) {
                    const page = await pdf.getPage(i);
                    const content = await page.getTextContent();
                    text += content.items.map(item => item.str).join(' ') + "\n";
                }
                attachedFileData = text;
            } catch (err) {
                console.error("PDF Parsing Error: ", err);
                alert("Failed to parse PDF document.");
                removeAttachment();
            }
        };
        reader.readAsArrayBuffer(file);
    } else if (isDocx) {
        // Read DOCX
        const reader = new FileReader();
        reader.onload = async function (e) {
            try {
                const arrayBuffer = e.target.result;
                const result = await mammoth.extractRawText({ arrayBuffer: arrayBuffer });
                attachedFileData = result.value;
            } catch (err) {
                console.error("DOCX Parsing Error: ", err);
                alert("Failed to parse Word document.");
                removeAttachment();
            }
        };
        reader.readAsArrayBuffer(file);
    } else {
        // Fallback for TXT, CSV, JSON, MD etc.
        const reader = new FileReader();
        reader.onload = function (e) {
            attachedFileData = e.target.result;
        };
        reader.readAsText(file);
    }
}

function removeAttachment() {
    attachedFileData = null;
    attachedFileName = null;
    isImageAttachment = false;
    document.getElementById('fileInput').value = '';
    document.getElementById('attachmentBadge').style.display = 'none';
}

async function sendMessage() {
    let message = messageInput.value.trim();
    if ((!message && !attachedFileData) || isProcessing) return;

    isProcessing = true;
    sendBtn.disabled = true;

    // Hide welcome screen on first message
    if (messageCount === 0) {
        hideWelcomeScreen();
    }
    messageCount++;

    // Add user message
    let displayMessage = escapeHtml(message);
    if (attachedFileData) {
        if (isImageAttachment) {
            displayMessage = `<img src="data:image/jpeg;base64,${attachedFileData}" style="max-width: 100%; max-height: 300px; border-radius: 8px; margin-bottom: 8px; display: block; border: 1px solid var(--accent-border);" /><br/>` + displayMessage;
        } else {
            displayMessage = `<div style="padding: 8px 12px; background: rgba(255,255,255,0.05); border: 1px solid var(--border-default); border-radius: 8px; margin-bottom: 8px; font-size: 0.85rem; color: var(--text-accent);">📄 <strong>${escapeHtml(attachedFileName)}</strong></div>` + displayMessage;
        }
    }
    
    const userMsg = createMessageElement('user', displayMessage, true);
    messagesWrapper.appendChild(userMsg);
    messageInput.value = '';
    autoResize(messageInput);
    scrollToBottom();

    // Show typing indicator
    showTypingIndicator();

    let reqBody = { message: message };

    if (attachedFileData) {
        if (isImageAttachment) {
            reqBody.image = attachedFileData;
        } else {
            reqBody.document = attachedFileData;
            reqBody.documentName = attachedFileName;
        }
        removeAttachment(); // Clear attachment after sending
    }

    try {
        const response = await fetch('/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(reqBody)
        });

        const data = await response.json();
        removeTypingIndicator();

        if (data.error) {
            const errorMsg = createMessageElement('assistant',
                `<p style="color: var(--plume-red);">⚠️ ${escapeHtml(data.error)}</p>`, true);
            messagesWrapper.appendChild(errorMsg);
        } else {
            const assistantMsg = createMessageElement('assistant', data.response, true);
            messagesWrapper.appendChild(assistantMsg);

            // Speak the response out loud!
            speakText(data.raw);
        }
    } catch (error) {
        removeTypingIndicator();
        const errorMsg = createMessageElement('assistant',
            `<p style="color: var(--plume-red);">⚠️ Connection lost. I'm still here—try again.</p>`, true);
        messagesWrapper.appendChild(errorMsg);
    }

    isProcessing = false;
    sendBtn.disabled = false;
    messageInput.focus();
    scrollToBottom();
}

function sendQuickMessage(message) {
    messageInput.value = message;
    sendMessage();
}

async function clearConversation() {
    try {
        await fetch('/clear', { method: 'POST' });
    } catch (e) {
        console.error('Failed to clear server-side history');
    }

    messagesWrapper.innerHTML = '';
    messageCount = 0;

    if (welcomeScreen) {
        welcomeScreen.style.display = 'flex';
        welcomeScreen.style.opacity = '0';
        welcomeScreen.style.transform = 'translateY(20px)';
        requestAnimationFrame(() => {
            welcomeScreen.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
            welcomeScreen.style.opacity = '1';
            welcomeScreen.style.transform = 'translateY(0)';
        });
    }

    // Close sidebar on mobile
    if (window.innerWidth <= 768) {
        closeSidebar();
    }
}

// ============================================
// UI INTERACTIONS
// ============================================

function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
    }
}

function autoResize(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 150) + 'px';
}

function toggleSidebar() {
    sidebar.classList.toggle('open');
    let overlay = document.querySelector('.sidebar-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'sidebar-overlay';
        overlay.onclick = closeSidebar;
        document.body.appendChild(overlay);
    }
    overlay.classList.toggle('active');
}

function closeSidebar() {
    sidebar.classList.remove('open');
    const overlay = document.querySelector('.sidebar-overlay');
    if (overlay) overlay.classList.remove('active');
}

// ============================================
// INITIALIZATION
// ============================================

async function loadHistory() {
    try {
        const res = await fetch('/history');
        const data = await res.json();
        if (data.conversation && data.conversation.length > 0) {
            // Hide welcome screen
            const welcomeScreen = document.getElementById('welcomeScreen');
            if (welcomeScreen) welcomeScreen.style.display = 'none';
            messageCount = data.conversation.length;
            
            // Render messages
            data.conversation.forEach(msg => {
                if (msg.role !== 'user' && msg.role !== 'assistant') return;
                const isHtml = msg.isHtml || false;
                const msgEl = createMessageElement(msg.role, msg.content, isHtml);
                messagesWrapper.appendChild(msgEl);
            });
            scrollToBottom();
        } else {
            // Show welcome animation only if no history
            const welcomeElements = document.querySelectorAll('.welcome-screen > *');
            welcomeElements.forEach((el, i) => {
                el.style.opacity = '0';
                el.style.transform = 'translateY(20px)';
                el.style.transition = `opacity 0.6s ease ${i * 0.1}s, transform 0.6s ease ${i * 0.1}s`;
                requestAnimationFrame(() => {
                    el.style.opacity = '1';
                    el.style.transform = 'translateY(0)';
                });
            });
        }
    } catch(e) {
        console.error("Failed to load history:", e);
    }
}

// Focus input on load
window.addEventListener('load', () => {
    messageInput.focus();
    loadHistory();
});

// Handle window resize
window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
        closeSidebar();
    }
});

console.log('%c⚔️ IGRIS AI ASSISTANT', 'color: #00e5ff; font-size: 24px; font-weight: bold; font-family: Orbitron;');
console.log('%cShadow Knight AI — Ready to serve.', 'color: #8a92a6; font-size: 12px;');

// ============================================
// VOICE INPUT (STT)
// ============================================
let recognition;
let isListening = false;

if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true; // Use interim to catch "stop" early and feel responsive

    recognition.onstart = function () {
        isListening = true;
        const micBtn = document.getElementById('micBtn');
        if (micBtn) {
            micBtn.classList.add('listening');
            if (isContinuousMode) micBtn.style.color = 'var(--energy-cyan)';
        }
        messageInput.placeholder = isContinuousMode ? "Continuous Mode: Listening..." : "Listening to your voice...";
    };

    recognition.onresult = function (event) {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
                finalTranscript += event.results[i][0].transcript;
            } else {
                interimTranscript += event.results[i][0].transcript;
            }
        }

        let currentText = (finalTranscript || interimTranscript).trim().toLowerCase();

        // If AI is speaking, we are in "Echo Zone": ignore everything except Wake Words
        if (window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
            const stopMatch = currentText.match(/\b(stop|wait|shut up|hold on|igris stop|stop igris)\b/);

            if (stopMatch) {
                console.log("Voice interruption detected!");
                messageInput.value = "";
                messageInput.placeholder = "Interrupted. Listening anew...";
                stopSpeaking(); // Cancels speech, aborts recognition to clear buffer
            }
            return; // Never send messages while AI is talking (prevents echo loop)
        }

        // Output to input box
        if (finalTranscript) {
            messageInput.value = finalTranscript.trim();
            sendMessage();
        } else if (interimTranscript) {
            messageInput.value = interimTranscript.trim();
        }
    };

    recognition.onend = function () {
        isListening = false;
        const micBtn = document.getElementById('micBtn');
        if (micBtn) {
            micBtn.classList.remove('listening');
            micBtn.style.color = '';
        }
        messageInput.placeholder = "Speak, and I shall respond...";

        // Auto-restart if in continuous mode, not processing
        if (isContinuousMode && !isProcessing) {
            setTimeout(() => {
                if (!isListening && isContinuousMode && !isProcessing && !(window.speechSynthesis && window.speechSynthesis.speaking)) {
                    try { recognition.start(); } catch (e) { }
                }
            }, 300);
        }
    };

    recognition.onerror = function (event) {
        console.error("Speech recognition error:", event.error);
        if (event.error === 'no-speech' && isContinuousMode) {
            // Ignore no-speech; it will trigger onend and restart
            return;
        }
        isListening = false;
        const micBtn = document.getElementById('micBtn');
        if (micBtn) {
            micBtn.classList.remove('listening');
            micBtn.style.color = '';
        }
        messageInput.placeholder = "Speak, and I shall respond...";
    };
}

function toggleVoiceInput() {
    if (!recognition) {
        alert("Your browser does not support Voice Input. Please try Chrome or Edge!");
        return;
    }

    // If it's currently speaking, interrupting it to speak again
    if (window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
        stopSpeaking();
        isContinuousMode = true;
        if (!isListening) {
            setTimeout(() => {
                try { recognition.start(); } catch (e) { }
            }, 300);
        }
        return;
    }

    if (isContinuousMode) {
        isContinuousMode = false;
        if (isListening) recognition.stop();
        stopSpeaking();
        console.log("Continuous Conversation: OFF");
    } else {
        isContinuousMode = true;
        stopSpeaking(); // Interrupt ongoing speech
        if (!isListening) {
            try {
                recognition.start();
            } catch (e) {
                console.error(e);
            }
        }
        console.log("Continuous Conversation: ON");
    }
}
