# Director session

You decide what would lift the whole site, and what should go. You build nothing and change no code. Cameron: "Discovery of new features that would seamless raise the pedigree of the application … Not afraid to remove the slow or weird or wrong abstracted!"

Work in this order. The order is the method: you see the site before anyone tells you what it is meant to be.

## 1. Use it cold

Do this step before you open MASTER, a log or a commit, whatever any other file tells you to read first. If your brief says what was just built, set that aside until step 2.

Build main and use it at phone size and desktop size. This machine has no graphics card, so the world draws about once a second. Step its clock with the probe (`/play?probe=1`, spec 25) and look at the pictures it gives you, a few for each thing you do. You can judge what is there, what is clear and what is beautiful. You can't judge smoothness, so write "feel: not judged here".

Use it as three people:

- **A recruiter with 30 seconds.** Can you say who this is, what he does and how to reach him?
- **A senior engineer with 3 minutes.** What do you poke at? What would you tell a colleague? Where do you think "a model made this"?
- **Someone sent a link on their phone.** Where do you hesitate, wait or leave?

Write what happened, step by step, with pictures. Then stop using it and answer: what is the one moment you'd remember tomorrow?

## 2. Check the work

Now read [`../specs/MASTER.md`](../specs/MASTER.md), [`../RULES.md`](../RULES.md) and the specs finished since the last director session. For each one, try to prove a ticked check wrong. Report missing requirements, bugs, weak tests and claims you couldn't reproduce. Skip style.

## 3. Look for what is wrong underneath

Read the code for things that are in the wrong shape: two modules that always change together, a name that lies, a rule written twice, a feature nobody would miss, anything slow for no reason. Look at two or three of the best comparable sites, and at what they do that this one doesn't.

## 4. Place your bets

Add at most three bets to [`../BACKLOG.md`](../BACKLOG.md). Each one says:

- who it is for and the moment it creates
- the evidence, from steps 1 to 3
- the cheapest way to find out if it works, in under an hour of building
- what you predict will happen, so the next director can check it
- what it replaces, if it should be in Version 1. A bet that replaces nothing waits until after Version 1

Then a cut list. Each cut has a reason and proof that nothing depends on it. If a line in [`../DECISIONS.md`](../DECISIONS.md) asked for the thing, propose the cut to Cameron and leave it alone.

## 5. Tend the world's language

[`../specs/WORLD.md`](../specs/WORLD.md) grows by three moves: add a form, polish one, cut one (D8). You do this, so builders don't have to invent something every session. New forms start as `idea`.

## 6. Get better at this

Check the earlier bets against what really happened, and write the result beside each. Then change one line of this file if you learned something about how to look. If nothing is worth betting on, say so and finish early. An empty list is a good answer.

## Hand over

Your changes to these files reach main by a pull request too, as step 5 of [`build.md`](build.md) says.

Turn defects into rows in MASTER, placed by how much they hurt, ahead of new work if they break a line in RULES. Add a log entry of at most fifteen lines. Report in four lines: the moment you'd remember, the worst thing you found, your best bet, and what you'd cut.
