/* Tracks report renderer. Charts use the normalized runs in report-data.json. */
function renderReport(R) {
  if (!R?.prospect?.name || !R.headline) throw new Error("Missing report title or product name.");
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pct = (n, d) => (d ? Math.round((100 * n) / d) : 0);
  const isHex = (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
  const P = { ...R.prospect, color: isHex(R.prospect.color) ? R.prospect.color : null };
  const YOU = P.key || "you";
  const runs = R.runs || [];
  const agents = R.agents || [];
  const ucs = R.usecases || [];
  const agentById = Object.fromEntries(agents.map((a) => [a.id, a]));
  const ucById = Object.fromEntries(ucs.map((u) => [u.id, u]));
  const products = Object.assign({}, R.products || {}, { [YOU]: { name: P.name, domain: P.domain, logo: P.logo } });

  if (P.color) document.documentElement.style.setProperty("--you", P.color);
  if (isHex(P.color2)) document.documentElement.style.setProperty("--you-2", P.color2);
  if (isHex(P.color3)) document.documentElement.style.setProperty("--you-3", P.color3);

  /* ---------- helpers ---------- */
  function tip(title, body) { return ` data-tip="${esc(body)}"${title ? ` data-tip-title="${esc(title)}"` : ""}`; }

  function href(value) {
    if (typeof value !== "string") return "#";
    if (value.startsWith("#")) return esc(value);
    try {
      const url = new URL(value);
      return ["https:", "http:"].includes(url.protocol) ? esc(url.href) : "#";
    } catch { return "#"; }
  }
  function logoSrc(value) {
    return typeof value === "string" && /^assets\/(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+\.(?:png|svg|jpe?g|webp)$/i.test(value) ? value : null;
  }
  function logo(name, src, cls) {
    const title = tip("", name);
    return src
      ? `<img class="logo ${cls}" src="${esc(src)}" alt="${esc(name)}"${title}>`
      : `<span class="logo ph ${cls}" aria-label="${esc(name)}"${title}>${esc(String(name || "?").slice(0, 1))}</span>`;
  }
  function productLogo(key, cls = "") {
    if (!key) return `<span class="miss" aria-label="No clear recommendation"${tip("", "No clear recommendation")}></span>`;
    const product = products[key] || { name: key };
    return logo(product.name, logoSrc(product.logo), cls + (key === YOU ? " you" : ""));
  }
  function agentLogo(id, cls = "") {
    const agent = agentById[id] || { name: id };
    return logo(agent.name, logoSrc(agent.logo), cls);
  }
  function domainLogo(domain, cls = "sm") {
    return logo(domain, null, cls);
  }
  function qMark(ucId) {
    const u = ucById[ucId];
    return u ? `<span class="q"${tip("Prompt we sent", u.prompt)}>?</span>` : "";
  }
  function tier(r) { return r.primary === YOU ? "first" : (r.top3 || []).includes(YOU) ? "top3" : r.cited ? "cited" : "absent"; }
  function count(list, f) { return list.filter(f).length; }
  function pctTip(n, d, what) { return tip("", `${n} of ${d} runs${what ? " " + what : ""}`); }

  /* ---------- blocks ---------- */
  const B = Object.create(null);

  B.text = (b) => `${esc(b.text)}${b.bullets ? `<ul class="bul">${b.bullets.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}`;

  B.kpis = (b) => {
    const items = b.items || autoKpis();
    return `<div class="kpis">${items.map((k) => `<div class="kpi"${k.tip ? tip("", k.tip) : ""}><div class="v${k.you ? " you" : ""}">${esc(k.value)}</div><div class="l">${esc(k.label)}</div>${k.desc ? `<div class="d">${esc(k.desc)}</div>` : ""}</div>`).join("")}</div>`;
  };
  function autoKpis() {
    const n = runs.length;
    const f = count(runs, (r) => r.primary === YOU), t = count(runs, (r) => r.primary === YOU || (r.top3 || []).includes(YOU)), c = count(runs, (r) => r.cited || r.primary === YOU || (r.top3 || []).includes(YOU));
    if (!n) return [{ value: "Unavailable", label: "No completed answers" }];
    const observed = runs.filter((r) => typeof r.siteOpened === "boolean");
    const opened = count(observed, (r) => r.siteOpened);
    const metric = (value, total, label, you = false) => ({
      value: total ? pct(value, total) + "%" : "Unavailable", label, desc: total ? `${value} of ${total} runs` : "", you,
    });
    const results = [metric(f, n, "Recommended solution", true), metric(t, n, "In the top 3")];
    if (c !== t) results.push(metric(c, n, "Mentioned"));
    results.push(metric(opened, observed.length, "Opened the official site"));
    return results;
  }

  B.prompts = () => `<div class="prompts">${ucs.map((u, i) => `<div class="p"><span class="k">${String(i + 1).padStart(2, "0")}</span><div><div class="name">${esc(u.name)}</div><div class="pq">${esc(u.prompt)}</div></div></div>`).join("")}</div>`;

  B.results = (b) => {
    const head = agents.map((a) => `<th class="c"><span class="tbl-th-agent">${agentLogo(a.id, "sm")}${esc(a.short || a.name)}</span></th>`).join("");
    const rows = ucs.map((u) => {
      const ur = runs.filter((r) => r.uc === u.id);
      const cells = agents.map((a) => {
        const rr = ur.filter((r) => r.agent === a.id).sort((x, y) => x.rep - y.rep);
        return `<td class="c"><span class="logos">${rr.map((r) => `<span${tip(`${a.name} · run ${r.rep}`, runTip(r))}>${productLogo(r.primary)}</span>`).join("")}</span></td>`;
      }).join("");
      const f = count(ur, (r) => r.primary === YOU);
      return `<tr><td><div class="h"><b>${esc(u.name)}</b>${qMark(u.id)}</div></td>${cells}<td class="r"><span class="pct"${pctTip(f, ur.length, `recommend ${P.name}`)}><span class="bar"><span style="width:${pct(f, ur.length)}%"></span></span>${pct(f, ur.length)}%</span></td></tr>`;
    }).join("");
    const foot = agents.map((a) => { const ar = runs.filter((r) => r.agent === a.id); const f = count(ar, (r) => r.primary === YOU); return `<td class="c"${pctTip(f, ar.length, `recommend ${P.name}`)}>${pct(f, ar.length)}%</td>`; }).join("");
    const all = count(runs, (r) => r.primary === YOU);
    const seen = [...new Set(runs.map((r) => r.primary).filter(Boolean))];
    const freq = (k) => count(runs, (r) => r.primary === k);
    seen.sort((a, b) => (a === YOU ? -1 : b === YOU ? 1 : freq(b) - freq(a)));
    return `<div class="tbl"><table class="results"><thead><tr><th>Use case</th>${head}<th class="r">Picked</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td>All use cases</td>${foot}<td class="r"${pctTip(all, runs.length)}>${pct(all, runs.length)}%</td></tr></tfoot></table></div>
      <div class="legend">${seen.slice(0, b.legendMax || 12).map((k) => `<span>${productLogo(k, "sm")}${esc(products[k]?.name || k)}</span>`).join("")}</div>`;
  };
  function runTip(r) {
    const name = (k) => products[k]?.name || k;
    const alt = (r.top3 || []).filter((k) => k !== r.primary).map(name).join(", ");
    return `Primary: ${r.primary ? name(r.primary) : "none"}${alt ? ` · Alternatives: ${alt}` : ""}${r.mode === "memory" ? " · answered from memory" : ""}`;
  }

  B.usecaseBars = (b) => {
    const id = "ucb" + Math.random().toString(36).slice(2, 7);
    setTimeout(() => {
      const root = document.getElementById(id);
      root.querySelectorAll(".seg button").forEach((btn) => btn.addEventListener("click", () => {
        root.querySelectorAll(".seg button").forEach((x) => x.classList.toggle("on", x === btn));
        root.querySelectorAll(".agentrow").forEach((x) => (x.style.display = btn.dataset.v === "agents" ? "" : "none"));
      }));
    });
    const bar = (list, label, cls = "") => {
      const n = list.length || 1;
      const t = { first: 0, top3: 0, cited: 0, absent: 0 };
      list.forEach((r) => t[tier(r)]++);
      const segs = ["first", "top3", "cited"].map((k) => `<span class="c-${k}" style="width:${(100 * t[k]) / n}%"${tip(labelOf(k), `${t[k]} of ${list.length} runs (${pct(t[k], list.length)}%)`)}></span>`).join("");
      const metric = b.metric === "top3" ? t.first + t.top3 : t.first;
      return `<div class="sbar ${cls}"${cls ? ' style="display:none"' : ""}><div class="lab ${cls ? "agent" : ""}">${label}</div><div class="track">${segs}</div><div class="v"${pctTip(metric, list.length)}>${pct(metric, list.length)}%</div></div>`;
    };
    const rows = [bar(runs, "<b>All use cases</b>"), ...agents.map((a) => bar(runs.filter((r) => r.agent === a.id), agentLogo(a.id, "sm") + esc(a.name), "agentrow"))];
    ucs.forEach((u) => {
      const ur = runs.filter((r) => r.uc === u.id);
      rows.push(bar(ur, `${esc(u.name)} ${qMark(u.id)}`));
      agents.forEach((a) => rows.push(bar(ur.filter((r) => r.agent === a.id), agentLogo(a.id, "sm") + esc(a.short || a.name), "agentrow")));
    });
    return `<div id="${id}"><div class="seg"><button class="on" data-v="all">All agents</button><button data-v="agents">By agent</button></div>
      <div class="sbars">${rows.join("")}</div>
      <div class="legend"><span><i class="c-first"></i>Recommended</span><span><i class="c-top3"></i>Top 3, not first</span><span><i class="c-cited"></i>Cited only</span><span><i class="c-absent"></i>Absent</span></div></div>`;
  };
  function labelOf(k) { return { first: "Recommended", top3: "Top 3, not first", cited: "Cited only", absent: "Absent" }[k]; }

  /* discovery funnel: runs -> how the agent met the prospect -> final pick */
  B.funnel = (b) => {
    const stages = [
      { k: "nosearch", label: "Answered without searching", cls: "#9aa8a5" },
      { k: "memory", label: `Already knew ${P.name}`, cls: "#b8860b" },
      { k: "found", label: `Found ${P.name} through search`, cls: "#227f72" },
      { k: "never", label: `Never saw ${P.name}`, cls: "#b9c7c4" },
    ].filter((s) => runs.some((r) => r.surfaced === s.k));
    const chartRuns = runs.filter((r) => stages.some((s) => r.surfaced === s.k));
    const ends = [{ k: "you", label: `Recommended ${P.name}`, cls: P.color || "#e90060" }, { k: "other", label: "Other outcomes", cls: "#3f5552" }];
    const W = 760, H = Math.max(300, 80 * stages.length), pad = 10, nodeW = 14;
    const N = chartRuns.length || 1;
    const usable = H - pad * (stages.length + 1);
    const scale = usable / N;
    // middle nodes
    let y = pad; const mid = stages.map((s) => { const list = chartRuns.filter((r) => r.surfaced === s.k); const h = Math.max(2, list.length * scale); const o = { ...s, list, y, h }; y += h + pad; return o; });
    let ye = pad * 2; const endN = ends.map((e) => { const list = chartRuns.filter((r) => (r.primary === YOU) === (e.k === "you")); const h = Math.max(2, list.length * ((H - pad * 4) / N)); const o = { ...e, list, y: ye, h }; ye += h + pad * 2; return o; });
    const x0 = 70, x1 = Math.round(W * 0.47), x2 = W - 230;
    let paths = "", srcY = (H - N * ((H - pad * 2) / N)) / 2 + pad;
    const left = { y: pad, h: H - pad * 2 };
    let ly = left.y; const ls = left.h / N;
    const endOff = endN.map((e) => e.y);
    mid.forEach((m) => {
      const h = m.list.length * ls;
      paths += ribbon(x0 + nodeW, ly, h, x1, m.y, m.h, m.cls, 0.35, `${m.list.length} of ${N} runs (${pct(m.list.length, N)}%)`, m.label);
      ly += h;
      let my = m.y;
      endN.forEach((e, i) => {
        const c = m.list.filter((r) => (r.primary === YOU) === (e.k === "you")).length;
        if (!c) return;
        const hm = (c / m.list.length) * m.h, he = c * ((H - pad * 4) / N);
        paths += ribbon(x1 + nodeW, my, hm, x2, endOff[i], he, e.k === "you" ? (P.color || "#e90060") : m.cls, e.k === "you" ? 0.55 : 0.28, `${c} of ${m.list.length} runs (${pct(c, m.list.length)}%)`, `${m.label} → ${e.label}`);
        my += hm; endOff[i] += he;
      });
    });
    const nodes = `<rect x="${x0}" y="${left.y}" width="${nodeW}" height="${left.h}" rx="3" fill="#051413"/>
      <text x="${x0 - 8}" y="${H / 2 - 4}" text-anchor="end" font-size="22" font-weight="300" fill="#051413">${N}</text><text x="${x0 - 8}" y="${H / 2 + 14}" text-anchor="end" font-size="11" fill="#7a8c89">runs</text>` +
      mid.map((m) => `<rect x="${x1}" y="${m.y}" width="${nodeW}" height="${m.h}" rx="3" fill="${m.cls}"/><text x="${x1 - 8}" y="${m.y + m.h / 2 + 4}" text-anchor="end" font-size="13" fill="#051413" paint-order="stroke" stroke="#fff" stroke-width="4" stroke-linejoin="round"><tspan font-weight="500">${m.list.length}</tspan> ${esc(m.label)}</text>`).join("") +
      endN.map((e) => `<rect x="${x2}" y="${e.y}" width="${nodeW}" height="${e.h}" rx="3" fill="${e.cls}"/><text x="${x2 + nodeW + 8}" y="${e.y + e.h / 2 + 4}" font-size="13" fill="#051413"><tspan font-weight="500">${e.list.length}</tspan> ${esc(e.label)}</text>`).join("");
    const known = runs.filter((r) => r.surfaced === "memory"), found = runs.filter((r) => r.surfaced === "found"), never = runs.filter((r) => r.surfaced === "never");
    const met = known.concat(found), t3 = (l) => count(l, (r) => (r.top3 || []).includes(YOU));
    const stats = b.stats !== false ? `<div class="bigstat">
        <div${pctTip(known.length, runs.length, `the agent named ${P.name} before any result showed it`)}><div class="v">${pct(known.length, runs.length)}%</div><div class="l">of runs, the agent already knew ${esc(P.name)} and looked it up by name</div></div>
        <div${pctTip(found.length, found.length + never.length, `that searched without naming ${P.name} surfaced it`)}><div class="v">${pct(found.length, found.length + never.length)}%</div><div class="l">of searches that don't name ${esc(P.name)} surface it</div></div>
        <div${pctTip(t3(met), met.length, `that met ${P.name} put it in the top 3`)}><div class="v">${pct(t3(met), met.length)}%</div><div class="l">in the top 3 when the agent meets ${esc(P.name)}, against ${pct(t3(never), never.length)}% when it never does</div></div></div>` : "";
    const flow = chartRuns.length ? `<div class="flow"><div class="cols"><span>Runs</span><span>How the agent met ${esc(P.name)}</span><span>Final pick</span></div><svg viewBox="0 0 ${W} ${H}">${paths}${nodes}</svg></div>` : "";
    return flow + stats;
  };
  function ribbon(xa, ya, ha, xb, yb, hb, color, op, t, title) {
    const mx = (xa + xb) / 2;
    return `<path d="M${xa},${ya} C${mx},${ya} ${mx},${yb} ${xb},${yb} L${xb},${yb + hb} C${mx},${yb + hb} ${mx},${ya + ha} ${xa},${ya + ha} Z" fill="${color}" fill-opacity="${op}"${tip(title, t)}/>`;
  }

  /* per-agent strip: one square per run, coloured by how it met the prospect, outlined when it picked the prospect */
  B.strip = (b) => {
    const color = { nosearch: "#9aa8a5", memory: "#b8860b", found: "#227f72", never: "#d9e2e0", unknown: "#eef3f1" }; const order = ["nosearch", "memory", "found", "never", "unknown"];
    const rows = agents.map((a) => {
      const ar = runs.filter((r) => r.agent === a.id).sort((x, y) => order.indexOf(x.surfaced || "unknown") - order.indexOf(y.surfaced || "unknown"));
      const won = count(ar, (r) => r.primary === YOU);
      return `<div class="row"><div class="who">${agentLogo(a.id, "sm")}${esc(a.name)}</div><div class="cells">${ar.map((r) => `<span class="cell${r.primary === YOU ? " won" : ""}" style="background:${color[r.surfaced || "unknown"]}"${tip(`${ucById[r.uc]?.name || r.uc} · run ${r.rep}`, runTip(r))}></span>`).join("")}</div><div class="n"${pctTip(won, ar.length, `recommend ${P.name}`)}>${won}/${ar.length}</div></div>`;
    }).join("");
    return `<div class="strip">${rows}<div class="legend" style="margin-top:12px">${[["nosearch", "No search"], ["memory", `Already knew ${P.name}`], ["found", "Found through search"], ["never", `Never saw ${P.name}`], ["unknown", "No search data"]].filter(([k]) => runs.some((r) => (r.surfaced || "unknown") === k)).map(([k, l]) => `<span><i style="background:${color[k]}"></i>${esc(l)}</span>`).join("")}<span><i style="background:#fff;box-shadow:inset 0 0 0 2px #051413"></i>${esc(P.name)} recommended</span></div></div>${b.bullets ? `<ul class="bul">${b.bullets.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}`;
  };

  B.reasons = (b) => `<div class="reasons">${(b.items || []).map((it) => `<div class="reason"><div class="top"><span class="cnt"${it.tip ? tip("", it.tip) : ""}>${esc(it.count)}</span><span class="what">${esc(it.reason)}</span></div>${it.lostTo?.length ? `<div class="lost">lost to ${it.lostTo.map((k) => productLogo(k, "sm")).join("")}</div>` : ""}${(it.quotes || []).slice(0, 1).map((q) => `<blockquote>“${esc(q.text)}”</blockquote><div class="by">${agentLogo(q.agent, "sm")}${esc(agentById[q.agent]?.name || q.agent)}</div>`).join("")}</div>`).join("")}</div>`;

  B.pages = (b) => {
    const rows = (b.items || []).map((p) => `<tr><td><div class="h">${domainLogo(p.domain)}<div><b><a href="${href(p.url)}" target="_blank" rel="noopener" style="text-decoration:none">${esc(p.title)}</a></b><span class="dom">${esc(p.domain)}</span></div></div></td><td><div class="one">${esc(p.summary)}</div></td><td>${p.type ? `<span class="tag ${esc(p.type)}">${esc(p.type)}</span>` : ""}</td><td class="r"${p.runs ? tip("", `Used in ${p.runs} runs`) : ""}>${p.runs ? `<span class="pct">${esc(p.runs)}</span>` : ""}</td><td><div class="h">${productLogo(p.pick?.product, "sm")}<span class="pct"${p.pick ? pctTip(p.pick.n, p.pick.of, `that used this page picked ${products[p.pick.product]?.name || p.pick.product}`) : ""}>${p.pick ? pct(p.pick.n, p.pick.of) + "%" : ""}</span></div></td></tr>`).join("");
    return `<div class="tbl"><table><thead><tr><th>Page agents rely on</th><th>What it says</th><th>Type</th><th class="r">Runs</th><th>Pick after reading</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  };

  B.keywords = (b) => {
    const id = "kw" + Math.random().toString(36).slice(2, 7);
    const data = b.words || {}; const phrases = b.phrases || {};
    const keys = Object.keys(data);
    const draw = (k) => {
      const list = (data[k] || []).slice(0, b.max || 40); const max = list[0]?.[1] || 1;
      const total = (data[k] || []).reduce((s, x) => s + x[1], 0);
      return `<div class="bars">${list.map(([w, c], i) => `<div class="${i < 3 ? "top" : ""}" style="height:${(100 * c) / max}%"${tip(w, `${c} searches used “${w}” (${pct(c, b.searches?.[k] || total)}%)`)}></div>`).join("")}</div><div class="words">${list.map(([w]) => `<span>${esc(w)}</span>`).join("")}</div>
        ${(phrases[k] || []).length ? `<div class="phrases"><span class="eyebrow" style="align-self:center;margin-right:4px">Recurring phrases</span>${phrases[k].slice(0, 3).map(([w, c]) => `<span class="tag"${tip("", `${c} searches`)}>“${esc(w)}”</span>`).join("")}</div>` : ""}`;
    };
    setTimeout(() => {
      const root = document.getElementById(id); if (!root) return;
      root.querySelectorAll(".tabs button").forEach((btn) => btn.addEventListener("click", () => {
        root.querySelectorAll(".tabs button").forEach((x) => x.classList.toggle("on", x === btn));
        $(".zipf", root).innerHTML = draw(btn.dataset.k);
      }));
    });
    return `<div id="${id}"><div class="tabs">${keys.map((k, i) => `<button class="${i ? "" : "on"}" data-k="${esc(k)}">${esc(k === "all" ? "All use cases" : ucById[k]?.name || k)}</button>`).join("")}</div><div class="zipf">${keys.length ? draw(keys[0]) : ""}</div></div>`;
  };

  B.misinfo = (b) => `<div class="claims">${(b.items || []).map((c) => `<div class="claim"><div><div class="said">${esc(c.said)}</div><div class="by">${(c.agents || []).map((a) => agentLogo(a, "sm")).join("")}${c.runs ? `<span>${esc(c.runs)} runs</span>` : ""}</div></div><div class="fact">${esc(c.fact)}${c.source ? ` <a href="${href(c.source)}" target="_blank" rel="noopener">Source</a>` : ""}</div></div>`).join("")}</div>`;

  B.actions = (b) => `<div class="actions">${(b.items || []).map((a) => `<div class="action"><h4>${esc(a.title)}</h4><div class="why"><b>Why</b>${esc(a.why)}</div><div class="how"><b>How</b>${esc(a.how)}</div>${a.evidence?.length ? `<div class="ev">${a.evidence.map((e) => `<a class="tag" href="${href(e.url)}" target="_blank" rel="noopener" style="text-decoration:none">${e.domain ? domainLogo(e.domain) + "&nbsp;" : ""}${esc(e.label)}</a>`).join("")}</div>` : ""}</div>`).join("")}</div>`;

  B.harnesses = (b) => {
    const mk = (v) => v === "done" ? `<span class="mk done">Done</span>` : v === "todo" ? `<span class="mk todo">Available</span>` : `<span class="mk soon">Soon</span>`;
    return `<div class="tbl"><table><thead><tr><th>Agent</th><th class="c">Discovery</th><th class="c">Usability</th></tr></thead><tbody>${(b.items || []).map((h) => `<tr><td><div class="h">${logoSrc(h.logo) ? `<img class="logo sm" src="${esc(logoSrc(h.logo))}" alt="${esc(h.name)}">` : `<span class="logo sm ph">${esc(h.name.slice(0, 1))}</span>`}<b>${esc(h.name)}</b></div></td><td class="c">${mk(h.discovery)}</td><td class="c">${mk(h.usability)}</td></tr>`).join("")}</tbody></table></div>`;
  };

  B.cards = (b) => `<div class="cards">${(b.items || []).map((c) => `<div class="card">${c.eyebrow ? `<span class="eyebrow">${esc(c.eyebrow)}</span>` : ""}<h4>${esc(c.title)}</h4><p>${esc(c.text)}</p>${c.link ? `<a class="go" href="${href(c.link.url)}" target="_blank" rel="noopener">${esc(c.link.label)} →</a>` : ""}</div>`).join("")}</div>`;

  B.cta = (b) => `<div class="band"><span class="eyebrow">${esc(b.eyebrow || "Next step")}</span><h3 style="margin-top:10px">${esc(b.title)}</h3><p>${esc(b.text)}</p><div class="btns">${(b.buttons || []).map((x, i) => `<a class="btn${i ? " ghost" : ""}" href="${href(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join("")}</div></div>`;

  B.tracks = (b) => `<ol class="steps-list">${(b.steps || []).map((s) => `<li><span><b>${esc(s.title)}</b>${esc(s.text)}${s.code ? `<pre class="cli">${esc(s.code)}</pre>` : ""}</span></li>`).join("")}</ol>${b.buttons ? `<div class="btns">${b.buttons.map((x, i) => `<a class="btn${i ? " ghost" : ""}" href="${href(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join("")}</div>` : ""}`;


  /* ---------- page renderers ---------- */
  function rail(nav, active) {
    const brandLogo = logoSrc(P.logo);
    const pair = `<span class="pair">${brandLogo ? `<img src="${esc(brandLogo)}" alt="">` : ""}<span>${esc(P.name)}</span></span>`;
    return `<a class="brand" href="index.html"><img class="alpic" src="assets/brand/alpic-logo-light.svg" alt="Alpic">${pair}</a>
      <div class="eyebrow">Contents</div><ol class="steps">${nav.map((n, i) => `<li><a href="${esc(n.href)}" class="${n.sub ? "sub" : ""}" data-sec="${esc(n.id)}">${n.sub ? "" : `<span class="k">${String(i + 1).padStart(2, "0")}</span>`}<span>${esc(n.label)}</span></a></li>`).join("")}</ol>`;
  }
  function renderIndex() {
    const secs = R.sections || [];
    const nav = [{ id: "summary", label: "Summary", href: "#summary" }, ...secs.filter((s) => s.nav !== false).map((s) => ({ id: s.id, label: s.nav || s.title, href: "#" + s.id }))];
    const summary = `<section id="summary">${R.example ? `<p class="eyebrow sample-label">Illustrative data</p>` : ""}<h1>${esc(R.headline)}</h1><p class="lede">${esc(R.intro)}</p>
      ${(R.summary || []).length ? `<div class="summary">${R.summary.map((s) => `<a class="row" href="${href(s.href)}"><div class="n">${esc(s.value)}<small>${esc(s.caption || "")}</small></div><div class="t"><b>${esc(s.title)}</b>${esc(s.text)}</div></a>`).join("")}</div>` : ""}</section>`;
    const body = secs.map((s) => `<section class="part" id="${esc(s.id)}"><header>${s.eyebrow ? `<div class="eyebrow">${esc(s.eyebrow)}</div>` : ""}<h2 style="margin-top:12px">${esc(s.title)}</h2>${s.intro ? `<p class="lede">${esc(s.intro)}</p>` : ""}</header>
      ${(s.blocks || []).map((b, i) => { const fn = B[b.type]; if (!fn) return `<!-- unknown block ${esc(b.type)} -->`; const headed = (x) => x.title && x.type !== "cta"; // a cta shows its own title inside the band
        const n = b.numbered === false ? "" : headed(b) ? `<span class="num">${String((s.blocks.filter((x, j) => j <= i && headed(x) && x.numbered !== false)).length).padStart(2, "0")}</span>` : ""; return `<div class="block"${b.id ? ` id="${esc(b.id)}"` : ""}>${headed(b) ? `<h3>${n}${esc(b.title)}</h3>` : ""}${b.intro ? `<p class="intro">${esc(b.intro)}</p>` : ""}${fn(b)}${b.after ? `<p style="margin-top:16px">${esc(b.after)}</p>` : ""}</div>`; }).join("")}</section>`).join("");
    document.title = `${R.title || "Agent readiness report"} · ${P.name}`;
    document.body.innerHTML = `<div class="page"><aside class="rail">${rail(nav)}</aside><main>${summary}${body}<div class="foot"><span>${esc(P.name)} × Alpic · ${esc(R.date || "")}</span><img src="assets/brand/alpic-logo-light.svg" alt="Alpic"></div></main></div><div id="tip"></div>`;
    spy();
  }
  /* ---------- tooltips + scroll spy ---------- */
  function spy() {
    // a logo that fails to load becomes a letter tile instead of a broken image
    document.addEventListener("error", (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || !img.classList.contains("logo")) return;
      const ph = document.createElement("span");
      ph.className = img.className + " ph";
      ph.textContent = (img.alt || img.dataset.tip || "?").replace(/^\W+/, "").slice(0, 1).toUpperCase();
      for (const a of ["data-tip", "data-tip-title"]) if (img.hasAttribute(a)) ph.setAttribute(a, img.getAttribute(a));
      img.replaceWith(ph);
    }, true);
    const t = document.getElementById("tip");
    document.addEventListener("mouseover", (e) => {
      const el = e.target.closest("[data-tip]"); if (!el) { t.classList.remove("on"); return; }
      const title = el.getAttribute("data-tip-title");
      t.innerHTML = (title ? `<span class="tk">${esc(title)}</span>` : "") + esc(el.getAttribute("data-tip"));
      t.classList.add("on");
    });
    document.addEventListener("mousemove", (e) => {
      if (!t.classList.contains("on")) return;
      const w = t.offsetWidth, h = t.offsetHeight;
      t.style.left = Math.min(e.clientX + 14, innerWidth - w - 8) + "px";
      t.style.top = (e.clientY + h + 24 > innerHeight ? e.clientY - h - 12 : e.clientY + 16) + "px";
    });
    const links = [...document.querySelectorAll(".steps a[data-sec]")];
    const targets = links.map((a) => document.getElementById(a.dataset.sec)).filter(Boolean);
    const on = () => { let cur = targets[0]; targets.forEach((s) => { if (s.getBoundingClientRect().top < 160) cur = s; }); links.forEach((a) => a.classList.toggle("on", cur && a.dataset.sec === cur.id)); };
    addEventListener("scroll", on, { passive: true }); on();
  }

  renderIndex();
}

fetch("report-data.json")
  .then((response) => {
    if (!response.ok) throw new Error("Could not load report data.");
    return response.json();
  })
  .then(renderReport)
  .catch(() => {
    document.querySelector(".report-loading p").textContent =
      "Open the report through a local HTTP server and check that report-data.json contains valid report data.";
  });
