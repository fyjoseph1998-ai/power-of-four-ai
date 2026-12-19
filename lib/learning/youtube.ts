const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

const YOUTUBE_WATCH_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
]);

const YOUTUBE_EMBED_HOSTS = new Set([
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

export type YouTubeUrlResult =
  | {
      kind: "valid";
      videoId: string;
      embedUrl: string;
      watchUrl: string;
    }
  | { kind: "invalid" }
  | { kind: "not-youtube" };

function isYouTubeDomain(host: string) {
  const labels = host.split(".");
  return labels.some(
    (label, index) =>
      (label === "youtube" && labels[index + 1] === "com") ||
      (label === "youtu" && labels[index + 1] === "be") ||
      (label === "youtube-nocookie" && labels[index + 1] === "com")
  );
}

export function parseYouTubeUrl(rawUrl: string): YouTubeUrlResult {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return { kind: "not-youtube" };
  }

  const host = url.hostname.toLowerCase();
  if (!isYouTubeDomain(host)) return { kind: "not-youtube" };
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password
  ) {
    return { kind: "invalid" };
  }

  let videoId: string | undefined;
  if (host === "youtu.be") {
    const pathSegments = url.pathname.split("/").filter(Boolean);
    if (pathSegments.length === 1) videoId = pathSegments[0];
  } else if (YOUTUBE_WATCH_HOSTS.has(host)) {
    if (url.pathname === "/watch") {
      const ids = url.searchParams.getAll("v");
      if (ids.length === 1) videoId = ids[0];
    } else {
      videoId = url.pathname.match(/^\/embed\/([^/]+)\/?$/)?.[1];
    }
  } else if (YOUTUBE_EMBED_HOSTS.has(host)) {
    videoId = url.pathname.match(/^\/embed\/([^/]+)\/?$/)?.[1];
  }

  if (!videoId || !YOUTUBE_VIDEO_ID.test(videoId)) {
    return { kind: "invalid" };
  }

  return {
    kind: "valid",
    videoId,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
    watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
  };
}
