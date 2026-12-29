const pictures: Record<string, string> = {
  "00000000-0000-4000-8000-000000000000": "razor",
  "00000000-0000-4000-8000-000000000001": "precision",
  "00000000-0000-4000-8000-000000000002": "press-story2",
  "00000000-0000-4000-8000-000000000003": "press-chair-sm",
};
export function OfferArt({ id, photo }: { id: string; photo?: string | null }) {
  const fallback = "/media/" + (pictures[id] ?? "press-tools-sm") + ".webp";
  return (
    <img
      className="offer-art"
      alt=""
      loading="lazy"
      src={photo || fallback}
      onError={
        photo
          ? (e) => {
              if (e.currentTarget.getAttribute("src") !== fallback)
                e.currentTarget.src = fallback;
            }
          : undefined
      }
    />
  );
}
