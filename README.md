# VIRSA ticket lookup

Double-click Start-Ticket-Lookup.cmd on Windows, or run `npm start` here with Node 22 or newer. Open http://127.0.0.1:3300. The server only listens on this computer. Press Ctrl+C in the launcher window to stop it.

The local server reads SUPABASE_URL and SUPABASE_SECRET_KEY from the adjacent admin/.env. To run independently, copy .env.example to .env in this folder and supply those settings. Never put the secret in public/. No migration or install is required.

The search reads existing registrations. Each result uses the same check-in code as the original ticket. Records without an employee code can be found by phone. Multiple matches require the other field, and any remaining ambiguity needs event staff. The site never sends a message or modifies check-in status.

The path `/ABC234` opens the ticket for that exact six-character check-in code. The root page retains phone and employee-code search. Anyone with the link can access the name and entry QR. Keep links private. The per-process request limit is only a basic safeguard.

Run `npm test` for the API tests. 
