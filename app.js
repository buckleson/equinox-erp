// Sterlitee ERP — static desk UI
const D = window.STERLITEE;
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const inr = (n) => "₹ " + Math.round(n).toLocaleString("en-IN");
const cr = (n) => n >= 1e7 ? `₹ ${(n / 1e7).toFixed(2)} Cr` : `₹ ${(n / 1e5).toFixed(2)} L`;
const fdate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);

const tone = {
  green: ["Sold","Completed","Cleared","Converted","Active","Ready to Move","Registered","Agreement Signed","Hot","Phase 1 Delivered","Interested"],
  orange: ["Booked","Blocked","Working","Negotiation","Site Visit Scheduled","Pending Clearance","To Receive and Bill","To Bill","Under Construction","Loan Disbursing","Booking Confirmed","On Leave","Thinking","Revisit","Scheduled"],
  red: ["Lost","Overdue","Not Interested"],
  blue: ["Available","New","Contacted","Site Visit Done","Pre-Launch","Open"],
};
const badge = (v) => { const t = Object.keys(tone).find((k) => tone[k].includes(v)) || "gray"; return `<span class="badge b-${t}">${esc(v)}</span>`; };
const bar = (p) => `<span class="progress"><span style="width:${p}%"></span></span>${p}%`;

// Doctype registry (mirrors ERPNext list views)
const DT = {
  project: { title: "Projects", label: "Project", rows: D.projects, ico: "🏗️", cols: [["name","Project"],["locality","Location"],["type","Type"],["units","Total Units","num"],["rate","Base Rate / sq.ft","inr"],["progress","Progress","bar"],["status","Status","badge"]], filter: ["status","type"] },
  unit: { title: "Unit Inventory", label: "Unit", rows: D.units, ico: "🏢", cols: [["unit_no","Unit"],["project","Project"],["configuration","Configuration"],["super_area","Super Area (sq.ft)","num"],["facing","Facing"],["rate","Rate / sq.ft","inr"],["value","Unit Value","cr"],["status","Status","badge"]], filter: ["project","status","configuration"] },
  lead: { title: "Enquiries", label: "Enquiry", rows: D.leads, ico: "🎯", cols: [["lead_name","Enquirer"],["mobile","Mobile"],["project","Interested In"],["budget","Budget"],["source","Source"],["sales_person","Owner"],["status","Status","badge"],["created","Created","date"]], filter: ["status","source","project","sales_person"] },
  visit: { title: "Site Visits", label: "Site Visit", rows: D.visits, ico: "🚗", cols: [["lead","Prospect"],["project","Project"],["date","Date","date"],["slot","Slot"],["pickup","Pickup"],["executive","Executive"],["outcome","Outcome","badge"]], filter: ["project","outcome","executive"] },
  booking: { title: "Bookings", label: "Booking", rows: D.bookings, ico: "📝", cols: [["customer","Customer"],["project","Project"],["unit","Unit"],["agreement_value","Agreement Value","cr"],["received","Received","inr"],["outstanding","Outstanding","inr"],["loan","Home Loan"],["status","Status","badge"]], filter: ["project","status","loan","channel_partner"] },
  customer: { title: "Customers", label: "Customer", rows: D.customers, ico: "👤", cols: [["customer_name","Customer Name"],["type","Type"],["mobile","Mobile"],["email","Email"],["pan","PAN"],["occupation","Occupation"]], filter: ["type","occupation"] },
  payment: { title: "Receipts", label: "Receipt", rows: D.payments, ico: "💳", cols: [["customer","Customer"],["booking","Booking"],["milestone","Milestone"],["amount","Amount","inr"],["mode","Mode"],["reference","Reference"],["date","Posting Date","date"],["status","Status","badge"]], filter: ["mode","milestone","status"] },
  partner: { title: "Channel Partners", label: "Channel Partner", rows: D.partners, ico: "🤝", cols: [["partner","Partner"],["contact","Contact"],["mobile","Mobile"],["rera","RERA Agent No."],["commission","Commission"],["bookings","Bookings","num"]], filter: [] },
  task: { title: "Construction Activities", label: "Construction Activity", rows: D.tasks, ico: "🧱", cols: [["subject","Subject"],["project","Project"],["contractor","Contractor"],["assigned","Assigned To"],["progress","Progress","bar"],["due","Due","date"],["status","Status","badge"]], filter: ["project","status","contractor"] },
  po: { title: "Purchase Orders", label: "Purchase Order", rows: D.pos, ico: "📦", cols: [["supplier","Vendor"],["project","Project"],["item","Item"],["qty","Qty"],["net","Net Total","inr"],["gst","GST","inr"],["date","Date","date"],["status","Status","badge"]], filter: ["supplier","project","status"] },
  supplier: { title: "Vendors", label: "Vendor", rows: D.vendors, ico: "🏭", cols: [["supplier","Vendor"],["category","Category"],["gstin","GSTIN"],["contact","Contact"],["mobile","Mobile"],["city","City"]], filter: ["category","city"] },
  employee: { title: "Employees", label: "Employee", rows: D.employees, ico: "🧑‍💼", cols: [["employee_name","Name"],["department","Department"],["designation","Designation"],["branch","Branch"],["mobile","Mobile"],["joining","Date of Joining","date"],["status","Status","badge"]], filter: ["department","branch","status"] },
};

