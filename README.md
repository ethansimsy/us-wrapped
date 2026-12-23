# Us, wrapped. — 2026

A mobile-first, swipeable private relationship recap. Runs in Node.js (20.6 or newer; Node 22+ recommended). No third-party packages are required.

## Start locally (Windows / PowerShell)

Open this folder in VS Code. In its terminal:

```powershell
Copy-Item .env.example .env
Copy-Item content/recap.example.json content/recap.json
```

Edit `.env` in VS Code. Replace the example password with a unique, randomly generated password of at least 16 characters (a password manager is ideal). Do not put it in Git. Then run:

```powershell
node --env-file=.env server.js
```

Open http://localhost:3000 in your browser. The built-in browser sign-in asks for the username and password from .env.

## Personalise

- Edit `content/recap.json` in VS Code. The example values are placeholders, not real statistics.
- To set the number of days together, enter the start date as YYYY-MM-DD and adjust the end date (it defaults to the last day of 2026). It counts complete calendar days between dates, excluding the starting day.
- Add JPG, JPEG, PNG, WEBP, GIF or AVIF photos in `content/photos/`. Use simple filenames, e.g. `first-date.jpg`.
- Set the corresponding photo slide's `image` to the filename (not a path), and add a descriptive `alt` and caption.
- The award button reveals its answer when tapped. A swipe, arrow key, progress segment, edge tap or navigation arrow advances pages.
- Add more slides by copying a slide object and changing its contents. Keep valid JSON.
- The project uses a warm editorial look, with different colours for each slide.

## Privacy and sharing

Every served path, including all photos and the recap JSON, requires server-side HTTP Basic authentication. Photos are not placed in a public static hosting folder. The default server listens on 127.0.0.1 only. Requests are marked private/no-store, and the site uses no third-party services or trackers.

Do not expose the local HTTP server to the internet. For remote access, choose a Node-compatible host or a properly configured HTTPS reverse proxy. Ensure HTTPS is enforced for every public request and that the proxy passes the Authorization header and doesn't cache content. Set HOST to the host's required bind address only when the server is behind HTTPS; configure PORT as required by that host. No external URL has been deployed yet.

Before sharing, test the actual HTTPS URL in a signed-out/private browser, including direct requests to /recap.json and /photos/your-photo.jpg. They should prompt for credentials rather than return private data. Only share credentials with the intended recipient, preferably separately from the link. Basic authentication does not provide a logout flow; browsers may remember credentials. Photos can be saved or copied once viewed, and changing the password cannot revoke saved copies. Choose a host you trust with the private files.

Never upload private photos or recap.json to a public GitHub repository. The provided .gitignore excludes both, plus .env. If you use GitHub to store the reusable source, commit only the sample file and safe project code. Keep the real content and credentials in the private deployment. The example still includes a draft personal greeting; edit it, especially before any public source upload.

## Project
- server.js — authenticated HTTP server
- site/ — HTML, CSS, JavaScript
- content/ — your recap and private photos
- .env.example — configuration template
