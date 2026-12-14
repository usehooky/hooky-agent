# hooky

Hooky from the terminal, for people and for AI agents. Hooky finds what is working on TikTok in your app's niche, makes the posts, sends them to your TikTok inbox as drafts, and reads the results the next morning.

```bash
npm i -g usehooky
hooky auth:login
```

`auth:login` opens Hooky in your browser; choose Allow. On a machine without a browser, make a key in Hooky under Settings and set `HOOKY_API_KEY`, or run `hooky auth:login --key hk_...`.

## The daily loop

| Command | What it does |
| --- | --- |
| `hooky status` | Your app, plan, TikTok connection, posts in progress |
| `hooky trends` | Videos from the last 30 days that got far more views than their account usually gets: the opening line, the format, who is on screen, the link |
| `hooky ideas` | Hooks written from your own results |
| `hooky generate "<hook>"` | Make a post with this hook (`--video` for a video) |
| `hooky posts [id]` | Recent posts and where each stands |
| `hooky post <id>` | Send a finished post to your TikTok inbox as a draft |
| `hooky results` | Views and revenue, post by post |
| `hooky run` | Run the whole loop now: trends, make, send |
| `hooky schedule` | The daily run and how each step went |
| `hooky schedule --daily` | Turn the daily run on (`--daily off` stops it); `--posts 7` sets posts a week |

Also: `hooky hold <id>`, `hooky connect [tiktok|revenue]`, `hooky ask "<anything>"`, `hooky auth:logout`.

Every command takes `--json`. A command that fails exits with 1 and prints what happened and a `Try:` line with what to do next. Repeating a command is safe: the same hook is one post, and the day's posts are planned once.

Posts are sent to TikTok as drafts. You add a sound and publish in TikTok.
