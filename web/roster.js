// Stable badge numbers follow the render slots in crew.js, verified by tests.
const crewSlots = {
  BLR: "WCTWWTSTSTSSDDDDDPS",
  MAA: "WCTWWTSTSTSS",
  PNQ: "WCTWWTSTSTSS",
  BOM: "WCTWWTSTSTSS",
  HYD: "WCTWWTSTSTSSPSPS",
  COK: "WCTWWTSTSTSS",
  BDQ: "WCTWWTSTSTSSS",
  CJB: "WCTWWTSTSTSST",
  STV: "WCTWWTSTSTSSPPS",
  NDA: "WTTWWTSTSTSSDDDDDDDDDDDD",
};
const roleNames = {
  S: "Tag inspection",
  W: "Floor operations",
  T: "Quality checks",
  D: "Workstation",
  C: "Material handling",
  P: "Sorting",
};
const givenNames =
  "Aditi Rohan Isha Neel Lakshmi Adil Kavya Arjun Divya Nitin Sana Ravi Meera Kiran Priya Hari Shruti Imran Nisha Sai Tanvi Vivek Riya Suraj".split(
    " ",
  );
const surnames =
  "Iyer Desai Paul Khan Kapoor Menon Naik Kumar Joshi Patel".split(" ");
const crewIndex = new Map();
export const localCrew = Object.fromEntries(
  Object.entries(crewSlots).map(([site, slots], n) => [
    site,
    Array.from(slots, (role, i) => {
      const badge = {
        id: site + "-W" + String(i + 1).padStart(2, "0"),
        site,
        slot: i,
        role,
        name:
          givenNames[(i + 5 * n) % 24] +
          " " +
          surnames[(n + 3 * ((i + 5 * n) % 24)) % surnames.length],
        team: roleNames[role],
        exit: false,
      };
      crewIndex.set(badge.id, badge);
      return badge;
    }),
  ]),
);
export const crewMember = (id) => crewIndex.get(id);
