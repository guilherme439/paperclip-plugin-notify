<h1 align="center">Paperclip Notify</h1>

<p align="center">
  <a href="https://github.com/paperclipai/paperclip"><img src="https://img.shields.io/badge/Paperclip-plugin-6366f1" alt="Paperclip plugin"></a>
  <a href="https://ntfy.sh"><img src="https://img.shields.io/badge/ntfy-317F6F?logo=ntfy&logoColor=white" alt="ntfy"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-64748b" alt="MIT license"></a>
</p>

Push notifications on your phone when an agent writes to you, waits for your
answer or is blocked. They come through [ntfy](https://ntfy.sh), which is free,
needs no account, and can run on your own server.

- **One field to start.** Choose a topic, subscribe to it on your phone, done.
- **Alerts for anything.** Failed runs, finished tasks, budgets, goals: for
  everything, or for one agent or project.
- **Your own words.** `{agent.name} failed at {task.id}` becomes "Ada failed at
  ABC-12", and a tap can open the task.
- **Private by default.** Alerts say nothing about your work unless you put the
  word for it in them.

[**Every alert, word and setting**](docs/alerts.md) · [**What is planned**](docs/planned.md)

## Install

Needs Node.js 24 or later, and was tried on Paperclip 2026.1221.0. On the machine
that runs Paperclip:

```bash
git clone https://github.com/guilherme439/paperclip-plugin-notify.git
```

```bash
npm install --prefix paperclip-plugin-notify
```

```bash
paperclipai plugin install ./paperclip-plugin-notify
```

Then:

1. Open **Settings**, **System plugins**, **Phone notifications**, fill in a
   **Topic** and save.
2. On your phone, install the [ntfy app](https://docs.ntfy.sh/subscribe/phone/)
   and subscribe to the same topic.

A topic works like a password: whoever knows it can read your alerts, and send
you some. Make it long and random.

## Update

In the folder you cloned:

```bash
git pull && npm install
```

```bash
paperclipai plugin disable paperclip-plugin-notify
```

```bash
paperclipai plugin enable paperclip-plugin-notify
```

## Test

```bash
npm test
```

The tests run the whole plugin against stand-ins for Paperclip and ntfy, and
send nothing anywhere. Work goes to the `develop` branch, and `main` has the
releases: see [Releasing](docs/releasing.md).

## License

[MIT](LICENSE)

<p align="center"><sub>Paperclip Notify is an independent project, not affiliated with or endorsed by Paperclip.</sub></p>
