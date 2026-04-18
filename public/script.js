/* ══════════════════════════════════════════════════════
   Archport v2 — Shared JS (script.js)
   ══════════════════════════════════════════════════════ */

// ── Auth helpers ────────────────────────────────────────
function getToken()   { return localStorage.getItem("ap_token"); }
function getUser()    { try { return JSON.parse(localStorage.getItem("ap_user")); } catch { return null; } }
function saveAuth(token, user) {
  localStorage.setItem("ap_token", token);
  localStorage.setItem("ap_user", JSON.stringify(user));
}
function clearAuth() {
  localStorage.removeItem("ap_token");
  localStorage.removeItem("ap_user");
}
function requireAuth() {
  if (!getToken()) { window.location.href = "login.html"; return false; }
  return true;
}
function logout() { clearAuth(); window.location.href = "index.html"; }

// Auth headers for fetch
function authHeaders(extra = {}) {
  return { "Content-Type": "application/json", Authorization: "Bearer " + getToken(), ...extra };
}
function authHeadersMulti() {
  return { Authorization: "Bearer " + getToken() };
}

// ── API wrapper ─────────────────────────────────────────
async function api(method, url, body, multipart = false) {
  const opts = { method };
  if (multipart) {
    opts.headers = authHeadersMulti();
    opts.body = body; // FormData
  } else {
    opts.headers = authHeaders();
    if (body) opts.body = JSON.stringify(body);
  }
  const res  = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

// ── Toast ───────────────────────────────────────────────
function showToast(msg, type = "default", duration = 2800) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = msg;
  t.className = type !== "default" ? type : "";
  t.classList.add("show");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.classList.remove("show"); }, duration);
}

// ── Helpers ─────────────────────────────────────────────
function escapeHtml(s) {
  if (typeof s !== "string") return "";
  return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;");
}
function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" });
}
function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso)) / 1000;
  if (diff < 60)   return "just now";
  if (diff < 3600) return Math.floor(diff/60) + "m ago";
  if (diff < 86400)return Math.floor(diff/3600) + "h ago";
  return Math.floor(diff/86400) + "d ago";
}
function fileIcon(mime) {
  if (!mime) return "📁";
  if (mime.startsWith("image/")) return "🖼️";
  if (mime === "application/pdf") return "📄";
  if (mime.includes("dwg") || mime.includes("dxf")) return "📐";
  if (mime.includes("zip") || mime.includes("rar")) return "🗜️";
  if (mime.includes("word") || mime.includes("doc")) return "📝";
  return "📁";
}
function fileLabel(mime, name) {
  if (!mime) return (name||"").split(".").pop().toUpperCase() || "FILE";
  if (mime.startsWith("image/")) return mime.split("/")[1].toUpperCase();
  if (mime === "application/pdf") return "PDF";
  return (name||"").split(".").pop().toUpperCase() || "FILE";
}
function avatarUrl(av) {
  return av ? `/uploads/${av}` : null;
}
function avatarHtml(av, name, size = 32) {
  const url = avatarUrl(av);
  if (url) return `<img src="${url}" class="av-placeholder" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;" alt="${escapeHtml(name)}"/>`;
  const initial = (name||"?")[0].toUpperCase();
  return `<div class="av-placeholder" style="width:${size}px;height:${size}px;">${initial}</div>`;
}
function starsHtml(avg, max = 5) {
  let h = '<span class="stars-display">';
  for (let i = 1; i <= max; i++) {
    h += `<span class="${i <= Math.round(avg) ? "" : "empty"}">★</span>`;
  }
  return h + `</span> <span style="font-size:.75rem;color:var(--text-low)">${avg || "—"}</span>`;
}

// ── Card thumb HTML ─────────────────────────────────────
function cardThumbHtml(p) {
  const url = `/uploads/${p.filename}`;
  const label = fileLabel(p.mimetype, p.originalName);
  if (p.mimetype && p.mimetype.startsWith("image/"))
    return `<img src="${url}" alt="${escapeHtml(p.title)}" loading="lazy"/>
            <span class="file-type-badge">${label}</span>`;
  if (p.mimetype === "application/pdf")
    return `<iframe src="${url}" title="${escapeHtml(p.title)}" loading="lazy"></iframe>
            <span class="file-type-badge">PDF</span>`;
  return `<div class="file-icon">${fileIcon(p.mimetype)}</div>
          <span class="file-type-badge">${label}</span>`;
}

