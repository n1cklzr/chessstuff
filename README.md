# Chess Fun

A simple browser chess game with a cast of bots, adjustable Stockfish and online friends.
No build step. Serve the folder over HTTP (for example `python3 -m http.server`), since
browsers do not start background workers from `file://`.

- `js/chess.js`: the rules
- `js/bot.js`: the built-in bots, up to 1400
- `js/engine.js`: Stockfish in a worker, for everyone stronger
- `js/roster.js`: names, ratings, lines and habits of every bot
- `js/avatars.js`, `js/pieces.js`: drawings
- `js/review.js`, `js/analysis.js`: move grading and the analysis page (openings: CC0, from lichess-org/chess-openings)
- `js/lichess.js`: real games through the official Lichess Board API
- `js/net.js`, `js/friends.js`: accounts, friends, challenges
- `js/app.js`: board, menus, settings and game flow
- `tests/`: run with `node --test`

Stockfish (`vendor/stockfish`) is GPL-3.0 licensed; see the notes there.

The friends database is the Supabase project `chess-fun`. Its schema is in that project's
migration history (`supabase db pull` copies it here).
