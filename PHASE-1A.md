# PBR VITS • Phase 1A administration

**Phase 1A is active on the original local installation.** This build adds administration for departments, students, faculty and audit events. The existing library, account management, monitoring and 3D screens remain available. Other college management phases are outside this change.

## Using the upgraded installation

Open [the local campus](http://127.0.0.1:4182/) and use your existing administrator login. Choose **Admin portal → Administration → Departments → Add department**. Once a department exists, create students and faculty under their respective tabs. **Accounts** continues to control login access. Verify identities before linking accounts. No department or academic profile was inferred from a login.

To restart, run `npm start` in the same installed project directory with Node.js 24 and the default data location. The active copy is in `.campus-private`. The original folder is retained intact at `.campus-private/pre-phase1a` with its SQLite journal files. Keep both private. The downloadable source ZIP excludes all private data. A fresh extraction has its own database and requires the separate migration below to enable administration.

The switch preserved two accounts, two login records, one library session and one reservation. Both copies passed integrity and foreign key checks. Original schemas and row values matched after restart. The new directory and audit tables started empty.

## Preview without changing campus records

Extract the Phase 1A ZIP to a new directory. With Node.js 24, run `npm install` followed by `npm run preview:phase1a`. The tested production bundle is included. Each launch uses a new temporary SQLite folder and a new setup code. Use a separate browser profile or private window at http://127.0.0.1:4816/ to keep the existing local login cookie separate. Use fictional records only. The temporary folder remains on disk after shutdown.

1. Choose **Sign in → First admin** and use the code from the setup file named in the server console.
2. Choose **Admin portal → Administration → Departments**. Create a department, then open **Students** or **Faculty** to add a profile.
3. **Accounts** controls login access. **Administration** controls academic records. Creating a profile does not create credentials. To link one, verify the person's identity separately, select an existing enabled login of the right role and confirm it. Email is contact information only.
4. Search or filter the list, edit records and export matching results. Use **Archived** for restore and permanent deletion. The audit log lists changes in India Standard Time. Sign out and stop with Ctrl+C.

## Exact migration scope

See `server/phase1a.sql` for the complete SQL and `server/phase1a.mjs` for the copy and validation procedure. No automatic migration runs on normal startup.

| Added object | Purpose and rules |
| --- | --- |
| departments | Unique code and name, archival state, version for stale-edit detection. |
| profiles | Student or faculty record. ID unique within type, name, optional email, department, programme/year or designation, optional unique login link, archive state and version. |
| admin_events | Actor, resource, record ID, action, summary, time and request ID. Existing records are not backfilled. |
| Four explicit indexes and two triggers | Directory and history queries. Triggers reject updates and deletes on audit rows. |

The four existing application tables, login flow, credentials and Supabase are unchanged. No roster is inferred from registered users. Account role changes remove incompatible profile links and log the change. Archiving a profile does not disable its login. Accounts still controls login access. Linked profiles cannot be permanently deleted. Departments with active members cannot be archived. Any remaining members, including archived ones, prevent permanent deletion. Restore a department before restoring its members.

Only admins can access the management routes, including exports. Writes and audit entries share a transaction. Events cover directory mutations, link changes, account administration, creation/cancellation of staff library sessions and directory exports. Changed field names are recorded instead of contact data, passwords or previous field values. Audit entries are not a backup or a tamper-proof external ledger. Existing library reservations and sign-ins are outside this audit scope.

## Migration on another installation

These steps apply only to an unmigrated local database. The original installation has already switched. Supabase and authentication are unchanged.

- Stop the campus service and any other writers. Keep the prior application build and a consistent backup of the original private folder. Keep private data outside any public or static directory.
- From the candidate build, run `npm run stage:phase1a -- "SOURCE_PRIVATE_DIRECTORY" "NEW_PRIVATE_DIRECTORY"` with absolute paths. The destination must not exist. The runner opens the source read-only, creates a snapshot using SQLite backup, applies the SQL inside a transaction to the copy, and verifies integrity, foreign keys, original table definitions and row counts. It refuses an existing target or an already migrated source.
- Check the copy and launch the candidate with `CAMPUS_DATA` set to the new private directory. Ensure that setting persists across restarts. Keep the old service stopped. Verify login, account roles, library reservations, admin access and 3D selection before admitting writes.
- If verification fails, stop the candidate and relaunch the prior build with the original directory. No reverse SQL is needed. If real writes occurred after the switch, preserve both databases and reconcile those changes first. The original snapshot will not include later writes or session revocations.

## Rollback on the original installation

Stop the app. Preserve the entire active private directory and reconcile any newer edits and revoked sessions before reverting. For recovery, extract the prior `PBR-VITS-Upgrade.zip` in a separate directory and install its dependencies. Copy the entire preserved `pre-phase1a` folder, including journal files, to a new private location outside the web root. Point the prior build's `CAMPUS_DATA` at that new location and run `npm start`. Keep the saved original untouched.

## Validation and limits

TypeScript, Vite build and four automated tests passed. Tests used isolated files and covered both existing and migrated modes, denied access, verified linking, conflicts, paging, CSV escaping, archive and deletion rules, transaction rollback on forced logging failure, audit immutability and switching back to original data. Edge desktop and mobile-width walkthroughs used fictional records. After activation the local server returned the verified build, denied anonymous access to the admin summary and served neither database file. No Supabase policies were changed or tested.

The list shows 10 records per page. CSV export covers all matches up to 5,000 rows and requires narrower filters above that limit. The account picker returns at most 20 available matches per query. The existing local-only deployment and existing large Three.js viewer chunk remain. No production-scale benchmark or physical phone test was performed.

