/**
 * Verada Clinical Co-Creation & MDT Circle Gate (app.verada.health)
 * Drop-in ES module that gates the prototype behind Google Sign-In +
 * electronic execution of the Verada Health Ltd Mutual NDA (Clause 12.8).
 *
 * Usage: Add <script type="module" src="./verada_app_gate.js"></script> before </body>
 */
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
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  collection
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

const OWNER_EMAILS = [
  'dilip.verada@gmail.com',
  'dilip.pc@gmail.com'
];

const DEFAULT_APPROVED_EMAILS = [
  'dilip.verada@gmail.com',
  'dilip.pc@gmail.com'
];

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCXwWQIrrkHomF5poPG74Qou-_i5027eDo",
  authDomain: "verada-holdings-portal.firebaseapp.com",
  projectId: "verada-holdings-portal",
  storageBucket: "verada-holdings-portal.firebasestorage.app",
  messagingSenderId: "501604750512",
  appId: "1:501604750512:web:db487f05e6ddf520275775",
  measurementId: "G-DT8KCJ5PDP"
};

(function mountVeradaMdtGate() {
  function initGateDom() {
    if (document.getElementById('vmdtGateOverlay')) return;
    if (!document.head || !document.body) {
      setTimeout(initGateDom, 50);
      return;
    }

    const style = document.createElement('style');
    style.id = 'vmdtGateStyles';
    style.textContent = `
      #vmdtGateOverlay {
        position: fixed;
        inset: 0;
        z-index: 999999;
        background: linear-gradient(155deg, #163630 0%, #214F46 55%, #112924 100%);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      }
      .vmdt-card {
        width: 100%;
        max-width: 480px;
        max-height: 92vh;
        overflow-y: auto;
        background: #FAF8F7;
        border-radius: 14px;
        padding: 26px 28px;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
        color: #1F1419;
      }
      .vmdt-nda-modal {
        position: fixed;
        inset: 0;
        z-index: 1000050;
        background: rgba(11, 29, 25, 0.78);
        backdrop-filter: blur(5px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 20px;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      }
      .vmdt-nda-modal.open { display: flex; }
      .vmdt-nda-sheet {
        width: 100%;
        max-width: 760px;
        max-height: 88vh;
        background: #ffffff;
        border-radius: 14px;
        box-shadow: 0 28px 70px rgba(0, 0, 0, 0.55);
        border: 1px solid #CBD5D2;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .vmdt-nda-head {
        padding: 15px 20px;
        background: #214F46;
        color: #ffffff;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .vmdt-nda-body {
        padding: 20px 24px;
        overflow-y: auto;
        font-size: 8.7pt;
        line-height: 1.56;
        color: #1F1419;
      }
      .vmdt-nda-body h4 { font-size: 9.4pt; color: #214F46; margin: 13px 0 4px 0; }
      .vmdt-nda-body p, .vmdt-nda-body li { margin: 0 0 6px 0; font-size: 8.6pt; }
      .vmdt-nda-body ul { margin: 4px 0 10px 0; padding-left: 18px; }
      .vmdt-nda-foot {
        padding: 12px 20px;
        background: #FAF8F7;
        border-top: 1px solid #DCE3E0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }
      .vmdt-nda-trigger {
        background: #ffffff;
        border: 1px solid #CBD5D2;
        border-left: 4px solid #2D6A5E;
        border-radius: 8px;
        padding: 10px 12px;
        margin-bottom: 11px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .vmdt-check-row {
        display: flex; align-items: flex-start; gap: 8px;
        background: #EAF2F0; border: 1px solid #C6DDD8; border-radius: 8px;
        padding: 8px 10px; margin-bottom: 10px; font-size: 7.8pt; line-height: 1.4;
      }
      .vmdt-check-row input { margin-top: 2px; accent-color: #2D6A5E; width: 15px; height: 15px; flex-shrink: 0; }
      .vmdt-sig { font-family: 'Georgia', serif; font-style: italic; font-size: 10.2pt; color: #214F46; }
      .vmdt-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 16px;
      }
      .vmdt-brand {
        font-weight: 800;
        font-size: 14pt;
        color: #214F46;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .vmdt-badge {
        background: #EAF2F0;
        color: #2D6A5E;
        border: 1px solid #C6DDD8;
        font-size: 7.5pt;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        padding: 3px 9px;
        border-radius: 999px;
      }
      .vmdt-title { font-size: 14pt; font-weight: 800; margin: 0 0 6px 0; color: #1F1419; }
      .vmdt-sub { font-size: 8.8pt; color: #5B6663; line-height: 1.5; margin: 0 0 18px 0; }
      .vmdt-google-btn {
        width: 100%;
        padding: 11px 16px;
        border-radius: 8px;
        border: 1px solid #CBD5D2;
        background: #ffffff;
        color: #1F1419;
        font-size: 9.5pt;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
      }
      .vmdt-google-btn:hover { background: #EAF2F0; border-color: #2D6A5E; }
      .vmdt-div {
        display: flex; align-items: center; gap: 10px; margin: 16px 0;
        font-size: 7.5pt; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #5B6663;
      }
      .vmdt-div::before, .vmdt-div::after { content: ""; flex: 1; height: 1px; background: #DCE3E0; }
      .vmdt-sec-btn {
        width: 100%; padding: 9px 14px; border-radius: 8px; border: 1px solid #C6DDD8;
        background: #EAF2F0; color: #214F46; font-size: 8.8pt; font-weight: 700; cursor: pointer;
      }
      .vmdt-field { margin-bottom: 11px; }
      .vmdt-label {
        display: block; font-size: 7.6pt; font-weight: 700; text-transform: uppercase;
        letter-spacing: 0.06em; color: #214F46; margin-bottom: 4px;
      }
      .vmdt-input {
        width: 100%; box-sizing: border-box; padding: 9px 11px; border-radius: 8px;
        border: 1px solid #CBD5D2; font-size: 9.2pt; outline: none;
      }
      .vmdt-btn {
        width: 100%; padding: 11px 16px; border: none; border-radius: 8px;
        background: linear-gradient(135deg, #214F46 0%, #2D6A5E 100%);
        color: #ffffff; font-size: 9.5pt; font-weight: 700; cursor: pointer;
      }
      .vmdt-btn:disabled { opacity: 0.6; cursor: not-allowed; }
      .vmdt-msg {
        display: none; margin-top: 12px; padding: 10px 12px; border-radius: 7px; font-size: 8.3pt; line-height: 1.45;
      }
      .vmdt-msg.err { background: #FDECEF; border: 1px solid #F3B8C4; color: #9E1442; }
      .vmdt-msg.ok { background: #EAF2F0; border: 1px solid #B6DDD5; color: #1E4B42; }
      .vmdt-note {
        margin-top: 14px; padding-top: 10px; border-top: 1px solid #DCE3E0; font-size: 7.5pt; color: #5B6663; line-height: 1.45;
      }
      #vmdtSessionPill {
        position: fixed; bottom: 14px; right: 14px; z-index: 900000;
        background: rgba(33, 79, 70, 0.95); color: #ffffff; padding: 7px 12px; border-radius: 999px;
        font-family: 'Inter', sans-serif; font-size: 8pt; display: none; align-items: center; gap: 8px;
        box-shadow: 0 8px 24px rgba(0,0,0,0.25); border: 1px solid rgba(255,255,255,0.18);
      }
      #vmdtSessionPill button {
        background: rgba(255,255,255,0.15); border: none; color: #fff; padding: 3px 8px;
        border-radius: 999px; font-size: 7.5pt; font-weight: 700; cursor: pointer;
      }
      #vmdtAdminModal {
        position: fixed; inset: 0; z-index: 999998; background: rgba(17, 41, 36, 0.72);
        display: none; align-items: center; justify-content: center; padding: 20px; font-family: 'Inter', sans-serif;
      }
      #vmdtAdminModal.open { display: flex; }
      .vmdt-admin-card {
        width: 100%; max-width: 640px; max-height: 85vh; overflow-y: auto;
        background: #FAF8F7; border-radius: 12px; padding: 20px 22px; color: #1F1419;
      }
      .vmdt-admin-sec {
        background: #fff; border: 1px solid #DCE3E0; border-radius: 8px; padding: 10px 12px; margin-top: 10px;
      }
      .vmdt-row {
        display: flex; justify-content: space-between; align-items: center; gap: 8px;
        padding: 6px 0; border-bottom: 1px solid #EEF2F1; font-size: 8.2pt;
      }
      .vmdt-row:last-child { border-bottom: none; }
      .vmdt-mini {
        padding: 4px 8px; border-radius: 5px; border: 1px solid #CBD5D2; background: #fff; font-size: 7.4pt; font-weight: 700; cursor: pointer;
      }
      .vmdt-mini:disabled { opacity: 0.45; cursor: not-allowed; }
      .vmdt-mini.ok { background: #2D6A5E; border-color: #2D6A5E; color: #fff; }
      .vmdt-mini.del { background: #FDECEF; border-color: #F3B8C4; color: #9E1442; }
    `;
    document.head.appendChild(style);
    document.body.appendChild(wrapper);
  }

  const wrapper = document.createElement('div');
  wrapper.id = 'vmdtGateRoot';
  wrapper.innerHTML = `
    <div id="vmdtGateOverlay" role="dialog" aria-modal="true">
      <div class="vmdt-card">
        <div class="vmdt-top">
          <div class="vmdt-brand">
            <svg width="24" height="24" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <path d="M32 54L18 22M32 54L46 22" stroke="#2D6A5E" stroke-width="5" stroke-linecap="round"/>
              <path d="M25 38C18 35 12 30 9 23M39 38C46 35 52 30 55 23" stroke="#2D6A5E" stroke-width="4" stroke-linecap="round"/>
              <circle cx="18" cy="20" r="4" fill="#214F46"/>
              <circle cx="46" cy="20" r="4" fill="#214F46"/>
            </svg>
            <span>Verada Clinical &amp; MDT</span>
          </div>
          <span class="vmdt-badge">Co-Creation Circle</span>
        </div>

        <h2 class="vmdt-title">Clinical &amp; MDT Prototype Sandbox</h2>
        <p class="vmdt-sub">Restricted to invited clinicians, MDT co-creators and prospective clinical/advisory team members. Sign in with your approved Google account or execute the Mutual NDA below.</p>

        <div id="vmdtSignInPanel">
          <button type="button" id="vmdtGoogleBtn" class="vmdt-google-btn">
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            </svg>
            <span>Continue with Google</span>
          </button>
          <div class="vmdt-div">Clinical / MDT / Candidate Not Listed?</div>
          <button type="button" id="vmdtShowReqBtn" class="vmdt-sec-btn">Sign Co-Creation &amp; Candidate NDA &amp; Request Access</button>
        </div>

        <form id="vmdtReqForm" style="display:none;" novalidate>
          <div class="vmdt-field">
            <label class="vmdt-label" for="vmdtName">Counterparty Full Legal Name &amp; Credentials</label>
            <input id="vmdtName" type="text" class="vmdt-input" placeholder="e.g. Dr Sarah Patel" required>
          </div>
          <div class="vmdt-field">
            <label class="vmdt-label" for="vmdtEmail">Google / Clinical Email (for Notices &amp; Access)</label>
            <input id="vmdtEmail" type="email" class="vmdt-input" placeholder="sarah@clinic.org" required>
          </div>
          <div class="vmdt-field">
            <label class="vmdt-label" for="vmdtOrg">Specialty, Role / Candidacy &amp; Organisation</label>
            <input id="vmdtOrg" type="text" class="vmdt-input" placeholder="e.g. Neurorehab Consultant / Clinical Lead Candidate" required>
          </div>
          <div class="vmdt-field">
            <label class="vmdt-label" for="vmdtAddress">Residential or Registered Address (Clause 2)</label>
            <input id="vmdtAddress" type="text" class="vmdt-input" placeholder="e.g. 22 Harley Street, London W1G 9PL" required>
          </div>
          <div class="vmdt-field">
            <label class="vmdt-label" for="vmdtNote">Workstream / Co-Creation Focus (Optional)</label>
            <input id="vmdtNote" type="text" class="vmdt-input" placeholder="e.g. recoveriX MDT pathway review / Clinical Director discussion">
          </div>
          <div class="vmdt-nda-trigger">
            <div>
              <div style="font-weight:700; font-size:8.5pt; color:#214F46;">Clinical Co-Creation &amp; Candidate Mutual NDA</div>
              <div style="font-size:7.5pt; color:#5B6663;">English Law &bull; Co. No. 17137766 &bull; Includes Feedback IP &amp; Synthetic Data Terms</div>
            </div>
            <button type="button" id="vmdtOpenNdaBtn" class="vmdt-mini ok" style="padding:7px 12px; white-space:nowrap;">Read Full Agreement</button>
          </div>
          <label class="vmdt-check-row" for="vmdtNdaCheck">
            <input id="vmdtNdaCheck" type="checkbox" required>
            <span>I have read and agree to be legally bound by the <strong>Clinical Co-Creation &amp; Candidate Mutual NDA</strong> (including Clause 5 synthetic-data-only rule and Clause 7.2 co-creation feedback IP terms) and execute it electronically under Clause 12.8.</span>
          </label>
          <div class="vmdt-field">
            <label class="vmdt-label" for="vmdtSig">Electronic Signature (Type Full Legal Name)</label>
            <input id="vmdtSig" type="text" class="vmdt-input vmdt-sig" placeholder="Type full name as electronic signature" required>
          </div>
          <button type="submit" class="vmdt-btn">Sign Mutual NDA &amp; Request MDT Access</button>
          <button type="button" id="vmdtBackBtn" class="vmdt-sec-btn" style="margin-top:8px; background:transparent;">&larr; Back to Google Sign-In</button>
        </form>

        <div id="vmdtMsg" class="vmdt-msg"></div>
        <button type="button" id="vmdtDownloadNdaBtn" class="vmdt-sec-btn" style="display:none; margin-top:8px;">Download Executed NDA &amp; Certificate (.html)</button>
        <div class="vmdt-note">
          <strong>Clinical Prototype Governance:</strong> Synthetic demo personas inside this sandbox are for workflow co-creation only. Do not enter real patient-identifiable data.
        </div>
      </div>
    </div>

    <div id="vmdtNdaModal" class="vmdt-nda-modal" role="dialog" aria-modal="true">
      <div class="vmdt-nda-sheet">
        <div class="vmdt-nda-head">
          <div>
            <div style="font-size:7.2pt; text-transform:uppercase; letter-spacing:0.1em; color:#B6DDD5; font-weight:700;">Commercial in Confidence &bull; England &amp; Wales</div>
            <h3 style="margin:2px 0 0 0; color:#ffffff; font-size:11.5pt;">Clinical Co-Creation &amp; Prospective Role Mutual NDA</h3>
          </div>
          <button type="button" id="vmdtCloseNdaBtn" class="vmdt-mini" style="background:rgba(255,255,255,0.14); color:#fff; border-color:rgba(255,255,255,0.28); padding:6px 11px;">Close</button>
        </div>
        <div class="vmdt-nda-body">
          <p><strong>Effective Date:</strong> <span id="vmdtNdaDate"></span></p>
          <h4>Parties</h4>
          <p>(1) <strong>VERADA HEALTH LTD</strong>, incorporated in England and Wales (company number <strong>17137766</strong>), registered office at 71&ndash;75 Shelton Street, Covent Garden, London WC2H 9JQ (<strong>Verada</strong>); and</p>
          <p>(2) <strong id="vmdtPreviewParty">[Counterparty Name &amp; Role]</strong>, residing or registered at <strong id="vmdtPreviewAddress">[Counterparty Address]</strong> (the <strong>Counterparty</strong>).</p>
          <h4>Background &amp; Purpose (Clinical Co-Creation &amp; Prospective Engagement)</h4>
          <p>(A) Verada, together with Verada Community Healthcare CIC Ltd (<strong>Verada CIC</strong>), is developing clinical pathways, safety cases, triage protocols and digital workflows set out in the Programmes.</p>
          <p>(B) The parties wish to exchange Confidential Information so that the Counterparty can participate in clinical/MDT pathway co-creation, prototype workflow testing, advisory review, or discussions regarding a prospective clinical, advisory, contractor or employment role with Verada or Verada CIC (the <strong>Purpose</strong>).</p>
          <h4>1&ndash;2. Confidential Information, Non-Replication &amp; Non-Solicitation</h4>
          <p><strong>Confidential Information</strong> includes all non-public clinical pathways, protocols, triage and escalation rules, hazard logs, safety cases, VTX software/UI workflows, prototype screens, synthetic datasets, pricing, commercial models and recruitment/organisational plans. Recipient shall keep all Confidential Information secret, use it solely for the Purpose, apply reasonable security care, not replicate any Programme or workflow, and not solicit Verada's clinical collaborators, staff, suppliers or pilot sites without prior written consent.</p>
          <h4>3&ndash;4. Exceptions &amp; Professional Regulatory Duties</h4>
          <p>Standard exceptions apply for public-domain, prior-known, third-party or independently developed information (proven by written records). Nothing in this Agreement prevents a registered healthcare professional (GMC, NMC, HCPC or equivalent) from complying with statutory safeguarding, patient-safety or regulatory disclosure obligations under law (including CQC, NHS England, FOIA 2000 / EIR 2004 with prior consultation where lawful).</p>
          <h4>5. Personal Data &amp; Synthetic Sandbox Rule</h4>
          <p><strong>5.1</strong> Neither party shall disclose or upload real personal data or identifiable patient, service-user or staff records into the co-creation sandbox or under this Agreement. All prototype testing shall use strictly synthetic or fictional personas. Any personal data received in breach must be notified without undue delay and securely deleted.</p>
          <h4>6&ndash;7. Ownership, Co-Creation Feedback &amp; Foreground IP</h4>
          <p><strong>7.1</strong> All pre-existing Confidential Information, software, clinical protocols and materials remain the sole property of the Discloser (or Verada CIC). No licence is granted except to evaluate and co-create for the Purpose.</p>
          <p><strong>7.2 Co-Creation Inputs &amp; Feedback:</strong> Unless otherwise agreed in a separate written employment or consultancy contract, any suggestions, pathway refinements, clinical workflow feedback, usability comments or hazard observations contributed by the Counterparty during sandbox co-creation may be freely used, adapted and commercialised by Verada and Verada CIC without restriction or royalty, and all intellectual property rights in resulting modifications to Verada's pathways or software shall vest in Verada.</p>
          <h4>8&ndash;12. Term (3 Years / 5 Years), Third-Party Rights &amp; Electronic Signature</h4>
          <p>Confidential Information is provided "as is". Applies to disclosures during <strong>3 years</strong> from Effective Date; confidentiality obligations continue for <strong>5 years</strong> thereafter (indefinitely for trade secrets). Enforceable by Verada CIC under the Contracts (Rights of Third Parties) Act 1999. <strong>Clause 12.8:</strong> Executed by electronic signature as an original. <strong>Clause 12.9:</strong> Governed by the law of England and Wales.</p>
          <h4>Schedule: The Programmes</h4>
          <ul>
            <li>Pre-operative screening, optimisation and readiness, from listing to admission.</li>
            <li>Home sleep diagnostics and CPAP follow-up, including the perioperative sleep apnoea pathway.</li>
            <li>Monitored surgical recovery on the ward and at home after discharge.</li>
            <li>End-to-end elective pathways for independent-sector and NHS providers, from listing to recovery at home.</li>
            <li>Adult social care and care home services, including virtual wards, rehabilitation (including recoveriX) and in-home blood testing.</li>
            <li>NHS step-down beds and intermediate care; Home assurance services; Associated NIHR and clinical research proposals.</li>
          </ul>
          <div style="margin-top:12px; padding:10px; background:#FAF8F7; border:1px solid #DCE3E0; border-radius:8px;">
            <strong>Pre-signed for VERADA HEALTH LTD:</strong> <em>/s/ P. Dilip Chakravarthy</em> (Dilip Pasupuleti, Founder &amp; CEO, Co. No. 17137766)
          </div>
        </div>
        <div class="vmdt-nda-foot">
          <span style="font-size:7.5pt; color:#5B6663;">Review all clauses, then accept to populate your signature.</span>
          <div style="display:flex; gap:8px;">
            <button type="button" id="vmdtCancelNdaBtn" class="vmdt-mini" style="padding:7px 12px;">Cancel</button>
            <button type="button" id="vmdtAcceptNdaBtn" class="vmdt-mini ok" style="padding:7px 14px;">I Have Read &amp; Accept Agreement</button>
          </div>
        </div>
      </div>
    </div>

    <div id="vmdtSessionPill">
      <span id="vmdtUserLabel"></span>
      <button type="button" id="vmdtManageBtn" style="display:none;">MDT Circle</button>
      <button type="button" id="vmdtLockBtn">Lock</button>
    </div>

    <div id="vmdtAdminModal" role="dialog" aria-modal="true">
      <div class="vmdt-admin-card">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <h3 style="margin:0; color:#214F46;">Clinical &amp; MDT Circle Access</h3>
          <button type="button" id="vmdtCloseAdmin" class="vmdt-mini">Close</button>
        </div>
        <div class="vmdt-admin-sec">
          <div style="font-weight:700; font-size:8.2pt; margin-bottom:6px;">Pre-Approve Clinician / MDT Email</div>
          <div style="display:flex; gap:8px;">
            <input id="vmdtAddEmail" type="email" class="vmdt-input" placeholder="clinician@nhs.net" style="padding:6px 9px; font-size:8.4pt;">
            <button type="button" id="vmdtAddBtn" class="vmdt-mini ok" style="padding:6px 12px;">Approve</button>
          </div>
        </div>
        <div class="vmdt-admin-sec">
          <div style="font-weight:700; font-size:8.2pt; margin-bottom:4px;">Pending MDT Requests (<span id="vmdtPendingCount">0</span>)</div>
          <div id="vmdtPendingList" style="font-size:8pt; color:#5B6663;">No pending requests.</div>
        </div>
        <div class="vmdt-admin-sec">
          <div style="font-weight:700; font-size:8.2pt; margin-bottom:4px;">Approved MDT Members (<span id="vmdtApprovedCount">0</span>)</div>
          <div id="vmdtApprovedList" style="font-size:8pt; color:#5B6663;">Loading...</div>
        </div>
        <div class="vmdt-admin-sec">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <div style="font-weight:700; font-size:8.2pt;">Recent Sandbox Sessions (<span id="vmdtLogsTotal">0</span>)</div>
            <div id="vmdtLogsPager" style="display:none; align-items:center; gap:6px; font-size:7.4pt; color:#5B6663;">
              <button type="button" id="vmdtLogsPrev" class="vmdt-mini">Prev</button>
              <span id="vmdtLogsPageLabel">Page 1 of 1</span>
              <button type="button" id="vmdtLogsNext" class="vmdt-mini">Next</button>
            </div>
          </div>
          <div id="vmdtLogsList" style="font-size:8pt; color:#5B6663;">No sessions logged yet.</div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(wrapper);

  const app = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
  const auth = getAuth(app);
  const db = getFirestore(app);

  const overlay = document.getElementById('vmdtGateOverlay');
  const signInPanel = document.getElementById('vmdtSignInPanel');
  const reqForm = document.getElementById('vmdtReqForm');
  const msgBox = document.getElementById('vmdtMsg');
  const sessionPill = document.getElementById('vmdtSessionPill');
  const manageBtn = document.getElementById('vmdtManageBtn');
  const adminModal = document.getElementById('vmdtAdminModal');

  let approvedSet = new Set(DEFAULT_APPROVED_EMAILS.map(e => e.toLowerCase()));
  let currentGoogleUser = null;
  let ownerListenersReady = false;
  let lastMdtNdaRecord = null;
  let mdtNdaOpenedAtIso = null;
  let mdtLogsCache = [];
  let mdtLogsPage = 1;
  const MDT_LOGS_PAGE_SIZE = 10;

  const ndaDateEl = document.getElementById('vmdtNdaDate');
  if (ndaDateEl) {
    ndaDateEl.textContent = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
  }

  function renderMdtLogs() {
    const el = document.getElementById('vmdtLogsList');
    const totalEl = document.getElementById('vmdtLogsTotal');
    const pager = document.getElementById('vmdtLogsPager');
    const label = document.getElementById('vmdtLogsPageLabel');
    const prevBtn = document.getElementById('vmdtLogsPrev');
    const nextBtn = document.getElementById('vmdtLogsNext');

    totalEl.textContent = mdtLogsCache.length;
    if (!mdtLogsCache.length) {
      pager.style.display = 'none';
      el.textContent = 'No sessions logged yet.';
      return;
    }

    const totalPages = Math.max(1, Math.ceil(mdtLogsCache.length / MDT_LOGS_PAGE_SIZE));
    if (mdtLogsPage > totalPages) mdtLogsPage = totalPages;
    const start = (mdtLogsPage - 1) * MDT_LOGS_PAGE_SIZE;
    const slice = mdtLogsCache.slice(start, start + MDT_LOGS_PAGE_SIZE);

    pager.style.display = totalPages > 1 ? 'flex' : 'none';
    label.textContent = `Page ${mdtLogsPage} of ${totalPages}`;
    prevBtn.disabled = mdtLogsPage <= 1;
    nextBtn.disabled = mdtLogsPage >= totalPages;

    el.innerHTML = slice.map(l => `
      <div class="vmdt-row">
        <div><strong>${l.email}</strong> ${l.name ? '(' + l.name + ')' : ''}</div>
        <div style="color:#5B6663; font-size:7.4pt;">${new Date(l.openedAt).toLocaleString('en-GB')}</div>
      </div>
    `).join('');
  }

  document.getElementById('vmdtLogsPrev').addEventListener('click', () => {
    if (mdtLogsPage > 1) {
      mdtLogsPage -= 1;
      renderMdtLogs();
    }
  });

  document.getElementById('vmdtLogsNext').addEventListener('click', () => {
    const totalPages = Math.max(1, Math.ceil(mdtLogsCache.length / MDT_LOGS_PAGE_SIZE));
    if (mdtLogsPage < totalPages) {
      mdtLogsPage += 1;
      renderMdtLogs();
    }
  });

  const vmdtNdaModal = document.getElementById('vmdtNdaModal');
  document.getElementById('vmdtOpenNdaBtn').addEventListener('click', () => {
    if (!mdtNdaOpenedAtIso) mdtNdaOpenedAtIso = new Date().toISOString();
    const n = document.getElementById('vmdtName').value.trim();
    const o = document.getElementById('vmdtOrg').value.trim();
    const a = document.getElementById('vmdtAddress').value.trim();
    document.getElementById('vmdtPreviewParty').textContent = n ? (o ? `${n} (${o})` : n) : '[Counterparty Name & Organisation]';
    document.getElementById('vmdtPreviewAddress').textContent = a || '[Counterparty Address]';
    vmdtNdaModal.classList.add('open');
  });
  document.getElementById('vmdtCloseNdaBtn').addEventListener('click', () => vmdtNdaModal.classList.remove('open'));
  document.getElementById('vmdtCancelNdaBtn').addEventListener('click', () => vmdtNdaModal.classList.remove('open'));
  document.getElementById('vmdtAcceptNdaBtn').addEventListener('click', () => {
    document.getElementById('vmdtNdaCheck').checked = true;
    vmdtNdaModal.classList.remove('open');
    const sigEl = document.getElementById('vmdtSig');
    if (!sigEl.value.trim() && document.getElementById('vmdtName').value.trim()) {
      sigEl.value = document.getElementById('vmdtName').value.trim();
    }
    sigEl.focus();
  });

  function showErr(t) { msgBox.textContent = t; msgBox.className = 'vmdt-msg err'; msgBox.style.display = 'block'; }
  function showOk(t) { msgBox.textContent = t; msgBox.className = 'vmdt-msg ok'; msgBox.style.display = 'block'; }
  function isOwner(em) { return OWNER_EMAILS.map(e => e.toLowerCase()).includes((em || '').toLowerCase()); }
  function isApproved(em) { const n = (em || '').trim().toLowerCase(); return isOwner(n) || approvedSet.has(n); }

  function attachOwnerListeners() {
    if (ownerListenersReady) return;
    ownerListenersReady = true;

    onSnapshot(collection(db, 'app_access_requests'), (snap) => {
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      const pending = list.filter(r => r.status !== 'approved');
      document.getElementById('vmdtPendingCount').textContent = pending.length;
      const el = document.getElementById('vmdtPendingList');
      el.innerHTML = pending.length ? pending.map(r => `
        <div class="vmdt-row">
          <div>
            <strong>${r.name}</strong> (${r.email})<br>
            <span style="color:#5B6663;">${r.organisation} ${r.address ? '• ' + r.address : ''} ${r.note ? '• ' + r.note : ''}</span><br>
            <span style="color:#2D6A5E; font-size:7.3pt; font-weight:600;">${r.ndaSigned ? '✓ Mutual NDA Signed (/s/ ' + (r.ndaSignature || r.name) + ' • ' + (r.ndaEffectiveDate || '') + ')' : '⚠ Legacy request'}</span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${r.ndaSigned ? `<button type="button" class="vmdt-mini" data-dl-mdt-id="${r.id}">NDA</button>` : ''}
            <button type="button" class="vmdt-mini ok" data-app-id="${r.id}" data-app-email="${r.email}">Approve</button>
            <button type="button" class="vmdt-mini del" data-del-id="${r.id}">Dismiss</button>
          </div>
        </div>
      `).join('') : 'No pending requests.';

      el.querySelectorAll('[data-dl-mdt-id]').forEach(b => b.addEventListener('click', () => {
        const reqId = b.getAttribute('data-dl-mdt-id');
        const reqObj = pending.find(x => x.id === reqId);
        if (reqObj) downloadMdtNdaHtml(reqObj);
      }));

      el.querySelectorAll('[data-app-id]').forEach(b => b.addEventListener('click', async () => {
        const reqId = b.getAttribute('data-app-id');
        const em = b.getAttribute('data-app-email').toLowerCase();
        const reqObj = pending.find(x => x.id === reqId) || {};
        await setDoc(doc(db, 'app_approved_users', em), {
          email: em,
          name: reqObj.name || '',
          organisation: reqObj.organisation || '',
          address: reqObj.address || '',
          ndaSigned: Boolean(reqObj.ndaSigned),
          ndaSignature: reqObj.ndaSignature || '',
          ndaEffectiveDate: reqObj.ndaEffectiveDate || '',
          approvedAt: new Date().toISOString()
        });
        await updateDoc(doc(db, 'app_access_requests', reqId), { status: 'approved' });
      }));
      el.querySelectorAll('[data-del-id]').forEach(b => b.addEventListener('click', async () => {
        await deleteDoc(doc(db, 'app_access_requests', b.getAttribute('data-del-id')));
      }));
    });

    onSnapshot(collection(db, 'app_access_logs'), (snap) => {
      const logs = [];
      snap.forEach(d => logs.push(d.data()));
      logs.sort((a, b) => (b.openedAt || '').localeCompare(a.openedAt || ''));
      mdtLogsCache = logs;
      renderMdtLogs();
    });
  }

  async function enterSandbox(user) {
    overlay.style.display = 'none';
    sessionPill.style.display = 'flex';
    document.getElementById('vmdtUserLabel').textContent = `MDT Circle: ${user.email}`;
    if (isOwner(user.email)) {
      manageBtn.style.display = 'inline-block';
      attachOwnerListeners();
    } else {
      manageBtn.style.display = 'none';
    }
    try {
      await addDoc(collection(db, 'app_access_logs'), {
        email: user.email,
        name: user.displayName || '',
        uid: user.uid,
        openedAt: new Date().toISOString()
      });
    } catch (e) {}
  }

  async function init() {
    if (!auth.currentUser) await signInAnonymously(auth);
    onSnapshot(collection(db, 'app_approved_users'), (snap) => {
      const next = new Set(DEFAULT_APPROVED_EMAILS.map(e => e.toLowerCase()));
      snap.forEach(d => { if (d.data().email) next.add(d.data().email.toLowerCase()); });
      approvedSet = next;
      const all = Array.from(approvedSet);
      document.getElementById('vmdtApprovedCount').textContent = all.length;
      document.getElementById('vmdtApprovedList').innerHTML = all.map(em => `
        <div class="vmdt-row">
          <div><strong>${em}</strong></div>
          ${isOwner(em) ? '<span>Owner</span>' : `<button type="button" class="vmdt-mini del" data-rev="${em}">Revoke</button>`}
        </div>
      `).join('');
      document.querySelectorAll('[data-rev]').forEach(b => b.addEventListener('click', async () => {
        await deleteDoc(doc(db, 'app_approved_users', b.getAttribute('data-rev')));
      }));
      if (currentGoogleUser && isApproved(currentGoogleUser.email)) enterSandbox(currentGoogleUser);
    });
  }

  document.getElementById('vmdtGoogleBtn').addEventListener('click', async () => {
    msgBox.style.display = 'none';
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const res = await signInWithPopup(auth, provider);
      currentGoogleUser = res.user;
      if (isApproved(currentGoogleUser.email)) {
        await enterSandbox(currentGoogleUser);
      } else {
        document.getElementById('vmdtEmail').value = currentGoogleUser.email || '';
        document.getElementById('vmdtName').value = currentGoogleUser.displayName || '';
        showErr(`${currentGoogleUser.email} is not yet in the Clinical & MDT Circle. Please execute the Mutual NDA below.`);
      }
    } catch (e) {
      if (e.code !== 'auth/popup-closed-by-user') showErr(e.message);
    }
  });

  document.getElementById('vmdtShowReqBtn').addEventListener('click', () => {
    signInPanel.style.display = 'none';
    reqForm.style.display = 'block';
    msgBox.style.display = 'none';
    document.getElementById('vmdtDownloadNdaBtn').style.display = 'none';
  });

  document.getElementById('vmdtBackBtn').addEventListener('click', () => {
    reqForm.style.display = 'none';
    signInPanel.style.display = 'block';
    msgBox.style.display = 'none';
  });

  reqForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = reqForm.querySelector('button[type="submit"]');
    const name = document.getElementById('vmdtName').value.trim();
    const email = document.getElementById('vmdtEmail').value.trim().toLowerCase();
    const organisation = document.getElementById('vmdtOrg').value.trim();
    const address = document.getElementById('vmdtAddress').value.trim();
    const note = document.getElementById('vmdtNote').value.trim();
    const ndaChecked = document.getElementById('vmdtNdaCheck').checked;
    const ndaSignature = document.getElementById('vmdtSig').value.trim();

    if (!name || !email.includes('@') || !organisation || !address) {
      showErr('Please enter your full name, clinical/work email, specialty/role, and address.');
      return;
    }
    if (!ndaChecked || !ndaSignature) {
      showErr('You must tick the Mutual NDA agreement box and type your full legal name as your electronic signature.');
      return;
    }
    if (isApproved(email)) {
      showOk(`${email} is already approved! Click Continue with Google.`);
      reqForm.style.display = 'none';
      signInPanel.style.display = 'block';
      return;
    }

    const effectiveDate = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
    const signedAtIso = new Date().toISOString();

    try {
      btn.disabled = true;
      btn.textContent = 'Signing NDA & Submitting...';
      if (!auth.currentUser) {
        try {
          await signInAnonymously(auth);
        } catch (anonErr) {
          const fallbackProvider = new GoogleAuthProvider();
          fallbackProvider.setCustomParameters({ prompt: 'select_account', login_hint: email });
          await signInWithPopup(auth, fallbackProvider);
        }
      }
      const record = {
        name: name.slice(0, 120),
        email: email.slice(0, 160),
        organisation: organisation.slice(0, 160),
        address: address.slice(0, 240),
        note: note.slice(0, 300),
        ndaSigned: true,
        ndaVersion: 'Verada_Clinical_MDT_Candidate_NDA_v1_EW',
        ndaSignature: ndaSignature.slice(0, 120),
        ndaEffectiveDate: effectiveDate,
        ndaViewedAt: mdtNdaOpenedAtIso || signedAtIso,
        ndaSignedAt: signedAtIso,
        userAgent: navigator.userAgent.slice(0, 240),
        status: 'pending',
        requestedAt: signedAtIso
      };
      await addDoc(collection(db, 'app_access_requests'), record);
      lastMdtNdaRecord = record;

      let emailDispatched = false;
      try {
        const resp = await fetch('https://formsubmit.co/ajax/dilip.pc@gmail.com', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            _subject: `Signed MDT Co-Creation NDA & Access Request: ${name} (${organisation})`,
            _cc: 'dilip.verada@gmail.com',
            _captcha: 'false',
            _template: 'table',
            _autoresponse: `EXECUTED MUTUAL NON-DISCLOSURE AGREEMENT — VERADA HEALTH LTD (Co. No. 17137766)\n\nDear ${name},\n\nThank you for executing the Verada Health Ltd Clinical Co-Creation & Prospective Role Mutual Non-Disclosure Agreement (Version: Verada_Clinical_MDT_Candidate_NDA_v1_EW).\n\nEXECUTION RECEIPT:\n• Counterparty: ${name} (${organisation})\n• Address: ${address}\n• Email for Notices: ${email}\n• Effective Date: ${effectiveDate}\n• Electronic Signature: /s/ ${ndaSignature}\n• Counter-signed for Verada Health Ltd: /s/ P. Dilip Chakravarthy (Dilip Pasupuleti, Founder & CEO)\n• Executed Timestamp (UTC): ${signedAtIso}\n\nYour access request for the Verada Clinical & MDT Sandbox (https://app.verada.health) is now queued for approval. Please note Clause 5.1: all prototype co-creation uses synthetic personas only; do not enter real patient-identifiable data.\n\nCommercial in Confidence | Verada Health Ltd, 71-75 Shelton Street, Covent Garden, London WC2H 9JQ`,
            email: email,
            Counterparty_Name: name,
            Email_For_Notices: email,
            Specialty_Role_Org: organisation,
            Address: address,
            Electronic_Signature: `/s/ ${ndaSignature}`,
            Effective_Date: effectiveDate,
            Executed_Timestamp_UTC: signedAtIso,
            Workstream_Note: note || 'None provided',
            Approve_At: 'https://app.verada.health'
          })
        });
        const data = await resp.json().catch(() => ({}));
        emailDispatched = resp.ok && (data.success === 'true' || data.success === true);
      } catch (mailErr) {}

      reqForm.reset();
      reqForm.style.display = 'none';
      signInPanel.style.display = 'block';
      document.getElementById('vmdtDownloadNdaBtn').style.display = 'block';
      showOk(
        emailDispatched
          ? `Mutual NDA executed (/s/ ${ndaSignature}). A receipt has been emailed to ${email} and you can download your counter-signed NDA & Certificate below.`
          : `Mutual NDA executed (/s/ ${ndaSignature}) and queued for approval. Download your counter-signed NDA & Certificate below for your records.`
      );
    } catch (err) {
      if (err.code === 'permission-denied') {
        showErr(`Request could not be saved (permission-denied). Either an NDA request for ${email} is already awaiting approval, or your Firestore Rules need to be published.`);
      } else {
        showErr(`Unable to submit request (${err.code || err.message}).`);
      }
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign Mutual NDA & Request MDT Access';
    }
  });

  function downloadMdtNdaHtml(r) {
    if (!r) return;
    const docRefId = 'VRD-MDT-' + (r.ndaSignedAt || '').replace(/[^0-9A-Z]/gi, '').slice(0, 12).toUpperCase();
    const viewedUtc = r.ndaViewedAt || r.ndaSignedAt;
    const bodyHtml = document.querySelector('#vmdtNdaModal .vmdt-nda-body').innerHTML;
    const ceoSignatureSvg = `
      <svg width="210" height="52" viewBox="0 0 260 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Signature of P. Dilip Chakravarthy">
        <path d="M16 46 C18 16, 36 10, 38 26 C40 38, 22 42, 18 35 M46 18 L42 44 M54 32 C62 24, 72 36, 64 42 C58 45, 54 38, 66 34 C76 31, 84 22, 86 16 L80 43 C88 36, 98 33, 104 39 C112 44, 122 31, 132 37 C140 42, 152 29, 162 36 C172 42, 188 30, 204 35 C216 39, 232 33, 244 30" stroke="#111827" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M148 48 C176 45, 212 44, 246 46" stroke="#111827" stroke-width="1.3" stroke-linecap="round"/>
        <circle cx="206" cy="52" r="1.4" fill="#111827"/>
        <circle cx="222" cy="51" r="1.4" fill="#111827"/>
      </svg>
    `;
    const guillocheHeaderSvg = `
      <svg width="100%" height="36" viewBox="0 0 800 36" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="guillocheMdt" width="80" height="36" patternUnits="userSpaceOnUse">
            <path d="M0 18 Q 20 2, 40 18 T 80 18" fill="none" stroke="#8FB3AE" stroke-width="0.9"/>
            <path d="M0 18 Q 20 34, 40 18 T 80 18" fill="none" stroke="#8FB3AE" stroke-width="0.9"/>
            <path d="M0 10 Q 20 26, 40 10 T 80 10" fill="none" stroke="#B7D0CC" stroke-width="0.7"/>
            <path d="M0 26 Q 20 10, 40 26 T 80 26" fill="none" stroke="#B7D0CC" stroke-width="0.7"/>
          </pattern>
        </defs>
        <rect width="800" height="36" fill="url(#guillocheMdt)"/>
      </svg>
    `;
    const qrBadgeSvg = `
      <svg width="64" height="64" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
        <rect width="64" height="64" fill="#ffffff" stroke="#111" stroke-width="1.5"/>
        <rect x="6" y="6" width="16" height="16" fill="none" stroke="#111" stroke-width="3"/>
        <rect x="11" y="11" width="6" height="6" fill="#111"/>
        <rect x="42" y="6" width="16" height="16" fill="none" stroke="#111" stroke-width="3"/>
        <rect x="47" y="11" width="6" height="6" fill="#111"/>
        <rect x="6" y="42" width="16" height="16" fill="none" stroke="#111" stroke-width="3"/>
        <rect x="11" y="47" width="6" height="6" fill="#111"/>
        <path d="M28 8h4v8h-4zM28 22h8v4h-8zM8 28h12v4H8zM26 32h12v4H26zM44 28h12v4H44zM28 42h4v14h-4zM38 40h8v6h-8zM50 42h8v14h-8zM38 52h8v6h-8z" fill="#111"/>
      </svg>
    `;
    const docLines = [
      '<!DOCTYPE html>',
      '<html lang="en-GB">',
      '<head><meta charset="UTF-8"><title>Executed MDT Mutual NDA - ' + r.name + '</title>',
      '<style>',
      'body{font-family:Georgia,serif;max-width:800px;margin:28px auto;padding:0 22px;line-height:1.55;color:#111;background:#fff;}',
      'h2{color:#214F46;margin-bottom:4px;} h4{margin-top:16px;color:#214F46;}',
      'table.sig-table{width:100%;border-collapse:collapse;margin-top:24px;}',
      'table.sig-table td{border:1px solid #333;padding:12px;vertical-align:top;width:50%;}',
      '.sig-script{font-family:"Brush Script MT","Segoe Script",Georgia,serif;font-style:italic;font-size:24px;color:#111827;padding:8px 0;}',
      '.cert-page{page-break-before:always;margin-top:44px;border:1px solid #CBD5D2;background:#FAFBFB;font-family:"Courier New",Courier,monospace;color:#1F2937;position:relative;overflow:hidden;}',
      '.cert-inner{padding:24px 28px 20px 28px;}',
      '.cert-heading{font-family:Arial,Helvetica,sans-serif;text-align:center;font-size:21px;font-weight:800;letter-spacing:0.06em;color:#111827;margin:6px 0 22px 0;}',
      '.cert-heading span{font-family:Georgia,serif;font-style:italic;font-weight:400;text-transform:lowercase;}',
      '.cert-meta{display:flex;justify-content:space-between;font-size:10.5px;margin-bottom:18px;border-bottom:2px solid #111827;padding-bottom:10px;}',
      '.cert-grid{display:grid;grid-template-columns:1.1fr 1fr 1.1fr;gap:14px;padding:14px 0;border-bottom:1.5px solid #111827;font-size:10.5px;}',
      '.cert-col-head{font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:800;letter-spacing:0.05em;color:#111827;margin-bottom:8px;}',
      '.cert-lbl{font-size:8.5px;color:#6B7280;text-transform:uppercase;margin-top:6px;}',
      '.cert-val{font-weight:700;color:#111827;word-break:break-word;}',
      '.sig-box{border:1.5px solid #111827;background:#ffffff;padding:8px 12px;min-height:54px;display:flex;align-items:center;justify-content:center;margin-bottom:6px;}',
      '.cert-foot{display:flex;justify-content:space-between;align-items:flex-end;margin-top:26px;padding-top:12px;font-family:Arial,sans-serif;font-size:10px;color:#4B5563;}',
      '@media print{body{margin:0;padding:12mm;}}',
      '</style>',
      '</head><body>',
      '<h2>EXECUTED CLINICAL CO-CREATION &amp; CANDIDATE MUTUAL NDA</h2>',
      '<p><strong>Document Reference:</strong> ' + docRefId + ' &bull; <strong>Effective Date:</strong> ' + r.ndaEffectiveDate + '<br>',
      '<strong>Counterparty:</strong> ' + r.name + ' (' + r.organisation + ') &bull; <strong>Address:</strong> ' + r.address + '</p><hr>',
      bodyHtml,
      '<table class="sig-table"><tr>',
      '<td><strong>For and on behalf of VERADA HEALTH LTD</strong><br>' + ceoSignatureSvg + '<br><strong>Name:</strong> Dilip Pasupuleti<br><strong>Title:</strong> Founder and Chief Executive Officer<br><strong>Company No.:</strong> 17137766<br><strong>Date:</strong> ' + r.ndaEffectiveDate + '<br><strong>Email for notices:</strong> dilip@verada.health</td>',
      '<td><strong>For and on behalf of COUNTERPARTY</strong><br><div class="sig-script">' + r.ndaSignature + '</div><br><strong>Name:</strong> ' + r.name + '<br><strong>Role / Organisation:</strong> ' + r.organisation + '<br><strong>Date:</strong> ' + r.ndaEffectiveDate + '<br><strong>Email for notices:</strong> ' + r.email + '</td>',
      '</tr></table>',
      '<div class="cert-page">',
      guillocheHeaderSvg,
      '<div class="cert-inner">',
      '<div class="cert-heading">CERTIFICATE <span>of</span> SIGNATURE</div>',
      '<div class="cert-meta">',
      '<div><div class="cert-lbl">REF. NUMBER</div><div class="cert-val">' + docRefId + '</div></div>',
      '<div style="text-align:right;"><div class="cert-lbl">DOCUMENT COMPLETED BY ALL PARTIES ON</div><div class="cert-val">' + r.ndaSignedAt + '</div></div>',
      '</div>',
      '<div class="cert-grid">',
      '<div><div class="cert-col-head">SIGNER</div><div class="cert-lbl">EMAIL</div><div class="cert-val">DILIP@VERADA.HEALTH</div><div class="cert-lbl">ENTITY</div><div class="cert-val">VERADA HEALTH LTD (17137766)</div></div>',
      '<div><div class="cert-col-head">TIMESTAMP</div><div class="cert-lbl">PRE-AUTHORISED</div><div class="cert-val">' + viewedUtc + '</div><div class="cert-lbl">SIGNED</div><div class="cert-val">' + r.ndaSignedAt + '</div></div>',
      '<div><div class="cert-col-head">SIGNATURE</div><div class="sig-box">' + ceoSignatureSvg + '</div><div class="cert-lbl">REGISTERED OFFICE</div><div class="cert-val">LONDON, UNITED KINGDOM</div></div>',
      '</div>',
      '<div class="cert-grid">',
      '<div><div class="cert-lbl">EMAIL</div><div class="cert-val">' + r.email.toUpperCase() + '</div><div class="cert-lbl">COUNTERPARTY</div><div class="cert-val">' + r.name.toUpperCase() + '</div></div>',
      '<div><div class="cert-lbl">VIEWED</div><div class="cert-val">' + viewedUtc + '</div><div class="cert-lbl">SIGNED</div><div class="cert-val">' + r.ndaSignedAt + '</div></div>',
      '<div><div class="sig-box"><span class="sig-script" style="font-size:22px;padding:0;">' + r.ndaSignature + '</span></div><div class="cert-lbl">DEVICE / CLIENT ENVIRONMENT</div><div class="cert-val" style="font-size:8.5px;">' + (r.userAgent || 'VERIFIED WEB CLIENT').slice(0, 68) + '</div></div>',
      '</div>',
      '<div class="cert-grid" style="border-bottom:none;">',
      '<div><div class="cert-col-head">RECIPIENT VERIFICATION</div></div>',
      '<div><div class="cert-lbl">ELECTRONIC EXECUTION VERIFIED (CLAUSE 12.8)</div><div class="cert-val">' + r.ndaSignedAt + '</div></div>',
      '<div><div class="cert-lbl">AGREEMENT VERSION</div><div class="cert-val">' + r.ndaVersion + '</div></div>',
      '</div>',
      '<div class="cert-foot">',
      '<div><strong>Executed via Verada Clinical Portal</strong> &bull; Governed by the Law of England &amp; Wales</div>',
      '<div>PAGE 1 OF 1</div>',
      '<div>' + qrBadgeSvg + '</div>',
      '</div></div></div></body></html>'
    ];
    const blob = new Blob([docLines.join('\n')], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Verada_MDT_Mutual_NDA_${r.name.replace(/[^a-z0-9]/gi, '_')}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  document.getElementById('vmdtDownloadNdaBtn').addEventListener('click', () => downloadMdtNdaHtml(lastMdtNdaRecord));

  manageBtn.addEventListener('click', () => adminModal.classList.add('open'));
  document.getElementById('vmdtCloseAdmin').addEventListener('click', () => adminModal.classList.remove('open'));
  document.getElementById('vmdtAddBtn').addEventListener('click', async () => {
    const em = document.getElementById('vmdtAddEmail').value.trim().toLowerCase();
    if (!em.includes('@')) return;
    await setDoc(doc(db, 'app_approved_users', em), { email: em, approvedAt: new Date().toISOString() });
    document.getElementById('vmdtAddEmail').value = '';
  });
  document.getElementById('vmdtLockBtn').addEventListener('click', async () => {
    currentGoogleUser = null;
    await signOut(auth);
    await signInAnonymously(auth);
    sessionPill.style.display = 'none';
    adminModal.classList.remove('open');
    overlay.style.display = 'flex';
  });

  // Mount immediately and re-attach automatically if vtx.html's bundler replaces document.documentElement
  initGateDom();
  const rootObserver = new MutationObserver(() => {
    if (!document.getElementById('vmdtGateOverlay')) {
      initGateDom();
    }
  });
  rootObserver.observe(document, { childList: true, subtree: true });
  const guardTimer = setInterval(() => {
    if (!document.getElementById('vmdtGateOverlay')) initGateDom();
  }, 300);
  setTimeout(() => clearInterval(guardTimer), 15000);

  init();
})();
