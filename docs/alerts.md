# Alerts

The plugin has one list of alerts, in its settings page. Each company in
Paperclip has settings of its own.

## An alert

| Field | |
|---|---|
| **When** | What sets it off: one of the [triggers](#triggers) |
| **Only for this agent or project** | The whole name of an agent or a project, or its id. Capitals do not matter. Empty, the alert is for all of them. A name that does not exist gives no error, and the alert never goes off |
| **Title** | Text, with [magic words](#magic-words). Empty, ntfy shows the topic instead |
| **Message** | Text, with magic words. Empty, it is the name of the trigger |
| **Link to open on a tap** | Any address, with magic words. Empty, a tap opens the ntfy app |
| **Importance** | How your phone shows it: see [below](#importance) |
| **Topic, if not the one above** | Another ntfy topic for this alert, such as one that somebody else listens to |

## Triggers

`{agent.name}` and `{agent.id}` are about the agent in the last column, and so is
**Only for this agent or project**.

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

They work in a title, a message and a link.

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

**A misspelled word is not saved.** The page marks the field and lists the words
there are. The same goes for a `{` that starts no word.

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

| Setting | |
|---|---|
| **Topic** | Where alerts go when they have no topic of their own. Whoever knows it can read them, so make it long and random |
| **Server** | `https://ntfy.sh`, or your own. A private address works |
| **Access token** | For a server or a topic that asks for one. It is kept as a Paperclip secret: choose one from the list, or make one with the + button. The form also offers to paste the token itself, which is refused: Paperclip would keep it as plain text |
| **Seconds between alerts about the same agent** | After an alert about an agent, the next ones about it are dropped for this long, so that a burst is one alert. A more important alert is sent anyway. 0 sends them all |
| **Also alert when a person moves the task** | Whether an agent counts as waiting or blocked when a person moved its task to In review or Blocked. Off, since that person knows already |

The wait is separate for each topic, and there is none when no agent is
involved. When several alerts are for the same event, the most important goes
first.

## What ntfy gets

The topic, the importance, and the title, message and link with their words
filled in. The three alerts it starts with have the agent's name, and that it
wrote, waits or is blocked. What was said goes to ntfy only if you use
`{comment.text}`, `{task.title}` or `{error}`.

## When an alert does not arrive

- **Paperclip's log** has a line that starts with "An alert was not sent", and why,
  when ntfy did not take it. An alert that fails is not tried again.
- **Late alerts** on Android are usually solved by "Instant delivery", in the ntfy
  app's settings for the topic.
