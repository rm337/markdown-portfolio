import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const catalogPath = path.join(root, "portfolio.json");
const pixelsPath = path.join(root, "data", "pixels-portfolio.json");

const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
const pixels = JSON.parse(fs.readFileSync(pixelsPath, "utf8"));

function description(work) {
  if (work.type === "Photography") return `${work.title}, a black-and-white photograph from Robert Marleton's verified Pixels collection.`;
  if (work.type === "Functional Wood Art") return `${work.title}, a functional wood artwork from Robert Marleton's verified Pixels collection.`;
  return `${work.title}, an original artwork from the verified Inkspirations Studios Pixels collection.`;
}

const pixelsWorks = pixels.works.map((work) => {
  const printUrl = `https://pixels.com/featured/${work.slug}.html`;
  const src = `assets/images/portfolio/pixels/${work.image}`;
  return {
    type: work.type,
    medium: work.medium,
    title: work.title,
    category: work.category,
    collection: "Available on Pixels",
    src,
    thumb: src,
    printUrl,
    printHref: printUrl,
    printAvailable: true,
    originalAvailable: false,
    inquiryType: "prints",
    status: "Available on Pixels",
    price: "See Pixels for current pricing",
    source: "pixels",
    desc: description(work)
  };
});

const preservedWoodWorks = [
  {
    type: "Curved Wood Study",
    medium: "Painted Wood / Experimental Object",
    title: "Blue Current Curved Wood Study",
    category: "Wood Pieces",
    collection: "Functional and Experimental Wood",
    src: "assets/images/portfolio/coasters/curved-blue-object-coaster-study.jpg",
    thumb: "assets/images/portfolio/coasters/curved-blue-object-coaster-study.jpg",
    printUrl: "",
    printAvailable: false,
    originalAvailable: true,
    inquiryType: "originals",
    status: "Original inquiry",
    source: "local-wood",
    desc: "A tall curved painted-wood object photographed in the studio. It is an experimental object study, not a documented coaster or tile."
  },
  {
    type: "Painted Wood Panel",
    medium: "Painted Wood / Wall Art Study",
    title: "Blue Wave Wood Panel",
    category: "Wood Pieces",
    collection: "Functional and Experimental Wood",
    src: "assets/images/portfolio/coasters/blue-wave-wood-panel-functional-art.jpg",
    thumb: "assets/images/portfolio/coasters/blue-wave-wood-panel-functional-art.jpg",
    printUrl: "",
    printAvailable: false,
    originalAvailable: true,
    inquiryType: "originals",
    status: "Original inquiry",
    source: "local-wood",
    desc: "A rectangular painted wood panel with layered blue, gray, white, and warm curved marks. It is cataloged as a wall-art study, not a coaster or tile."
  },
  {
    type: "Burned Motion Study",
    medium: "Woodburning / Mixed Media",
    title: "Burned Motion / Razorback",
    category: "Wood Pieces",
    collection: "Functional and Experimental Wood",
    src: "assets/images/portfolio/red-motion-panel.jpg",
    thumb: "assets/images/portfolio/thumbs/red-motion-panel-thumb.jpg",
    printUrl: "",
    printAvailable: false,
    originalAvailable: true,
    inquiryType: "originals",
    status: "Original inquiry",
    source: "local-wood",
    desc: "A red motion study with a charging razorback form and a rough, energetic surface."
  }
];

const managedTitles = new Set([...pixelsWorks, ...preservedWoodWorks].map((work) => work.title));
const existing = (catalog.works || []).filter((work) => work.source !== "pixels" && !managedTitles.has(work.title));
catalog.updated = "2026-08-10";
catalog.note = "Public Inkspirations Studios portfolio, including the verified Pixels collection and functional wood artwork.";
catalog.works = [...pixelsWorks, ...preservedWoodWorks, ...existing];

fs.writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`Synced ${pixelsWorks.length} Pixels works and preserved ${preservedWoodWorks.length} local wood works; catalog now contains ${catalog.works.length} works.`);
