# Review Stage 3 · Private accounts

Run the app from the [build instructions](../README.md). Open [Accounts](http://127.0.0.1:5184/?account). The account database belongs to this installation. Start with fictional work on a trusted machine. Your existing browser projects stay where they are.

![NOESIS account entry](account-entry.png)

## Try a copy

1. Choose **Create a local account**. Pick a username and a unique password of at least 15 characters. Save it in a password manager. This local version has no email reset.
2. In **My workspace**, choose **Copy from browser**. Pick **Urban heat & walking** for the built-in example, or open the included [fictional field study](../src/field-study.json) with the file picker for two PDF editions. The first choice shows projects from this browser profile and address.
3. Check the destination, owner, audience and included material. Close once to verify that nothing is copied. Reopen and select **Copy to workspace** when ready. The new project is independent. No synchronization happens between the two copies.
4. In **Shade along the west curb**, open **Brief → Preview** and select **[1]**, **[2]** and **[3]** in turn. Check the column, rotated page and new edition. Use Escape between citations. Edit a note and wait for **Saved**. Choose the workspace control at the bottom of the sidebar, sign out, then sign back in and check the note.

**Coming from port 5183** · In the [original browser workspace](http://127.0.0.1:5183/), use **Export → Private project backup** for each project. In [Accounts on port 5184](http://127.0.0.1:5184/?account), choose **Copy from browser** and open the downloaded JSON. Browser storage is separate for each port. An empty list on another port does not mean the old work was lost. Keep the original browser profile. Protect the exported file because it includes text, originals and metadata.

![Preview of the destination, access and files before copying](account-import.png)

## Check permissions with two profiles

Use an independent browser profile or private window on this machine for a second account. Use the same address. Tabs within one profile normally share the same signed-in identity.

1. As owner, use **New workspace** beside Workspaces to create a workspace specifically for sharing. Add a project. Keep a second project in your original workspace.
2. In the new workspace, choose **Manage access**. Enter the other account’s username, leave **Viewer** selected and grant access. This uses an existing local account. It sends no invitation.
3. As the viewer, choose **Refresh workspaces**, enter the shared workspace and read a citation. Check that editing is unavailable. Search with Ctrl/⌘ K for a distinctive term from the owner’s other workspace. The results should exclude it.
4. As owner, change the role to **Editor**. Reopen the shared project as the editor, edit the brief and wait for **Saved**. Revoke the editor while their project is open. The service denies subsequent requests. A connected active tab should return to the account area on its next access check.
5. Verify that the owner still sees the saved edit. Only the owner can view trash or change who has access. Every member can download originals and export copies.

![Owner controls for sharing an entire workspace](account-access.png)

## Try recovery

- **Conflicting changes** · Open a project from the same account in two tabs. Save a brief in one tab, then edit the older tab. Choose **Compare changes → Keep both**. Find the second version marked **(draft)**. The revision covers the workspace, so another project’s save can also trigger comparison.
- **Interrupted save** · Reconnect to the same service and retry. For unresolved changes, export a private draft before closing. Account edits stay in memory until the service confirms them. Unsubmitted notes and unsaved changes can be lost on reload, sign-out, access loss or expiry. The browser-only workspace retains its separate draft recovery behavior.
- **Archive** · With two active projects, select the current project name in its header and archive it. Restore it from the workspace directory or Archive. Members can still access archived data.
- **Trash** · Use the trash icon on a disposable project. Restore it and check its contents. Permanent deletion in Trash requires typing **DELETE**. It cannot recall earlier exports or backups.
- **Rollback to browser-only use** · Export any account changes you want to keep first. Open the browser workspace and use **Settings → Restore project**. Verify the new copy before discarding anything. For the original Stage 2 app, use its separate ZIP or checkout `604aafd` in a separate folder and run it at its original address. Keep the Stage 3 data folder intact. Stage 2 never reads SQLite.

## Review evidence and open decisions

See [desktop](account-directory.png), [phone](account-phone.png), [320-pixel sign-in](account-narrow.png) and [dark mode](account-dark.png). All screenshots use synthetic accounts. [Progress](../PROGRESS.md) records the checks. [Local accounts and storage](04-local-accounts.md) covers service limits, disk protection, full database recovery and the proposed hosting decisions.

Before a pilot, decide who may register, whether to offer password recovery, and which retention, residency and operating budget are acceptable. Test with an actual screen reader and representative users. The next stage is paused for owner review.
