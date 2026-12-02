// Download links: each platform's installer in the latest GitHub release,
// looked up at most every ten minutes.

export const PLATFORMS = {
  "mac-arm": { label: "Mac with Apple silicon", match: /aarch64\.dmg$/i },
  "mac-intel": { label: "Mac with Intel", match: /x64\.dmg$/i },
  windows: { label: "Windows", match: /x64-setup\.exe$/i, alt: /x64.*\.msi$/i },
  "windows-arm": { label: "Windows on Arm", match: /arm64-setup\.exe$/i },
  "linux-deb": { label: "Linux (.deb)", match: /amd64\.deb$/i },
  "linux-appimage": { label: "Linux (AppImage)", match: /amd64\.AppImage$/i },
  "linux-rpm": { label: "Linux (.rpm)", match: /x86_64\.rpm$/i },
  android: { label: "Android", match: /\.apk$/i },
};

const TTL_MS = 10 * 60_000;

export function releases(repo, { token, fetchImpl = fetch, now = Date.now } = {}) {
  let cached = null;
  let at = 0;
  const latest = async () => {
    if (cached && now() - at < TTL_MS) return cached;
    try {
      const response = await fetchImpl(`https://api.github.com/repos/${repo}/releases/latest`, {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "marshmemos-site",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      cached = response.ok ? await response.json() : null;
    } catch {
      cached = null;
    }
    at = now();
    return cached;
  };
  return {
    /** The installer's URL for `platform`, or null when there's none yet. */
    async url(platform) {
      const spec = PLATFORMS[platform];
      if (!spec) return null;
      const release = await latest();
      const assets = release?.assets ?? [];
      const hit =
        assets.find((a) => spec.match.test(a.name)) ??
        (spec.alt ? assets.find((a) => spec.alt.test(a.name)) : undefined);
      return hit?.browser_download_url ?? null;
    },
    /** Version and which platforms have an installer, for the download page. */
    async summary() {
      const release = await latest();
      const assets = release?.assets ?? [];
      return {
        version: release?.tag_name ?? null,
        published: release?.published_at ?? null,
        available: Object.fromEntries(
          Object.entries(PLATFORMS).map(([k, spec]) => [
            k,
            assets.some((a) => spec.match.test(a.name) || (spec.alt && spec.alt.test(a.name))),
          ]),
        ),
      };
    },
    allReleases: `https://github.com/${repo}/releases`,
  };
}
