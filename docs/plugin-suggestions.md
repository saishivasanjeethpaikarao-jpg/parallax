# Plugin suggestions: a shelf, not a search box

Sai's ask, queued after accounts: instead of hunting for an MCP server or a
Composio app, a person sees a browsable list of what can be added, in words they
understand, with one tap to add. Grouped by what they want to do, not by the
vendor's category names, and honest about which ones need a key.

## The shape

One panel, reached from the same place the app already connects apps, with:

- **Groups by intent**, in the order a person is likely to want them: Email,
  Calendar, Files, Chat, Code, Web. Each group is a row of cards, not a category
  tree, and a card can appear in one group only, chosen for the plainest reason
  ("read my mail" is Email even if the vendor files it under Productivity).
- **One card, one sentence, in plain words.** What it lets a bot do, not what it
  is: "Read and send email from your Gmail account", "Look things up on the web
  and read the pages". No vendor jargon, no acronyms, no category names.
- **A key badge, always visible**: "Needs a key" or "Nothing to set up", with the
  key's own name on the card ("needs a free Composio key"). A person should never
  tap something and only then discover it wants an account.
- **One tap to add**, and the tap does the next thing rather than opening a
  settings form: connect the account, or ask for the one key, in place.
- **A search field** for the person who already knows the name, because a shelf
  without a search is a shelf you scroll past.

## The honest empty state

The managed broker is gone by design (commit 0d66b93): there is no built-in
connected-apps service, so a connection needs either the owner's own Composio key
or a self-hosted MCP server. The panel must say so before the person taps
anything, and the empty state must say what to do rather than showing a dead list:

> Nothing is connected yet. Add a free Composio key to connect apps in one tap, or
> add your own MCP server if you already run one.

Two buttons under that line, one for each route. Never a list of cards that all
fail on tap.

## What a card needs to know

Each suggestion is a record: an id, a plain-words title, one sentence, its group,
the route it uses (Composio app, self-hosted MCP, or built in), and what it needs
(a key, an account sign-in, or nothing). The list is data, not code, so it can grow
without a release.

## Not in the first pass

Ratings, popularity, "recommended for you", and anything that ranks one app above
another for a reason the person cannot see.
