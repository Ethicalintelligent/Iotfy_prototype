# Merging the prototype into the main application

The prototype (this repository) is where screens are designed and approved first. The **main application** takes them
over: frontend `D:\Project\GPS_Platform\gps-platform-ui`, backend `D:\Project\GPS_Platform\gps-platform-server`.

When the owner says, in a session here, "merge to main app", "get the prototype into the main app", "update all
changes" or "update the <page> page in the main app", the work happens **in the main application**, following its guide
[`gps-platform-ui/docs/PROTOTYPE_SYNC.md`](../../../GPS_Platform/gps-platform-ui/docs/PROTOTYPE_SYNC.md) (folder
mapping, last synced prototype commit, how to compare, what the main app keeps) and that repository's own rules
(`CLAUDE.md`, `docs/RESTRICTED.md`). The prototype itself is only read, never changed by a merge.

## Merge rules (owner, 30 Nov 2026; binding)

1. **Docs stay in step.** Every change also updates the documents it affects, in both applications where it applies
   (in the main app: `PROTOTYPE_SYNC.md` sync point, `LIBRARY_REUSE_GUIDE.md`, CHANGELOGs).
2. **"Get the prototype" starts a merge; it does not merge everything.** First compare and report what changed in the
   prototype since the main app's last sync point, page by page. Then wait for the owner to say what to take.
3. **"Update all changes":** find and check exactly which pages changed in the prototype, and update only those pages
   in the main app. Apply only the changed parts; never replace a whole page, and keep everything else as it is.
4. **"Update the <page> page":** find that page in the prototype, collect every change related to it, and apply only
   those to the same page in the main app. Don't touch other pages or modules.
5. **Widgets:** if a widget has a big change (a redesign, or new or changed behaviour), don't overwrite it. Ask the
   owner first:
   - add it as a **second, new widget** and keep the existing one, or
   - **update the existing widget**.

   Go ahead only after the answer. Small changes (text, spacing, a colour, a fix) are applied directly.
6. **Keep what works.** Don't remove, overwrite or change any existing function in the main app that is not part of
   the approved update. The main app's architecture and its own deliberate changes stay (listed in its
   `PROTOTYPE_SYNC.md` §5, e.g. no "Demo data" labels, no Ticket Management, shared forms in its libraries).
7. **No shim; each page writes its own API calls.** Never add a shim or adapter in the main app that imitates this
   repository's `@iotify/*` packages. A merged page's backend calls go in that page's own folder in the main app
   (`screens/<page>/api.ts`), against the main app's endpoints and table names; calls several pages share are reused
   from `vehicle/api/` (main app `docs/VEHICLE_DATA.md`), never copied.

Always analyse, compare and check the prototype against the main app before changing anything, apply only what the
owner approved, and update the docs.

## Change prompts

From 14 Dec 2026 every prototype change is also written as a ready-to-paste prompt in
[`CHANGE_PROMPTS.md`](CHANGE_PROMPTS.md). Merging can then be done by giving those prompts to a Claude session in the
main application, instead of porting prototype code. Mark each entry `Merged (<date>)` once it is in the main app.

## Finding what changed

The main app's `PROTOTYPE_SYNC.md` §2 names the last prototype commit it has. In this repository:

```bash
git log --oneline <last synced commit>..HEAD -- products/tracking/fleet-transport/gps-vehicle-tracking
git diff --stat <last synced commit>..HEAD -- products/tracking/fleet-transport/gps-vehicle-tracking
```

Each prototype update has an IT number and a description in its commit message and in the product's `CLAUDE.md`; use
them in the report to the owner and in the main app's commit message.
