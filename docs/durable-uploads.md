# Durable uploads and recovery

Render Free does not preserve its local disk. With `UPLOAD_STORAGE=mongo`,
new photo and document bytes are stored in the existing MongoDB database. A blank
setting defaults to MongoDB on Render (except PR previews), and disk elsewhere.
The API writes the file and profile reference in the same transaction. MongoDB
must be a replica set (Atlas is supported). The file size limit remains 5 MiB
by default, with a hard 10 MiB cap to fit MongoDB's per-document limit.

- The existing public route returns only the current photo of an approved,
  opted-in provider. Verification documents still require the owning provider
  or an authenticated admin, and their responses are not publicly cached.
- The upload directory remains temporary staging and a read fallback for old
  files. Switching on MongoDB storage does not move or restore old files.
- Back up any still-available production uploads before restarting or
  redeploying. Audit verification documents independently. A missing ID
  document must be restored through an authorized private workflow, not the
  public photo tool. Check Atlas storage capacity before migrating.
- Keep the newer backend version and `UPLOAD_STORAGE=mongo` once durable
  uploads begin. Rolling back to a disk-only version hides database blobs.

## Restore specific missing public photos

From an approved personal or managed computer that has the original files,
use an authorized MongoDB URI from your secret store or local ignored `.env`.
Never send credentials, file bytes, or verification documents in chat or Git.
The same provider record and filename must exist in the target database.
Use each exact provider ID and the exact target database name:

```sh
node backend/src/scripts/restorePublicPhotos.js --source-dir /path/to/authorized/upload-copy --expect-db servehub --provider-id PROVIDER_ID
```

Add another `--provider-id` for each profile. Start with the default dry run.
It only reads approved, opted-in providers' current photo references and
makes no writes. After checking the report, repeat with `--apply`.
The script never overwrites a stored blob, updates a provider, or reads
verification documents. It checks source type and size and verifies restored
bytes against the source. Do not publish test or private photos.

Only after protecting the existing uploads, deploy with MongoDB upload storage enabled
and verify the restored public image URLs return an image. Then confirm a new
test upload remains available across a restart and confirm that private
documents are inaccessible without authorization. If those checks fail, stop
and investigate before making further production changes.

## Test without production data

From the backend directory, run the normal suite with `npm test`. To include
the storage integration check, set `SERVEHUB_TEST_MONGO_URI` to a disposable
loopback MongoDB replica set and run the same command. The test uses synthetic
files and a randomly named database, with no external network calls.
