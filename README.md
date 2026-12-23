# paperclip-plugin-notify

Push notifications on your phone from [Paperclip](https://github.com/paperclipai/paperclip),
the dashboard that runs AI agents. They are sent through [ntfy](https://ntfy.sh),
which is free, needs no account, and can run on your own server.

An agent with a question waits until somebody looks at the dashboard. With this
plugin, your phone tells you:

> **Ada**<br>
> waits for your answer

You get that, and the same when an agent writes to you or is blocked, as soon as
you choose a topic. Every alert can be changed, and you can add your own. This
one is for the failed runs of one project, and a tap on it opens the task:

| | |
|---|---|
| **When** | A run fails |
| **Only for this agent or project** | Website |
| **Title** | `{agent.name} failed at {task.id}` |
| **Message** | `{error}` |
| **Link to open on a tap** | `https://paperclip.example.com/{company.key}/issues/{task.id}` |
| **Importance** | High |

Alerts say nothing about your work unless you put the word for it in them.

[**Every trigger, word and setting**](docs/alerts.md)

[**What is planned**](docs/planned.md)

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

1. In Paperclip, open **Settings**, **System plugins**, **Phone notifications**.
   Fill in a **Topic** and save.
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
send nothing anywhere. To make a release, see [Releasing](docs/releasing.md).

## License

[MIT](LICENSE)
