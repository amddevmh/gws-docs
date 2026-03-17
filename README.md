# gws-docs

A thin reusable layer on top of `gws` for AI agents that need to create formatted Google Docs and place them in Google Drive folders predictably.

## Why this exists

Direct Google Docs API requests are low-level and fragile for agents. This layer keeps the workflow stable:

1. Agent writes a simple JSON document spec.
2. `gws-docs` creates the Google Doc.
3. `gws-docs` applies house formatting.
4. `gws-docs` moves the file into the target Drive folder.

## Supported features

- Title and subtitle
- Section headings (`HEADING_1` to `HEADING_6`)
- Paragraphs
- Bulleted lists
- Numbered lists
- Key/value reference blocks
- Destination folder by ID
- Destination folder by name with auto-create

## Requirements

- `gws` must already be installed and authenticated locally
- OAuth credentials stay local to the machine through `gws auth login`
- This package does not store or ship Google tokens

## CLI

```bash
gws-docs render ./examples/ai-workflow-spec.json --folder-name "My AI Docs"
```

Or with a stable Drive folder ID:

```bash
gws-docs render ./examples/ai-workflow-spec.json --folder-id "<DRIVE_FOLDER_ID>"
```

## Spec shape

```json
{
  "title": "Document title",
  "subtitle": "Optional subtitle",
  "sections": [
    {
      "heading": "Executive Summary",
      "level": 1,
      "blocks": [
        {
          "type": "paragraph",
          "text": "Write normal text here."
        },
        {
          "type": "bullet_list",
          "items": ["One", "Two"]
        },
        {
          "type": "numbered_list",
          "items": ["Step one", "Step two"]
        },
        {
          "type": "key_value",
          "items": [
            { "label": "Owner", "value": "AI agent" }
          ]
        }
      ]
    }
  ]
}
```

`destination` can live either:

- inside the JSON spec
- or be passed at runtime with `--folder-id` / `--folder-name`

Runtime flags are better for reusable agents because they avoid hardcoding Drive-specific values into specs.

## Notes for future agents

- Prefer runtime `--folder-id` or `--folder-name` when the destination changes per run.
- Use `destination.folderId` inside the spec only for fixed automations.
- Use `destination.folderName` when you want the renderer to find or create a folder.
- Keep the JSON spec content-focused; do not mix in low-level Docs indexes.
- If you need richer layouts later, extend the schema instead of bypassing the renderer.

## Public package / shared-tool model

The intended deployment model is:

- `gws-docs` code is shared publicly as a normal package or GitHub repo
- each machine keeps its own local `gws` credentials
- agents call the installed `gws-docs` binary
- Drive folder selection is passed at runtime

That gives you a shared renderer without sharing tokens.
