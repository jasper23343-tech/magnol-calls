# Magnol Calls

A cold-calling workspace for the Magnol lead list. No build step and no server code: open `index.html` or serve the folder.

```
python -m http.server 5173
```

## Call tab
- One lead per card: business, phone, rating and reviews, service, area, owner name (type it in on the call), whether you've called before, the pitch, any "check first" warning, and an opener filled in with their details.
- **Call** dials through `tel:` and starts the timer. **Hang up** stops it, then pick a result: Booked meeting, Call back, Declined, No answer, Voicemail, Wrong number.
- **Next lead** saves the call and the next card (always peeking below) rises into place. Use the ↑ ↓ buttons on the right, click the peeking card, or drag the card up (next) or down (back) with the mouse.
- Keys: `Space` call, `Esc` hang up, `1`–`6` result, `↓`/`Enter` next, `↑` back.
- **Focus mode** (the Focus button or `F`) goes fullscreen with three columns: the lead with a rating breakdown (why it's rated what it is, rank by reviews, a map, a box for one detail from their reviews), the full 7-step call script from the playbook with their details filled in (`←` `→` to move through it), pushback answers, voicemail and rules, and a call panel with a big timer, HANG UP, the "confirm on the call" checklist, notes and call history.
- **Hang up** opens a debrief: what happened, follow-up time for meetings and call-backs, interest 1–5, how far you got in the script, pushback you heard, OK to text, demo sent, do not contact, and notes. `Enter` saves it and moves to the next lead.
- Dialed from your phone instead? Use **Log a result** under the Call button.
- Leads with a final result (booked, declined, wrong number) drop out of the queue while "Hide finished leads" is on.

## Dashboard
Dials, pickup rate, meetings booked, close rate, average talk time, leads left; an outcome donut; pickup rate by hour; results by service and by area; a searchable call log. "Preview with sample data" fills it with fake calls you can remove in one click.

## Data
Everything is saved in the browser's localStorage, so it stays on this computer and in this browser. Use the ⋯ menu to export CSVs or download a backup, and restore that backup on another machine.

`leads.js` was generated from `Magnol-Leads.xlsx`. To update leads, regenerate that file.