const NAV = [
  ["Workspaces", [["home","Home","🏠"],["selling","Sales & Bookings","📈"],["projects-ws","Projects & Construction","🏗️"],["accounts","Finance & Accounts","₹"],["buying","Procurement","🛒"],["hr","People & HR","👥"]]],
  ["Masters", [["list/project","Projects","🏙️"],["list/unit","Unit Inventory","🏢"],["list/customer","Customers","👤"],["list/partner","Channel Partners","🤝"],["list/supplier","Vendors","🏭"]]],
];

// ---------- Demo users & roles (UI-level only; this is a static demo, not real security) ----------
const ALL_WS = ["home", "selling", "projects-ws", "accounts", "buying", "hr"];
const USERS = [
  { user: "admin", pass: "admin@123", name: "Sterlitee Admin", role: "Administrator", ws: ALL_WS, dt: Object.keys(DT), landing: "home" },
  { user: "sales", pass: "sales@123", name: "Ramesh Gowda", role: "Sales Executive", ws: ["selling", "projects-ws"], dt: ["lead", "visit", "booking", "customer", "partner", "unit", "project"], landing: "selling" },
  { user: "finance", pass: "finance@123", name: "Kavya Iyer", role: "Finance Manager", ws: ["home", "accounts"], dt: ["payment", "booking", "customer", "po", "supplier", "project", "unit"], landing: "accounts" },
  { user: "engineer", pass: "site@123", name: "Er. Venkatesh M", role: "Site Engineer", ws: ["projects-ws", "buying"], dt: ["project", "task", "unit", "po", "supplier"], landing: "projects-ws" },
  { user: "procurement", pass: "purchase@123", name: "Shilpa Kulkarni", role: "Procurement Officer", ws: ["buying", "projects-ws"], dt: ["po", "supplier", "task", "project"], landing: "buying" },
  { user: "hr", pass: "hr@123", name: "Deepa Nair", role: "HR Manager", ws: ["hr"], dt: ["employee"], landing: "hr" },
];
const ROLE_INFO = {
  admin: { icon: "🛡️", desc: "Full access to every module, setting and record across the Bengaluru portfolio.", perm: Object.fromEntries(Object.keys(DT).map((d) => [d, "RWD"])) },
  sales: { icon: "📈", desc: "Manages enquiries, site visits and bookings; views unit availability and projects.", perm: { lead: "RW", visit: "RW", booking: "RW", customer: "RW", partner: "R", unit: "R", project: "R" } },
  finance: { icon: "₹", desc: "Tracks collections, milestone receipts, receivables and vendor payables.", perm: { payment: "RWD", booking: "R", customer: "R", po: "R", supplier: "R", project: "R", unit: "R" } },
  engineer: { icon: "🧱", desc: "Updates construction activities and site progress; views POs and unit inventory.", perm: { project: "R", task: "RW", unit: "R", po: "R", supplier: "R" } },
  procurement: { icon: "🛒", desc: "Raises purchase orders, manages vendors and material for site activities.", perm: { po: "RWD", supplier: "RW", task: "R", project: "R" } },
  hr: { icon: "👥", desc: "Manages employee records across corporate, site and sales offices.", perm: { employee: "RWD" } },
};
const perm = (d) => (ME && ROLE_INFO[ME.user].perm[d]) || "";
const SKEY = "sterlitee-demo-user";
let ME = null;
try { ME = USERS.find((u) => u.user === sessionStorage.getItem(SKEY)) || null; } catch (e) {}
const canWs = (w) => !!ME && ME.ws.includes(w);
const canDt = (d) => !!ME && ME.dt.includes(d);
const initials = (n) => n.replace(/^Er\.\s*/, "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
function setUser(u) {
  ME = u;
  try { u ? sessionStorage.setItem(SKEY, u.user) : sessionStorage.removeItem(SKEY); } catch (e) {}
  $("#userMenu").classList.remove("open");
  const target = u ? "#/" + u.landing : "#/roles";
  if (location.hash === target) route(); else location.hash = target;
}
function doLogin(ev) {
  ev.preventDefault();
  const u = USERS.find((x) => x.user === $("#lu").value.trim().toLowerCase() && x.pass === $("#lp").value);
  if (!u) { $("#lerr").textContent = "Invalid username or password."; return false; }
  setUser(u); return false;
}
function enterAs(user) { setUser(USERS.find((x) => x.user === user)); }
const PERM_LABEL = { R: ["Read", "b-blue"], RW: ["Read · Write", "b-orange"], RWD: ["Full", "b-green"] };
function roleCards() {
  return `<div class="grid role-grid">${USERS.map((u) => { const r = ROLE_INFO[u.user];
    return `<button class="card role-card ${ME && ME.user === u.user ? "current" : ""}" onclick="enterAs('${u.user}')">
      <div class="rc-top"><span class="rc-ico">${r.icon}</span><div><b>${u.role}</b><small>${u.name}</small></div></div>
      <p>${r.desc}</p>
      <div class="rc-mods">${u.ws.map((w) => `<span class="badge b-gray">${(NAV[0][1].find((n) => n[0] === w) || [, w])[1]}</span>`).join("")}</div>
      <div class="rc-creds"><code>${u.user}</code> / <code>${u.pass}</code></div>
      <span class="rc-go">${ME && ME.user === u.user ? "Current role ✓" : `Enter as ${u.role} →`}</span>
    </button>`; }).join("")}</div>`;
}
function permMatrix() {
  return `<div class="card"><div class="table-wrap"><table class="matrix"><thead><tr><th>Document</th>${USERS.map((u) => `<th>${u.role}</th>`).join("")}</tr></thead><tbody>
  ${Object.entries(DT).map(([d, x]) => `<tr><td>${x.ico} ${x.title}</td>${USERS.map((u) => { const p = ROLE_INFO[u.user].perm[d]; return `<td>${p ? `<span class="badge ${PERM_LABEL[p][1]}">${PERM_LABEL[p][0]}</span>` : `<span class="muted">—</span>`}</td>`; }).join("")}</tr>`).join("")}
  </tbody></table></div></div>`;
}
function rolesPage() {
  return head("Roles & Permissions", ME ? [[ME.landing, "Home"]] : [], ME ? `<button class="btn" onclick="setUser(null)">Logout</button>` : `<a class="btn" href="#/login">Sign in with password</a>`) +
    `<p class="muted" style="margin:-8px 0 16px">Demo role-based access control. Click a role to sign in as that user and open their workspace. (Front-end demo only; not real security.)</p>` +
    roleCards() + `<div class="section-title" style="margin-top:22px">Permission Matrix</div>` + permMatrix();
}
function fillLogin(user) { const u = USERS.find((x) => x.user === user); $("#lu").value = u.user; $("#lp").value = u.pass; $("#lerr").textContent = ""; }
function loginPage() {
  return `<div class="login-wrap"><div class="card login-card">
    <div class="login-brand"><span class="logo-mark">S</span><div><b>Sterlitee ERP</b><small>Sign in to continue</small></div></div>
    <form onsubmit="return doLogin(event)">
      <label>Username<input id="lu" autocomplete="username" required /></label>
      <label>Password<input id="lp" type="password" autocomplete="current-password" required /></label>
      <div id="lerr" class="login-err"></div>
      <button class="btn primary" type="submit">Login</button>
    </form>
    <a class="btn role-link" href="#/roles">👥 Choose a demo role (one-click login) →</a>
    <div class="demo-creds"><div class="section-title">Demo logins <small>(click to fill)</small></div>
      <table><thead><tr><th>Role</th><th>Username</th><th>Password</th></tr></thead><tbody>
      ${USERS.map((u) => `<tr onclick="fillLogin('${u.user}')"><td>${u.role}</td><td><code>${u.user}</code></td><td><code>${u.pass}</code></td></tr>`).join("")}
      </tbody></table></div>
  </div></div>`;
}
function userMenu() {
  $("#avatar").textContent = ME ? initials(ME.name) : "?";
  $("#avatar").title = ME ? `${ME.name} (${ME.role})` : "Not signed in";
  $("#userMenu").innerHTML = ME ? `<div class="um-head"><b>${esc(ME.name)}</b><small>${esc(ME.role)}</small></div>
    <div class="um-label">Switch role</div>
    ${USERS.map((u) => `<button class="${u.user === ME.user ? "current" : ""}" onclick="setUser(USERS.find(x=>x.user==='${u.user}'))">${u.role}<small>${u.name}</small></button>`).join("")}
    <button onclick="location.hash='#/roles';$('#userMenu').classList.remove('open')">👥 Roles &amp; Permissions</button>
    <button class="logout" onclick="setUser(null)">Logout</button>` : "";
}
function denied() { return head("Not Permitted") + `<div class="card" style="padding:18px">Your role <b>${esc(ME.role)}</b> does not have access to this page. <a href="#/${ME.landing}" style="color:var(--blue)">Go to your workspace</a></div>`; }

function sidebar(route) {
  $("#sidebar").innerHTML = NAV.map(([h, items]) => {
    const ok = items.filter(([r]) => (r.startsWith("list/") ? canDt(r.slice(5)) : canWs(r)));
    return ok.length ? `<h6>${h}</h6>` + ok.map(([r, l, i]) => `<a href="#/${r}" class="${route === r ? "active" : ""}"><span class="ico">${i}</span>${l}</a>`).join("") : "";
  }).join("") + (ME ? `<h6>Signed in</h6><div class="whoami">${esc(ME.name)}<small>${esc(ME.role)}</small></div><a href="#/roles" class="${route === "roles" ? "active" : ""}"><span class="ico">👥</span>Switch Role</a>` : "");
}

function fmt(v, kind) {
  if (kind === "inr") return inr(v);
  if (kind === "cr") return cr(v);
  if (kind === "date") return fdate(v);
  if (kind === "badge") return badge(v);
  if (kind === "bar") return bar(v);
  if (kind === "num") return Number(v).toLocaleString("en-IN");
  return esc(v);
}

const charts = [];
function chart(id, cfg) {
  if (!window.Chart) return;
  const css = getComputedStyle(document.documentElement);
  Chart.defaults.color = css.getPropertyValue("--muted").trim();
  Chart.defaults.borderColor = css.getPropertyValue("--border").trim();
  Chart.defaults.font.family = "Inter, system-ui, sans-serif";
  charts.push(new Chart(document.getElementById(id), { ...cfg, options: { maintainAspectRatio: false, responsive: true, plugins: { legend: { position: "bottom", labels: { boxWidth: 10 } } }, ...(cfg.options || {}) } }));
}
const PAL = ["#0f2a4a", "#c9a24a", "#4f7cac", "#8fb3d9", "#d9c08a", "#6b7785"];

function head(title, crumbs = [], actions = "") {
  return `<div class="crumbs">${crumbs.map(([h, l]) => `<a href="#/${h}">${l}</a>`).join(" / ")}</div><div class="page-head"><h1>${title}</h1><div class="head-actions">${actions}</div></div>`;
}
const kpi = (label, value, delta = "") => `<div class="card kpi"><div class="label">${label}</div><div class="value">${value}</div>${delta ? `<div class="delta">${delta}</div>` : ""}</div>`;
const shortcut = (r, l) => !canDt(r) ? "" : `<a class="card shortcut" href="#/list/${r}">${l}<span class="count">${DT[r].rows.length}</span></a>`;

function monthly(rows, dateKey, valFn) {
  const m = {};
  rows.forEach((r) => { const k = r[dateKey].slice(0, 7); m[k] = (m[k] || 0) + valFn(r); });
  const keys = Object.keys(m).sort().slice(-12);
  return { labels: keys.map((k) => new Date(k + "-01").toLocaleDateString("en-IN", { month: "short", year: "2-digit" })), data: keys.map((k) => m[k]) };
}
function countBy(rows, key) { const m = {}; rows.forEach((r) => (m[r[key]] = (m[r[key]] || 0) + 1)); return m; }

// ---------- Workspaces ----------
function home() {
  const sold = D.units.filter((u) => u.status === "Sold" || u.status === "Booked");
  const coll = monthly(D.payments, "date", (p) => p.amount / 1e7);
  const inv = D.projects.map((p) => { const u = D.units.filter((x) => x.project === p.name); return [p.name.replace("Sterlitee ", ""), ...["Sold", "Booked", "Blocked", "Available"].map((s) => u.filter((x) => x.status === s).length)]; });
  return head("Home") + `
  <div class="card hero"><div><h2>Welcome to <span class="gold">Sterlitee</span> ERP</h2><p>Bengaluru portfolio · ${D.projects.length} projects · ${sum(D.projects, (p) => p.units).toLocaleString("en-IN")} units across Sarjapur Road, Hennur, Devanahalli, Whitefield, Kanakapura Road and Hebbal</p></div></div>
  <div class="grid kpis">
    ${kpi("Sales Value (Booked + Sold)", cr(sum(D.bookings, (b) => b.agreement_value)), "▲ 18.4% vs last FY")}
    ${kpi("Collections Received", cr(sum(D.payments, (p) => p.amount)), "▲ 11.2% vs last FY")}
    ${kpi("Outstanding Receivables", cr(sum(D.bookings, (b) => b.outstanding)))}
    ${kpi("Units Sold / Booked", `${sold.length} / ${D.units.length}`)}
    ${kpi("Open Enquiries", D.leads.filter((l) => !["Converted", "Lost"].includes(l.status)).length, "▲ 23 this week")}
  </div>
  <div class="grid charts">
    <div class="card chart-card"><h3>Monthly Collections (₹ Cr)</h3><div class="chart-box"><canvas id="c1"></canvas></div></div>
    <div class="card chart-card"><h3>Enquiry Sources</h3><div class="chart-box"><canvas id="c2"></canvas></div></div>
  </div>
  <div class="card chart-card" style="margin-bottom:14px"><h3>Inventory Status by Project</h3><div class="chart-box"><canvas id="c3"></canvas></div></div>
  <div class="section-title">Your Shortcuts</div>
  <div class="grid shortcuts">${["lead", "booking", "unit", "payment", "task", "po"].map((r) => shortcut(r, DT[r].title)).join("")}</div>
  <div class="section-title">Recent Bookings</div>
  ${table("booking", D.bookings.slice().sort((a, b) => b.booking_date.localeCompare(a.booking_date)).slice(0, 8), true)}`;
}
function homeCharts() {
  const coll = monthly(D.payments, "date", (p) => p.amount / 1e7);
  chart("c1", { type: "bar", data: { labels: coll.labels, datasets: [{ label: "Collections", data: coll.data.map((v) => +v.toFixed(2)), backgroundColor: PAL[0], borderRadius: 4 }] }, options: { plugins: { legend: { display: false } } } });
  const src = countBy(D.leads, "source");
  chart("c2", { type: "doughnut", data: { labels: Object.keys(src), datasets: [{ data: Object.values(src), backgroundColor: [...PAL, "#a4b8cc", "#e8d6ad", "#2d4f78", "#9c7a2e"], borderWidth: 0 }] }, options: { cutout: "62%" } });
  const st = ["Sold", "Booked", "Blocked", "Available"];
  chart("c3", { type: "bar", data: { labels: D.projects.map((p) => p.name.replace("Sterlitee ", "")), datasets: st.map((s, i) => ({ label: s, data: D.projects.map((p) => D.units.filter((u) => u.project === p.name && u.status === s).length), backgroundColor: [PAL[0], PAL[1], PAL[5], PAL[3]][i] })) }, options: { scales: { x: { stacked: true }, y: { stacked: true } } } });
}

function selling() {
  const funnel = ["New", "Contacted", "Site Visit Scheduled", "Site Visit Done", "Negotiation", "Converted"];
  const c = countBy(D.leads, "status");
  return head("Sales & Bookings", [["home", "Home"]], `<a class="btn primary" href="#/list/lead">+ New Enquiry</a>`) + `
  <div class="grid kpis">
    ${kpi("Enquiries (12 months)", D.leads.length)}
    ${kpi("Site Visits", D.visits.length)}
    ${kpi("Conversion Rate", ((c.Converted || 0) / D.leads.length * 100).toFixed(1) + "%")}
    ${kpi("Bookings", D.bookings.length)}
    ${kpi("Avg Ticket Size", cr(sum(D.bookings, (b) => b.agreement_value) / D.bookings.length))}
  </div>
  <div class="grid shortcuts">${["lead", "visit", "booking", "customer", "partner", "unit"].map((r) => shortcut(r, DT[r].title)).join("")}</div>
  <div class="grid two" style="margin-bottom:14px">
    <div class="card chart-card"><h3>Enquiry Funnel</h3><div class="chart-box"><canvas id="s1"></canvas></div></div>
    <div class="card chart-card"><h3>Bookings by Sales Person (Leads Converted)</h3><div class="chart-box"><canvas id="s2"></canvas></div></div>
  </div>
  <div class="section-title">Latest Enquiries</div>${table("lead", D.leads.slice(0, 10), true)}`;
}
function sellingCharts() {
  const funnel = ["New", "Contacted", "Site Visit Scheduled", "Site Visit Done", "Negotiation", "Converted"];
  const c = countBy(D.leads, "status");
  chart("s1", { type: "bar", data: { labels: funnel, datasets: [{ data: funnel.map((f) => c[f] || 0), backgroundColor: PAL[1], borderRadius: 4 }] }, options: { indexAxis: "y", plugins: { legend: { display: false } } } });
  const sp = countBy(D.leads.filter((l) => l.status === "Converted" || l.status === "Negotiation"), "sales_person");
  chart("s2", { type: "bar", data: { labels: Object.keys(sp), datasets: [{ data: Object.values(sp), backgroundColor: PAL[0], borderRadius: 4 }] }, options: { plugins: { legend: { display: false } } } });
}

function projectsWs() {
  return head("Projects & Construction", [["home", "Home"]], `<a class="btn" href="#/list/task">Construction Activities</a>`) + `
  <div class="grid kpis">
    ${kpi("Active Projects", D.projects.filter((p) => p.progress < 100).length)}
    ${kpi("Total Land Bank", "73.9 Acres")}
    ${kpi("Open Activities", D.tasks.filter((t) => t.status !== "Completed").length)}
    ${kpi("Overdue Activities", D.tasks.filter((t) => t.status === "Overdue").length)}
  </div>
  <div class="grid projects">${D.projects.map((p) => {
    const u = D.units.filter((x) => x.project === p.name), s = u.filter((x) => x.status === "Sold" || x.status === "Booked").length;
    return `<div class="card project" onclick="location.hash='#/project/${p.id}'"><div class="cover"><b>${p.name}</b><span>${p.locality}, Bengaluru ${p.pin}</span>${badge(p.status)}</div>
    <div class="body"><div><small>Type</small>${p.type}</div><div><small>Land</small>${p.land}</div><div><small>Units</small>${p.units}</div><div><small>Base Rate</small>${inr(p.rate)}/sq.ft</div><div><small>Possession</small>${fdate(p.possession)}</div><div><small>Sold</small>${Math.round(s / u.length * 100)}%</div><div style="grid-column:1/-1"><small>Construction</small>${bar(p.progress)}</div></div></div>`;
  }).join("")}</div>`;
}

function projectPage(id) {
  const p = D.projects.find((x) => x.id === id); if (!p) return notFound();
  const u = D.units.filter((x) => x.project === p.name), b = D.bookings.filter((x) => x.project === p.name);
  return head(p.name, [["home", "Home"], ["projects-ws", "Projects & Construction"]], badge(p.status)) + `
  <div class="grid kpis">
    ${kpi("Location", `<span style="font-size:15px">${p.locality}</span>`)}
    ${kpi("RERA No.", `<span style="font-size:11px">${p.rera}</span>`)}
    ${kpi("Sales Value", cr(sum(b, (x) => x.agreement_value)))}
    ${kpi("Collected", cr(sum(D.payments.filter((x) => b.some((y) => y.id === x.booking)), (x) => x.amount)))}
    ${kpi("Construction", bar(p.progress))}
  </div>
  ${canDt("unit") ? `<div class="section-title">Unit Inventory</div>` : ""}${table("unit", u, true)}
  ${canDt("task") ? `<div class="section-title" style="margin-top:18px">Construction Activities</div>` : ""}${table("task", D.tasks.filter((t) => t.project === p.name), true)}`;
}

function accounts() {
  return head("Finance & Accounts", [["home", "Home"]]) + `
  <div class="grid kpis">
    ${kpi("Total Receipts", cr(sum(D.payments, (p) => p.amount)))}
    ${kpi("GST Payable (5% residential)", cr(sum(D.bookings, (b) => b.gst)))}
    ${kpi("Receivables", cr(sum(D.bookings, (b) => b.outstanding)))}
    ${kpi("Payables (Open POs)", cr(sum(D.pos.filter((p) => p.status !== "Completed"), (p) => p.net + p.gst)))}
    ${kpi("Pending Clearance", D.payments.filter((p) => p.status !== "Cleared").length)}
  </div>
  <div class="grid shortcuts">${["payment", "booking", "customer", "po"].map((r) => shortcut(r, DT[r].title)).join("")}</div>
  <div class="card chart-card" style="margin-bottom:14px"><h3>Receipts by Mode</h3><div class="chart-box"><canvas id="a1"></canvas></div></div>
  <div class="section-title">Recent Receipts</div>${table("payment", D.payments.slice(0, 10), true)}`;
}
function accountsCharts() {
  const m = {}; D.payments.forEach((p) => (m[p.mode] = (m[p.mode] || 0) + p.amount / 1e7));
  chart("a1", { type: "bar", data: { labels: Object.keys(m), datasets: [{ label: "₹ Cr", data: Object.values(m).map((v) => +v.toFixed(2)), backgroundColor: PAL[1], borderRadius: 4 }] }, options: { plugins: { legend: { display: false } } } });
}

function buying() {
  return head("Procurement", [["home", "Home"]]) + `
  <div class="grid kpis">${kpi("Purchase Orders", D.pos.length)}${kpi("PO Value (incl. GST)", cr(sum(D.pos, (p) => p.net + p.gst)))}${kpi("Vendors", D.vendors.length)}${kpi("To Receive", D.pos.filter((p) => p.status.startsWith("To Receive")).length)}</div>
  <div class="grid shortcuts">${["po", "supplier"].map((r) => shortcut(r, DT[r].title)).join("")}</div>
  <div class="section-title">Recent Purchase Orders</div>${table("po", D.pos.slice(0, 12), true)}`;
}
function hr() {
  return head("People & HR", [["home", "Home"]]) + `
  <div class="grid kpis">${kpi("Employees", D.employees.length)}${kpi("Departments", new Set(D.employees.map((e) => e.department)).size)}${kpi("On Leave Today", D.employees.filter((e) => e.status === "On Leave").length)}</div>
  ${table("employee", D.employees, true)}`;
}

// ---------- List view ----------
const state = {};
function table(dt, rows, compact = false) {
  if (!canDt(dt)) return "";
  const d = DT[dt];
  return `<div class="card"><div class="table-wrap"><table><thead><tr>${d.cols.map(([, l, k]) => `<th class="${k === "num" || k === "inr" || k === "cr" ? "num" : ""}">${l}</th>`).join("")}</tr></thead><tbody>
  ${rows.map((r) => `<tr onclick="openDoc('${dt}','${r.id}')">${d.cols.map(([f, , k], i) => `<td class="${k === "num" || k === "inr" || k === "cr" ? "num" : ""}">${fmt(r[f], k)}${i === 0 ? ` <div class="id">${r.id}</div>` : ""}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${d.cols.length}" style="text-align:center;color:var(--muted);padding:30px">No records</td></tr>`}
  </tbody></table></div></div>`;
}

function listView(dt) {
  const d = DT[dt]; if (!d) return notFound();
  const st = (state[dt] ||= { q: "", f: {}, page: 0, sort: null });
  const ws = { lead: ["selling", "Sales & Bookings"], visit: ["selling", "Sales & Bookings"], booking: ["selling", "Sales & Bookings"], customer: ["selling", "Sales & Bookings"], partner: ["selling", "Sales & Bookings"], unit: ["projects-ws", "Projects & Construction"], project: ["projects-ws", "Projects & Construction"], task: ["projects-ws", "Projects & Construction"], payment: ["accounts", "Finance & Accounts"], po: ["buying", "Procurement"], supplier: ["buying", "Procurement"], employee: ["hr", "People & HR"] }[dt];
  return head(d.title, [["home", "Home"], ws], `<button class="btn" onclick="exportCsv('${dt}')">Export</button>${perm(dt).includes("W") ? `<button class="btn primary" onclick="alert('Demo mode: records are read-only.')">+ Add ${d.label}</button>` : `<span class="badge b-blue" title="Your role has read-only access">Read only</span>`}`) + `
  <div class="card"><div class="list-toolbar">
    <input placeholder="Search ${d.title}…" value="${esc(st.q)}" oninput="state['${dt}'].q=this.value;state['${dt}'].page=0;renderList('${dt}')" />
    ${d.filter.map((f) => `<select onchange="state['${dt}'].f['${f}']=this.value;state['${dt}'].page=0;renderList('${dt}')"><option value="">${(d.cols.find((c) => c[0] === f) || [, f.replace("_", " ")])[1]}: All</option>${[...new Set(d.rows.map((r) => r[f]))].sort().map((v) => `<option ${st.f[f] === v ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>`).join("")}
    <span class="list-meta" id="meta"></span>
  </div><div id="listBody"></div></div>`;
}
function filtered(dt) {
  const d = DT[dt], st = state[dt], q = st.q.toLowerCase();
  let r = d.rows.filter((x) => (!q || Object.values(x).join(" ").toLowerCase().includes(q)) && Object.entries(st.f).every(([k, v]) => !v || x[k] === v));
  if (st.sort) { const [k, dir] = st.sort; r = r.slice().sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * dir); }
  return r;
}
function renderList(dt) {
  const d = DT[dt], st = state[dt], r = filtered(dt), per = 20, pages = Math.max(1, Math.ceil(r.length / per));
  st.page = Math.min(st.page, pages - 1);
  $("#listBody").innerHTML = table(dt, r.slice(st.page * per, st.page * per + per)).replace('<div class="card">', "<div>") +
    `<div class="pager"><button class="btn" ${st.page ? "" : "disabled"} onclick="state['${dt}'].page--;renderList('${dt}')">‹ Prev</button>Page ${st.page + 1} of ${pages}<button class="btn" ${st.page < pages - 1 ? "" : "disabled"} onclick="state['${dt}'].page++;renderList('${dt}')">Next ›</button></div>`;
  $("#meta").textContent = `${r.length} of ${d.rows.length}`;
  document.querySelectorAll("#listBody th").forEach((th, i) => th.onclick = () => { const k = d.cols[i][0]; st.sort = st.sort && st.sort[0] === k ? [k, -st.sort[1]] : [k, 1]; renderList(dt); });
}
function exportCsv(dt) {
  const d = DT[dt], r = filtered(dt);
  const csv = [["ID", ...d.cols.map((c) => c[1])], ...r.map((x) => [x.id, ...d.cols.map((c) => x[c[0]])])].map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `sterlitee-${dt}.csv`; a.click();
}

// ---------- Form drawer ----------
function openDoc(dt, id) {
  if (!canDt(dt)) return;
  if (dt === "project") { location.hash = `#/project/${id}`; return; }
  const d = DT[dt], r = d.rows.find((x) => x.id === id); if (!r) return;
  const kind = Object.fromEntries(d.cols.map(([f, , k]) => [f, k]));
  const nice = (k) => (d.cols.find((c) => c[0] === k) || [, k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())])[1];
  $("#drawer").innerHTML = `<div class="panel" onclick="event.stopPropagation()"><div class="panel-head"><h2>${esc(r[d.cols[0][0]])}<div class="id" style="font-size:12px;color:var(--muted);font-weight:400">${d.label} · ${r.id}</div></h2>${r.status ? badge(r.status) : ""}<button class="btn" onclick="closeDoc()">✕</button></div>
  <div class="form">${Object.entries(r).filter(([k]) => k !== "id").map(([k, v]) => `<div class="field"><label>${nice(k)}</label><div class="v">${fmt(v, kind[k] || (/amount|value|outstanding|received|gst|stamp|net/.test(k) && typeof v === "number" ? "inr" : ""))}</div></div>`).join("")}</div></div>`;
  $("#drawer").classList.add("open");
}
function closeDoc() { $("#drawer").classList.remove("open"); }
$("#drawer").onclick = closeDoc;
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDoc(); if ((e.ctrlKey || e.metaKey) && e.key === "g") { e.preventDefault(); $("#globalSearch").focus(); } });

// ---------- Global search ----------
$("#globalSearch").addEventListener("input", (e) => {
  const q = e.target.value.trim().toLowerCase(), box = $("#searchResults");
  if (q.length < 2) { box.classList.remove("open"); return; }
  const out = [];
  Object.entries(DT).filter(([dt]) => canDt(dt)).forEach(([dt, d]) => { if (d.title.toLowerCase().includes(q)) out.push(`<a href="#/list/${dt}">${d.ico} ${d.title} <small>List</small></a>`); });
  Object.entries(DT).filter(([dt]) => canDt(dt)).forEach(([dt, d]) => d.rows.forEach((r) => { if (out.length < 14 && Object.values(r).join(" ").toLowerCase().includes(q)) out.push(`<a href="javascript:void 0" onclick="openDoc('${dt}','${r.id}');$('#searchResults').classList.remove('open')">${esc(r[d.cols[0][0]])}<small>${d.label} · ${r.id}</small></a>`); }));
  box.innerHTML = out.join("") || `<a>No results</a>`; box.classList.add("open");
});
document.addEventListener("click", (e) => { if (!e.target.closest(".search")) $("#searchResults").classList.remove("open"); });

// ---------- Router ----------
function notFound() { return head("Page Not Found") + `<p>Go back <a href="#/home" style="color:var(--blue)">Home</a>.</p>`; }
function route() {
  charts.splice(0).forEach((c) => c.destroy());
  closeDoc(); document.body.classList.remove("nav-open");
  const m = $("#main");
  userMenu();
  document.body.classList.toggle("logged-out", !ME);
  const raw = location.hash.replace(/^#\//, "");
  if (raw === "roles") { if (ME) sidebar("roles"); else $("#sidebar").innerHTML = ""; m.innerHTML = rolesPage(); document.title = "Roles & Permissions · Sterlitee ERP"; window.scrollTo(0, 0); return; }
  if (!ME && raw !== "login") { location.hash = "#/roles"; return; }
  if (!ME) { $("#sidebar").innerHTML = ""; m.innerHTML = loginPage(); document.title = "Login · Sterlitee ERP"; return; }
  const h = location.hash.replace(/^#\//, "") || ME.landing;
  const [a, b] = h.split("/");
  if (a === "login" || a === "") { location.hash = "#/" + ME.landing; return; }
  sidebar(a === "list" ? h : a === "project" ? "projects-ws" : a);
  const pages = { home: [home, homeCharts], selling: [selling, sellingCharts], "projects-ws": [projectsWs], accounts: [accounts, accountsCharts], buying: [buying], hr: [hr] };
  const allowed = pages[a] ? canWs(a) : a === "list" ? !DT[b] || canDt(b) : a === "project" ? canDt("project") : true;
  if (!allowed) m.innerHTML = denied();
  else if (pages[a]) { m.innerHTML = pages[a][0](); pages[a][1] && pages[a][1](); }
  else if (a === "list") { m.innerHTML = listView(b); DT[b] && renderList(b); }
  else if (a === "project") m.innerHTML = projectPage(b);
  else m.innerHTML = notFound();
  document.title = `${(m.querySelector("h1") || {}).textContent || "Home"} · Sterlitee ERP`;
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
$("#avatar").onclick = (e) => { e.stopPropagation(); if (ME) $("#userMenu").classList.toggle("open"); };
document.addEventListener("click", (e) => { if (!e.target.closest(".user-menu")) $("#userMenu").classList.remove("open"); });
route();
