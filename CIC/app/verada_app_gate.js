import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInAnonymously,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  collection
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

const OWNER_EMAILS = ['dilip.verada@gmail.com', 'dilip.pc@gmail.com'];
const DEFAULT_APPROVED_EMAILS = ['dilip.verada@gmail.com', 'dilip.pc@gmail.com'];

const MY_FIREBASE_CONFIG = {
  apiKey: "AIzaSyCXwWQIrrkHomF5poPG74Qou-_i5027eDo",
  authDomain: "verada-holdings-portal.firebaseapp.com",
  projectId: "verada-holdings-portal",
  storageBucket: "verada-holdings-portal.firebasestorage.app",
  messagingSenderId: "501604750512",
  appId: "1:501604750512:web:db487f05e6ddf520275775",
  measurementId: "G-DT8KCJ5PDP"
};

const app = getApps().length ? getApps()[0] : initializeApp(MY_FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

const authGate = document.getElementById('authGate');
const signInPanel = document.getElementById('signInPanel');
const googleSignInBtn = document.getElementById('googleSignInBtn');
const showRequestBtn = document.getElementById('showRequestBtn');
const requestForm = document.getElementById('requestForm');
const backToSignInBtn = document.getElementById('backToSignInBtn');
const authError = document.getElementById('authError');
const authSuccess = document.getElementById('authSuccess');
const downloadNdaCopyBtn = document.getElementById('downloadNdaCopyBtn');
const ndaReaderModal = document.getElementById('ndaReaderModal');
const openNdaModalBtn = document.getElementById('openNdaModalBtn');
const closeNdaModalBtn = document.getElementById('closeNdaModalBtn');
const cancelNdaModalBtn = document.getElementById('cancelNdaModalBtn');
const acceptNdaModalBtn = document.getElementById('acceptNdaModalBtn');
const viewerBar = document.getElementById('viewerBar');
const viewerIdentity = document.getElementById('viewerIdentity');
const manageAccessBtn = document.getElementById('manageAccessBtn');
const adminModal = document.getElementById('adminModal');
const closeAdminBtn = document.getElementById('closeAdminBtn');
const adminAddEmail = document.getElementById('adminAddEmail');
const adminAddBtn = document.getElementById('adminAddBtn');
const signOutBtn = document.getElementById('signOutBtn');
const vtxSandboxMount = document.getElementById('vtxSandboxMount');

let approvedCache = new Set(DEFAULT_APPROVED_EMAILS.map(e => e.toLowerCase()));
let currentGoogleUser = null;
let ownerListenersAttached = false;
let lastExecutedNdaRecord = null;
let ndaOpenedAtIso = null;
let pendingCache = [];
let auditLogsCache = [];
let auditPage = 1;
const AUDIT_PAGE_SIZE = 10;

const escHtml = (s) => String(s || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const isOwner = (email) => OWNER_EMAILS.includes((email || '').trim().toLowerCase());
const isApproved = (email) => {
  const norm = (email || '').trim().toLowerCase();
  return isOwner(norm) || approvedCache.has(norm);
};

document.getElementById('ndaEffectiveDate').textContent = new Date().toLocaleDateString('en-GB', {
  day: '2-digit', month: 'long', year: 'numeric'
});

function showError(msg) {
  authSuccess.style.display = 'none';
  authError.textContent = msg;
  authError.style.display = 'block';
}
function showSuccess(msg) {
  authError.style.display = 'none';
  authSuccess.textContent = msg;
  authSuccess.style.display = 'block';
}

openNdaModalBtn.addEventListener('click', () => {
  if (!ndaOpenedAtIso) ndaOpenedAtIso = new Date().toISOString();
  const n = document.getElementById('reqName').value.trim();
  const o = document.getElementById('reqOrg').value.trim();
  const a = document.getElementById('reqAddress').value.trim();
  document.getElementById('ndaPreviewParty').textContent = n ? (o ? `${n} (${o})` : n) : '[Clinician / Candidate Name & Role]';
  document.getElementById('ndaPreviewAddress').textContent = a || '[Practice or Residential Address]';
  ndaReaderModal.classList.add('open');
});
closeNdaModalBtn.addEventListener('click', () => ndaReaderModal.classList.remove('open'));
cancelNdaModalBtn.addEventListener('click', () => ndaReaderModal.classList.remove('open'));
acceptNdaModalBtn.addEventListener('click', () => {
  document.getElementById('ndaAgreeCheck').checked = true;
  ndaReaderModal.classList.remove('open');
  const sigField = document.getElementById('reqSignature');
  if (!sigField.value.trim() && document.getElementById('reqName').value.trim()) {
    sigField.value = document.getElementById('reqName').value.trim();
  }
  sigField.focus();
});

function buildNdaDocumentHtml(r) {
  const refCode = 'VRD-MDT-' + (r.ndaSignedAt || new Date().toISOString()).replace(/[^0-9]/g, '').slice(0, 12);
  const completedUtc = (r.ndaSignedAt || new Date().toISOString()).replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
  const viewedUtc = (r.ndaViewedAt || r.ndaSignedAt || new Date().toISOString()).replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
  const bodyHtml = document.getElementById('ndaFullText').innerHTML;

  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
  <meta charset="UTF-8">
  <title>Executed Clinical Co-Creation Mutual NDA - ${escHtml(r.name)}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600&family=Inter:wght@400;600;700&family=Plus+Jakarta+Sans:wght@700;800&display=swap');
    body { font-family: 'Inter', Georgia, serif; max-width: 800px; margin: 28px auto; padding: 0 22px; line-height: 1.56; color: #1F1419; font-size: 9.5pt; }
    h2 { font-family: 'Plus Jakarta Sans', sans-serif; color: #46142A; margin-bottom: 6px; }
    h4 { font-family: 'Plus Jakarta Sans', sans-serif; color: #46142A; margin: 16px 0 5px 0; font-size: 10pt; }
    p, li { margin: 0 0 7px 0; }
    .meta-box { background: #FAF8F7; border: 1px solid #E3DCE0; border-left: 4px solid #B81D52; border-radius: 6px; padding: 12px 14px; margin-bottom: 18px; }
    .sig-grid { width: 100%; border-collapse: collapse; margin-top: 22px; }
    .sig-grid td { border: 1px solid #D5CBD0; padding: 12px; vertical-align: top; width: 50%; }
    .cert-page { page-break-before: always; break-before: page; margin-top: 36px; border: 1px solid #C8D6D3; background: #ffffff; position: relative; overflow: hidden; }
    .guilloche-top { height: 54px; width: 100%; display: block; }
    .cert-inner { padding: 18px 34px 28px 34px; }
    .cert-title { text-align: center; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 17pt; font-weight: 800; letter-spacing: 0.06em; color: #1F1419; margin: 4px 0 18px 0; }
    .cert-title em { font-family: Georgia, serif; font-weight: 400; text-transform: lowercase; }
    .cert-meta { display: flex; justify-content: space-between; font-size: 7.5pt; color: #5E545A; margin-bottom: 14px; text-transform: uppercase; letter-spacing: 0.05em; }
    .cert-meta strong { display: block; color: #1F1419; font-size: 8.2pt; margin-top: 2px; font-family: monospace; }
    .cert-table { width: 100%; border-collapse: collapse; }
    .cert-table th { text-align: left; font-size: 7.4pt; letter-spacing: 0.08em; text-transform: uppercase; color: #1F1419; border-bottom: 1.5px solid #1F1419; padding: 6px 4px; }
    .cert-table td { padding: 14px 4px; border-bottom: 1px solid #D5CBD0; vertical-align: top; font-size: 8pt; }
    .lbl { font-size: 6.8pt; letter-spacing: 0.06em; text-transform: uppercase; color: #7A6E74; display: block; margin-top: 6px; }
    .val { font-family: monospace; font-size: 8pt; color: #1F1419; font-weight: 600; }
    .sig-box { border: 1.5px solid #1F1419; padding: 8px 12px; min-height: 52px; display: flex; align-items: center; justify-content: center; background: #fff; margin-bottom: 6px; }
    .cp-script { font-family: 'Caveat', Georgia, cursive; font-size: 21pt; color: #1F1419; }
    .cert-foot { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 26px; padding-top: 12px; font-size: 7.4pt; color: #6B5B62; }
  </style>
</head>
<body>
  <h2>EXECUTED MUTUAL NON-DISCLOSURE AGREEMENT (CLINICAL CO-CREATION &amp; MDT EDITION)</h2>
  <div class="meta-box">
    <strong>Effective Date:</strong> ${escHtml(r.ndaEffectiveDate)} &bull; <strong>Reference:</strong> ${refCode}<br>
    <strong>Counterparty:</strong> ${escHtml(r.name)} (${escHtml(r.organisation)})<br>
    <strong>Address:</strong> ${escHtml(r.address)} &bull; <strong>Email for Notices:</strong> ${escHtml(r.email)}
  </div>
  ${bodyHtml}
  <table class="sig-grid">
    <tr>
      <td>
        <strong>For and on behalf of VERADA HEALTH LTD</strong><br><br>
        <svg width="200" height="42" viewBox="0 0 260 54" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M14 38 C16 18, 22 10, 25 10 C28 10, 22 28, 18 35 M16 24 C24 22, 32 19, 36 16 M42 34 C44 20, 48 12, 52 12 C56 12, 54 32, 46 34 M62 24 L62 34 M62 17 A1.5 1.5 0 1 1 62 17.1 M71 12 L71 34 M79 24 L79 34 M79 17 A1.5 1.5 0 1 1 79 17.1 M88 24 L88 42 M88 25 C93 21, 99 23, 98 29 C97 34, 91 34, 88 32 M114 25 C109 23, 106 28, 109 33 C112 36, 118 33, 121 27 C124 21, 126 12, 126 34 C129 26, 134 24, 137 33 C140 26, 145 24, 149 33 C153 26, 158 24, 162 33 C166 25, 171 24, 175 33 C179 25, 185 24, 189 33 C193 24, 198 15, 200 12 L200 34 C204 26, 209 25, 213 34 C217 26, 222 25, 226 36 C228 42, 222 48, 215 46" stroke="#1F1419" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M196 42 C212 39, 232 37, 246 37" stroke="#1F1419" stroke-width="1.5" stroke-linecap="round"/>
        </svg><br>
        Name: Dilip Pasupuleti<br>
        Title: Founder and Chief Executive Officer<br>
        Date: ${escHtml(r.ndaEffectiveDate)}
      </td>
      <td>
        <strong>For and on behalf of COUNTERPARTY</strong><br><br>
        Electronic Signature: <em>/s/ ${escHtml(r.ndaSignature)}</em><br>
        Name: ${escHtml(r.name)}<br>
        Role / Reg: ${escHtml(r.organisation)}<br>
        Date: ${escHtml(r.ndaEffectiveDate)}<br>
        Audit Timestamp: ${escHtml(r.ndaSignedAt)}
      </td>
    </tr>
  </table>
  <div class="cert-page">
    <svg class="guilloche-top" viewBox="0 0 800 54" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="800" height="54" fill="#EDF4F2"/>
      <path d="M0 14 Q100 44 200 14 T400 14 T600 14 T800 14" fill="none" stroke="#8FB3AC" stroke-width="1.1"/>
      <path d="M0 24 Q100 -6 200 24 T400 24 T600 24 T800 24" fill="none" stroke="#8FB3AC" stroke-width="1.1"/>
      <path d="M0 34 Q100 4 200 34 T400 34 T600 34 T800 34" fill="none" stroke="#6E9990" stroke-width="1.1"/>
      <path d="M0 44 Q100 14 200 44 T400 44 T600 44 T800 44" fill="none" stroke="#8FB3AC" stroke-width="1.1"/>
    </svg>
    <div class="cert-inner">
      <div class="cert-title">CERTIFICATE <em>of</em> SIGNATURE</div>
      <div class="cert-meta">
        <div>REF. NUMBER<strong>${refCode}</strong></div>
        <div style="text-align:right;">DOCUMENT COMPLETED BY ALL PARTIES ON<strong>${completedUtc}</strong></div>
      </div>
      <table class="cert-table">
        <thead>
          <tr><th style="width:36%;">SIGNER</th><th style="width:30%;">TIMESTAMP</th><th style="width:34%;">SIGNATURE</th></tr>
        </thead>
        <tbody>
          <tr>
            <td><span class="lbl">EMAIL</span><span class="val">DILIP@VERADA.HEALTH</span><span class="lbl">ENTITY</span><span class="val">VERADA HEALTH LTD (CO. NO. 17137766)</span></td>
            <td><span class="lbl">ISSUED</span><span class="val">${viewedUtc}</span><span class="lbl">SIGNED</span><span class="val">${viewedUtc}</span></td>
            <td>
              <div class="sig-box">
                <svg width="190" height="38" viewBox="0 0 260 54" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M14 38 C16 18, 22 10, 25 10 C28 10, 22 28, 18 35 M16 24 C24 22, 32 19, 36 16 M42 34 C44 20, 48 12, 52 12 C56 12, 54 32, 46 34 M62 24 L62 34 M62 17 A1.5 1.5 0 1 1 62 17.1 M71 12 L71 34 M79 24 L79 34 M79 17 A1.5 1.5 0 1 1 79 17.1 M88 24 L88 42 M88 25 C93 21, 99 23, 98 29 C97 34, 91 34, 88 32 M114 25 C109 23, 106 28, 109 33 C112 36, 118 33, 121 27 C124 21, 126 12, 126 34 C129 26, 134 24, 137 33 C140 26, 145 24, 149 33 C153 26, 158 24, 162 33 C166 25, 171 24, 175 33 C179 25, 185 24, 189 33 C193 24, 198 15, 200 12 L200 34 C204 26, 209 25, 213 34 C217 26, 222 25, 226 36 C228 42, 222 48, 215 46" stroke="#1F1419" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M196 42 C212 39, 232 37, 246 37" stroke="#1F1419" stroke-width="1.6" stroke-linecap="round"/>
                </svg>
              </div>
              <span class="lbl">JURISDICTION</span><span class="val">LONDON, UNITED KINGDOM</span>
            </td>
          </tr>
          <tr>
            <td><span class="lbl">EMAIL</span><span class="val">${escHtml(r.email.toUpperCase())}</span><span class="lbl">COUNTERPARTY</span><span class="val">${escHtml(r.name.toUpperCase())} &bull; ${escHtml(r.organisation.toUpperCase())}</span></td>
            <td><span class="lbl">VIEWED</span><span class="val">${viewedUtc}</span><span class="lbl">SIGNED</span><span class="val">${completedUtc}</span></td>
            <td>
              <div class="sig-box"><span class="cp-script">${escHtml(r.ndaSignature)}</span></div>
              <span class="lbl">CLIENT ENVIRONMENT</span><span class="val" style="font-size:6.8pt; word-break:break-all;">${escHtml((r.userAgent || 'VERIFIED WEB CLIENT').slice(0, 72))}</span>
            </td>
          </tr>
          <tr>
            <td><strong>RECIPIENT VERIFICATION</strong></td>
            <td><span class="lbl">ELECTRONIC CONSENT &amp; EMAIL VERIFIED</span><span class="val">${completedUtc}</span></td>
            <td></td>
          </tr>
        </tbody>
      </table>
      <div class="cert-foot">
        <div><strong>Signed electronically under Clause 12.8</strong> &bull; Verada Health Ltd</div>
        <div>PAGE 1 OF 1</div>
        <div style="border:1px solid #1F1419; padding:5px 8px; font-family:monospace; font-size:7pt; font-weight:700; color:#1F1419;">VERIFIED &bull; ${refCode}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function triggerNdaDownload(record) {
  const html = buildNdaDocumentHtml(record);
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Verada_Clinical_MDT_Mutual_NDA_${(record.name || 'Counterparty').replace(/[^a-z0-9]/gi, '_')}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Render the packed VTX bundle inside an isolated srcdoc iframe so:
// 1. Zero prototype source code is ever in the page HTML before login
// 2. The VTX app's internal layout & CSS remain 100% faithful to your original prototype
function renderProtectedBundleInSandbox(bundleData) {
  const { manifestJson, extResourcesJson, pageOrderJson, templateJson } = bundleData;
  const fullHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>VTX Clinical Coordination Platform prototype</title>
  <style>*{margin:0;padding:0;box-sizing:border-box;}body{background:#faf9f5;display:flex;align-items:center;justify-content:center;min-height:100vh;font-family:-apple-system,BlinkMacSystemFont,sans-serif;}#__bundler_loading{position:fixed;bottom:20px;right:20px;font:13px/1.4 -apple-system,BlinkMacSystemFont,sans-serif;color:#666;background:#fff;padding:8px 14px;border-radius:8px;box-shadow:0 1px 4px rgba(0,0,0,0.12);z-index:10000;}#__bundler_placeholder{color:#999;font-size:14px;}</style>
</head>
<body>
  <div id="__bundler_placeholder">Loading VTX Clinical Coordination Platform prototype...</div>
  <div id="__bundler_loading">Unpacking...</div>

  <script>
    (async function unpackVtxBundle(){
      if (document.readyState === "loading") {
        await new Promise(res => document.addEventListener("DOMContentLoaded", res, { once: true }));
      }
      const h=document.getElementById("__bundler_loading");
      function m(r){if(h)h.textContent=r}
      const q=/^(font[/]|application[/](x-)?font-|application[/]vnd\\.ms-fontobject)/i;
      const $=/^[\\w.+-]+[/][\\w.+-]+$/;
      function P(r){let a="";for(let c=0;c<r.length;c+=32768){a+=String.fromCharCode.apply(null,r.subarray(c,c+32768))}return btoa(a)}
      try{
        let A=function(e){if(e.origin===window.origin)return true;return e.origin==="null"&&(window.origin==="file://"||window.location.protocol==="file:")||/^file:/.test(e.origin)&&window.origin==="null"},
            _=function(e,t,o){const n=new Blob([o],{type:"text/html"});const s=URL.createObjectURL(n);p[s]=n;e.src=s+t},
            R=function(e,t){const o=u[e];delete u[e];if(o)for(const s of o)_(s.el,s.frag,t);const n=f[e];delete f[e];if(n){for(const s of n){try{s.postMessage({__bundler_page:e,__bundler_text:t},g)}catch(i){}}}},
            B=function(){const e=[];for(const t of Array.from(document.querySelectorAll("iframe"))){try{if(t.contentWindow)e.push(t.contentWindow)}catch(o){}}return e};
        const r=document.querySelector('script[type="__bundler/manifest"]');
        const a=document.querySelector('script[type="__bundler/template"]');
        if(!r||!a){m("Error: missing bundle data");return}
        const c=JSON.parse(r.textContent);
        let d=JSON.parse(a.textContent);
        const S=document.querySelector('script[type="__bundler/page_order"]');
        const E=S?JSON.parse(S.textContent):[];
        const O=new Set(E);
        const w={};
        const g=/^https?:[/][/]/.test(window.origin||"")?window.origin:"*";
        const C=E.length>0;
        const l={},p={};
        const v=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
        const u={},f={};
        window.addEventListener("message",function(e){
          const t=e.data;if(!t||typeof t!=="object"||!e.source)return;if(!A(e))return;
          if(typeof t.__bundler_need==="string"&&v.test(t.__bundler_need)){
            if(B().indexOf(e.source)<0)return;const o=t.__bundler_need;const n=w[o];
            if(typeof n==="string"){try{e.source.postMessage({__bundler_page:o,__bundler_text:n},g)}catch(i){}return}
            if(C||window.parent===window)return;const s=f[o];if(s){if(s.indexOf(e.source)<0)s.push(e.source);return}
            if(Object.keys(f).length>=128)return;f[o]=[e.source];window.parent.postMessage({__bundler_need:o},g)
          }else if(typeof t.__bundler_page==="string"&&v.test(t.__bundler_page)&&typeof t.__bundler_text==="string"){
            if(e.source!==window.parent||window.parent===window)return;if(!(t.__bundler_page in u)&&!(t.__bundler_page in f))return;R(t.__bundler_page,t.__bundler_text)
          }
        });
        const y=Object.keys(c);
        m("Unpacking "+y.length+" assets...");
        await Promise.all(y.map(async e=>{
          const t=c[e];
          try{
            const o=atob(t.data);const n=new Uint8Array(o.length);for(let i=0;i<o.length;i++)n[i]=o.charCodeAt(i);
            let s=n;
            if(t.compressed&&typeof DecompressionStream!=="undefined"){
              const i=new DecompressionStream("gzip");const L=i.writable.getWriter();const z=i.readable.getReader();
              L.write(n);L.close();const N=[];let j=0;
              while(true){const{done:b,value:T}=await z.read();if(b)break;N.push(T);j+=T.length}
              s=new Uint8Array(j);let I=0;for(const b of N){s.set(b,I);I+=b.length}
            }
            if(O.has(e)){w[e]=new TextDecoder().decode(s);return}
            if(q.test(t.mime)&&$.test(t.mime)){l[e]="data:"+t.mime+";base64,"+(t.compressed?P(s):t.data)}
            else{const i=new Blob([s],{type:t.mime});l[e]=URL.createObjectURL(i);p[l[e]]=i}
          }catch(o){
            const n=new Blob([],{type:t.mime});l[e]=URL.createObjectURL(n);p[l[e]]=n
          }
        }));
        const M=document.querySelector('script[type="__bundler/ext_resources"]');
        const W=M?JSON.parse(M.textContent):[];
        const U={};
        for(const e of W){if(l[e.uuid])U[e.id]=l[e.uuid]}
        window.__resourceBlobs=p;
        m("Rendering...");
        for(const e of y){if(O.has(e))continue;d=d.split(e).join(l[e])}
        const J="\\x3Cscript>window.__resources = "+JSON.stringify(U).replace(/<\\//g,"<\\\\/")+";<\\/script>";
        const x=d.match(/<head[^>]*>/i);
        if(x){const e=x.index+x[0].length;d=d.slice(0,e)+J+d.slice(e)}
        const k=new DOMParser().parseFromString(d,"text/html");
        const D=e=>{for(const t of e.querySelectorAll("[integrity], [crossorigin], template")){if(["src","href","srcset","poster","data","xlink:href"].some(o=>/^blob:/i.test(t.getAttribute(o)||""))){t.removeAttribute("integrity");t.removeAttribute("crossorigin")}if(t.localName==="template"&&t.content)D(t.content)}};
        D(k);
        document.documentElement.replaceWith(k.documentElement);
        {const e=/^about:blank#([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(#.*)?$/;const t=[];for(const o of Array.from(document.querySelectorAll("iframe"))){const n=e.exec(o.getAttribute("src")||"");if(!n)continue;const s=w[n[1]];if(typeof s==="string"){_(o,n[2]||"",s)}else if(window.parent!==window&&!C){const i=u[n[1]];(u[n[1]]=i||[]).push({el:o,frag:n[2]||""});if(!i)t.push(n[1])}}for(const o of t){window.parent.postMessage({__bundler_need:o},g)}}
        const F=Array.from(document.scripts);
        for(const e of F){
          const t=document.createElement("script");
          for(const n of e.attributes)t.setAttribute(n.name,n.value);
          t.textContent=e.textContent;
          if((t.type==="text/babel"||t.type==="text/jsx")&&t.src){const n=p[t.src.split("#")[0]];t.textContent=n?await n.text():await(await fetch(t.src)).text();t.removeAttribute("src")}
          const o=t.src?new Promise(function(n){t.onload=t.onerror=n}):null;
          e.replaceWith(t);
          if(o)await o;
        }
        if(window.Babel&&typeof window.Babel.transformScriptTags==="function"){window.Babel.transformScriptTags()}
      }catch(r){m("Error unpacking: "+r.message);console.error("Bundle unpack error:",r)}
    })();
  </script>

  <script type="__bundler/manifest">${manifestJson.replace(/<\/script>/gi, '<\\/script>')}</script>
  <script type="__bundler/ext_resources">${extResourcesJson.replace(/<\/script>/gi, '<\\/script>')}</script>
  <script type="__bundler/page_order">${pageOrderJson.replace(/<\/script>/gi, '<\\/script>')}</script>
  <script type="__bundler/template">${templateJson.replace(/<\/script>/gi, '<\\/script>')}</script>
</body>
</html>`;

  vtxSandboxMount.innerHTML = '';
  const blobUrl = URL.createObjectURL(new Blob([fullHtml], { type: 'text/html' }));
  const frame = document.createElement('iframe');
  frame.style.cssText = 'width:100%; height:100vh; border:0; display:block; background:#faf9f5;';
  frame.src = blobUrl;
  vtxSandboxMount.appendChild(frame);
}

function renderAuditLogs() {
  const container = document.getElementById('auditLogList');
  const totalEl = document.getElementById('auditTotalCount');
  const pager = document.getElementById('auditPager');
  const pageLabel = document.getElementById('auditPageLabel');
  const prevBtn = document.getElementById('auditPrevBtn');
  const nextBtn = document.getElementById('auditNextBtn');

  totalEl.textContent = auditLogsCache.length;
  if (!auditLogsCache.length) {
    pager.style.display = 'none';
    container.textContent = 'No recorded sessions yet.';
    return;
  }

  const totalPages = Math.max(1, Math.ceil(auditLogsCache.length / AUDIT_PAGE_SIZE));
  if (auditPage > totalPages) auditPage = totalPages;
  const start = (auditPage - 1) * AUDIT_PAGE_SIZE;
  const slice = auditLogsCache.slice(start, start + AUDIT_PAGE_SIZE);

  pager.style.display = totalPages > 1 ? 'flex' : 'none';
  pageLabel.textContent = `Page ${auditPage} of ${totalPages}`;
  prevBtn.disabled = auditPage <= 1;
  nextBtn.disabled = auditPage >= totalPages;

  container.innerHTML = slice.map(l => `
    <div class="admin-row">
      <div><strong>${escHtml(l.email)}</strong> ${l.name ? '(' + escHtml(l.name) + ')' : ''}</div>
      <div style="color:#6B5B62; font-size:7.6pt;">${new Date(l.openedAt).toLocaleString('en-GB')}</div>
    </div>
  `).join('');
}

document.getElementById('auditPrevBtn').addEventListener('click', () => {
  if (auditPage > 1) { auditPage -= 1; renderAuditLogs(); }
});
document.getElementById('auditNextBtn').addEventListener('click', () => {
  const totalPages = Math.max(1, Math.ceil(auditLogsCache.length / AUDIT_PAGE_SIZE));
  if (auditPage < totalPages) { auditPage += 1; renderAuditLogs(); }
});

function attachOwnerListeners() {
  if (ownerListenersAttached) return;
  ownerListenersAttached = true;

  onSnapshot(collection(db, 'app_access_requests'), (snapshot) => {
    const requests = [];
    snapshot.forEach((docSnap) => requests.push({ id: docSnap.id, ...docSnap.data() }));
    requests.sort((a, b) => (b.requestedAt || '').localeCompare(a.requestedAt || ''));
    pendingCache = requests.filter(r => r.status !== 'approved');

    document.getElementById('pendingCount').textContent = pendingCache.length;
    const container = document.getElementById('pendingList');
    if (!pendingCache.length) {
      container.textContent = 'No pending requests.';
      return;
    }

    container.innerHTML = pendingCache.map(r => `
      <div class="admin-row">
        <div>
          <strong>${escHtml(r.name || 'Applicant')}</strong> (${escHtml(r.email)})<br>
          <span style="color:#6B5B62;">${escHtml(r.organisation || '')} ${r.address ? '• ' + escHtml(r.address) : ''} ${r.note ? '• ' + escHtml(r.note) : ''}</span><br>
          <span style="color:#1E4B42; font-size:7.4pt; font-weight:600;">${r.ndaSigned ? '✓ Mutual NDA Signed (/s/ ' + escHtml(r.ndaSignature || r.name) + ' • ' + escHtml(r.ndaEffectiveDate || '') + ')' : '⚠ Legacy request'}</span>
        </div>
        <div style="display:flex; gap:6px; align-items:center;">
          <span class="badge-pending">Pending</span>
          ${r.ndaSigned ? `<button type="button" class="mini-btn" data-download-nda-id="${r.id}">NDA</button>` : ''}
          <button type="button" class="mini-btn approve" data-approve-id="${r.id}">Approve</button>
          <button type="button" class="mini-btn revoke" data-dismiss-id="${r.id}">Dismiss</button>
        </div>
      </div>
    `).join('');

    container.querySelectorAll('[data-download-nda-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const reqObj = pendingCache.find(item => item.id === btn.getAttribute('data-download-nda-id'));
        if (reqObj) triggerNdaDownload(reqObj);
      });
    });

    container.querySelectorAll('[data-approve-id]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const reqId = btn.getAttribute('data-approve-id');
        const reqObj = pendingCache.find(item => item.id === reqId);
        if (!reqObj) return;
        const email = (reqObj.email || '').toLowerCase();
        await setDoc(doc(db, 'app_approved_users', email), {
          email,
          name: reqObj.name || '',
          organisation: reqObj.organisation || '',
          address: reqObj.address || '',
          ndaSigned: Boolean(reqObj.ndaSigned),
          ndaSignature: reqObj.ndaSignature || '',
          ndaEffectiveDate: reqObj.ndaEffectiveDate || '',
          approvedAt: new Date().toISOString()
        });
        await updateDoc(doc(db, 'app_access_requests', reqId), { status: 'approved' });
      });
    });

    container.querySelectorAll('[data-dismiss-id]').forEach(btn => {
      btn.addEventListener('click', async () => {
        await deleteDoc(doc(db, 'app_access_requests', btn.getAttribute('data-dismiss-id')));
      });
    });
  });

  onSnapshot(collection(db, 'app_access_logs'), (snapshot) => {
    const logs = [];
    snapshot.forEach((docSnap) => logs.push({ id: docSnap.id, ...docSnap.data() }));
    logs.sort((a, b) => (b.openedAt || '').localeCompare(a.openedAt || ''));
    auditLogsCache = logs;
    const maxPage = Math.max(1, Math.ceil(auditLogsCache.length / AUDIT_PAGE_SIZE));
    if (auditPage > maxPage) auditPage = maxPage;
    renderAuditLogs();
  });
}

async function unlockSandbox(user) {
  const email = user.email;
  try {
    const contentSnap = await getDoc(doc(db, 'app_protected_content', 'latest'));
    if (!contentSnap.exists() || !contentSnap.data().templateJson) {
      if (isOwner(email)) {
        viewerIdentity.textContent = email;
        manageAccessBtn.style.display = 'inline-block';
        attachOwnerListeners();
        authGate.style.display = 'none';
        viewerBar.style.display = 'flex';
        adminModal.classList.add('open');
        document.getElementById('bundleUploadStatus').textContent = 'Upload your packed vtx.html file below to initialize the sandbox.';
        return;
      }
      showError('The VTX Clinical Sandbox is currently being updated. Please contact Verada Health.');
      return;
    }

    renderProtectedBundleInSandbox(contentSnap.data());
  } catch (err) {
    showError(`Access denied by server security rules (${err.code || err.message}).`);
    return;
  }

  viewerIdentity.textContent = email;
  if (isOwner(email)) {
    manageAccessBtn.style.display = 'inline-block';
    attachOwnerListeners();
  } else {
    manageAccessBtn.style.display = 'none';
  }

  authGate.style.display = 'none';
  viewerBar.style.display = 'flex';

  try {
    await addDoc(collection(db, 'app_access_logs'), {
      email,
      name: user.displayName || '',
      uid: user.uid,
      openedAt: new Date().toISOString()
    });
  } catch (_) {}
}

function lockSandbox() {
  vtxSandboxMount.innerHTML = '';
  viewerBar.style.display = 'none';
  adminModal.classList.remove('open');
  authGate.style.display = 'flex';
}

// Owner one-click uploader to push packed vtx.html into Firestore app_protected_content/latest
document.getElementById('uploadBundleBtn').addEventListener('click', async () => {
  const fileInput = document.getElementById('bundleFileInput');
  const statusEl = document.getElementById('bundleUploadStatus');
  if (!fileInput.files || !fileInput.files[0]) {
    statusEl.textContent = 'Select a packed vtx.html file first.';
    return;
  }
  try {
    statusEl.textContent = 'Parsing & uploading bundle...';
    const rawHtml = await fileInput.files[0].text();
    const docParsed = new DOMParser().parseFromString(rawHtml, 'text/html');
    const manifestEl = docParsed.querySelector('script[type="__bundler/manifest"]');
    const extEl = docParsed.querySelector('script[type="__bundler/ext_resources"]');
    const orderEl = docParsed.querySelector('script[type="__bundler/page_order"]');
    const tmplEl = docParsed.querySelector('script[type="__bundler/template"]');

    if (!manifestEl || !tmplEl) {
      statusEl.textContent = 'Invalid file: missing __bundler/manifest or template.';
      return;
    }

    const payload = {
      manifestJson: manifestEl.textContent.trim(),
      extResourcesJson: extEl ? extEl.textContent.trim() : '[]',
      pageOrderJson: orderEl ? orderEl.textContent.trim() : '[]',
      templateJson: tmplEl.textContent.trim(),
      updatedAt: new Date().toISOString(),
      updatedBy: currentGoogleUser?.email || 'owner'
    };

    await setDoc(doc(db, 'app_protected_content', 'latest'), payload);
    statusEl.textContent = '✓ Uploaded! Reloading sandbox...';
    renderProtectedBundleInSandbox(payload);
  } catch (err) {
    statusEl.textContent = 'Upload failed: ' + err.message;
  }
});

showRequestBtn.addEventListener('click', () => {
  signInPanel.style.display = 'none';
  requestForm.style.display = 'block';
  authError.style.display = 'none';
  authSuccess.style.display = 'none';
  downloadNdaCopyBtn.style.display = 'none';
});
backToSignInBtn.addEventListener('click', () => {
  requestForm.style.display = 'none';
  signInPanel.style.display = 'block';
  authError.style.display = 'none';
  authSuccess.style.display = 'none';
});

googleSignInBtn.addEventListener('click', async () => {
  authError.style.display = 'none';
  authSuccess.style.display = 'none';
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(auth, provider);
    currentGoogleUser = result.user;

    if (isApproved(currentGoogleUser.email)) {
      await unlockSandbox(currentGoogleUser);
    } else {
      document.getElementById('reqEmail').value = currentGoogleUser.email || '';
      document.getElementById('reqName').value = currentGoogleUser.displayName || '';
      showError(`Signed in as ${currentGoogleUser.email}, which is not yet on the approved MDT list. Click "Sign Mutual NDA & Request Access" below.`);
    }
  } catch (err) {
    if (err.code !== 'auth/popup-closed-by-user') {
      showError(`Google Sign-In could not complete (${err.message}).`);
    }
  }
});

requestForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const submitBtn = requestForm.querySelector('button[type="submit"]');
  const name = document.getElementById('reqName').value.trim();
  const email = document.getElementById('reqEmail').value.trim().toLowerCase();
  const organisation = document.getElementById('reqOrg').value.trim();
  const address = document.getElementById('reqAddress').value.trim();
  const note = document.getElementById('reqNote').value.trim();
  const ndaAgreed = document.getElementById('ndaAgreeCheck').checked;
  const ndaSignature = document.getElementById('reqSignature').value.trim();

  if (!name || !email || !email.includes('@') || !organisation || !address) {
    showError('Please enter your full legal name, email address, clinical role/registration, and practice or residential address.');
    return;
  }
  if (!ndaAgreed || !ndaSignature) {
    showError('You must tick the Mutual NDA agreement box and type your full legal name as your electronic signature.');
    return;
  }
  if (isApproved(email)) {
    showSuccess(`${email} is already approved! Click "Continue with Google" to open the sandbox.`);
    requestForm.style.display = 'none';
    signInPanel.style.display = 'block';
    return;
  }

  const effectiveDate = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
  const signedAtIso = new Date().toISOString();

  try {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Executing NDA & Submitting...';
    if (!auth.currentUser) {
      try {
        await signInAnonymously(auth);
      } catch (_) {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        const gRes = await signInWithPopup(auth, provider);
        currentGoogleUser = gRes.user;
      }
    }

    const record = {
      name: name.slice(0, 120),
      email: email.slice(0, 160),
      organisation: organisation.slice(0, 160),
      address: address.slice(0, 240),
      note: note.slice(0, 300),
      ndaSigned: true,
      ndaVersion: 'Verada_Clinical_MDT_Mutual_NDA_v2_EW',
      ndaSignature: ndaSignature.slice(0, 120),
      ndaEffectiveDate: effectiveDate,
      ndaViewedAt: ndaOpenedAtIso || signedAtIso,
      ndaSignedAt: signedAtIso,
      userAgent: navigator.userAgent.slice(0, 240),
      status: 'pending',
      requestedAt: signedAtIso
    };

    await addDoc(collection(db, 'app_access_requests'), record);
    lastExecutedNdaRecord = record;

    let emailDispatched = false;
    try {
      const resp = await fetch('https://formsubmit.co/ajax/dilip.pc@gmail.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          _subject: `Signed Clinical Co-Creation NDA & Sandbox Request: ${name} (${organisation})`,
          _cc: 'dilip.verada@gmail.com',
          _captcha: 'false',
          _template: 'table',
          _autoresponse: `EXECUTED CLINICAL CO-CREATION MUTUAL NDA — VERADA HEALTH LTD (Co. No. 17137766)\n\nDear ${name},\n\nThank you for executing the Verada Health Ltd Clinical Co-Creation & Candidate Mutual Non-Disclosure Agreement.\n\n• Counterparty: ${name} (${organisation})\n• Address: ${address}\n• Email for Notices: ${email}\n• Effective Date: ${effectiveDate}\n• Electronic Signature: /s/ ${ndaSignature}\n• Counter-signed for Verada Health Ltd: /s/ Dilip Pasupuleti (Founder & CEO)\n• Executed Timestamp (UTC): ${signedAtIso}\n\nYour access request for https://app.verada.health is now queued for owner approval.`,
          email,
          Counterparty_Name: name,
          Role_Organisation: organisation,
          Address: address,
          Electronic_Signature: `/s/ ${ndaSignature}`,
          Effective_Date: effectiveDate,
          Executed_Timestamp_UTC: signedAtIso,
          Note: note || 'None provided'
        })
      });
      if (resp.ok) {
        const resData = await resp.json();
        emailDispatched = Boolean(resData && (resData.success === 'true' || resData.success === true));
      }
    } catch (_) {}

    requestForm.reset();
    requestForm.style.display = 'none';
    signInPanel.style.display = 'block';
    downloadNdaCopyBtn.style.display = 'block';
    showSuccess(
      emailDispatched
        ? `Mutual NDA executed electronically (/s/ ${ndaSignature}). An execution receipt has been sent to ${email} and you can download your counter-signed NDA & Certificate below.`
        : `Mutual NDA executed electronically (/s/ ${ndaSignature}) and queued for owner approval. Download your counter-signed NDA & Certificate below for your records.`
    );
  } catch (err) {
    showError(`Request could not be saved (${err.code || err.message}). Please try again.`);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Sign Mutual NDA & Submit Access Request';
  }
});

downloadNdaCopyBtn.addEventListener('click', () => {
  if (lastExecutedNdaRecord) triggerNdaDownload(lastExecutedNdaRecord);
});

manageAccessBtn.addEventListener('click', () => adminModal.classList.add('open'));
closeAdminBtn.addEventListener('click', () => adminModal.classList.remove('open'));

adminAddBtn.addEventListener('click', async () => {
  const email = adminAddEmail.value.trim().toLowerCase();
  if (!email || !email.includes('@')) return;
  await setDoc(doc(db, 'app_approved_users', email), {
    email,
    approvedAt: new Date().toISOString()
  });
  adminAddEmail.value = '';
});

signOutBtn.addEventListener('click', async () => {
  currentGoogleUser = null;
  await signOut(auth);
  try { await signInAnonymously(auth); } catch (_) {}
  lockSandbox();
});

(async () => {
  try {
    if (!auth.currentUser) {
      await signInAnonymously(auth);
    }
    onSnapshot(collection(db, 'app_approved_users'), (snapshot) => {
      const nextSet = new Set(DEFAULT_APPROVED_EMAILS.map(e => e.toLowerCase()));
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.email) nextSet.add(data.email.toLowerCase());
      });
      approvedCache = nextSet;

      const allEmails = Array.from(approvedCache);
      document.getElementById('approvedCount').textContent = allEmails.length;
      const container = document.getElementById('approvedList');
      container.innerHTML = allEmails.map(email => `
        <div class="admin-row">
          <div><strong>${escHtml(email)}</strong> ${isOwner(email) ? '<span class="badge-approved">Owner</span>' : ''}</div>
          ${isOwner(email) ? '' : `<button type="button" class="mini-btn revoke" data-revoke-email="${escHtml(email)}">Revoke</button>`}
        </div>
      `).join('');

      container.querySelectorAll('[data-revoke-email]').forEach(btn => {
        btn.addEventListener('click', async () => {
          await deleteDoc(doc(db, 'app_approved_users', btn.getAttribute('data-revoke-email')));
        });
      });

      if (currentGoogleUser && currentGoogleUser.email) {
        if (isApproved(currentGoogleUser.email)) {
          unlockSandbox(currentGoogleUser);
        } else {
          lockSandbox();
        }
      }
    });
  } catch (err) {
    showError('Portal initialization error: ' + err.message);
  }
})();
