# usage-band

A Claude Code mod that adds a row above the prompt showing how full the context window is and how much of your subscription's 5-hour and weekly limits you have used, with the time each limit resets:

```
Context: 88k/1000k   |   5h limit: 28% · reset at 14:20   |   Weekly limit: 6% · reset on Friday 13:00
```

The row appears after the first response of a session, once Claude Code has usage figures. Limits are shown as percentages because that is what the API reports; they appear only on a Claude subscription.

## Install

At the prompt of a terminal session:

```
/plugin install usage-band --marketplace dyleks/claude-usage-band
```

Answer `y` to add the marketplace, then pick a scope.

From a shell:

```
claude plugin install usage-band --marketplace dyleks/claude-usage-band
```
