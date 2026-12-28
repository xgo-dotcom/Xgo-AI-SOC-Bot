// jsdom test for Xgo AI SOC Bot v1000.0 — run: NODE_PATH=/tmp/node_modules node test.js
const fs = require("fs");
const { JSDOM } = require("jsdom");
const html = fs.readFileSync(__dirname + "/index.html", "utf8");
// Single source of truth for the version under test — bump this one line per release.
const V = "1000.0";
const vRe = new RegExp("v" + V.replace(".", "\\."));
const escV = V.replace(".", "\\.");
let pass = 0, fail = 0;
function check(name, ok) {
  if (ok) { pass++; console.log("PASS  " + name); }
  else { fail++; console.log("FAIL  " + name); }
}
const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url: "http://localhost/",
  // The page follows the system theme when Joel has never picked one; jsdom
  // reports a light system theme, so seed an explicit dark choice here to
  // keep the v16 theme tests deterministic. The system-follow code itself
  // is still verified by the v25 code-presence check below.
  beforeParse(window) { try { window.localStorage.setItem("xgo-soc-theme", "dark"); } catch (e) {} } });
const d = dom.window.document;
const win = dom.window;

// 1. Version + structure
check("title says v" + V, vRe.test(d.title));
check("no v1.0 left anywhere", !/v1\.0/.test(html));
check("meta version tag is " + V, d.querySelector(`meta[name="version"]`)?.content === V);
check("XGO_SOC.version is " + V, win.XGO_SOC && win.XGO_SOC.version === V);
check("16 nav buttons", d.querySelectorAll("#mainNav button").length === 16);
check("16 pages present", d.querySelectorAll(".page").length === 16);
check("home page active by default", d.getElementById("page-home").classList.contains("active"));
check("no copied ThreatDefence wording", !/Every alert investigated\. Evidence behind every verdict/.test(html));
check("no external http(s) resources loaded", !/<(script|link|img)[^>]+(src|href)=["']https?:\/\//i.test(html));
check("no fetch/XHR used in script", !/fetch\(|XMLHttpRequest/.test(html));
check("no inline onclick handlers", !/onclick=/.test(html));

// 2. Home content
check("4 stat cards", d.querySelectorAll("#homeStats .card").length === 4);
check("7 bar-chart columns", d.querySelectorAll("#barChart .bar-col").length === 7);
check("donut SVG present", !!d.querySelector("svg circle"));
check("live feed has 6 items", d.querySelectorAll("#liveFeed li").length === 6);
check("11 capability cards", d.querySelectorAll("#capGrid .card").length === 11);
check("What's new in v" + V + " card present", new RegExp("new in v" + escV).test(html) && /climb from v20\.0 to v1000\.0/.test(html));
check("hero has REQUEST A DEMO button", !!d.querySelector('[data-goto="demo"]'));
check("hero has EXPLORE THE PLATFORM button", !!d.querySelector('[data-goto="triage"]'));

// 3. Triage
check("8 alert rows", d.querySelectorAll("#alertTable tr").length === 8);
check("all 4 verdict types present", ["Benign", "Duplicate", "Suspicious", "True positive"].every(v => html.includes(v)));
check("evidence text present on rows", d.querySelectorAll("#alertTable .evidence").length === 8);
check("4 triage tabs", d.querySelectorAll("#triageTabs button").length === 4);
check("CSV export button present", !!d.getElementById("exportCsv"));
check("CSV export header is v" + V + " demo-only", win.XGO_SOC.exportCsv().startsWith("# Xgo AI SOC Bot v" + V + " — demo export — simulated data only — TEST-NET IPs only"));
check("CSV export has 8 alert rows", win.XGO_SOC.exportCsv().split("\n").length === 10);

// 4. Navigation works (click through every page, incl. the 2 new ones)
let navOk = true;
d.querySelectorAll("#mainNav button").forEach(b => {
  b.click();
  const p = d.getElementById("page-" + b.getAttribute("data-page"));
  if (!p || !p.classList.contains("active")) navOk = false;
});
check("all 16 pages reachable via nav clicks", navOk);

// 5. Triage tab switching
d.querySelector('#mainNav button[data-page="triage"]').click();
d.querySelector('#triageTabs button[data-tab="investigation"]').click();
check("investigation tab activates", d.getElementById("tab-investigation").classList.contains("active"));
d.querySelector('#triageTabs button[data-tab="hunting"]').click();
check("hunting tab activates and links to full hunting page", d.getElementById("tab-hunting").classList.contains("active") && !!d.querySelector('#tab-hunting [data-goto="hunting"]'));

// 6. New pages: Threat Hunting + Detection Engineering
check("hunting page exists", !!d.getElementById("page-hunting"));
check("detection page exists", !!d.getElementById("page-detection"));
check("3 hunt hypothesis buttons", d.querySelectorAll("#page-hunting [data-hunt]").length === 3);
check("hunt log has 4 rows", d.querySelectorAll("#page-hunting tbody tr").length === 4);
d.querySelector('[data-hunt="logins"]').click();
check("running a demo hunt updates the result box", /TEST-NET 203\.0\.113\.44/.test(d.getElementById("huntResult").textContent));
check("hunting page links to detection page", !!d.querySelector('#page-hunting [data-goto="detection"]'));
check("5 detection rules in table", d.querySelectorAll("#detectionTable tr").length === 5);
check("detection rule form present", ["rName", "rSource", "rSev"].every(id => !!d.getElementById(id)));
d.getElementById("rName").value = "Demo test rule";
d.getElementById("ruleForm").dispatchEvent(new win.Event("submit", { cancelable: true }));
check("adding a demo rule appends a DET-106 row locally", d.querySelectorAll("#detectionTable tr").length === 6 && /DET-106/.test(d.getElementById("detectionTable").textContent));
check("detection page links back to hunting", !!d.querySelector('#page-detection [data-goto="hunting"]'));

// 7. Other pages populated
check("6 integration cards", d.querySelectorAll("#integrationGrid .card").length === 6);
check("4 industry cards", d.querySelectorAll("#industryGrid .card").length === 4);
check("ASM page states no real leak lookups", /do not perform real dark-web leak lookups/i.test(html));
check("demo form fields present", ["dName", "dEmail", "dOrg", "dSize", "dNotes"].every(id => !!d.getElementById(id)));
check("decoy buttons use data-decoy (no pop-ups)", d.querySelectorAll("[data-decoy]").length === 3);
d.querySelector('[data-decoy="server"]').click();
check("decoy click shows in-page note", /Local simulation only/.test(d.getElementById("decoyNote").textContent));

// 8. Demo form is local-only
d.getElementById("dName").value = "Test";
d.getElementById("dEmail").value = "t@example.test";
d.getElementById("demoForm").dispatchEvent(new win.Event("submit", { cancelable: true }));
check("demo form shows local-only confirmation", d.getElementById("demoThanks").style.display === "block");
check("demo confirmation says v" + V, vRe.test(d.getElementById("demoThanks").textContent));

// 9. Live feed: minimal re-render + timer running
check("feed timer running on load", win.XGO_SOC.feedRunning() === true);
const firstBefore = d.querySelector("#liveFeed li").textContent;
win.XGO_SOC.tickFeed();
check("feed tick keeps 6 items", win.XGO_SOC.feedCount() === 6);
check("feed tick prepends a new first item", d.querySelector("#liveFeed li").textContent !== firstBefore);
check("visibilitychange pause handler present", /visibilitychange/.test(html) && /document\.hidden/.test(html));

// 10. Honest limits + TEST-NET-only IPs
check("disclaimer: demo only", /Demo only/i.test(html));
check("disclaimer: TEST-NET", /TEST-NET/.test(html));
check("disclaimer: not certified/military-grade", /not certified, audited, military-grade/i.test(html));
check("disclaimer: no 24x7 claim", /no 24&times;7 service/i.test(html));
const ips = html.match(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g) || [];
check("all literal IPs are TEST-NET ranges", ips.length > 0 && ips.every(ip => ip.startsWith("192.0.2.") || ip.startsWith("198.51.100.") || ip.startsWith("203.0.113.")));
check("footer says v" + V + " + demo-only limits", vRe.test(d.querySelector("footer").textContent) && /No live network monitoring/.test(d.querySelector("footer").textContent));

// 11. Peak-performance / layout polish
check("body hides horizontal overflow", /overflow-x:\s*hidden/.test(html));
check("cached DOM lookups present", /cached DOM lookups/i.test(html));
check("delegated click handling present", /delegated/i.test(html));
check("mobile breakpoint present", /@media\(max-width:640px\)/.test(html) && /@media\(max-width:900px\)/.test(html));
check("focus-visible styles present", /:focus-visible/.test(html));
check("reduced-motion respected", /prefers-reduced-motion/.test(html));

// 12. v12.2 live demo fix
const panel = d.getElementById("liveDemoPanel");
check("live demo panel present on Home page", !!panel && d.getElementById("page-home").contains(panel));
check("live demo panel sits above the home stats", !!panel && html.indexOf('id="liveDemoPanel"') < html.indexOf('id="homeStats"'));
d.querySelector('#mainNav button[data-page="home"]').click();
check("live demo panel visible on load (Home active, panel not hidden)", d.getElementById("page-home").classList.contains("active") && panel.style.display !== "none" && !panel.hasAttribute("hidden"));
check("live demo panel has pulsing LIVE dot", !!panel.querySelector(".live-dot"));
check("live demo panel has live stats (count, verdict, updated)", ["liveAlertCount", "liveLastVerdict", "liveUpdated"].every(id => !!d.getElementById(id)));
check("live demo panel has big Open the live demo button to triage", !!panel.querySelector('[data-goto="triage"]') && /OPEN THE LIVE DEMO/.test(panel.textContent));
check("live demo panel explains Google Drive preview", /Google Drive preview/.test(panel.textContent) && /download it and open it in your browser/.test(panel.textContent));
const feedHtml = html.split('id="liveFeed"')[1].split("</ul>")[0];
check("feed seeded with 6 static rows in the raw HTML", (feedHtml.match(/<li>/g) || []).length === 6);
check("feed ticks every 2 seconds by default, not 30", win.XGO_SOC.feedIntervalMs() === 2000 && /setInterval\(tickFeed, feedIntervalMs\)/.test(html));
check("feed tick updates live alert count", (() => { const before = win.XGO_SOC.liveAlertTotal(); win.XGO_SOC.tickFeed(); return win.XGO_SOC.liveAlertTotal() === before + 1 && d.getElementById("liveAlertCount").textContent.replace(/,/g, "") === String(before + 1); })());
check("feed tick updates latest verdict + updated time", (() => { win.XGO_SOC.tickFeed(); return d.getElementById("liveLastVerdict").textContent.length > 0 && d.getElementById("liveUpdated").textContent.includes(":"); })());
check("old buried feed card removed (no second liveFeed)", (html.match(/id="liveFeed"/g) || []).length === 1);

// 13. v13.0 accessibility + no-real-network guard (Joel: demo data only, never a real network)
check("skip link present, targets main", !!d.querySelector('a.skip-link[href="#main"]'));
check("main landmark present", !!d.querySelector("main#main"));
check("home nav button has aria-current on load", d.querySelector('#mainNav button[data-page="home"]').getAttribute("aria-current") === "page");
d.querySelector('#mainNav button[data-page="triage"]').click();
check("aria-current moves with nav", d.querySelector('#mainNav button[data-page="triage"]').getAttribute("aria-current") === "page" && !d.querySelector('#mainNav button[data-page="home"]').hasAttribute("aria-current"));
check("focus moves to the new page heading", d.activeElement && d.activeElement.tagName === "H2" && d.getElementById("page-triage").contains(d.activeElement));
check("live feed is a log with announcements off", d.getElementById("liveFeed").getAttribute("role") === "log" && d.getElementById("liveFeed").getAttribute("aria-live") === "off");
check("no real network viewing: no fetch/XHR/WebSocket", !/fetch\(|XMLHttpRequest|WebSocket/.test(html));
check("no real network viewing: states it does not monitor a real network", /does not monitor a real network/i.test(html));
check("no real network viewing: live panel labelled SIMULATED", /SIMULATED/.test(d.getElementById("liveDemoPanel").textContent));

// 14. v14.0 triage search + verdict filter
d.querySelector('#mainNav button[data-page="triage"]').click();
check("triage search box present", !!d.getElementById("triageSearch"));
check("5 verdict filter buttons", d.querySelectorAll("#verdictFilter button").length === 5);
check("all 8 alerts visible before filtering", win.XGO_SOC.visibleAlerts() === 8);
d.getElementById("triageSearch").value = "malware";
d.getElementById("triageSearch").dispatchEvent(new win.Event("input", { bubbles: true }));
win.XGO_SOC.flushSearch();
check("search 'malware' narrows queue to 1 row", win.XGO_SOC.visibleAlerts() === 1);
d.getElementById("triageSearch").value = "SOC-1038";
d.getElementById("triageSearch").dispatchEvent(new win.Event("input", { bubbles: true }));
win.XGO_SOC.flushSearch();
check("search 'SOC-1038' finds its row (and SOC-1036, linked to it)", win.XGO_SOC.visibleAlerts() === 2);
d.getElementById("triageSearch").value = "zzz-no-such-alert";
d.getElementById("triageSearch").dispatchEvent(new win.Event("input", { bubbles: true }));
win.XGO_SOC.flushSearch();
check("no-match search shows the friendly note", win.XGO_SOC.visibleAlerts() === 0 && d.getElementById("triageNoMatch").style.display === "block");
d.getElementById("triageSearch").value = "";
d.getElementById("triageSearch").dispatchEvent(new win.Event("input", { bubbles: true }));
win.XGO_SOC.flushSearch();
d.querySelector('#verdictFilter button[data-verdict="Suspicious"]').click();
check("Suspicious filter shows 2 rows", win.XGO_SOC.visibleAlerts() === 2);
d.querySelector('#verdictFilter button[data-verdict="True positive"]').click();
check("True positive filter shows 2 rows", win.XGO_SOC.visibleAlerts() === 2);
d.querySelector('#verdictFilter button[data-verdict="all"]').click();
check("All filter restores 8 rows", win.XGO_SOC.visibleAlerts() === 8);

// 15. v15.0 feed controls (pause/resume + speed)
check("feed pause button present", !!d.getElementById("feedPause"));
check("feed speed selector present with 3 options", d.querySelectorAll("#feedSpeed option").length === 3);
check("feed state line says live at 2 seconds", /Live — ticking every 2 seconds/.test(d.getElementById("feedState").textContent));
check("feed running before pause", win.XGO_SOC.feedRunning() === true && win.XGO_SOC.feedPaused() === false);
d.getElementById("feedPause").click();
check("pause stops the feed timer", win.XGO_SOC.feedRunning() === false && win.XGO_SOC.feedPaused() === true);
check("pause button flips to Resume + state line says Paused", d.getElementById("feedPause").textContent === "Resume live feed" && /Paused/.test(d.getElementById("feedState").textContent) && d.getElementById("feedPause").getAttribute("aria-pressed") === "true");
d.getElementById("feedPause").click();
check("resume restarts the feed timer", win.XGO_SOC.feedRunning() === true && win.XGO_SOC.feedPaused() === false);
win.XGO_SOC.setFeedSpeed(5000);
check("speed change to 5 seconds takes effect", win.XGO_SOC.feedIntervalMs() === 5000 && /every 5 seconds/.test(d.getElementById("feedState").textContent) && win.XGO_SOC.feedRunning() === true);
win.XGO_SOC.setFeedSpeed(2000);
check("speed back to 2 seconds", win.XGO_SOC.feedIntervalMs() === 2000);

// 16. v16.0 light theme toggle
check("theme toggle button present", !!d.getElementById("themeToggle"));
check("dark theme is the default", win.XGO_SOC.currentTheme() === "dark" && d.documentElement.getAttribute("data-theme") === "dark");
check("light theme CSS overrides exist", /html\[data-theme="light"\]/.test(html));
d.getElementById("themeToggle").click();
check("toggle switches to light theme", win.XGO_SOC.currentTheme() === "light" && d.documentElement.getAttribute("data-theme") === "light");
check("toggle button flips label + aria-pressed", d.getElementById("themeToggle").textContent === "Dark theme" && d.getElementById("themeToggle").getAttribute("aria-pressed") === "true");
d.getElementById("themeToggle").click();
check("toggle back to dark theme", win.XGO_SOC.currentTheme() === "dark");
check("theme storage is guarded (try/catch localStorage)", /try \{ if \(window\.localStorage\)/.test(html));

// 17. v17.0 incident summary + print stylesheet
d.querySelector('#mainNav button[data-page="triage"]').click();
check("copy summary button present", !!d.getElementById("copySummary"));
const summary = win.XGO_SOC.buildSummary();
check("summary header is demo-only with version", summary.startsWith("Xgo AI SOC Bot v" + V + " — demo incident summary — simulated data only"));
check("summary counts 8 demo alerts", /Demo alerts in queue: 8/.test(summary));
check("summary lists verdict counts", /True positive 2/.test(summary) && /Benign 3/.test(summary) && /Suspicious 2/.test(summary) && /Duplicate 1/.test(summary));
check("summary lists open items incl. SOC-1042", /SOC-1042/.test(summary) && /SOC-1038/.test(summary));
check("summary disclaims it is not a real incident report", /not a real incident report/.test(summary));
d.getElementById("copySummary").click();
check("summary shown in page after click", d.getElementById("triageSummary").style.display === "block" && d.getElementById("triageSummary").textContent === summary);
check("print stylesheet present", /@media print/.test(html) && /\.topbar.*display:none/.test(html));

// 18. v18.0 decisions trend line chart
const trend = d.getElementById("trendChart");
check("trend chart container present", !!trend);
check("trend chart renders an SVG line chart", !!trend.querySelector("svg polyline"));
check("trend line has 7 points", (trend.querySelector("polyline").getAttribute("points") || "").trim().split(" ").length === 7);
check("trend chart has 7 labelled points", trend.querySelectorAll("svg circle").length === 7 && trend.querySelectorAll("svg circle title").length === 7);
check("trend point titles carry exact demo counts", /Mon: 182 demo decisions/.test(trend.textContent) && /Sun: 87 demo decisions/.test(trend.textContent));
check("trend chart has an accessible label", /Line chart: demo triage decisions/.test(trend.querySelector("svg").getAttribute("aria-label") || ""));

// 19. v19.0 SOC Copilot page (demo Q&A only)
check("copilot page exists", !!d.getElementById("page-copilot"));
check("copilot nav button present", !!d.querySelector('#mainNav button[data-page="copilot"]'));
check("copilot has 5 preset question chips", d.querySelectorAll("#copilotChips [data-ask]").length === 5);
check("copilot input + ask button present", !!d.getElementById("copilotQ") && !!d.getElementById("copilotAsk"));
d.querySelector('#mainNav button[data-page="copilot"]').click();
check("copilot page opens via nav", d.getElementById("page-copilot").classList.contains("active"));
d.querySelector('[data-ask="worst"]').click();
check("worst-alert chip answers with SOC-1038", /SOC-1038/.test(d.getElementById("copilotAnswer").textContent) && /98%/.test(d.getElementById("copilotAnswer").textContent));
d.querySelector('[data-ask="honeypot"]').click();
check("honeypot chip answers with 3 simulated probes", /3 simulated probes/.test(d.getElementById("copilotAnswer").textContent));
check("free-text 'malware' answers from demo data", /SOC-1038/.test(win.XGO_SOC.askCopilot("tell me about the malware", false)));
check("free-text 'what is still open' lists open items", /4 demo alerts still need attention/.test(win.XGO_SOC.askCopilot("what is still open?", false)));
check("out-of-scope question gets the honest fallback", /only answer from the built-in demo queue/.test(win.XGO_SOC.askCopilot("is my home wifi hacked?", false)));
check("copilot page states no real network", /cannot see a real network/.test(d.getElementById("page-copilot").textContent));

// 20. v20.0 final polish: "/" shortcut, footer stamp, content-visibility
check("footer build stamp present and filled", !!d.getElementById("buildStamp") && /Opened locally/.test(d.getElementById("buildStamp").textContent));
check("footer documents the / shortcut", /press/.test(d.querySelector("footer").textContent) && /\//.test(d.querySelector("footer").textContent));
check("cards use content-visibility for rendering", /content-visibility:\s*auto/.test(html));
d.querySelector('#mainNav button[data-page="home"]').click();
d.dispatchEvent(new win.KeyboardEvent("keydown", { key: "/", bubbles: true, cancelable: true }));
check("pressing / jumps to triage and focuses search", d.getElementById("page-triage").classList.contains("active") && d.activeElement === d.getElementById("triageSearch"));
d.getElementById("triageSearch").value = "x";
d.getElementById("triageSearch").dispatchEvent(new win.KeyboardEvent("keydown", { key: "/", bubbles: true, cancelable: true }));
check("pressing / while typing does not hijack the search box", d.getElementById("triageSearch").value === "x");


// 21. v21.0 alignment pass + Weekly summary panel
check("alignment: cards are equal-height flex columns", /\.card\{display:flex;flex-direction:column\}/.test(html));
check("alignment: fixed desktop grid columns (g2/g3/g4)", /@media\(min-width:901px\)[\s\S]*?\.g4\{grid-template-columns:repeat\(4,1fr\)\}/.test(html));
check("alignment: header is a grid (logo / nav / toggle)", /\.topbar-in\{display:grid;grid-template-columns:auto 1fr auto/.test(html));
check("alignment: stat numbers share one line-height + min-height", /\.stat-num\{line-height:1\.15;min-height:40px/.test(html));
check("alignment: verdict-mix card uses a class, not inline flex", !!d.querySelector(".mix-card") && !/class="card" style="display:flex;gap:22px/.test(html));
check("alignment: donut text follows the theme (no hard-coded light fill)", !/fill="#f2f2f4"/.test(html) && /\.donut-num\{fill:var\(--text\)\}/.test(html));
check("alignment: triage search row is a grid, not a wrapping flex", !!d.querySelector(".triage-controls"));
check("alignment: feed rows do not overflow (last span flexes)", /\.feed li span:last-child\{flex:1;min-width:0\}/.test(html));
check("weekly summary panel present on Home", !!d.getElementById("weeklyPanel") && d.getElementById("page-home").contains(d.getElementById("weeklyPanel")));
check("weekly summary has 4 stat cards", d.querySelectorAll("#weeklyPanel .grid .card").length === 4);
check("weekly summary shows busiest day Thu / 231", /Busiest demo day/.test(d.getElementById("weeklyPanel").textContent) && /231 demo decisions/.test(d.getElementById("weeklyPanel").textContent));
check("weekly summary totals 1,184 demo decisions", /1,184/.test(d.getElementById("weeklyPanel").textContent));
check("weekly CSV + print buttons present", !!d.getElementById("weeklyCsv") && !!d.getElementById("weeklyPrint"));
check("weekly CSV header is v" + V + " demo-only", win.XGO_SOC_WEEKLY.buildWeeklyCsv().startsWith("# Xgo AI SOC Bot v" + V + " — weekly summary — demo data only"));
check("weekly CSV has 7 lines", win.XGO_SOC_WEEKLY.buildWeeklyCsv().split("\n").length === 7);
d.getElementById("weeklyCsv").click();
check("weekly CSV click notes it was local-only", /locally/.test(d.getElementById("weeklyNote").textContent));

// 22. v22.0 triage sorting by confidence
d.querySelector('#mainNav button[data-page="triage"]').click();
const confTh = Array.from(d.querySelectorAll("th")).find(th => th.textContent.trim() === "Confidence");
check("confidence heading is clickable (sort)", !!confTh && confTh.style.cursor === "pointer");
confTh.click();
check("sorting by confidence puts 99% first", d.querySelector("#alertTable tr").textContent.includes("SOC-1035"));
confTh.click();
check("sorting again reverses to 76% first", d.querySelector("#alertTable tr").textContent.includes("SOC-1039"));

// 23. v23.0 live-feed tag filter (pause first so ticks cannot add rows mid-check)
d.querySelector('#mainNav button[data-page="home"]').click();
if (!win.XGO_SOC.feedPaused()) d.getElementById("feedPause").click();
d.getElementById("feedFilter").value = "TRUE POSITIVE";
d.getElementById("feedFilter").dispatchEvent(new win.Event("change", { bubbles: true }));
const visibleFeed = Array.from(d.querySelectorAll("#liveFeed li")).filter(li => li.style.display !== "none");
check("feed filter TRUE POSITIVE shows only that tag", visibleFeed.length >= 1 && visibleFeed.every(li => li.textContent.includes("TRUE POSITIVE")));
d.getElementById("feedFilter").value = "all";
d.getElementById("feedFilter").dispatchEvent(new win.Event("change", { bubbles: true }));
check("feed filter All restores all 6 rows", Array.from(d.querySelectorAll("#liveFeed li")).filter(li => li.style.display !== "none").length === 6);
d.getElementById("feedPause").click();

// 24. v24.0 "?" shortcut help
check("shortcut help card present and hidden by default", !!d.getElementById("shortcutHelp") && d.getElementById("shortcutHelp").hidden === true);
d.dispatchEvent(new win.KeyboardEvent("keydown", { key: "?", bubbles: true, cancelable: true }));
check("pressing ? shows the shortcut help", d.getElementById("shortcutHelp").hidden === false);
d.dispatchEvent(new win.KeyboardEvent("keydown", { key: "?", bubbles: true, cancelable: true }));
check("pressing ? again hides the shortcut help", d.getElementById("shortcutHelp").hidden === true);

// 25-27. v25.0 system theme, v26.0 debounced search, v27.0 row highlight
check("theme follows system setting when nothing saved", /prefers-color-scheme: light/.test(html));
check("triage search is debounced (150 ms)", /setTimeout\(filterAlerts, 150\)/.test(html));
d.querySelector('#mainNav button[data-page="triage"]').click();
const firstRow = d.querySelector("#alertTable tr");
firstRow.click();
check("clicking an alert row highlights it", firstRow.classList.contains("selected"));
firstRow.click();
check("clicking again removes the highlight", !firstRow.classList.contains("selected"));

// 28. v28.0 weekly export/print wiring + v29.0 feed-pause keeps stats in step
check("weekly print button calls window.print", /weeklyPrint[\s\S]*?window\.print\(\)/.test(html));
check("version is v" + V + " in the footer", vRe.test(d.querySelector("footer").textContent));
check("no stale v20.0 version strings outside the climb history line", (html.match(/v20\.0/g) || []).length === 1);


// New specifications v1000.0 (28 Dec 2026): icon rail, banner, README
check("spec: left icon rail present with labelled buttons",
  d.querySelectorAll("#xgo-rail .xgo-rail-btn").length >= 9 &&
  Array.from(d.querySelectorAll("#xgo-rail .xgo-rail-btn")).every(b => b.getAttribute("aria-label")));
d.querySelector('#xgo-rail [data-rail-page="triage"]').click();
check("spec: rail Triage button opens triage page + aria-current",
  d.getElementById("page-triage").classList.contains("active") &&
  d.querySelector('#xgo-rail [data-rail-page="triage"]').getAttribute("aria-current") === "page");
d.querySelector('#xgo-rail [data-rail-page="home"]').click();
check("spec: rail Home button returns home", d.getElementById("page-home").classList.contains("active"));
check("spec: v1000.0 banner states honest limits + local/offline privacy",
  /v1000\.0/.test(d.getElementById("xgo-spec").textContent) &&
  /no real network viewing/i.test(d.getElementById("xgo-spec").textContent) &&
  /no facial recognition/i.test(d.getElementById("xgo-spec").textContent) &&
  /offline-first/i.test(d.getElementById("xgo-spec").textContent));
check("spec: rail CSS fixed left + scrolling + no-overflow phone guard",
  /\.xgo-rail\{position:fixed;left:0/.test(html) && /overflow-y:auto/.test(html) &&
  /body\{padding-left:56px\}/.test(html) && /@media \(max-width:480px\)/.test(html));
check("spec: README new-specifications section with guide/promo + rules", (() => {
  const r = fs.readFileSync(__dirname + "/README.md", "utf8");
  return /New specifications v1000\.0/.test(r) && /guide\.png/.test(r) && /promo\.mp4/.test(r) &&
    /ask first/i.test(r) && /moelzy merges/i.test(r) && /All Rights Reserved/.test(r);
})());

console.log("\n" + pass + " passed, " + fail + " failed, " + (pass + fail) + " total");
process.exit(fail ? 1 : 0);
