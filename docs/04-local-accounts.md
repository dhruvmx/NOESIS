# Decision 04 · Keep account workspaces on this machine

**Status** · Stage 12 runs locally. Reader links are available without signing in to anyone using this service. There is no remote hosting, third-party identity or outbound invitation.

## Operating decisions

| Topic | Current choice | Decision for a hosted pilot |
| --- | --- | --- |
| Location | One Node 24 service on 127.0.0.1. SQLite, original PDFs and manual snapshots live on the operator’s disk. | Select a single region for the app, database, files, logs and backups after confirming customer location and residency requirements. Consider an EU region for an EU cohort or a US region for a US cohort. No cross-region replica by default. |
| Cost | No additional application hosting bill. Existing device storage, backup media and any GitHub Actions use are separate. | Proposed monthly ceiling of USD 50 for the first private pilot, subject to approval. Get current quotes for compute, database, file storage, traffic, backup retention and mail before committing. This is a budget proposal. |
| Deletion | Owner-managed trash with explicit permanent deletion. Archives remain workspace data. Snapshots and exports have their own lifetimes. | Proposed 30-day trash, up to 30 days of encrypted rotating backups and 7 days of redacted operational logs. Approve retention, account closure and restoration policy first. |
| Availability | Single process and local disk. Manual snapshots only. Recovery depends on the last usable copy. | Decide recovery targets and test a full restore before storing customer material. Plan for capacity limits and alerts. |

## Boundaries

Use a trusted machine, OS profile and browser profile. Anyone who can read the database or backups can access their contents. SQLite files and exported projects have no application-level encryption. Protect the folder with OS permissions and disk encryption. Avoid synced folders for private material. Local processes and browser extensions are inside this trust boundary. Cookies are host-scoped across ports. Use separate browser profiles for simultaneous identities. The browser workspace remains available to anyone in that profile, even after sign-out.

Registration creates a username and a private workspace. There is no email reset, second factor or self-service account erasure. A username is case-insensitive and passwords are 15–256 characters. The service derives a salted scrypt verifier (N = 131072, r = 8, p = 1). It limits credential processing to two concurrent requests and 20 attempts per minute per process. The shared limit can temporarily block other local users. See the [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) and [Node crypto API](https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback).

An opaque HttpOnly, SameSite=Strict cookie lasts eight hours. SQLite stores its digest and a second value bound to the active session. The client keeps this second value in memory. A changed cookie cannot authorize the stale tab’s writes. The server checks the host, requires a custom header, checks the exact origin on mutations and checks the session and workspace membership before returning protected content. There is no cross-origin API. Session expiry is enforced on requests. Successful login clears expired rows. Sign-out invalidates the current or all sessions immediately on the service. The UI rechecks on focus, page return and a periodic interval (1.6 seconds for project guests, 3.5 seconds otherwise). Offline or suspended tabs can retain data they already received. Revocation cannot withdraw an exported copy.