// ── Project Card ────────────────────────────────────────
function projectCard(p, opts = {}) {
  const user = getUser();
  const isOwner = user && p.author && (p.author.toString() === user._id || p.authorName === user.name);
  const tagsHtml = (p.tags||[]).slice(0,3).map(t=>`<span class="tag">${escapeHtml(t)}</span>`).join("");
  const likeActive = p.userLiked ? "style='color:var(--red)'" : "";
  const bookmarkId = `bm-${p._id}`;

  return `
  <div class="project-card" id="card-${p._id}">
    <div class="card-thumb" onclick="openProjectModal('${p._id}')" style="cursor:pointer">
      ${cardThumbHtml(p)}
    </div>
    <div class="card-body">
      <h3 onclick="openProjectModal('${p._id}')" style="cursor:pointer">${escapeHtml(p.title)}</h3>
      <div class="card-author" onclick="visitProfile('${p.author}')">${escapeHtml(p.authorName)}</div>
      ${p.description ? `<div class="card-desc">${escapeHtml(p.description)}</div>` : ""}
      ${tagsHtml ? `<div class="card-tags">${tagsHtml}</div>` : ""}
      <div class="card-meta">
        <span class="card-meta-item">
          <svg viewBox="0 0 24 24" fill="none"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
          ${p.likeCount||0}
        </span>
        <span class="card-meta-item">
          <svg viewBox="0 0 24 24" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke-width="1.5"/><circle cx="12" cy="12" r="3" stroke-width="1.5"/></svg>
          ${p.views||0}
        </span>
        ${p.avgRating && p.avgRating !== "0" ? `<span class="card-meta-item">★ ${p.avgRating}</span>` : ""}
        <span class="card-meta-item" style="margin-left:auto">${formatDate(p.createdAt)}</span>
      </div>
    </div>
    <div class="card-footer">
      <button class="btn btn-ghost btn-sm" ${likeActive} onclick="toggleLike('${p._id}',this)" title="Like">
        ♥ <span class="like-count">${p.likeCount||0}</span>
      </button>
      <button class="btn btn-outline btn-sm" onclick="openProjectModal('${p._id}')">Preview</button>
      <button class="btn btn-ghost btn-sm" id="${bookmarkId}" onclick="toggleBookmark('${p._id}','${bookmarkId}')" title="Bookmark">🔖</button>
      ${isOwner ? `<button class="btn btn-danger btn-sm" onclick="deleteProject('${p._id}')">×</button>` : ""}
    </div>
  </div>`;
}

// ── Toggle Like ─────────────────────────────────────────
async function toggleLike(id, btn) {
  if (!getToken()) { showToast("Login to like projects", "error"); return; }
  try {
    const data = await api("POST", `/projects/${id}/like`);
    const countEl = btn.querySelector(".like-count");
    if (countEl) countEl.textContent = data.likeCount;
    btn.style.color = data.liked ? "var(--red)" : "";
  } catch(e) { showToast(e.message, "error"); }
}

// ── Toggle Bookmark ─────────────────────────────────────
async function toggleBookmark(id, btnId) {
  if (!getToken()) { showToast("Login to bookmark", "error"); return; }
  try {
    const data = await api("POST", `/projects/${id}/bookmark`);
    showToast(data.bookmarked ? "Bookmarked!" : "Removed bookmark", "success");
  } catch(e) { showToast(e.message, "error"); }
}

// ── Delete Project ──────────────────────────────────────
async function deleteProject(id) {
  if (!confirm("Delete this project?")) return;
  try {
    await api("DELETE", `/projects/${id}`);
    const card = document.getElementById("card-" + id);
    if (card) card.remove();
    showToast("Deleted.", "success");
    if (typeof loadPortfolio === "function") loadPortfolio();
  } catch(e) { showToast(e.message, "error"); }
}

// ── Visit Profile ───────────────────────────────────────
function visitProfile(userId) {
  if (userId) window.location.href = `profile.html?id=${userId}`;
}

// ── Copy Link ───────────────────────────────────────────
function copyLink(id) {
  const url = `${location.origin}/project.html?id=${id}`;
  navigator.clipboard.writeText(url).then(() => showToast("Link copied!", "success"));
}

// ── Share on WhatsApp ───────────────────────────────────
function shareWA(title, id) {
  const url = `${location.origin}/project.html?id=${id}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(title + " — " + url)}`, "_blank");
}

// ── Project Preview Modal ───────────────────────────────
let _currentProjectId = null;

async function openProjectModal(id) {
  _currentProjectId = id;
  const overlay = document.getElementById("previewModal");
  if (!overlay) return;
  document.getElementById("modalBody").innerHTML = '<div class="spinner"></div>';
  document.getElementById("modalTitle").textContent = "Loading…";
  overlay.classList.add("open");
  document.body.style.overflow = "hidden";
  try {
    const p = await api("GET", `/projects/${id}`);
    renderProjectModal(p);
  } catch(e) {
    document.getElementById("modalBody").innerHTML = `<div class="empty-state"><p>${e.message}</p></div>`;
  }
}

