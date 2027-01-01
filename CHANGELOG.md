# Changelog

## Unreleased

## v1.2.2

- Refresh the copyright year on page load, retaining the Hugo build year without JavaScript.

- Restore compatibility with Hugo 0.173 while keeping the 0.147.1 minimum.
  Select site/data and language APIs per Hugo version, use dedicated page metadata
  methods, and migrate the bundled example configuration to modern locale/label keys.
- Add a repeatable build smoke test for multilingual navigation and data-driven
  pricing, activity channels, and root llms.txt.

## v1.2.1 — 2026-12-20

- Keep the sticky header in place when the language picker opens. Restore
  keyboard focus on close and let long mobile language menus scroll.
- Keep partner and review rows in view on right-to-left pages.
- Respect each activity poster's configured aspect ratio on the homepage.
- Allow sites to override the footer social links with a partial while
  preserving the default icons and links.

## v1.2.0 — 2026-12-20

- Add scheduled pricing to plan comparisons and start and end dates to
  activities. Keep ended activity pages available for reference.
- Support light and dark screenshot pairs, an optional scalable phone frame,
  rotating navigation logos and a neutral color palette.
- Add a language picker grouped by continent and right-to-left layouts for
  Arabic and Hebrew.
- Add an optional `llms.txt` output and separate footer links for it and the
  Chinese ICP filing.
- Add localized 404 pages, MobileApplication structured data and configurable
  fonts and search indexing.

## v1.1.0 — 2026-10-14

- Add reusable activity-page Markdown styling, including tables, code blocks,
  task lists, definition lists and footnotes.
- Add optional overview visibility and a hierarchical directory below the poster.
- Add domain-matched channel buttons with site-owned names, links and brand logos.
- Add a return button and optional email contact button for activity pages.
- Keep default page panels and ordinary Markdown links when options or channel
  configuration are absent.
- Include a Markdown example page and document the site configuration contract.
