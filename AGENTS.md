<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Desktop optimizer architecture

- Keep native OS access in Electron-only CJS modules and expose a narrow preload bridge; browser/SSR code must never import Node-only desktop code.
- Serve desktop bundles over the existing loopback origin in-process, without a system npm/Node subprocess; this preserves local data and makes startup failures observable.
- Validate every IPC caller against the app window and exact origin; remote pages must not receive OS capabilities.
- Derive applied status only from read-only system probes and mark partial/unsupported probes unknown; the activity journal is not evidence.
- Serialize native script jobs, require a nonce-matched final helper result, and retain transcripts; a UAC launch alone is not success.
- Keep automatic game profiles in the Electron lifecycle with persistent original-value snapshots; navigation and interrupted shutdown must not lose restoration.
- Keep updater code outside the web bundle, require HTTPS and expected signing publishers, and disable installation without verified configuration.
- Build unsigned beta installers with standalone NSIS from the complete Electron packager output; use a fixed per-user folder and preserve recovery data because uninstalling software must not erase backups or claim to undo Windows changes.
- Distribute the existing installer in static parts under 10 MB with a checked manifest; browser assembly verifies every part and the complete SHA256 before offering a download, avoiding oversized repository files without changing the installer.
- Exclude web installer downloads from staged desktop bundles so each release never embeds an earlier installer recursively.
