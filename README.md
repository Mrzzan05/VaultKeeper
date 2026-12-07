# VaultKeeper

A private password generator and vault that runs entirely in your browser. No server, no account, no tracking, no dependencies. It works on any operating system with a modern browser, and it keeps working offline; browsers that support it will also offer to install it as an app (PWA).

[فارسی](README.fa.md)

## Features

- **Random password generator** built on `crypto.getRandomValues` (never `Math.random`), with rejection sampling so there is no modulo bias. Length 8–64, choose lowercase, uppercase, numbers and symbols, optionally skip look-alike characters (`O 0 l 1`). At least one character of every selected type is guaranteed, and the entropy is shown in bits.
- **Passphrase generator**: 4–10 random dictionary words (from the [EFF long word list](https://www.eff.org/deeplinks/2016/07/new-wordlists-random-passphrases)), with a choice of separator, capital letters and a number. Six words is about 77 bits of entropy and is much easier to remember than a random string, which makes it a good master password. The "Suggest a passphrase" button on the setup screen fills one in for you.
- **Encrypted vault**: save a name, username, password, website and notes for each account. Search, edit, delete, copy.
- **One master password** encrypts everything. It is never stored.
- **Encrypted backups**: download a backup file and restore or merge it later, on any device. A reminder appears if you have never made one, or if your last one is more than 30 days old and you have changed things since. The app also asks the browser not to delete the vault when it runs low on space (it may or may not agree; Settings shows which).
- **Import from other managers**: CSV exports from Chrome, Edge, Firefox, Bitwarden, LastPass, 1Password and KeePass. Duplicates are skipped, and rows without a password (secure notes, cards) are left out. Authenticator keys (TOTP) found in the file are kept in the entry's notes.
- **Safe by default**: auto-lock after inactivity, copied passwords cleared from the clipboard after 30 seconds, strict Content-Security-Policy.
- **English and Persian** (with right-to-left layout), light and dark themes, works offline.

## How it protects your data

| Piece | Choice |
| --- | --- |
| Key derivation | PBKDF2-HMAC-SHA256, 600,000 iterations, random 16-byte salt |
| Encryption | AES-256-GCM, fresh random 12-byte IV on every save, authenticated (tampering is detected) |
| Key handling | The derived key is non-extractable and lives only in memory while the vault is unlocked |
| Storage | Only the encrypted blob is written to `localStorage`. Names, usernames and passwords are all inside it |
| Network | None. The Content-Security-Policy blocks all outside connections, and there are no third-party scripts, fonts or analytics |
| Crypto code | The browser's built-in Web Crypto API. No custom cryptography |

### Know the limits

- **There is no password recovery.** If you forget the master password, the vault cannot be opened. That is the price of nobody else being able to open it either.
- **Browser storage can be cleared.** Clearing site data deletes the vault. Download a backup regularly and keep it somewhere safe.
- **No sync.** Each browser has its own vault. Move data between devices with a backup file.
- **CSV exports are plain text.** A file exported from another password manager holds every password unencrypted. Import it, then delete it (and empty the recycle bin).
- **A compromised device is out of scope.** Malware, a malicious browser extension or someone watching your screen can see what you see.
- **Choose a long master password.** An attacker who steals your backup file can try guesses offline, and PBKDF2 only slows that down. A few random words (a passphrase) works well.
- PBKDF2 was chosen because it is available in every browser's Web Crypto. A memory-hard function such as Argon2 would be stronger and is on the roadmap.

## Run it

The app is plain HTML, CSS and JavaScript modules. Web Crypto only works on `https://` or `http://localhost`, and ES modules need a web server, so double-clicking `index.html` will not work. Any static server does the job:

```bash
npm start                  # uses npx serve, then open http://localhost:8080
# or
python3 -m http.server 8080
```

## Test

```bash
npm test
```

Runs the unit tests for the generators (range, uniformity, character-type guarantees, word list integrity), the CSV importer (quotes, line breaks, each supported manager's format) and the encryption layer (round trip, wrong password, tampering, hostile backup files). Needs Node 20 or newer.

## Publish on GitHub Pages

1. Create an empty repository on GitHub, then in this folder run:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/<your-user>/<your-repo>.git
   git push -u origin main
   ```
2. In the repository go to **Settings → Pages**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
3. After a minute the app is live at `https://<your-user>.github.io/<your-repo>/` over HTTPS, and your browser will offer to install it.

When you release a change, bump `CACHE` in `sw.js` so installed copies pick it up.

## Project layout

```
index.html            page and dialogs
css/style.css         styles (light and dark, right-to-left aware)
js/generator.js       random password and passphrase generation, entropy
js/wordlist.js        word list for passphrases (EFF long list, CC BY 3.0)
js/csv.js             CSV parser and importer for other password managers
js/crypto.js          key derivation and encryption
js/storage.js         localStorage for the encrypted vault and preferences
js/i18n.js            English and Persian text
js/app.js             interface logic
sw.js                 offline cache
tests/                unit tests (node --test)
```

## Roadmap

- Argon2 key derivation (WebAssembly) as an option
- PNG app icons for iOS home-screen install
- One-time codes (TOTP) shown next to each account
- Password health check: duplicates, weak and old passwords
- Tags and favourites

## License

The code is under the [MIT license](LICENSE).

The passphrase word list in `js/wordlist.js` is the [EFF Long Wordlist](https://www.eff.org/deeplinks/2016/07/new-wordlists-random-passphrases) by the Electronic Frontier Foundation, used under [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/). The dice numbers were removed and four hyphenated words were dropped.
