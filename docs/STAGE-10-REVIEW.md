# Stage 10 · Shared projects

[Local accounts](http://127.0.0.1:5185/?account) · [Sharing](stage10-share.png) · [History](stage10-history.png) · [Comparison](stage10-conflict.png) · [Phone](stage10-phone.png)

## Review with two browser profiles

1. In each profile create a separate local account. In the first, create two projects. Beside the first project choose **Share**. Enter the second username, choose **Viewer** and use **Share project**. This records local access. No email or external invitation is sent.
2. In the second profile choose **Refresh workspaces**. Open the new project entry. Verify that the other project is absent. A viewer can read, search and export the shared project, including comments and originals.
3. Change the role beside that guest to **Editor**. Once the old view closes, reopen the project. Drag a canvas item and edit the brief. In the first profile use **Review changes** to inspect both versions. **Load saved workspace** clears the local undo stack. No keystrokes are merged automatically.
4. Make different edits on both clients before reloading. A stale write is rejected. Compare the two versions. A project guest can **Export this tab** before taking the saved version. Workspace editors can instead keep both as separate projects. A disconnected draft stays in memory. Retry after reconnecting or export before closing the tab.
5. Open **Workspaces → Share** to review timestamps, actor names and actions, then revoke the guest. The service checks access on each request. The project view closes on recheck, every 1.6 seconds for an active project guest, or on focus, online and page return. Background or offline tabs may still display previously downloaded data. Removing access cannot withdraw copies already exported.

## Scope and retention

Workspace membership through **Manage access** continues to cover every project, including future ones. A person cannot hold both forms of access in the same workspace. Up to 30 guests can access each active project. A guest directory entry has an independent ID and counter. Only the matching project can be read or written. Search, history, PDF access and uploads use the same scope. Owners and workspace members retain the workspace-wide revision counter. A concurrent save can require a comparison even when edits concern different projects.

Each project retains up to 100 local event summaries with the account name, time and action. Project access events include the guest username. Everyone with access can read this history. The log begins with the first new action after upgrade. It is not a store of prior document bodies. Undo works within a tab up to the next reload or conflict resolution. A server-side version check prevents overwriting intervening changes. Role changes can close a guest's view and discard unsaved work. Export first if possible.

Archiving or trashing ends individual grants. Restoring a project requires new grants. History stays with the project until purge or turnover at 100 entries. Purging removes associated grants, events and unreferenced files. Old filesystem backups and exported copies have separate lifetimes. Other account and privacy limits are in [local accounts](04-local-accounts.md).

## Migration and rollback

With the earlier release, create a snapshot using `node server/snapshot.mjs` before switching. Store the path privately, stop the service, then start the new build. The schema 1 to 2 transaction adds project grants and event history. For rollback, stop the service and start commit `ad6c949` or the Stage 9 ZIP with `NOESIS_DATA` set to a **copy** of the pre-upgrade snapshot. Keep the newer database separately. Post-upgrade edits need portable backups. Access grants and history are absent from portable project files. Never run two versions against the same database.

The feature stays on loopback. No production network, external identity, multi-server replication, automatic merge, backups on a schedule or hosting service is included.
