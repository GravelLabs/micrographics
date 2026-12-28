// All illustrations are sibling files. Double-clicking the sheet works offline
// and sends nothing to the editor until someone follows a link.
export function sheet(results) {
  const [r, g, b] = results[0].ink
    .slice(1)
    .match(/../g)
    .map((hex) => parseInt(hex, 16));
  const paper =
    0.21 * r + 0.72 * g + 0.07 * b > 155 ? "#202125" : "transparent";
  const title = results[0].recipe.tuning.brand.replaceAll("&", "&amp;");
  const tiles = results
    .map(({ recipe, editUrl }) => {
      const format = recipe.tuning.format;
      const file = format.toLowerCase() + ".svg";
      const url = editUrl.replaceAll("&", "&amp;");
      return `<article><a href="${url}"><img alt="${format}" src="${file}"></a>
    <footer><a href="${url}">Edit ${format} ↗</a><a href="${file}" download>SVG ↓</a></footer></article>`;
    })
    .join("\n");
  return `<!doctype html><html lang="en"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <title>${title} / Tabi Micrographics</title><style>
  body{background:#f6f5ef;color:#141414;font:15px Arial,sans-serif;margin:4vw}
  nav,footer{display:flex;align-items:center;justify-content:space-between;gap:14px}
  nav{border-bottom:2px solid;padding-bottom:16px;font-weight:bold}
  h1{font-size:clamp(32px,7vw,104px);letter-spacing:-.065em;margin:4vw 0;overflow-wrap:anywhere}
  main{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3vw}
  img{display:block;width:100%;background:${paper}}
  footer{font-size:14px;border-top:1px solid;margin-top:20px;padding:12px 0}
  a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}
  @media(max-width:850px){main{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media(max-width:440px){main{grid-template-columns:1fr}}
  </style><nav><a href="https://www.tabi.sh/micrographics">Tabi Micrographics</a><code>#${String(results[0].recipe.seed).padStart(6, "0")}</code></nav>
  <h1>${title}</h1><main>${tiles}</main>
  <p>Edit a design in Tabi or download its SVG. Edit links include the design text and settings.</p>
  </html>`;
}
