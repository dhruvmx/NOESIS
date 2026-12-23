import { item, place, project, connect, uid, type Store } from "./domain.ts";

export function sample(): Store {
  const p = project(
    "Urban heat & walking",
    "How does urban heat affect walkability?",
  );
  p.example = true;
  const groups = ["Urban climate", "Street design", "Fieldwork"].map(
    (title) => ({ id: uid(), title }),
  );
  p.groups = groups;
  const q = p.items[0];
  const website = item(
    "reference",
    "What are heat islands?",
    "The US Environmental Protection Agency describes why cities can be warmer than surrounding land. Street geometry, vegetation and the materials we walk on all affect the local environment.",
    {
      author: "US EPA",
      url: "https://www.epa.gov/heatislands/what-are-heat-islands",
      illustration: "blocks",
      group: groups[0].id,
      rights:
        "Original summary of EPA guidance. The generated cover illustrates city blocks.",
      tags: "urban climate, land use",
    },
  );
  const image = item(
    "image",
    "Tree-lined pedestrian street",
    "Concept image for a shaded walking route. Compare the continuity of shade on each side of the path.",
    {
      illustration: "promenade",
      rights: "AI-generated illustration. No verified location.",
      group: groups[1].id,
    },
  );
  const quote =
    "Temperature decreased nonlinearly with increasing canopy cover, with the greatest cooling when canopy cover exceeded 40%.";
  const study = item(
    "reference",
    "Tree canopy and daytime urban heat",
    "This study examines summer air temperatures in Madison, Wisconsin. The authors used mobile measurements and examined land cover at several distances.",
    {
      citationTitle:
        "Scale-dependent interactions between tree canopy cover and impervious surfaces reduce daytime urban heat during summer",
      author: "Ziter et al.",
      year: "2019",
      url: "https://doi.org/10.1073/pnas.1817561116",
      doi: "10.1073/pnas.1817561116",
      pages: [quote],
      rights:
        "Short abstract excerpt only. PNAS, 116(15), 7575–7580. Follow the DOI for the full article.",
      group: groups[0].id,
    },
  );
  const excerpt = item(
    "passage",
    "Cooling and tree cover",
    "The threshold is specific to this study. Test the role of shade along individual routes.",
    {
      anchor: { source: study.id, page: 1, start: 0, revision: 1, quote },
      group: groups[0].id,
      starred: true,
    },
  );
  const note = item(
    "note",
    "Fieldwork plan",
    "Compare two midday routes.\n\n- Mark gaps in tree cover\n- Record pavement type\n- Time each walk",
    { group: groups[2].id, tags: "walk audit" },
  );
  const data = item(
    "data",
    "Warming by study radius",
    "Modeled change in daytime air temperature as impervious cover rises from 0% to 100% at each radius. Estimates from Madison, Wisconsin. Ziter et al. (2019), PDF page 3, results for Fig. 2 E–H.",
    {
      chart: {
        labels: ["10 m", "30 m", "60 m", "90 m"],
        values: [0.5, 0.7, 1, 1.3],
        unit: "°C",
      },
      group: groups[0].id,
    },
  );
  p.items.push(website, image, study, excerpt, note, data);
  p.boxes = [
    place(q, 363, 94, 330, 194),
    place(website, 0, 6, 276, 244),
    place(image, 786, 0, 269, 218),
    place(note, 32, 338, 276, 217),
    place(excerpt, 372, 350, 320, 234),
    place(data, 769, 314, 290, 225),
  ];
  p.links = [
    connect(website.id, q.id, "Informs"),
    connect(image.id, q.id, "Illustrates"),
    connect(website.id, note.id, "Informs"),
    connect(excerpt.id, q.id, "Informs"),
    connect(note.id, excerpt.id),
    connect(excerpt.id, data.id),
    connect(data.id, study.id, "Derived from"),
    connect(excerpt.id, study.id, "Derived from"),
  ];
  p.brief =
    "## Where should we look for shade?\n\nA walking route can cross several different heat environments. [[cite:" +
    website.id +
    "]] Start by mapping long stretches of exposed pavement.\n\nIn Madison, daytime cooling was strongest above 40% canopy cover. [[cite:" +
    excerpt.id +
    "]] The study measured air temperature. To understand how shade affects route choices, we still need observations from pedestrians.";
  return { current: p.id, projects: [p] };
}