HTTP is restricted to loopback. A hosted version would require HTTPS, Secure cookies, remote abuse controls, registration policy, recovery and incident procedures, and independent security review. See [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [request forgery prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

## Data and roles

| Capability | Owner | Editor | Viewer |
| --- | --- | --- | --- |
| Read, search, follow citations, download and export | Yes | Yes | Yes |
| Create, copy, edit, archive and unarchive | Yes | Yes | No |
| Release or withdraw a local reader page | Yes | No | No |
| Grant, change or revoke membership | Yes | No | No |
| View trash, trash a project, recover or purge | Yes | No | No |

Workspace membership covers the entire workspace, including future projects. From Stage 10, [individual project grants](STAGE-10-REVIEW.md) offer narrower access for other accounts. An archive hides a project from normal search. It remains available to members through workspace data. Trash removes its contents from ordinary reads, search and file access. Only the owner sees trash titles. Files still used by another project remain available through that project. Permanent deletion removes project rows, objects, relations and unreferenced original PDFs in one transaction. The database uses SQLite secure deletion. Prior backups, OS copies and exports remain until separately removed. Projects, usernames, memberships and trash have no automatic expiry in this build.

These columns describe workspace membership. A direct project grant never permits managing the workspace, creating sibling projects or archiving the shared one. Project history keeps at most 100 event summaries. Released snapshots remain readable independently of edits and guest roles until withdrawal, archive or trash. A copied file can outlive revocation. See [sharing](STAGE-10-REVIEW.md) and [reader rights](STAGE-11-REVIEW.md).

Schema 3 adds reader snapshots to the schema 2 grants and event log. The original schema uses composite foreign keys for workspace, project, objects, edge endpoints and PDF references. Files are stored by digest within each workspace, outside static routes. Each workspace has one revision. The service rechecks access after receiving request bodies and rejects stale revisions, including revisions changed by membership edits. Multi-project saves and role changes are transactional. A failed change rolls back its revision. The project editor sends changed projects and missing originals. Switching projects is a local navigation action. Opening a workspace currently loads all non-trashed projects and verifies their original PDF bytes. The local UI searches that authorized snapshot. The separate search API scopes candidates before matching.

| Limit | Value |
| --- | --- |
| Owned workspaces and projects per workspace | 30 and 100, including trashed projects |
| PDF bytes | 25 MiB per file, 60 MiB per project and 100 MiB per workspace including trash |
| Text and inline images | 24 MiB of stored metadata per workspace, 5 MiB per image |
| PDF text | Up to 200 pages and 2.5 million extracted characters per document |
| Project size | 10,000 items, 10,000 placements, 30,000 links |
| Requests | 128 MiB for a project update including base64 overhead, two concurrent uploads, 4 KiB for small commands |
| Portable backup | 128 MiB per file |

The app validates schema, file signatures, byte counts, links, digest and source integrity. PDF import uses the existing browser reader. The service does not independently reconstruct every page from its bytes. File signatures and hashes do not establish that a file is safe or that a source is trustworthy. Use trusted documents. Hosted uploads still need isolation, scanning and capacity controls. Markdown skips raw HTML and displays remote image alt text. The service never fetches arbitrary source URLs. DOI lookup is a separate user-initiated browser request. No model processes uploads, no URL grants access to a PDF, and the app has no event analytics or project request logs.

## Recovery for the machine operator

Use **Export → Private project backup** for individual projects. The JSON contains private material. A database snapshot covers **every account**, password verifier, permission, trashed project and original PDF. Only the machine operator should handle it.

1. From the application folder, run `node server/snapshot.mjs`. The script uses [SQLite online backup](https://nodejs.org/api/sqlite.html#sqlitebackupsource-path-options), removes sessions and local reader releases from the copy and checks integrity and foreign keys. It prints a new folder under `.noesis/backups`. If using a custom data directory, use the same `NOESIS_DATA` value as the service.
2. Protect a separate copy on encrypted storage. A same-disk snapshot cannot cover device loss. The app does not rotate snapshots. Remove obsolete copies under the approved retention policy.
3. For recovery, **copy** the snapshot folder to a fresh private working directory. Keep the original backup unchanged. Run the commands below in a new PowerShell window from the app folder. Substitute the folder containing the restored `workspace.sqlite`. The file check prevents accidentally creating an empty database.
4. At [the recovery address](http://127.0.0.1:5194/?account), sign in again. Confirm two roles, a known project, its connections and a PDF citation. Check memberships and old deletions before using a past snapshot with other users. Stop this instance with Ctrl+C. Keep the original store until the owner confirms recovery.

```powershell
$env:NOESIS_DATA = (Resolve-Path -LiteralPath '.noesis\recovery-copy').Path
if (-not (Test-Path -LiteralPath (Join-Path $env:NOESIS_DATA 'workspace.sqlite') -PathType Leaf)) {
  throw 'Choose the recovered folder containing workspace.sqlite'
}
$env:NOESIS_PORT = '5194'
node serve.mjs
```

Close the recovery terminal to discard these environment overrides. The original service and its default folder are unchanged. For an application rollback, follow the [Stage 12 review guide](STAGE-12-REVIEW.md).
