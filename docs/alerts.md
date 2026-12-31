# Alerts

The plugin sends alerts to one or more [topics](#topics), and each topic has a
list of alerts of its own, in the plugin's settings page. Each company in
Paperclip has settings of its own.

## Topics

A topic is an ntfy topic with its own alerts. Whoever subscribes to it gets those
alerts and no others, so for different people or groups to get different
notifications, make a topic for each, and tell each of them to subscribe to theirs.

| Field | |
|---|---|
| **Name** | What the settings page calls it, such as "Gui" or "Backend team". It is only for the page, and optional: without one, the page uses the topic |
| **Topic** | What a phone subscribes to in the ntfy app. Whoever knows it can read its alerts, so make it long and random. Letters, numbers, `-` and `_`, up to 64. Two topics cannot have the same one |
| **Alerts** | The [alerts](#an-alert) that go to it |

Each topic is a tab on the page, even when there is only one. **Add a topic**, at
the end of the tabs, adds another, and a new topic starts with the same three
alerts as a new install. **Remove this topic** asks first, since its alerts go
with it, and there is always one topic left.

When something that happens is for alerts in several topics, each topic gets its
own notification. The topics do not hold each other back: the
[wait between alerts](#the-other-settings) is separate for each.

When something is wrong in a tab that is not open, the tab says so, and saving
takes you to it. The [other settings](#the-other-settings) are the same for all
topics, and have one **Save**. While the page differs from what is saved, it says
**Unsaved changes** beside Save, and **Saved.** takes its place once you save.

### Settings saved before topics

What was saved before there were topics keeps working, and nobody has to save it
again. The page shows it as topics: the main topic is the first tab, with the
alerts that had no topic of their own, and each other topic that an alert had
becomes a tab after it, named after the topic, with those alerts. An alert that
had the main topic as its own is in the first tab. Which alert goes to which
topic does not change. It is saved as topics the next time you save.

## An alert

| Field | |
|---|---|
| **When** | What sets it off: one of the [triggers](#triggers) |
| **Only for** | One agent or one project. Otherwise, the alert is for all of them |
| **Title** | Text, with [magic words](#magic-words). Empty, ntfy shows the topic instead |
| **Importance** | How your phone shows it: see [below](#importance) |
| **Message** | Text, with magic words. Empty, it is the name of the trigger |
| **Link to open on a tap** | Any address, with magic words. Empty, a tap opens the ntfy app |

An alert goes to the topic it is in.

**Done** closes an open alert. It does not save: that is the **Save** button's job. An alert
with something wrong in it stays open, and says what.

## Triggers

`{agent.name}` and `{agent.id}` are about the agent in the last column, and so is
**Only for**.

| When | Goes off when | The agent |
|---|---|---|
| **An agent writes in a chat** | An agent writes in its chat with a person. The automatic "on it" that Paperclip posts first does not count | The one that writes |
| **An agent waits for an answer** | A task goes to In review. Not when the task went to another agent for the review, or when a person put it there, unless the [settings](#the-other-settings) say so | The one whose task it was |
| **An agent is blocked** | A task goes to Blocked. Not when a person put it there, unless the [settings](#the-other-settings) say so | The one whose task it is |
| **An agent asks for approval** | An agent creates an approval, such as to hire another agent | The one that asks |
| **A task is created** | A person or an agent creates a task | The one it is assigned to |
| **A task is finished** | A task goes to Done | The one whose task it is |
| **A task changes status** | A task goes to any other status | The one whose task it is |
| **A task gets a comment** | A person or an agent comments on a task | The one that comments. None when a person does |
| **A run starts** | An agent starts to work | The one that runs |
| **A run finishes** | It ends well | The one that runs |
| **A run fails** | It ends with an error, or takes too long | The one that runs |
| **A budget runs low** | A budget goes past its warning level | The one whose budget it is, if it is an agent's |
| **A budget runs out** | A budget is used up, and Paperclip stops the work | The one whose budget it is, if it is an agent's |
| **A goal is created** | A person or an agent creates a goal | The one that creates it. None when a person does |
| **A goal changes** | Anything about a goal is edited | The one that edits it. None when a person does |
| **A project is created** | A person or an agent creates a project | The one that creates it. None when a person does |
| **A project changes** | Anything about a project is edited | The one that edits it. None when a person does |

A task that nobody has goes by the agent that moved it, if one did.

In a company with several people, an alert is for what happens to any of them: the
plugin does not know who listens to a topic.

Some things Paperclip does not tell plugins, so there is no alert for them:
- that an agent put a question card in a task, until the task goes to In review
- that a task went to In progress because its agent started to run
- anything about private tasks

## Magic words

They work in a title, a message and a link. The page lists the ones each trigger
has, and a click puts one where you were typing.

| Word | Becomes |
|---|---|
| `{agent.name}` | The agent's name |
| `{agent.id}` | Its id, as in Paperclip's addresses |
| `{task.title}` | The task's title, or the chat's |
| `{task.id}` | The task's short name, such as ABC-12. A chat has none |
| `{task.status}` | The status it has just gone to, or the one it has, such as "in review" |
| `{project.name}` | The name of the project, or of the task's project |
| `{goal.title}` | The goal's title. Only when a goal is created or changes |
| `{company.name}` | The company's name |
| `{company.key}` | The company's part in Paperclip's addresses, such as ABC |
| `{comment.text}` | What was written. Only when an agent writes in a chat, or a task gets a comment |
| `{error}` | What went wrong. Only when a run fails |

**A word becomes nothing when there is no such thing**: a goal has no task, a
person's comment has no agent.

**A wrong word is not saved.** The page says which one it is and what it was
probably meant to be. The same goes for a word that the trigger does not have,
and for a `{` that starts no word.

A title is cut at 200 characters, and a message at 1000.

## Links

What a word puts in a link is encoded, so a space or an `&` in a name does not
break it. The plugin does not know the address your phone reaches Paperclip at,
so the link has it in full:

| To open | Link |
|---|---|
| The task | `https://paperclip.example.com/{company.key}/issues/{task.id}` |
| The chat with the agent | `https://paperclip.example.com/{company.key}/chats/{agent.id}` |

## Importance

These are [ntfy's priorities](https://docs.ntfy.sh/publish/#message-priority).
What each one does can be changed in your phone's settings.

| | On the phone |
|---|---|
| **Urgent** | Long vibration, sound, and shown over what you are doing |
| **High** | The same, with a shorter vibration |
| **Normal** | A short vibration and sound |
| **Low** | No vibration or sound |
| **Lowest** | The same, and folded under the other notifications |

## The other settings

They are the same for all topics.

| Setting | |
|---|---|
| **Server** | `https://ntfy.sh`, or your own. A private address works |
| **Access token** | For a server or a topic that asks for one. It is one of the company's secrets, which are made in **Settings**, **Secrets** |
| **Seconds between alerts about the same agent** | After an alert about an agent, the next ones about it are dropped for this long, so that a burst is one alert. A more important alert is sent anyway. 0 sends them all |
| **Also alert when a person moves the task** | Whether an agent counts as waiting or blocked when a person moved its task to In review or Blocked. Off, since that person knows already |

The wait is separate for each topic, and there is none when no agent is
involved. When several alerts are for the same event, the most important goes
first.

## Through the API

Settings can also be saved with `POST /api/plugins/paperclip-plugin-notify/config`:

```json
{
  "companyId": "0c0f1c9e-2f0a-4b6e-9d55-0a1b2c3d4e5f",
  "configJson": {
    "topics": [
      {
        "name": "Gui",
        "topic": "a-long-random-topic",
        "alerts": [
          {
            "when": "run-failed",
            "onlyFor": "8d1b7a52-61c4-4d0e-a3f7-5e9c2b8f1a60",
            "title": "{agent.name} failed at {task.id}",
            "message": "{error}",
            "importance": "high"
          }
        ]
      },
      {
        "name": "Backend team",
        "topic": "another-long-random-topic"
      }
    ],
    "secondsBetweenAlerts": 120
  }
}
```

- `topics` has at least one topic, and each has its `topic`. `name` is optional. A
  topic saved without `alerts` has the three that a new install has, and one with
  `"alerts": []` has none.
- `when` and `importance` take the ids in [`src/alerts.ts`](../src/alerts.ts), and
  `onlyFor` the id of an agent or a project.
- `server`, `accessToken`, `secondsBetweenAlerts` and `alertWhenAPersonMovesTasks`
  are for all topics, and go next to `topics`.
- Paperclip does not check that the topics differ from each other, as the page
  does. Two with the same `topic` get both their alerts to it, as if they were one.

The form from before there were topics, with `topic` and `alerts` next to the
other settings, and `topic` in an alert for another topic, is still taken, and read
as [described above](#settings-saved-before-topics). Do not mix the two forms in
one save: Paperclip refuses it.

## What ntfy gets

The topic it goes to, the importance, and the title, message and link with their
words filled in. The three alerts a topic starts with have the agent's name, and
that it wrote, waits or is blocked. What was said goes to ntfy only if you use
`{comment.text}`, `{task.title}` or `{error}`.

## When an alert does not arrive

- **Paperclip's log** has a line that starts with "An alert was not sent", and why,
  when ntfy did not take it. An alert that fails is not tried again.
- **Late alerts** on Android are usually solved by "Instant delivery", in the ntfy
  app's settings for the topic.
