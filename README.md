# roygourabonline-design — Releases Hub

Official GitHub Pages download hub for all my **Windows** and **Android** project releases:

**https://roygourabonline-design.github.io/**

## Features

- **Automatic discovery** — Every new public GitHub release across your repositories appears automatically.
- **Platform detection** — Highlights Windows (`.exe`, `.msi`, `.msix`), Android (`.apk`, `.aab`), macOS/Linux, and archive assets with file sizes and download counts.
- **Search & filter** — Quickly filter by platform or search by app name, version tag, or filename.
- **Release notes viewer** — Formatted in-page modal for release notes, plus expandable previous releases.
- **Light & dark themes** — Persists your preference locally.
- **Fast snapshot caching** — A scheduled GitHub Actions workflow updates `data/releases.json` every 6 hours (and can be triggered manually anytime) to avoid GitHub API rate limits.

## Publishing a New Release

From any app repository, upload your Windows/Android binaries to a GitHub Release:

```bash
gh release create v1.0.0 app-release.apk app-setup.exe --title "v1.0.0" --notes "Initial release"
```

Click **Refresh** on the site (or wait for the next snapshot sync) to see it listed immediately.

## Customization (`apps.config.json`)

```json
{
  "username": "roygourabonline-design",
  "siteTitle": "Releases Hub",
  "heroTitle": "All Project Releases",
  "heroSubtitle": "Official downloads for Windows and Android apps.",
  "hideRepos": ["some-private-or-test-repo"],
  "featuredRepos": ["my-flagship-app"],
  "overrides": {
    "my-flagship-app": {
      "name": "My Flagship App",
      "description": "Custom tagline displayed on the releases hub."
    }
  }
}
```
