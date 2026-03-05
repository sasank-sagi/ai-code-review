# AI Code Review

AI-powered code review for VS Code. Get instant, categorized feedback from **Claude**, **OpenAI GPT**, or **Google Gemini** — directly in your editor with inline diagnostics and a rich side panel.

## Features

- **Multi-provider support** — choose between Anthropic Claude, OpenAI GPT-4o, or Google Gemini
- **Rich review panel** — categorized feedback with severity levels, a quality score (0–100), and filterable issue cards
- **Inline diagnostics** — squiggly underlines on problematic lines; hover to see the issue and suggestion
- **Jump to line** — click any issue in the panel to jump directly to the flagged code
- **Review selection or file** — right-click selected code or an entire file
- **On-save auto-review** — optional automatic review triggered on every save
- **Five review categories** — Security, Performance, Best Practices, Bugs, Documentation

## Setup

1. Install the extension from the VS Code Marketplace
2. Open **Settings** (`Ctrl+,`) and search for `AI Code Review`
3. Set **`aiCodeReview.provider`** to `claude`, `openai`, or `gemini`
4. Paste your **`aiCodeReview.apiKey`** for the chosen provider:
   - Claude: [Anthropic Console](https://console.anthropic.com)
   - OpenAI: [OpenAI Platform](https://platform.openai.com)
   - Gemini: [Google AI Studio](https://aistudio.google.com)
5. Right-click any open file → **AI Code Review: Review File**

## Commands

| Command | Description |
|---------|-------------|
| `AI Code Review: Review File` | Review the entire active file |
| `AI Code Review: Review Selection` | Review only the selected code |
| `AI Code Review: Toggle On-Save Review` | Enable or disable automatic review on file save |
| `AI Code Review: Clear Diagnostics` | Remove all inline squiggles |
| `AI Code Review: Open Settings` | Open AI Code Review settings |

## Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `aiCodeReview.provider` | `claude` | AI provider to use (`claude` / `openai` / `gemini`) |
| `aiCodeReview.apiKey` | `""` | API key for the selected provider |
| `aiCodeReview.model` | `""` | Model override (leave empty for provider default) |
| `aiCodeReview.enableOnSave` | `false` | Automatically review on file save |
| `aiCodeReview.reviewCategories` | all | Categories to include in feedback |
| `aiCodeReview.maxFileLines` | `500` | Max lines to send for review (50–2000) |
| `aiCodeReview.showInlineDecorations` | `true` | Show inline squiggles in editor |

## Default Models

| Provider | Default Model |
|----------|--------------|
| Claude | `claude-sonnet-4-6` |
| OpenAI | `gpt-4o` |
| Gemini | `gemini-1.5-pro` |

Override by setting `aiCodeReview.model` to any model name supported by your provider.

## Requirements

- VS Code 1.85 or later
- An API key from one of: Anthropic, OpenAI, or Google AI Studio

## License

MIT