function renderProjectModal(p) {
  document.getElementById("modalTitle").textContent = p.title;
  const url = `/uploads/${p.filename}`;
  let previewHtml = "";
  if (p.mimetype && p.mimetype.startsWith("image/"))
    previewHtml = `<img src="${url}" alt="${escapeHtml(p.title)}"/>`;
  else if (p.mimetype === "application/pdf")
    previewHtml = `<iframe src="${url}#toolbar=0"></iframe>`;
  else previewHtml = `
    <div class="empty-state">
      <span class="icon">${fileIcon(p.mimetype)}</span>
      <p>No preview available for <strong>${escapeHtml(p.originalName)}</strong></p>
      <a href="${url}" download="${escapeHtml(p.originalName)}" class="btn btn-primary" style="margin-top:1rem">Download</a>
    </div>`;

  const user = getUser();
  const tagsHtml = (p.tags||[]).map(t=>`<span class="tag">${escapeHtml(t)}</span>`).join("");
  const commentsHtml = (p.comments||[]).map(c=>`
    <div class="comment-item">
      ${avatarHtml(c.userAvatar, c.userName)}
      <div class="comment-content">
        <div class="c-author">${escapeHtml(c.userName)}</div>
        <div class="c-text">${escapeHtml(c.text)}</div>
        <div class="c-date">${timeAgo(c.createdAt)}</div>
      </div>
    </div>`).join("") || `<p style="color:var(--text-low);font-size:.85rem">No comments yet.</p>`;

  document.getElementById("modalBody").innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 300px;gap:1.5rem">
      <div>
        <div style="background:var(--bg-2);border:1px solid var(--border);border-radius:var(--r);overflow:hidden;aspect-ratio:4/3;display:flex;align-items:center;justify-content:center;margin-bottom:1rem">
          ${previewHtml}
        </div>
        ${p.description ? `<p style="font-size:.9rem;margin-bottom:.8rem">${escapeHtml(p.description)}</p>` : ""}
        ${tagsHtml ? `<div class="card-tags" style="margin-bottom:1rem">${tagsHtml}</div>` : ""}
        ${p.workNotes ? `<div style="background:var(--bg-2);border:1px solid var(--border);border-radius:var(--r);padding:1rem;margin-bottom:1rem">
          <div style="font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--text-low);margin-bottom:.5rem">Work Notes</div>
          <p style="font-size:.88rem;white-space:pre-wrap">${escapeHtml(p.workNotes)}</p>
        </div>` : ""}
        <div class="comments-section">
          <div class="section-header"><h2 style="font-size:1rem">Comments</h2></div>
          ${user ? `<div class="comment-form" style="margin-bottom:1rem">
            <input type="text" id="commentInput" placeholder="Add a comment…" style="flex:1;background:var(--bg-2);border:1px solid var(--border);border-radius:var(--r);padding:.6rem .9rem;color:var(--text-hi);font-family:Satoshi,sans-serif;font-size:.88rem;outline:none"/>
            <button class="btn btn-primary btn-sm" onclick="submitComment('${p._id}')">Post</button>
          </div>` : `<p style="font-size:.82rem;color:var(--text-low);margin-bottom:1rem"><a href="login.html">Login</a> to comment.</p>`}
          <div class="comment-list" id="commentList">${commentsHtml}</div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:1rem">
        <div style="background:var(--bg-2);border:1px solid var(--border);border-radius:var(--r);padding:1rem">
          <div style="font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--text-low);margin-bottom:.5rem">Author</div>
          <div style="display:flex;align-items:center;gap:.6rem;cursor:pointer" onclick="visitProfile('${p.author}')">
            ${avatarHtml(null, p.authorName, 36)}
            <span style="color:var(--accent);font-weight:500;font-size:.9rem">${escapeHtml(p.authorName)}</span>
          </div>
        </div>
        <div style="background:var(--bg-2);border:1px solid var(--border);border-radius:var(--r);padding:1rem">
          <div style="font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--text-low);margin-bottom:.8rem">Stats</div>
          <div style="display:flex;flex-direction:column;gap:.5rem;font-size:.85rem">
            <div>♥ <strong>${p.likeCount||0}</strong> likes</div>
            <div>👁 <strong>${p.views||0}</strong> views</div>
            <div>★ <strong>${p.avgRating||"—"}</strong> avg rating</div>
            <div>💬 <strong>${(p.comments||[]).length}</strong> comments</div>
          </div>
        </div>
        ${user ? `<div style="background:var(--bg-2);border:1px solid var(--border);border-radius:var(--r);padding:1rem">
          <div style="font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--text-low);margin-bottom:.8rem">Rate this project</div>
          <div class="star-rater" id="starRater">
            ${[1,2,3,4,5].map(n=>`<span class="star ${(p.userRating||0)>=n?"active":""}" onclick="rateProject('${p._id}',${n})"  data-val="${n}">★</span>`).join("")}
          </div>
        </div>` : ""}
        <div style="display:flex;flex-direction:column;gap:.5rem">
          <button class="btn btn-outline btn-sm" onclick="toggleLikeModal('${p._id}')">
            ♥ ${p.userLiked?"Unlike":"Like"}
          </button>
          <a class="btn btn-primary btn-sm" href="/uploads/${p.filename}" download="${escapeHtml(p.originalName)}">
            ↓ Download
          </a>
          <button class="btn btn-outline btn-sm" onclick="copyLink('${p._id}')">🔗 Copy Link</button>
          <button class="btn btn-outline btn-sm" onclick="shareWA('${escapeHtml(p.title)}','${p._id}')">📲 WhatsApp</button>
        </div>
      </div>
    </div>`;
}

async function toggleLikeModal(id) {
  if (!getToken()) { showToast("Login to like", "error"); return; }
  try {
    const data = await api("POST", `/projects/${id}/like`);
    showToast(data.liked ? "Liked!" : "Unliked", "success");
  } catch(e) { showToast(e.message,"error"); }
}

async function submitComment(projectId) {
  const input = document.getElementById("commentInput");
  const text  = input ? input.value.trim() : "";
  if (!text) { showToast("Type a comment first", "error"); return; }
  try {
    const c = await api("POST", `/projects/${projectId}/comment`, { text });
    const list = document.getElementById("commentList");
    if (list) {
      const el = document.createElement("div");
      el.className = "comment-item";
      el.innerHTML = `
        ${avatarHtml(c.userAvatar, c.userName)}
        <div class="comment-content">
          <div class="c-author">${escapeHtml(c.userName)}</div>
          <div class="c-text">${escapeHtml(c.text)}</div>
          <div class="c-date">just now</div>
        </div>`;
      // Remove "no comments" placeholder if present
      const placeholder = list.querySelector("p");
      if (placeholder) placeholder.remove();
      list.prepend(el);
    }
    if (input) input.value = "";
    showToast("Comment posted!", "success");
  } catch(e) { showToast(e.message,"error"); }
}

async function rateProject(id, value) {
  try {
    const data = await api("POST", `/projects/${id}/rate`, { value });
    // Update star UI
    document.querySelectorAll("#starRater .star").forEach(s => {
      s.classList.toggle("active", parseInt(s.dataset.val) <= value);
    });
    showToast(`Rated ${value} ★`, "success");
  } catch(e) { showToast(e.message,"error"); }
}

// ── Modal close ─────────────────────────────────────────
function closeModal() {
  const overlay = document.getElementById("previewModal");
  if (overlay) overlay.classList.remove("open");
  const body = document.getElementById("modalBody");
  if (body) body.innerHTML = "";
  document.body.style.overflow = "";
  _currentProjectId = null;
}

document.addEventListener("DOMContentLoaded", () => {
  const overlay = document.getElementById("previewModal");
  if (overlay) overlay.addEventListener("click", e => { if(e.target===overlay) closeModal(); });
});
document.addEventListener("keydown", e => { if(e.key==="Escape") closeModal(); });

// ── Empty state ─────────────────────────────────────────
function emptyState(msg) {
  return `<div class="empty-state"><span class="icon">🏛️</span><p>${msg}</p></div>`;
}

// ── Navbar user pill ────────────────────────────────────
function renderNavUser() {
  const user = getUser();
  const el = document.getElementById("navUserSlot");
  if (!el) return;
  if (user) {
    el.innerHTML = `
      <div class="nav-user" onclick="window.location.href='profile.html?id=${user._id}'">
        ${avatarHtml(user.avatar, user.name, 28)}
        <span>${escapeHtml(user.name.split(" ")[0])}</span>
      </div>
      <button class="btn btn-ghost btn-sm" onclick="logout()">Logout</button>`;
  } else {
    el.innerHTML = `<a href="login.html" class="btn btn-primary btn-sm">Login</a>`;
  }
}
document.addEventListener("DOMContentLoaded", renderNavUser);
