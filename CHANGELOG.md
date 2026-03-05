# Changelog

All notable changes to AI Code Review are documented here.

## [0.1.0] - 2026-03-04

### Added

- Initial release
- Multi-provider AI support: Claude (Anthropic), OpenAI GPT, Google Gemini
- Webview side panel with categorized review results, quality score, and issue cards
- Inline diagnostic squiggles with hover tooltips showing issue title and suggestion
- Right-click context menu: Review File, Review Selection
- Command Palette integration for all commands
- On-save auto-review (toggleable via command or settings)
- Five review categories: Security, Performance, Best Practices, Bugs, Documentation
- Category filter tabs in the review panel
- Click-to-jump: click any issue card line number to navigate to the flagged code
- Loading and error states in the review panel
- Configurable model override per provider
- Configurable max file lines to prevent token limit issues
