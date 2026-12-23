import { Network } from "lucide-react";
import {
  uid,
  item,
  connect,
  project,
  place,
  type Project,
  type Item,
} from "./domain";
const walks = [
  [
    "Market Street",
    "fruit stalls",
    "Awnings",
    "Vendors leave the aisle clear for deliveries.",
  ],
  [
    "Library Square",
    "reading terrace",
    "Trees",
    "The old plane trees shade a row of moveable chairs.",
  ],
  [
    "West Canal",
    "towpath",
    "Waterfront",
    "The canal wall splits the path into two narrow lanes.",
  ],
  [
    "Hill Road",
    "clinic entrance",
    "Seating",
    "Visitors pause at the handrail before the steepest section.",
  ],
  [
    "Cedar School",
    "school gate",
    "Trees",
    "Families gather under the trees before the crossing opens.",
  ],
  [
    "Union Station",
    "taxi rank",
    "Transfers",
    "A line forms along the glass wall of the ticket hall.",
  ],
  [
    "Botanic Lane",
    "greenhouse",
    "Water access",
    "The only drinking fountain sits beyond the ticket gate.",
  ],
  [
    "Pier Avenue",
    "ferry ramp",
    "Waterfront",
    "The tidal ramp narrows where passengers collect luggage.",
  ],
  [
    "Orchard Park",
    "playground",
    "Seating",
    "Parents move benches into the shadow of the pavilion.",
  ],
  [
    "Civic Plaza",
    "steps",
    "Awnings",
    "Visitors wait in the shadow of the information kiosk.",
  ],
  [
    "Garden Way",
    "bakery",
    "Water access",
    "A refill tap faces the bicycle racks.",
  ],
  [
    "East Arcade",
    "bus shelter",
    "Transfers",
    "The shelter roof ends before the second boarding bay.",
  ],
];
const stops = [
  "Vendor arrivals|Canvas canopies|Produce queue|Delivery vans|Crate seats|Market tap|Back alley|Closing time|Stall widths|Fruit sellers",
  "Readers at dawn|Plane trees|Library doors|Zebra stripes|Reading chairs|Courtyard tap|Archive lane|Book returns|Chair clearance|Library staff",
  "Morning runners|Bridge shadow|Narrow lanes|Footbridge|Canal wall|Quayside tap|Upper bank|Towpath lights|Cobbles|Boat crews",
  "Clinic arrivals|Exposed slope|Intake line|Hill crest|Handrails|Waiting room|Gentle incline|Night shift|Slope gradient|Outpatients",
  "School run|Cedar crowns|Gate crowd|Crossing guard|Parent seats|Bottle refill|Side entrance|Evening clubs|Pram clearance|Caretakers",
  "First train|Glass canopy|Taxi line|Bus interchange|Platform seats|Station kiosks|Underpass|Late train|Luggage ramps|Commuters",
  "Gardeners|Leaf cover|Ticket gate|Garden path|Stone bench|Drinking fountain|Rose walk|Dusk tour|Gate width|Volunteers",
  "Ferry arrivals|Pier roof|Baggage claim|Boarding ramp|Deck chairs|Terminal tap|Low tide|Last boat|Ramp angle|Ferry staff",
  "First visitors|Orchard shade|Slide queue|Park entrance|Pavilion seats|Play fountain|Pond loop|Park closing|Play surface|Carers",
  "Office rush|Kiosk shadow|Service desk|Plaza crossing|Steps at noon|Civic tap|Column walk|After work|Step-free path|Office staff",
  "Bread delivery|Shop awning|Bakery line|Cycle lane|Terrace seats|Refill point|Garden loop|Dinner rush|Bicycle racks|Bakery staff",
  "First bus|Shelter roof|Boarding line|Bus bays|Shelter seats|Water kiosk|Arcade route|Late transfers|Kerb height|Bus drivers",
].map((row) => row.split("|"));
const prompts = [
  [
    "Morning arrivals",
    "Count walkers at the entrance before the first delivery.",
    "footfall",
  ],
  [
    "Canopy gaps",
    "Trace how far the unbroken shade extends along the footway.",
    "canopy",
  ],
  [
    "Midday queue",
    "Check if the full queue fits inside the shaded area.",
    "waiting",
  ],
  [
    "Crossing time",
    "Record the wait during a complete signal cycle.",
    "crossings",
  ],
  [
    "Rest points",
    "Locate the nearest accessible seat and record the approach.",
    "rest",
  ],
  [
    "Cooling stops",
    "Mark free drinking water and the distance to it.",
    "water",
  ],
  [
    "Detour length",
    "Walk the parallel shaded route and compare its length.",
    "routing",
  ],
  ["Evening return", "Repeat the route in reverse after sunset.", "footfall"],
  [
    "Access audit",
    "Measure the narrowest clear section for a wheelchair.",
    "access",
  ],
  [
    "Follow-up",
    "Ask a regular walker which obstacle changes their route.",
    "interviews",
  ],
];
export function graphExample(): Project {
  const p = project("Shade atlas", "Where can we rest?");
  p.example = true;
  const q = p.items[0],
    stamp = new Date();
  const date = (n: number) =>
    new Date(
      stamp.getFullYear(),
      stamp.getMonth(),
      Math.max(1, stamp.getDate() - n),
      10,
    ).toISOString();
  const hubs = new Map<string, Item>(),
    routes: Item[] = [];
  const cite: string[] = [];
  p.brief =
    "## Shade atlas\n\nFictional field notebook for exploring connections. These observations and places are illustrative.\n";
  walks.forEach(([route, site, topic, observation], j) => {
    const group = { title: route, id: uid() };
    p.groups.push(group);
    let hub = hubs.get(topic);
    if (!hub) {
      hub = item(
        "note",
        topic,
        "Compare the walking routes linked to this theme. Which barriers appear in more than one place?",
        { tags: "themes, design" },
      );
      hubs.set(topic, hub);
      p.items.push(hub);
      p.links.push(
        connect(hub.id, q.id, "Informs", "Design theme for the walking audit."),
      );
    }
    const updated = date(j + 2);
    const source = item(
      "reference",
      route,
      "Walk along " + route + " to the " + site + ". " + observation,
      {
        group: group.id,
        tags: "field notes, " + topic.toLowerCase(),
        author: "Sample field team",
        updated,
        rights: "Fictional observation written for the NOESIS example.",
      },
    );
    const passage = item(
      "passage",
      site[0].toUpperCase() + site.slice(1),
      "Compare this stopping point with other routes.",
      {
        group: group.id,
        tags: "observations, " + topic.toLowerCase(),
        updated,
        anchor: {
          source: source.id,
          page: 1,
          start: source.body.indexOf(observation),
          revision: 1,
          quote: observation,
        },
      },
    );
    routes.push(source);
    p.items.push(source, passage);
    p.links.push(
      connect(passage.id, source.id, "Derived from"),
      connect(passage.id, hub.id, "Informs"),
      connect(source.id, hub.id, "Related to"),
    );
    if (j % 3 === 0)
      cite.push(
        "At the " +
          site +
          " on " +
          route +
          ", check space for people who stop. [[cite:" +
          passage.id +
          "]]",
      );
    let previous: Item | undefined;
    for (const [n, [title, prompt, tag]] of prompts.entries()) {
      const note = item(
        "note",
        stops[j][n],
        title + ". " + prompt + " Start at the " + site + " on " + route + ".",
        {
          group: group.id,
          tags: tag + ", " + (n % 2 ? "audit" : "walk plan"),
          updated: date((j + n) % 17),
        },
      );
      p.items.push(note);
      p.links.push(
        connect(
          note.id,
          source.id,
          "Informs",
          "Part of the walk along " + route + ".",
        ),
      );
      if (previous && n % 3 !== 0)
        p.links.push(
          connect(
            previous.id,
            note.id,
            "Related to",
            "Check these together on the same walk.",
          ),
        );
      if (n === 2 || n === 4)
        p.links.push(
          connect(
            note.id,
            passage.id,
            "Related to",
            "Revisit the field observation.",
          ),
        );
      previous = note;
    }
  });
  for (let j = 0; j < routes.length; j++)
    p.links.push(
      connect(
        routes[j].id,
        routes[(j + 1) % routes.length].id,
        "Related to",
        "Adjacent stops on the sample walk.",
      ),
    );
  p.brief += "\n" + cite.join("\n\n");
  p.boxes = [
    place(q, 360, 270, 330, 200),
    ...[...hubs.values()].map((hub, j) =>
      place(
        hub,
        365 + Math.round(365 * Math.cos((j * Math.PI) / 3)),
        270 + Math.round(285 * Math.sin((j * Math.PI) / 3)),
      ),
    ),
  ];
  return p;
}
export default function GraphExample({ open }: { open: (p: Project) => void }) {
  return (
    <div className="form">
      <h3>Shade atlas</h3>
      <p>
        Explore 12 fictional walking routes, each with a field observation, a
        highlighted passage and an audit plan. Follow a backlink to its source
        or filter by tag and date.
      </p>
      <p>
        This creates a separate example project in this browser. Your current
        project stays intact.
      </p>
      <button className="primary" onClick={() => open(graphExample())}>
        <Network />
        Open graph example
      </button>
    </div>
  );
}
