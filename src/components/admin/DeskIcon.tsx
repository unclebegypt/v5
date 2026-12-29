// Keep navigation marks on the same 24-unit grid as the storefront icons.
const sections: Record<string, { path: string; art: string }> = {
  "Client Counter": {
    path: "M3 5h18v14H3zM6 15q3-5 6 0M9 8a1.7 1.7 0 1 0 .01 0M15 10h3m-3 4h3",
    art: "press-chair-mid",
  },
  "Counter Log": {
    path: "M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21ZM9 8h6m-6 4h6",
    art: "press-coffee-mid",
  },
  "Site Text": { path: "M4 8V4h16v4M12 4v16m-4 0h8", art: "press-story1" },
  "Gallery Photos": {
    path: "M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M15 8h1",
    art: "press-saloon",
  },
  "Manage Offers": {
    path: "M3 4h10l9 9-9 9-10-10ZM8 8h.1",
    art: "press-tools-mid",
  },
  "Brotherhood Overview": {
    path: "M3 4v17h18M8 16v-5m5 5V5m5 11V8",
    art: "press-masked",
  },
  "Team & Access": {
    path: "M9 4a3.5 3.5 0 1 0 .01 0M2 20a7 6 0 0 1 14 0M16 4a3.5 3.5 0 0 1 0 7m2 3q4 1 4 6",
    art: "crew",
  },
  "Audit History": {
    path: "M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v6l4 2",
    art: "press-story2",
  },
  "System Controls": {
    path: "M3 7h4m5 0h9M3 17h9m5 0h4M7 4h5v6H7zM12 14h5v6h-5z",
    art: "press-doors",
  },
};
export const deskArt = (section: string) =>
  "/media/" + sections[section].art + ".webp";
export function DeskIcon({ name }: { name: string }) {
  return (
    <svg
      className="desk-icon"
      aria-hidden="true"
      width="19"
      height="19"
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill="none"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={sections[name].path} />
    </svg>
  );
}
