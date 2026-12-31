# Admin panel

A private website for the owner, with one password. It changes what the public website shows, without a new version of the website:

- **Tools:** switch a tool off or on, put tools in order, and feature up to six on the home page
- **Announcement:** one line under the menu, in English and Arabic, with an optional link, start and end
- **Contact and terms:** company name, email address, phone number, company details and terms of use
- **History:** the last 50 versions, and a way back to each of them

The panel cannot see visitors or their files. Nothing about them reaches it.

## On your own computer

```sh
pnpm build && pnpm preview   # the website, at http://localhost:4180
pnpm admin                   # the panel, at http://localhost:4181, in a second window
```

The first time, the panel asks for a setup code. It is in the file `apps/admin/data/setup-code.txt`, which disappears once you have chosen a password. The panel is only reachable from the same computer.

**Forgot the password?** Run `pnpm admin:reset`. Your settings stay, and the panel asks for a new password with a new setup code.

Everything is kept in `apps/admin/data`. Git ignores this folder. Copy it to keep a backup.

## On a server

Not done yet. It needs the owner's approval, like every deployment. The panel runs with Node 24 behind a web server that adds HTTPS:

| Setting | Meaning | Usual value |
|---|---|---|
| `ADMIN_ORIGIN` | The address of the panel. It must start with `https://` | `http://localhost:4181` |
| `ADMIN_WEBSITE` | The address of the public website | `http://localhost:4180` |
| `ADMIN_DATA` | The folder with the settings and the password | `apps/admin/data` |
| `ADMIN_PORT`, `ADMIN_HOST` | Where it listens | `4181`, `localhost` |
| `ADMIN_PROXY` | `1` behind a web server that adds the visitor's address to `X-Forwarded-For` | off |

- Give the panel an address of its own, such as `admin.example.com`, never a path of the public website. [`hosting/nginx.conf`](hosting/nginx.conf) has both.
- Run it as a user that can write only to `ADMIN_DATA`. The web server needs to read `ADMIN_DATA/public` and nothing else in it.
- On a host for files only, such as Cloudflare Pages, run the panel on your own computer and copy `apps/admin/data/public/site.json` over the `site.json` of the website.
