const SLUGS: Record<string, { slug: string; color: string }> = {
  instagram: { slug: "instagram", color: "E4405F" },
  tiktok: { slug: "tiktok", color: "000000" },
  youtube: { slug: "youtube", color: "FF0000" },
  facebook: { slug: "facebook", color: "0866FF" },
  whatsapp: { slug: "whatsapp", color: "25D366" },
  telegram: { slug: "telegram", color: "26A5E4" },
  twitter: { slug: "x", color: "000000" },
  "twitter-x": { slug: "x", color: "000000" },
  x: { slug: "x", color: "000000" },
  spotify: { slug: "spotify", color: "1DB954" },
  snapchat: { slug: "snapchat", color: "FFFC00" },
  linkedin: { slug: "linkedin", color: "0A66C2" },
  discord: { slug: "discord", color: "5865F2" },
  netflix: { slug: "netflix", color: "E50914" },
  twitch: { slug: "twitch", color: "9146FF" },
  soundcloud: { slug: "soundcloud", color: "FF5500" },
  audiomack: { slug: "audiomack", color: "FFA200" },
  threads: { slug: "threads", color: "000000" },
  pinterest: { slug: "pinterest", color: "BD081C" },
  reddit: { slug: "reddit", color: "FF4500" },
  quora: { slug: "quora", color: "B92B27" },
  vk: { slug: "vk", color: "0077FF" },
  kick: { slug: "kick", color: "53FC18" },
  rumble: { slug: "rumble", color: "85C742" },
  shazam: { slug: "shazam", color: "0088FF" },
  deezer: { slug: "deezer", color: "A238FF" },
  applemusic: { slug: "applemusic", color: "FA243C" },
  "apple music": { slug: "applemusic", color: "FA243C" },
  "google maps": { slug: "googlemaps", color: "4285F4" },
  google: { slug: "google", color: "4285F4" },
  trustpilot: { slug: "trustpilot", color: "00B67A" },
  tripadvisor: { slug: "tripadvisor", color: "34E0A1" },
  boomplay: { slug: "boomplay", color: "E6006E" },
};

function normalize(name: string) {
  return name.trim().toLowerCase().replace(/\s*\(.*\)\s*/g, "").trim();
}

export function BrandIcon({ name, className = "h-5 w-5" }: { name: string; className?: string }) {
  const key = normalize(name);

  if (key === "ng" || key === "nigeria") {
    return (
      <svg viewBox="0 0 9 6" className={`${className} rounded-[2px]`} aria-hidden="true">
        <rect width="9" height="6" fill="#fff" />
        <rect width="3" height="6" fill="#008751" />
        <rect x="6" width="3" height="6" fill="#008751" />
      </svg>
    );
  }

  if (key === "all") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18" />
      </svg>
    );
  }

  const brand = SLUGS[key];
  if (brand) {
    return (
      <img
        src={`https://cdn.simpleicons.org/${brand.slug}/${brand.color}`}
        alt={`${name} logo`}
        loading="lazy"
        className={`${className} object-contain`}
      />
    );
  }

  return (
    <span className={`${className} grid place-items-center rounded-md bg-muted text-[10px] font-black uppercase`}>
      {key.slice(0, 2)}
    </span>
  );
}
