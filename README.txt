CrexiFy TV for Cloudflare Pages and GitHub Pages

For Cloudflare Pages Direct Upload, upload this ZIP as-is. For GitHub Pages,
extract it and commit its contents at the publishing root, including
.nojekyll and exports. Upload the larger exports in separate batches if
needed. No build step, server bindings or environment variables are needed.

The index uses the same browser-side sign-in as the KashurStb build. Direct
playlist URLs and the other static export files are publicly accessible.
Copy M3U URL (No MPD) uses the selected playlist or the combined catalogue
and returns an HTTPS URL for use in an IPTV app. Search affects the download
buttons and includes every result page.

The feeds are a snapshot collected on 5 December 2026. M3U retains the
upstream directives for playlist entries. For direct URLs from the app
catalogue, supplied HTTP headers and DRM fields are converted to M3U
directives and included in JSON. An omitted field was empty. Duplicate
channel sources within the same section are combined. The snapshot excludes
unavailable sources, token-only links, promotional links and web embeds.
It does not refresh provider URLs automatically. Browser playback depends
on the provider and supported media formats.
