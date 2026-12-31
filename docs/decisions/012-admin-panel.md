# 012: Admin panel

Status: accepted.

- **The panel is a separate program with an address of its own.** The public website stays a folder of files. A mistake in the panel cannot reach the pages that open people's files.
- **It publishes data, never code.** The website reads `/site.json` and shows its texts as plain text. Links may lead only to its own pages or to `https://`. Somebody who steals the password can switch tools off or write a false announcement, but cannot make the website upload a file: the security rules of the pages and workers are not among the settings.
- **The website works without it.** If `/site.json` is missing or damaged, every tool is on. It is read once for each page load, before any file is added, and the request carries nothing about the person.
- **No dependencies beyond Node.** Pages are made on the server with a template that escapes every text. Changes are accepted only with a session and only from a form of the panel itself.
- **One owner, one password.** The first password needs a code from the server's disk. Passwords are stored as salted scrypt values. Guessing gets slower for each address. Sessions live in memory and end after an hour without use, or after 12 hours.
- **The privacy page cannot be edited.** It describes what the code does, so it must change with the code.

Accepted cost: a tool that is switched off is still in the HTML for a moment until the settings arrive, and search engines may list its page. Building the website again for every change would avoid this, but takes a minute and needs the build tools on the server.

Not built: several users with different rights, a second factor for signing in, and visitor statistics, which the privacy page rules out.
