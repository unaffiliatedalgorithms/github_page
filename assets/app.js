// More robust URL resolution (works on HTTP/HTTPS; file:// still needs a local server)
const DATA_URL = new URL(
  "./data/projects.json",
  window.location.href,
).toString();

/** Utility: create element */
function el(tag, opts = {}) {
  const node = document.createElement(tag);
  if (opts.class) node.className = opts.class;
  if (opts.id) node.id = opts.id;
  if (opts.text) node.textContent = opts.text;
  if (opts.html) node.innerHTML = opts.html;
  if (opts.attrs)
    Object.entries(opts.attrs).forEach(
      ([k, v]) => v != null && node.setAttribute(k, v),
    );
  return node;
}

/** Utility: safe slug */
function slugify(str) {
  return (str || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/** Build middot-separated inline list */
function inlineList(nodes) {
  const frag = document.createDocumentFragment();
  nodes.forEach((node, i) => {
    if (i)
      frag.appendChild(
        el("span", { attrs: { "aria-hidden": "true" }, text: " · " }),
      );
    frag.appendChild(node);
  });
  return frag;
}

async function main() {
  let data;
  try {
    const res = await fetch(DATA_URL, { cache: "no-store" });
    if (!res.ok) throw new Error(`Failed to load data (${res.status})`);
    data = await res.json();
  } catch (err) {
    console.error(err);
    const fallback = el("p", {
      text: "Sorry, your project data could not be loaded.",
    });
    document.getElementById("content").appendChild(fallback);
    return;
  }

  // site header/footer from data.site (optional)
  const site = data.site || {};
  if (site.title) document.title = site.title;
  if (site.name) document.getElementById("site-title").textContent = site.name;
  if (site.homeHref) document.getElementById("site-title").href = site.homeHref;
  if (site.subtitle)
    document.getElementById("site-subtitle").textContent = site.subtitle;
  if (site.github) document.getElementById("footer-github").href = site.github;
  if (site.name) document.getElementById("footer-name").textContent = site.name;
  document.getElementById("year").textContent = new Date().getFullYear();

  const catList = Array.isArray(data.categories) ? data.categories.slice() : [];
  const projects = Array.isArray(data.projects) ? data.projects.slice() : [];

  // Build lookup from category id => {id, title}
  const catsById = new Map();
  catList.forEach((c) =>
    catsById.set(c.id || slugify(c.title), {
      id: c.id || slugify(c.title),
      title: c.title,
      description: c.description || "",
    }),
  );

  // Group projects by category
  const grouped = new Map();
  projects.forEach((p) => {
    const catId =
      p.category && catsById.has(p.category)
        ? p.category
        : p.category || "uncategorized";
    if (!grouped.has(catId)) grouped.set(catId, []);
    grouped.get(catId).push(p);
  });

  // Build nav (in declared order)
  const nav = document.getElementById("site-nav");
  catList.forEach((c) => {
    const a = el("a", { text: c.title, attrs: { href: `#${c.id}` } }); // <-- fixed
    nav.appendChild(a);
  });

  const contentMain = document.getElementById("content");
  const fragment = document.createDocumentFragment();

  // Render each category
  catList.forEach((cat) => {
    const section = el("section", { class: "category", id: cat.id });
    section.appendChild(el("h2", { class: "category-title", text: cat.title }));
    if (cat.description)
      section.appendChild(
        el("p", { class: "category-desc", text: cat.description }),
      );

    const list = el("ul", { class: "project-list" });
    const items = grouped.get(cat.id) || [];

    if (items.length === 0) {
      const empty = el("li", { class: "project-card" });
      empty.appendChild(el("p", { text: "No projects in this category yet." }));
      list.appendChild(empty);
    } else {
      items.forEach((p) => list.appendChild(renderProject(p)));
    }

    section.appendChild(list);
    fragment.appendChild(section);
  });

  contentMain.appendChild(fragment);
}

function renderProject(p) {
  const li = el("li", { class: "project-card" });

  // Title (links to first link with type === 'page' or to localPath, else plain)
  const title = el("h3", { class: "project-title" });
  // Determine primary link: use full localPath if provided (can be internal or external), else a link of type 'page', else first link
  let primaryHref = null;
  if (p.localPath) {
    primaryHref = p.localPath; // can be empty, relative, or full URL
  } else if (Array.isArray(p.links)) {
    const pageLink = p.links.find(
      (l) => (l.type || "").toLowerCase() === "page",
    );
    primaryHref = pageLink ? pageLink.url : p.links[0]?.url || null;
  }

  if (primaryHref) {
    const a = el("a", { text: p.title, attrs: { href: primaryHref } });
    title.appendChild(a);
  } else {
    title.textContent = p.title;
  }
  li.appendChild(title);

  if (p.blurb)
    li.appendChild(el("p", { class: "project-blurb", text: p.blurb }));

  // Links (0+)
  const linkNodes = [];
  if (Array.isArray(p.links)) {
    p.links.forEach((link) => {
      if (!link || !link.url || !link.label) return;
      const a = el("a", {
        class: "project-link",
        text: link.label,
        attrs: { href: link.url },
      });
      linkNodes.push(a);
    });
  }

  // Meta (array of strings OR key/value object)
  const metaBits = [];
  if (Array.isArray(p.meta)) metaBits.push(...p.meta);
  else if (p.meta && typeof p.meta === "object") {
    Object.entries(p.meta).forEach(([k, v]) => metaBits.push(`${k}: ${v}`)); // <-- fixed
  }

  if (linkNodes.length || metaBits.length) {
    const meta = el("p", { class: "project-meta" });
    const nodes = [];
    nodes.push(...linkNodes);
    metaBits.forEach((txt) => nodes.push(el("span", { text: txt })));
    meta.appendChild(inlineList(nodes));
    li.appendChild(meta);
  }

  return li;
}

main();
