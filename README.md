# PBR VITS Smart AI Campus

This project upgrades the React, Vite and Three.js app from `pbr-vits-3d-campus-digital-twin (2).zip`. The supplied campus model, room models, scene tools and monitoring dashboard remain in the project.

## Project tour

### Campus overview
Explore the 3D campus model and scene controls.

![3D campus overview](screenshots/campus-overview.png)

### Campus monitoring
A view of the simulated campus telemetry.

![Campus monitoring dashboard](screenshots/campus-monitoring.png)

### Solar & microgrid
Illustrative solar generation and campus load.

![Solar generation and campus load graph](screenshots/solar-microgrid.png)

---

## Start from this repository

Use Node.js 24 and a WebGL 2 browser. Run the following commands from the repository root.

~~~powershell
npm install
npm run build
npm start
~~~

Open [the local dashboard](http://127.0.0.1:4182). On a new installation, choose **Sign in → First admin** and use the setup code from the server's private data folder. Stop the app and follow the [database setup steps](#database-setup) to enable all modules. See [knowledge service installation](#knowledge-service-installation) for PDF processing and [local answers](#local-plain-language-answers) for Ollama. Built with Llama.

This source repository excludes account records, private databases, credentials, PDFs, model weights and portable runtimes. To use an existing installation, keep its private data outside the checkout and point the CAMPUS_DATA environment variable at the upgraded directory. Never commit these files. The app requires its local Express server.

## College knowledge assistant

Sign in and open **Ask AI → College knowledge**. Choose **Campus lookup** for room locations, 3D navigation or personal campus records. Guests can use public lookup. For policy questions, include your regulation year. Select a cited filename to see the extracted text at the physical PDF page. Page numbers printed inside the document can differ. Follow-ups use the last four successful questions in the open conversation. Use **New conversation** to reset the context.

**Administrators** can open **Ask AI → Documents**. Select one or more PDFs of up to 16 MB and 400 pages each, a category, a source type and an audience. Uploads default to admin access. Review page text and check the publisher, dates, OCR and tables before sharing. Use **Manage** to change access, replace a file, retry processing or delete the source and its index. A failed update preserves the last published text. Successful replacements with new content return to admin access. Remove outdated documents to prevent obsolete answers.

- **Primary document** is for verified PBR VITS rules and official material. **Summary** supplies institutional background. **Outside reference** is restricted to administrator preview and never included in college answers. These labels reflect administrator review. The software cannot certify a document's authenticity or decide which competing policy is current.
- **All members** allows every signed-in role. Student and faculty audiences include administrators. Access applies to every page in a document. Split PDFs containing mixed visibility before upload. Administrators can inspect all documents. File text is displayed as plain text. Search cannot execute actions.
- The local engine uses overlapping, page-bounded chunks, TF-IDF with latent semantic analysis, cosine similarity and term scoring. A worker caches indexes by edition and refreshes them when the collection changes. Answers include clickable source references. Complex questions, tables, unfamiliar abbreviations and scans can produce incomplete matches. Check the source page for context and exceptions. No cloud API, chat logging or paid key is used.

### Local plain-language answers

Signed-in users can ask a question in **College knowledge**, follow up in the same conversation, or select **Stop** while waiting. The server searches the authorized collection first. If it finds useful evidence, it asks Llama 3.2 3B on this PC to answer in plain English. The application attaches the original filename and physical PDF page independently. Select any citation to read the extracted page. Look for the source-type and OCR labels.

The server can launch its own Ollama instance on 127.0.0.1 port 11455 using the private ollama-models directory. It disables cloud access and model pruning for the managed process. The model stays loaded for up to five minutes after use. No API key is needed. The first response can take longer while the weights load.

A fresh installation needs Ollama on PATH and the local llama3.2:latest model in the private model directory. To provision the model separately, use the following PowerShell commands in the project directory. This optional first-time setup downloads model weights and requires network access. No college data is sent. The regular app never downloads models.

```powershell
$env:OLLAMA_MODELS = [IO.Path]::GetFullPath('.campus-private/ollama-models')
$env:OLLAMA_HOST = '127.0.0.1:11455'
$env:OLLAMA_NO_CLOUD = '1'
ollama serve
```

In a second terminal run the following commands. Stop the manually started Ollama after the pull if you want the campus process to manage it on demand. With a custom CAMPUS_DATA directory, place ollama-models in that directory instead.

```powershell
$env:OLLAMA_HOST = '127.0.0.1:11455'
ollama pull llama3.2:latest
npm start
```

The model receives a question, a short follow-up context when needed and authorized passages or facts extracted from recognized clauses. It has no tools or database access. The server checks session permissions and document revisions again before returning an answer. It caches up to 80 short answers in memory, keyed by a hash of role, collection revision and model input. Model output is checked for unsupported numbers, suspicious instructions and omissions in recognized rules. These checks cannot guarantee factual accuracy. When the model is unavailable, busy or fails a check, the app shows a labelled document summary for recognized clauses, or the original excerpt for other topics. Questions with insufficient evidence get an explicit unavailable response.

### Knowledge service installation

Use the Phase 6 database described below. Opening the app creates a separate private knowledge.sqlite alongside campus.sqlite. Provision the PDF library locally through the admin dashboard. Use one local Node 24 server per private directory. Keep the directory outside public and dist. Stop the server before copying the entire private folder, including SQLite journals, for a backup.

The extraction worker needs Python 3.11 or later with the packages in server/knowledge/requirements.txt. Install English Tesseract OCR and keep its executable on PATH. Set CAMPUS_TESSERACT to its full path if necessary. In PowerShell, after installing Node dependencies, configure a local Python environment using the following commands.

```powershell
python -m venv .campus-private/pdf-runtime
$env:CAMPUS_PYTHON = (Resolve-Path .campus-private/pdf-runtime/Scripts/python.exe).Path
& $env:CAMPUS_PYTHON -m pip install -r server/knowledge/requirements.txt
npm run lint
npm test
npm start
```

Set CAMPUS_PYTHON again when opening a new shell. When it is absent the server checks for the installed Codex Python runtime and then the python command. Run `npm run build` after client edits. The app binds to loopback. Use reviewed source files and a restricted OS account. For a network deployment, isolate PDF parsing with OS resource limits and arrange HTTPS, institutional access review and protected backups.

## Phase 6 digital twin

Choose a site in the directory, click its geometry or enable 3D labels. Select the floor in the inspector. Blue highlighting marks an approximate storey on the supplied exterior. Only the South-East ground floor and proposed first floor have modelled interiors. Select a room or click a room in 3D. Full campus resets the selection. The model includes 11 sites, 21 indoor levels and nine modelled spaces across two floors. Four outdoor or energy sites have no indoor levels.

The gallery uses the supplied corridor photograph and floor cutaway render. Their original association to the South-East ground floor is retained. Capture date and physical location are not independently verified. The project contains no other interior files. The gallery loads on demand and an unavailable image never substitutes a different floor. Public model information is kept separate from signed-in directory and booking data. Unmapped records remain directory-only.

**Admin** users can add facilities at the building, floor or room level, edit status or remove them in the inspector. Select an active registered location. Changes are version checked and recorded under amenities in the audit log. Facility status describes an individual amenity. Use Operations to close an entire building and block bookings. Room-level schedules count linked lab and library sessions. Occupancy, weather and power remain simulations. Model feature descriptions are from project source and do not certify operations. The directory reloads on focus, after changes and once a minute while visible.

To move a stopped Phase 5 installation to Phase 6, stage the last migration below on a fresh copy and preserve the original build and database.

## Phase 5 campus tools

Open **Ask AI** or the sparkle icon in the overview. Local TF-IDF retrieval ranks campus topics and permitted records. Questions are processed on this computer and the short conversation clears when you leave the panel. There is no cloud model or external data transfer. Use the linked sources to verify answers. The assistant cannot edit data.

- **Notifications** shows current notices and recent role-specific updates. Preferences and read receipts are stored by account. Safety updates remain visible. Read status is separate from emergency acknowledgement. The badge checks every 30 seconds. Reopen or refresh the inbox for new messages.
- **Reports** compares 1–90 IST dates with the preceding equal period. The report reflects records accessible now, including corrections. CSV exports include daily counts. Admins can save immutable snapshots, reopen the last 50 and search the audit log by date or keyword.
- **Maintenance** is admin-only. The local model uses up to 30 completed days of verified manual environmental samples. It requires 14 consecutive days through yesterday. A seven-day linear fit is tested against the last observed daily mean. Recommendations require over 15% lower mean absolute error, a sustained three-day deviation and a forecast outside the variation threshold. Confidence describes coverage and baseline improvement, not failure probability. Reviews retain the evidence. Creating a work order requires explicit admin confirmation. No samples are seeded.

For a stopped Phase 4 database use only the Phase 5 staging command below with your source and a fresh private destination. Retain the original database and build for rollback.

## Phase 4 main overview

Use **Analytics** to inspect a minute of generated samples at 2.5-second intervals. Change the scenario, scrub with the arrow keys, pause or export the simulated data as CSV. The initial window is generated from the scenario, including the preceding minute. Campus power, capacity and occupancy sum the model sites. Solar counts the rooftop arrays once. The solar plant displays the combined output. Building selection opens the existing 3D model. Auto density follows the scenario, while local overrides and zone breakdowns are illustrative.

The [PBR VITS institute profile](https://pbrvits.ac.in/) supplies the static intake, faculty composition, library, programmes and campus facts. The page does not identify an academic year for those totals. They are kept separate from the local roster, simulated occupancy, registered book copies and room catalogue.

**Operations** shows the local registry and active notices every 30 seconds while the overview is visible. Sign in for linked room status, devices, work orders and alert acknowledgements. Room availability considers the current and next published lab or linked library session, reservations and building closures. Unlinked free-text sessions do not identify a room. Confirm physical access separately, especially the proposed first-floor labs.

- As an admin, choose **Operations → Alerts & maintenance → New**. Maintenance is visible to signed-in members. Closures and emergencies are visible to all local users. Only closures block new linked bookings and schedules, until resolved. Existing reservations remain intact. This is a local notice board and does not dispatch emergency services.
- Register a sensor under **Admin portal → Operations**. Choose **Unconnected device** to enter manual values from **Overview → Operations → History & new reading** as admin. Times are in IST. Samples record source, units, quality, measurement time, receipt time and actor. Duplicate device/timestamp pairs are rejected. History shows the last 60 records for the current metric and building. No hardware feed is configured. Manual readings never replace or mix with the simulation.
- Use the admin audit log filters **site_events** and **sensor_samples**. No login or Supabase changes are required. Phase 4 creates three local tables and preserves prior data on a separate SQLite backup. For rollback, use the previous build with its original stopped database. Changes made after upgrade are not in that backup.

## Phase 3 student dashboard

Open **Student portal → Student dashboard**. An existing student login is sufficient for profile editing, library sessions and complaints. Academic data and labs require an active student profile linked to the login, an active enrollment and published class records. No email matching or example students are added automatically.

1. **Profile** saves a preferred name, optional contact email, phone and bio separately from login and college records. Students cannot change their institutional ID, department, login or marks here.
2. **Results** shows published attendance and marks, per-course totals and a filtered CSV download. **Class updates** retains the existing feed.
3. **Bookings** combines library and lab reservations, including history, release before start, overlap protection and 3D links where available. Library sessions remain accessible independently. Labs come from published section schedules. Seats use the lower of room capacity and the registered workstation count when available, otherwise room capacity. Confirm spaces labeled proposed with college staff. Archiving an upcoming lab releases seats.
4. **Assignments** accepts written work and one optional PDF, JPEG, PNG or UTF-8 text file up to 2 MiB per revision before the deadline. Each revision stands alone and previous versions remain available. The assigned instructor opens **My classes → Assignments → Submissions** to read submissions and give feedback. Access depends on the current account link, active enrollment and published assignment. Files stay in the private SQLite database. Format checks are not malware scanning. Treat uploads as untrusted and keep the local service off the public internet.
5. **Complaints** lets a student submit a private request, follow the conversation, reply, withdraw or reopen. **Admin portal → Complaints** lets administrators respond, mark progress and resolve cases. These updates are visible inside the portal. No external messages are sent.

## Phase 2 faculty dashboard

### Set up a class

1. Under **Admin portal → Accounts**, verify the instructor’s identity and assign the faculty role to their login. This invalidates current sessions for that account.
2. Under **Administration**, add the department, course and faculty profile. Link the verified faculty login. Add student profiles and link verified student accounts for individual class updates.
3. Under **Operations**, create a term, assign a course and faculty profile to a section and enroll the students. The administrator owns enrollment and section changes. No library or sensor permissions are needed to teach.
4. Sign in as the instructor and open **Faculty portal → My classes**. Select the section. The student list and reports show only active enrollments for that section.

### Teaching and publication

- Create a register with a class time or an assessment with maximum marks. Enter attendance or whole-number scores, save up to 100 changes per request and publish from the list when every enrolled student has a value. Excused sessions are excluded from the attendance denominator. Marks percentages use the sum of scored points divided by the sum of available points. Unrecorded values stay blank.
- Corrections after publication require a reason. Previous entries remain in the database. The register displays the last 20 corrections. Archiving a published item removes it from the student feed and current reports. Restore it to include it again. Only archived, unpublished drafts without entries can be permanently removed.
- Draft assignments, announcements and lab sessions, then publish to the class. Only published lab sessions reserve a room. Scheduling checks term boundaries, capacity, conflicting lab sessions and linked library bookings. The first-floor computer labs are proposed spaces. Confirm physical availability with the college. All displayed times use IST.
- **Student portal → Class updates** shows published class items and the signed-in student's own recorded results. See Phase 3 for assignment submission and feedback.
- **Reports → Export CSV** uses the current section and student filter. Exports cover up to 5,000 matches. Teachers with no verified profile or no assigned sections see an empty state. No real faculty accounts are created by migration.

## Phase 1C campus operations

Use **Admin portal → Operations**. **Administration** still manages profiles, courses, buildings and the audit log.

- **Libraries** links a location to a registered room. Choose a linked library in the session scheduler to enforce capacity and prevent overlapping bookings. Manually entered locations remain free text and cannot be conflict-checked.
- **Books** stores titles and authors. **Copies** links barcodes to books and libraries. Under **Loans**, check the borrower’s identity, issue a copy to a student account and record returns. Students see their own outstanding loans. Due dates use India Standard Time.
- **Sensors** links simulations or unconnected devices to buildings. Select 3D to open the building. No hardware ingestion is enabled. The existing simulations remain independent.
- **Permissions** grants faculty campus-wide access to view borrowers and loans, issue books and record returns, or to view, create, edit, archive and restore sensor registrations. Revoke access from this tab. Role changes and account disabling also revoke these permissions. Only admins can export or permanently delete Operations records.
- **Terms**, **Sections** and **Enrollments** connect courses, teaching periods, faculty profiles and students.
- **Reports** shows current counts and CSV exports.

Use Node 24 and `npm start` in the installed directory. The local switch retains the old private directory under `.campus-private/pre-phase3`. Keep all SQLite journal files private. For rollback, stop all writers, retain the current database, reconcile changes and launch the previous Phase 2 build in a separate directory with CAMPUS_DATA pointing to a copy of the prior private directory.

## Phase 1B administration

Open **Admin portal > Administration**. Courses require a department and can link to a teaching room. Buildings link to one existing model location or stay directory-only. A floor belongs to a building, a room to a floor and a laboratory to one room. Edit or archive records, then use Archived to restore or permanently delete unreferenced entries. Archived records retain codes and links. Release those links before reassignment.

Signed-in campus users can search active mapped records. Use 3D to focus a building and see its floor directory, or enter an available modeled interior. The 11 sites, 21 levels, 9 spaces and 3 lab records come from the supplied model and proposed computer labs. They are not verified inventory. No course data is inferred. Editing the directory does not change model geometry, reference images, or simulated telemetry.

## Database setup

For a fresh clone, install dependencies, start once, complete First admin and stop the server. From the extracted project, with new destination folders, run the following before using administration. Keep CAMPUS_DATA set to the upgraded directory on subsequent starts. For a Phase 5 source use only the last migration with the stopped source directory. Skip all migrations for the existing upgraded installation.

```powershell
npm run stage:phase1a -- .campus-private .campus-private/base
npm run stage:phase1b -- .campus-private/base .campus-private/catalog
npm run stage:phase1c -- .campus-private/catalog .campus-private/services
npm run stage:phase2 -- .campus-private/services .campus-private/teaching
npm run stage:phase3 -- .campus-private/teaching .campus-private/student
npm run stage:phase4 -- .campus-private/student .campus-private/smart
npm run stage:phase5 -- .campus-private/smart .campus-private/advanced
npm run stage:phase6 -- .campus-private/advanced .campus-private/upgraded
$env:CAMPUS_DATA = (Resolve-Path .campus-private/upgraded).Path
npm start
```

## Run the full campus

Use Node.js 24. From the project folder, run these commands once after cloning the repository.

```powershell
npm install
npm run build
npm start
```

Open [the local dashboard](http://127.0.0.1:4182) in a WebGL 2 browser. On subsequent starts use `npm start`. Stop with Ctrl+C. Serving only the static dist folder omits the database API.

## Set up the accounts and library

1. Open **Sign in → First admin**. Copy the code from `.campus-private/first-admin.txt` on the server. Enter a name, email and password. The code is generated on first launch and removed after successful setup.
2. Use **Join as student** to register any additional account. Anyone can register as a student locally. Email ownership is not verified. The **Campus view** menu previews public shortcuts only.
3. For faculty, the administrator verifies the person separately and chooses **Admin portal → Accounts → Make faculty**. Changes sign out existing sessions. Disabling an account or promoting a student releases their upcoming reservations.
4. Admins and faculty can publish sessions from **Library sessions → Schedule a library session**. Times are in India Standard Time. Faculty can cancel their own upcoming sessions. Admins can cancel any upcoming session.
5. Students can reserve or release seats, view their own bookings and browse past sessions. The database rejects overlapping reservations and overbooking. New databases contain no invented schedules, users or default passwords.

## Data and scope

This is a local, loopback-only service. It uses Express and Node's SQLite module, separate from Supabase. Keep `.campus-private` private and outside any published directory. It includes the SQLite database and journal files. Stop the app before copying this folder for backup. The ZIP intentionally excludes this folder. A fresh extraction creates an independent database. Use `CAMPUS_DATA` to specify a different private directory and `PORT` to change the port.

Passwords are stored as salted scrypt digests. Eight-hour login cookies are HTTP-only and SameSite Strict. The server checks roles with each protected request. Do not expose this local server to the internet. Institution-wide deployment would need a reviewed identity verification process, account recovery, HTTPS and data administration.

## Development

```powershell
npm run dev
npm run lint
npm test
npm run build
```

The dev server uses port 3000. The lint script checks TypeScript. Tests use a separate temporary database for sign-in, authorization, session revocation, scheduling, reservations and restart persistence.

## Explore

- Drag the campus to rotate. Use the mouse wheel or a pinch to zoom. Right-drag or use two fingers to pan. Labels and pedestrian animation start off. Use the labels button on the overview or the controls in the expanded viewer.
- Select a building in the model or search the directory by name, building code, department or room. Try **ECE**. Choose **South-East wing**, **Ground**, then **Open 3D floor plan**. Select rooms in the plan or the bottom toolbar. Use **Full campus** to reset or **Overview** to return.
- The two supplied references are the South-East ground-floor corridor photograph and a 3D layout rendering. Open either thumbnail to view the original. Select **Floor 1** for a proposed 3D layout of two computer labs with 16 workstations each. Lab names, capacities and placement are design assumptions. No first-floor photos or measured plans were available. Floor 2 has no reference data. The twelve aerial entries contain written notes only. All rendered interiors are models.
- All telemetry, alerts, movement, occupancy and room statuses are simulations. The monitoring tabs share a campus scenario. The building inspector retains its own independent density simulator. Values are illustrative and can differ. The building and department descriptions come from the source project.
- For a phone, swipe the horizontal toolbars to reach additional tools. Escape closes monitoring and reference notes.

## Performance changes

The camera and label positions update outside React. The renderer caches shadows, instances repeated meshes, pauses behind full-screen panels and skips idle draws in clear weather with motion disabled. Selection tests target building groups or room zones. The inspector computes directory-wide occupancy only when expanded. The monitoring dashboard and detailed interior load on demand.

The original production build emitted a single 1,019 KB JavaScript file. The upgraded entry is about 341 KB, with about 657 KB loaded separately for the opening 3D canvas. Monitoring, the ground-floor interior and the first-floor model load on demand. These are uncompressed bundle measurements. The viewer still exceeds Vite's default 500 KB warning threshold. Actual device performance depends on the GPU and scene settings.
