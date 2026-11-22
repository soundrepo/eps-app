# Backup and restore

Everything the app stores lives in `DATA_DIR` (default `.\data`): the SQLite database, imported
PDFs and audio. There are two kinds of backup.

| | JSON backup | Full backup (ZIP) |
|---|---|---|
| Contains | The whole database: progress, settings, profile and all content | The database **plus** every PDF and audio file |
| Size | Small (usually under a few MB) | Large: includes the 300 MB textbook PDF |
| Create | Settings → डाटा र ब्याकअप → **JSON ब्याकअप डाउनलोड गर्नुहोस्** | Settings → **पूर्ण ब्याकअप (ZIP) बनाउनुहोस्** (also kept in `data\backups`) |
| Restore | In the app: Settings → **ब्याकअपबाट पुनर्स्थापना** | From the terminal with the app stopped (below) |
| Good for | Moving progress to another computer, regular safety copies | Disaster recovery, moving everything at once |

## How a restore protects your data

1. **Check first.** The backup is restored in full inside a database transaction and then rolled
   back. SQLite's own rules (required fields, allowed values, uniqueness, references between
   tables) decide whether every row is valid. If anything fails, nothing changes and you see why.
2. **Safety snapshot.** Before a real restore, the current database is copied to
   `data\backups\auto-before-restore-<date>.sqlite`.
3. **One transaction.** The restore either completes entirely or not at all.
4. A backup made by a **newer** version of the app is refused ("update the app first").

## Restoring a JSON backup from the terminal

Stop the app first (Ctrl+C in its terminal). Check without changing anything:

```powershell
npm run backup:restore -- "D:\Backups\eps-backup-2026-11-22.json"
```

Restore:

```powershell
npm run backup:restore -- "D:\Backups\eps-backup-2026-11-22.json" --yes
```

## Restoring a full (ZIP) backup

Stop the app first. Check the backup (every file's SHA-256 checksum is verified):

```powershell
npm run backup:restore -- "data\backups\eps-backup-20261122-101500.zip"
```

Restore:

```powershell
npm run backup:restore -- "data\backups\eps-backup-20261122-101500.zip" --yes
```

Nothing is deleted: the previous database and the current `sources` and `media` folders are moved
to `data\backups\pre-restore-<date>\`. Delete that folder yourself once you're happy.

## Where to keep backups

- Copy backups to a USB drive or another disk; `data\backups` is on the same disk as the app.
- Do not keep the live `DATA_DIR` inside OneDrive or Dropbox (syncing can corrupt SQLite), but
  copying finished **backup files** into a synced folder is fine.

## Security notes

- Backup downloads are served only for generated names (`eps-backup-YYYYMMDD-HHMMSS.zip`), never
  arbitrary files under `data`.
- Restore and full-backup endpoints refuse requests from other websites (same-origin check), so a
  web page open in your browser cannot trigger them.
- ZIP restores accept only the expected entries (`manifest.json`, `db/app.sqlite`,
  `files/sources/…`, `files/media/…`) and reject path tricks such as `../`.
