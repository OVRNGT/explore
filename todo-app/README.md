# Easy Todo

A tiny, dependency-free todo app. Just open `index.html` in a browser.

## Features

- Add, complete, and delete todos
- Filter by All / Active / Completed
- Clear all completed items at once
- Remembers your list across page reloads (localStorage)
- Responsive, keyboard-friendly, no build step

## Run

Open the file directly:

```bash
open todo-app/index.html
```

Or serve the folder with any static server, e.g.:

```bash
cd todo-app && python3 -m http.server 8000
```

Then visit <http://localhost:8000>.

## Files

- `index.html` — markup
- `styles.css` — styling
- `app.js` — logic and storage
