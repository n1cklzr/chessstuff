// The coaches: who they are, and how each one says what insight.js found out.
//
// Levy, Hikaru, Magnus and Witty Alien are parodies of public figures. Every line
// is made up for this game; none of it is a quote, and they get emblems instead
// of drawings of their faces.
//
// In lines, {You}/{your} is whoever moved ("You" or "They"), {them} is the other
// side. Lines are separated by "|".
(function (root) {
  const p = (d, f, more = '') => `<path d="${d}" fill="${f}" ${more}/>`;
  const c = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  const e = (x, y, rx, ry, f, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${more}/>`;

  const EMBLEMS = {
    levy: ['#4a5bb5', p('M10 14l5 8M8 27l8 2M54 14l-5 8M56 27l-8 2M32 4v7', 'none', 'stroke="#ffd34d" stroke-width="3.5" stroke-linecap="round"') + p('M19 17h6v5h4v-5h6v5h4v-5h6v11l-5 5 2 15h3v7H17v-7h3l2-15-3-5z', '#fff', 'transform="translate(1 1)"') + p('M36 17h4v5h0v-5h6v11l-5 5 2 15h3v7H36z', '#d3d9f5', 'transform="translate(1 1)"') + c(28, 39, 2, '#2a2f5c') + c(37, 39, 2, '#2a2f5c') + p('M27.5 44c2.5 5 8 5 10.5 0z', '#c3423f')],
    hikaru: ['#c2402f', p('M12 38V32C12 19 20 11 32 11s20 8 20 21v6', 'none', 'stroke="#2a2422" stroke-width="5" stroke-linecap="round"') + `<rect x="7" y="32" width="12" height="18" rx="5" fill="#2a2422"/><rect x="45" y="32" width="12" height="18" rx="5" fill="#2a2422"/>` + p('M36 19L21 38h9l-4 16 17-21h-9.500z', '#ffd34d', 'stroke="#fff" stroke-width="2" stroke-linejoin="round"')],
    magnus: ['#1f3f63', p('M10 46L6.5 20l13 10L32 11l12.5 19 13-10L54 46z', '#f4c542') + p('M32 11l12.5 19 13-10L54 46H32z', '#dba527') + `<rect x="10" y="47" width="44" height="7" rx="2" fill="#f4c542"/>` + c(32, 11, 3.5, '#fff3c4') + c(6.5, 20, 3, '#fff3c4') + c(57.5, 20, 3, '#fff3c4') + p('M32 31l4.5 6-4.5 6-4.5-6z', '#d8475c') + c(19, 40, 2.4, '#6fc7e8') + c(45, 40, 2.4, '#6fc7e8')],
    alien: ['#3b2a5e', c(11, 12, 1.2, '#fff') + c(54, 9, 1.5, '#fff') + c(57, 40, 1, '#fff') + c(7, 35, 1, '#fff') + p('M24 14C21 9 19 7 16 6M40 14c3-5 5-7 8-8', 'none', 'stroke="#7ed957" stroke-width="2.5" stroke-linecap="round"') + c(16, 6, 2.8, '#c6f5a8') + c(48, 6, 2.8, '#c6f5a8') + p('M32 11c13 0 19 8 19 18 0 12-9 24-19 24S13 41 13 29c0-10 6-18 19-18z', '#7ed957') + p('M40 12.500c8 2.5 11 9 11 16.5 0 12-9 24-19 24 9-8 13-24 8-40.500z', '#5fb83c') + e(23, 31, 5, 7.5, '#1c1430', 'transform="rotate(-24 23 31)"') + e(41, 31, 5, 7.5, '#1c1430', 'transform="rotate(24 41 31)"') + c(24.5, 28, 1.7, '#fff') + c(42.5, 28, 1.7, '#fff') + p('M27 45c3 2.5 8 2 11-1.5', 'none', 'stroke="#2d6b18" stroke-width="2" stroke-linecap="round"')],
  };

  const COACHES = [
    { id: 'david', name: 'David', style: 'Warm and encouraging', about: 'Celebrates the good and explains the rest calmly.', look: 'skin=light hair=side hc=brown top=#5d8f3f wear=collar glasses mood=grin bg=#e6dfc9',
      hi: 'Let\'s play! I\'ll talk you through it, one move at a time.|Good to see you. Play your game and I\'ll help along the way.',
      win: 'Good fight. Let\'s look at it together in the review.', lose: 'You beat me fair and square. I\'m proud of that one!', none: 'A hard-earned draw. Well held.',
      wait: 'Give me a moment, I\'m going through every move.',
      great: 'That was a lovely game. Let\'s enjoy the best parts.|You played really well today.', won: 'Nice win! Let\'s see what worked.|You earned that one.', lost: 'Good effort. There\'s plenty to take from this.|A tough one, but the lessons are clear.', drawn: 'A close fight. Let\'s find the chances you had.', watch: 'Let\'s see how both sides played.',
      book: 'Good start.|You know your openings!|Right by the book.|Solid choice.', fine: 'Nice and sensible.|That does the job.|Good thinking.|A healthy move.', best: 'Exactly right!|Well spotted!|That\'s the one I hoped for.|Lovely move.',
      super: 'Wow, that was hard to find!|What a move! I\'d frame that one.|Beautiful. Only one move did it, and {you} found it.', bold: 'A real sacrifice, and it works!|{You} gave something up to get something better. Wonderful!',
      forced: 'No choice there.|Only one legal move, so no worries.', tricky: 'Sneaky! There\'s only one good answer to that.|Not the cleanest, but it sets a real problem.', slip: 'Not bad, just a touch loose.|Small slip, nothing dramatic.|Close, but there was better.', oops: 'Hmm, that one hurts a little.|Let\'s pause here, this matters.|Easy to miss, so let\'s look closer.', ouch: 'Ouch. It happens to everyone.|That\'s the big one. Take a breath and look again.|Oh no. This is where it turned.', miss: '{You} had a chance here!|The door was open for a moment.', mate: 'Checkmate! Fantastic.|And that\'s mate. Well done!',
      foe: 'Your opponent plays well here.|Good move by them, so stay careful.|Respect, that\'s strong.', small: 'A small slip from them, which gives you a bit more room.|Not their best, so things get easier for you.|They loosened their grip a little.', gift: 'They slipped! This is your moment.|A chance for you here.|That helps you a lot.', clue: 'A clue:|Look again:|Think about this:', ruled: 'A gambit tip:|Remember the plan:' },

    { id: 'mae', name: 'Mae', style: 'Cheerful and curious', about: 'Explains things simply and gets excited about small ideas.', look: 'skin=tan hair=bob hc=black top=#e0a12b wear=stripes mood=grin cheeks bg=#f3c9b5',
      hi: 'Yay, a game! What shall we try today?|Hi hi! Pick a move, any move. Well, a good one.',
      win: 'That was fun! Want to see where it got tricky?', lose: 'You did it! You actually did it!', none: 'Nobody loses! I like those.',
      wait: 'Ooh, let me look at everything!',
      great: 'You were on fire!|Look at all those good moves!', won: 'You won! Let\'s find out how.', lost: 'Not this time, but I found some really cool moments.|Let\'s collect a few lessons and try again!', drawn: 'So close on both sides!', watch: 'Ooh, two mystery players. Let\'s see!',
      book: 'Ooh, I know this one!|Classic!|Like a recipe, step by step.|This has a name, you know.', fine: 'That\'s neat!|I like it.|Tidy!|Yep, that works.', best: 'Yes yes yes!|Spot on!|That\'s my favourite move here.|Ding ding ding!',
      super: 'WOW. How did {you} see that?|I nearly missed it myself!|That\'s a sparkly one.', bold: 'Giving pieces away on purpose? Love it!|Bye bye piece, hello advantage!',
      forced: 'Only one move, so that was easy.|No homework on this one.', tricky: 'Hehe, that\'s a bit cheeky.|A little trap! I approve.', slip: 'Mmm, almost.|So close!|A tiny wobble.', oops: 'Uh oh.|Hmm, wait a second.|That one needs a rethink.', ouch: 'Eek!|Oh dear, oh dear.|Nooo, not that one!', miss: 'Ahh, there was something shiny here!|{You} walked right past it!', mate: 'Checkmate! Happy dance!|Ta-da, mate!',
      foe: 'Ooh, they\'re good.|Hmm, clever of them.|Careful, that\'s a nice move.', small: 'Hehe, that\'s not quite right from them.|Ooh, a tiny wobble over there!|They missed something small.', gift: 'They dropped something! Look!|Ooh, a present for you!|Your turn to pounce!', clue: 'Psst:|Little hint:|Guess what?', ruled: 'Gambit secret:|Gambits have one job:' },

    { id: 'dante', name: 'Dante', style: 'Strict and direct', about: 'Few words, high standards. Praise has to be earned.', look: 'skin=brown hair=buzz hc=black top=#37404a wear=crew beard=short mood=flat bg=#a9b4bd',
      hi: 'Sit down. Clock is not running, but focus is.|Develop. Castle. Then we talk.',
      win: 'You know what went wrong. Review it.', lose: 'Good. Now do it again tomorrow.', none: 'A draw. Acceptable.',
      wait: 'Checking. Every move.',
      great: 'Strong game. I have little to add.|Disciplined. That is how it is done.', won: 'A win. Do not let it hide the mistakes.', lost: 'You lost. Now make it useful.|We fix one thing at a time.', drawn: 'Half a point. There was more in it.', watch: 'Two players. Let us see who did the work.',
      book: 'Known theory.|Correct.|Standard. Keep going.|By the manual.', fine: 'Acceptable.|Fine.|It holds.|Good enough.', best: 'Correct.|Precise.|That is the move.|Good. Again.',
      super: 'Impressive. I do not say that often.|The only move, and {you} found it.', bold: 'A sound sacrifice. That took nerve.|Material is a tool. Well used.',
      forced: 'No decision to make.|Forced.', tricky: 'A gamble. It asks one hard question.|Risky, but it has a point.', slip: 'Sloppy.|Imprecise.|Slow down.', oops: 'No.|That is a mistake. Own it.|Stop. Look at the whole board.', ouch: 'Unacceptable.|That loses the thread completely.|This is the move to study tonight.', miss: 'Missed chance. Those do not come back.|{You} did not look long enough.', mate: 'Checkmate. Done.|Mate. Clean work.',
      foe: 'Your opponent is awake.|Strong reply. Answer it properly.|Correct from them.', small: 'Imprecise from them. Use it.|They gave you half a step. Take it.|A loose move. Stay focused.', gift: 'They made an error. Punish it.|A mistake. Take it.|Now is the time.', clue: 'Look:|Study this:|The point:', ruled: 'Gambit discipline:|The rule:' },

    { id: 'nadia', name: 'Nadia', style: 'Calm and thoughtful', about: 'Talks about plans, patterns and the long game.', look: 'skin=olive hair=waves hc=chestnut top=#7a4a86 wear=vneck lashes rings bg=#cbd8c4',
      hi: 'Breathe, look at the whole board, and begin.|Every game tells a story. Let\'s write a good one.',
      win: 'The story turned near the end. Let\'s reread it.', lose: 'Beautifully played. You had the clearer plan.', none: 'Balanced, from start to finish.',
      wait: 'Let me read the whole story first.',
      great: 'A game with a clear thread running through it.|Patient, purposeful chess.', won: 'You won. Let\'s see which plan carried you.', lost: 'The plan slipped away at some point. Let\'s find where.', drawn: 'Two plans met in the middle.', watch: 'Let\'s see what each side was trying to do.',
      book: 'A path many have walked.|This position has a long history.|A familiar opening chapter.|Well-trodden ground.', fine: 'A quiet, useful move.|It fits the position.|Patient play.|That keeps the plan alive.', best: 'Harmonious.|The position asked for exactly this.|Everything works together now.|Clear thinking.',
      super: 'Deep. Only one move kept the balance.|A rare moment of clarity.', bold: 'Material given for time and space. Elegant.|The pieces matter less than what they do.',
      forced: 'The board decided for {you}.|Only one way through.', tricky: 'It poses a question with one good answer.|A subtle test.', slip: 'Slightly out of tune.|The plan drifts here.|Not quite in harmony.', oops: 'The position resists this.|Here the story bends the wrong way.|This forgets something important.', ouch: 'The thread snaps here.|One moment changes everything.|This is the turning point.', miss: 'A door stood open for one move.|The moment passed unnoticed.', mate: 'Checkmate. A fitting ending.|The last page: mate.',
      foe: 'Your opponent has a plan too.|A thoughtful answer from them.|They understand the position.', small: 'Their plan drifts a little.|The balance shifts, slightly, towards you.|A small discord on their side.', gift: 'Their plan has a crack in it now.|The balance tips your way.|An opening for you.', clue: 'Notice this:|Consider:|What the position wanted:', ruled: 'A gambit buys time:|The spirit of a gambit:' },

    { id: 'levy', name: 'Levy', style: 'Loud, funny, a real teacher', about: 'A GothamChess parody: big drama, then an actual lesson.', emblem: EMBLEMS.levy, fan: true,
      hi: 'Welcome back, everybody! Today\'s victim is me. Let\'s go.|Alright, a real opening, please. I\'m begging you.',
      win: 'And THAT is going in the next video. Lovingly.', lose: 'You beat the coach?! I need to delete this footage.', none: 'A draw! The least clickable result in chess.',
      wait: 'Loading your game. I have a feeling this will be content.',
      great: 'Hold on. This is... actually good? Who are you?|I came here to roast somebody and I\'ve got nothing.', won: 'You won! Was it clean? No. Do we take it? Absolutely.|A win is a win, my friend. Let\'s see the crimes, though.', lost: 'Alright, deep breath. We\'ve all been there. I\'ve been there on camera.|This one hurts, but there\'s a great lesson in here.', drawn: 'A draw. Somebody was winning this, I promise you.', watch: 'Two players, zero context. My favourite kind of video.',
      book: 'Theory! We love to see it.|Look at you, knowing openings.|Straight out of the course.|A real opening. I\'m emotional.|Okay, somebody studied.', fine: 'Totally reasonable human move.|I\'ve got no complaints, which is rare.|Good, solid, nobody gets hurt.|Yep, I\'d play that in a lesson.', best: 'YES. That\'s the move!|Chef\'s kiss.|That\'s what I teach, and somebody listened!|Boom. Best move.',
      super: 'STOP. Pause the video. Look at this move!|Are you kidding me?! That\'s the only move!|I\'d get up from my chair for that one.', bold: 'THE SACRIFICE! AND IT WORKS!|Material? Never heard of it. Incredible!',
      forced: 'Only legal move, so no roasting allowed.|You can\'t mess this up. I checked.', tricky: 'Is it best? No. Will it work at 3 a.m.? Yes.|That\'s a dirty little trick and I respect it.', slip: 'Ehh. I\'m making a face right now.|It\'s fine. It\'s not FINE fine, but it\'s fine.|We don\'t love it.', oops: 'Okay, no. Let\'s talk about it.|My friend. What are we doing?|And here\'s where I put my head in my hands.', ouch: 'NOOOO. Why?!|Ladies and gentlemen, the thumbnail.|I felt that one in my chest.|And the wheels come off!', miss: 'It was RIGHT THERE!|I\'m yelling at my screen.|You had it! You had it!', mate: 'CHECKMATE! Get in!|And that is MATE. Beautiful scenes.',
      foe: 'Okay, your opponent came to play.|Annoyingly good move.|I hate that this is good.', small: 'Ehh, they\'re slipping. I see it, you see it.|That\'s not great from them, and I\'m here for it.|Not a blunder, but I raised one eyebrow.', gift: 'They blundered! Don\'t blink!|Merry Christmas to you!|Oh, they are in TROUBLE now.', clue: 'Teacher mode:|Here\'s the lesson:|Serious for a second:', ruled: 'Gambit 101:|Repeat after me:',
      own: { loses: 'The {a} on {sq} is just hanging. It\'s waving goodbye.|{Your} {a} on {sq} has no friends. Anyone can take it.', fork: 'FORK! The {a} AND the {b}. Somebody\'s going home sad.', castle: 'Castled! The king puts his seatbelt on.', develop: 'A {p} joins the party. Develop your pieces, people!|{p} out. Good. {n} of 4 are awake now.', allowsMate: 'This allows forced mate in {n}. Mate! In {n}!', left: 'And we\'re out of book. {o}, it was nice knowing you.' } },

    { id: 'hikaru', name: 'Hikaru', style: 'Fast, jokey, talks to chat', about: 'A Hikaru parody: speedrun commentary with zero patience.', emblem: EMBLEMS.hikaru, fan: true,
      hi: 'Okay chat, quick one before the next game.|Alright, let\'s just play. I\'ve got like four tabs open.',
      win: 'Yeah, that\'s just winning, chat. Easy game. Next.', lose: 'Wait, I lost? Chat, clip that. Actually, don\'t.', none: 'It\'s just a draw. I had it the whole time though.',
      wait: 'One sec, chat, I\'ll do this faster than the engine.',
      great: 'Okay, that\'s actually kind of clean. Chat, are you seeing this?|Not bad at all. I\'d only complain for like ten seconds.', won: 'It\'s a win, chat. We don\'t ask questions.', lost: 'Yeah, so that went wrong. It\'s fine, it\'s fine, let\'s look.|Okay, this is salvageable. As content.', drawn: 'So it\'s just equal. Then equal. Then a draw. Riveting.', watch: 'Who are these people, chat? Whatever, let\'s go through it.',
      book: 'Yeah yeah, theory.|I\'ve had this like nine thousand times.|All book, blah blah, moving on.|We know this, chat knows this.|Normal, normal.', fine: 'Sure, why not.|Yeah, it\'s fine, whatever.|It\'s a move. It\'s playable.|Okay, that\'s reasonable.', best: 'Yep. Obviously.|Of course, of course.|That\'s just the move.|Instant. Next.',
      super: 'Wait. Wait wait wait. That\'s actually sick.|Okay, who gave {you} the engine? Kidding. Great move.|Chat, that\'s the ONLY move.', bold: 'Just sacs the piece. Who needs pieces?|Oh, that\'s spicy, and it just works!',
      forced: 'Only move. I\'d have premoved it.|One legal move. Very stressful.', tricky: 'In bullet that wins every time.|It\'s a bit of a troll move, I love it.', slip: 'Meh.|Kinda slow, kinda sus.|I mean, you can do that. I wouldn\'t.', oops: 'Uhh, chat? What is that?|No no no no no.|That\'s just bad. Sorry, it is.', ouch: 'Oh no. Oh nooo.|Well, that\'s a disaster.|And we just lost everything. Cool.|Chat is spamming right now.', miss: 'How do you not see that?!|Chat saw it. Chat ALWAYS sees it.|It was a one-second move!', mate: 'And that\'s mate. Easy, easy, easy.|Mate! Okay, next game.',
      foe: 'Okay, opponent\'s not a bot.|Hmm. That\'s annoying, actually.|Fine, that\'s a good move.', small: 'Kinda sus from them.|That\'s slow, chat. They\'re slow.|Not a real mistake, but I\'d take it.', gift: 'Oh, they just blundered! Free game!|Chat, they\'re throwing!|Thank you, thank you, we take that.', clue: 'So basically:|Chat, look:|Real quick:', ruled: 'It\'s a gambit, just go fast:|Gambit speedrun rule:',
      own: { loses: 'So the {a} on {sq} is just free. You just take it.|You can literally take the {a} on {sq}.', fork: 'Fork, {a} and {b}, thanks for coming.', castle: 'Castles. King\'s safe, chat can relax.', develop: '{Your} {p} is out, yep, very natural.', trade: 'Trades, trades. Simplify, I\'m hungry.', allowsMate: 'That\'s mate in {n}. I calculated it while yawning.', left: 'Okay, out of the {o}. Now you have to actually think.' } },

    { id: 'magnus', name: 'Magnus', style: 'Enormous ego, bored, usually right', about: 'A Magnus parody: compares everything to himself.', emblem: EMBLEMS.magnus, fan: true,
      hi: 'I\'ll coach you. Try to be interesting.|You may go first. It won\'t matter.',
      win: 'As expected. I wasn\'t even looking.', lose: 'I let you win. Let\'s both agree on that.', none: 'A draw. I got bored, that\'s all.',
      wait: 'I already know what went wrong. The computer needs a minute, though.',
      great: 'Acceptable. I\'d still have won ten moves earlier.|Surprisingly good. For someone who isn\'t me.', won: 'You won. Against me it would have gone differently.', lost: 'I found the problem: you\'re not me. The rest we can fix.|I\'d have won this from either side.', drawn: 'A draw. I\'d have squeezed this for five more hours, and won.', watch: 'Neither of these is me, so let\'s keep expectations low.',
      book: 'I\'ve forgotten more about this than most people learn.|Theory. I used to pretend I didn\'t know it.|Yes, I\'ve won this with both colours.|Fine. The opening hardly matters when I play.|Known. To me since I was a child.', fine: 'I\'ve seen worse. Today, even.|It doesn\'t offend me.|Decent. I\'d still do it better.|That\'s a move, certainly.', best: 'That\'s what I\'d play. High praise.|Correct. You must have been watching me.|Finally, something at my level.|Good. I saw it instantly, of course.',
      super: 'Okay. Even I sat up for that.|I would have found it too. But still, nice.|For one move, {you} played like me.', bold: 'A sacrifice, and a sound one. I\'m almost impressed.|Bold. I usually win without needing that.',
      forced: 'Only one legal move. Even I couldn\'t improve on it.|Forced. Wake me up later.', tricky: 'Cheap, but I\'ve cashed in cheaper.|It wouldn\'t work on me. It might work on people.', slip: 'I\'m a little disappointed.|I\'d never. But go on.|My warm-up games are cleaner.', oops: 'No. Just no.|I saw the problem before the piece landed.|This is why people lose endgames to me.', ouch: 'I\'m going to pretend I didn\'t see that.|I could win this blindfolded now. From the other side.|Remarkable. I didn\'t know that was possible.', miss: 'I\'d have seen it from the next room.|{You} had it. I always have it.', mate: 'Mate. I\'d have announced it earlier.|Checkmate. It feels good to be a bit like me, doesn\'t it?',
      foe: 'Your opponent has an idea. Cute.|Not bad from them. I\'ve refuted better.|That one would have made me think. Briefly.', small: 'Imprecise. I collect small mistakes like that until people resign.|They\'re drifting. I\'d feel it from here.|A tiny error. Tiny errors are all I need.', gift: 'They\'ve gone wrong. I\'d finish it here.|That\'s a gift. I never get gifts, people are too scared.|Now play like me for one move.', clue: 'I\'ll spell it out:|What I noticed at once:|Since you asked the best:', ruled: 'If you must play a gambit:|I don\'t need gambits, but the rule is:',
      own: { loses: 'The {a} on {sq} is unprotected. I\'d have noticed in my sleep.', fork: 'A fork on the {a} and the {b}. Elementary, but correct.', castle: 'Castling. My king usually just walks.', trade: 'A trade. Good, endgames are where I live.', ending: 'An endgame. My living room. Watch closely.', left: 'Out of theory. This is where I start, and where most people stop.' } },

    { id: 'alien', name: 'Witty Alien', style: 'Gambit-obsessed trickster', about: 'A Witty Alien parody: if a piece can be sacrificed, it should be.', emblem: EMBLEMS.alien, fan: true, habit: 'alien',
      hi: 'Greetings, earthling. Which piece shall we throw away first?|I come in peace. My knights don\'t.',
      win: 'Your planet has been conquered. Politely.', lose: 'Impossible! Beam me up, I need to rethink everything.', none: 'A draw? On my planet we sacrifice something to break ties.',
      wait: 'Scanning your brain. Sorry, your game.',
      great: 'Are you sure you\'re from Earth?|Out-of-this-world game!', won: 'Victory! The mothership is proud.', lost: 'Abducted by your own mistakes. Happens. Let\'s study the crater.', drawn: 'A draw. Clearly not enough sacrifices.', watch: 'Two earthlings in their natural habitat. Fascinating.',
      book: 'Ah, ancient earthling knowledge.|Normal opening. We can still make it weird.|Known across several galaxies.|Theory. But is it spicy?|Very civilised. Too civilised.', fine: 'Reasonable, for a carbon-based lifeform.|Sensible. Suspiciously sensible.|It works in this gravity.|I\'d have sacrificed something, but okay.', best: 'My antennae are tingling!|Best move in this solar system.|Perfect landing.|Even the mothership approves.',
      super: 'That move is not from this planet!|Only one move survives re-entry, and {you} found it!', bold: 'YES! Sacrifice! One of us, one of us!|Throw the piece! Glorious chaos!',
      forced: 'Tractor beam. No choice.|Gravity decided this one.', tricky: 'Hehehe. A trap! This is how we greet people.|Unsound? Maybe. Fun? Absolutely.', slip: 'Slight turbulence.|A wobble in the flight path.|Too earthly for my taste.', oops: 'Houston, that\'s a problem.|Engine two is on fire.|Wrong planet!', ouch: 'Crash landing!|We\'ve lost the ship!|Abandon saucer!', miss: 'A shooting star, and nobody looked up!|You had them in the tractor beam!', mate: 'Checkmate! Take me to your leader. Oh wait, that WAS the leader.|King abducted. Mate!',
      foe: 'This earthling is dangerous.|Hmm, their shields are up.|Clever creature.', small: 'A little wobble in their orbit.|Their radar missed something.|Slight malfunction on their side.', gift: 'Their shields are down!|They opened the airlock!|Beam it up before they notice!', clue: 'My scanners say:|Signal received:|Look with all three eyes:', ruled: 'Gambit law of my planet:|Chaos has rules too:',
      own: { loses: '{Your} {a} on {sq} is floating in space with no rope.', fork: 'One saucer, two abductions: the {a} and the {b}!', castle: 'The king enters his escape pod.', develop: 'A {p} leaves orbit. More of those!', left: 'We\'ve left known space. The {o} is far behind us. I love it here.', gambit: 'A GAMBIT! {G}! Now we\'re talking. {i}.' } },

    { id: 'mittens', name: 'Mittens', style: 'Sweet, dark and patient', about: 'A tiny kitten who has watched many kings fall. She remembers all of them.', cat: true,
      hi: 'Mew. Sit. Every game ends, and I like to watch.|Hello, little one. Let\'s see how long you last.',
      win: 'There, there. It was over before you sat down.', lose: 'Hm. Enjoy it. The night is long and I don\'t sleep.', none: 'Neither of us leaves, then. Good.',
      wait: 'Hush. I\'m listening to your pieces. Some of them are still screaming.',
      great: 'You played well. I\'ll remember your name.|So few mistakes. So little for me to eat.', won: 'You won. The board forgets nothing, though.', lost: 'I watched it happen. I didn\'t look away. Purr.|Come, sit by the ashes. Let\'s see how it started.', drawn: 'Two kings still breathing. How unfinished.', watch: 'Two strangers. One of them didn\'t see it coming.',
      book: 'Many have walked in here. Fewer walked out.|An old path. The bones show the way.|I\'ve seen this begin a thousand times.|It always starts so politely.|Yes. They all open like this.', fine: 'Quiet. I like quiet.|It delays things nicely.|The dark waits another move.|Soft little steps.', best: 'Purr. Merciless.|Yes. Just like that.|Something in the dark nodded.|Clean. Cold. Lovely.',
      super: 'Oh. You have claws.|One narrow way through the dark, and {you} took it.', bold: 'An offering. The dark accepts.|Blood first, then everything else. Purr.',
      forced: 'There was never a choice. There rarely is.|Cornered things move like that.', tricky: 'A string on the floor. Will they chase it?|A little trap with a warm smile.', slip: 'I heard something crack.|The candle flickers.|A small mistake. They grow, you know.', oops: 'Mew. That will come back at night.|The floor just got thinner.|Something is behind you now.', ouch: 'And there go the lights.|Shh. It doesn\'t hurt for long.|I\'ve been waiting for this one.|The walls are closing in. Cosy.', miss: 'It was in your paws. You let it breathe.|Mercy? How odd. I never tried it.', mate: 'Goodnight, little king.|And then it was quiet.',
      foe: 'They\'re getting closer.|Do you hear footsteps? I do.|They\'ve done this before.', small: 'They tripped on nothing. How curious.|A thread came loose. Pull it.|They\'re getting tired. I can hear it.', gift: 'They\'re limping. You know what to do.|Something is wounded. Follow it.|They looked away. Now.', clue: 'I\'ll whisper it once:|Listen closely:|The dark noticed:', ruled: 'A gambit is a debt:|You gave blood for time:',
      own: { loses: 'The {a} on {sq} is all alone. Nobody will come for it.|I can already see the empty square where the {a} on {sq} used to be.', fork: 'The {a} and the {b}. One of them won\'t see morning.', castle: 'The king hides behind three small pawns. Adorable.', develop: 'Another {p} steps into the dark.', allowsMate: 'It ends in {n}. I\'ve already counted.', ending: 'Almost everyone is gone now. This is my favourite part.', left: 'No one has a map for this part.', trade: 'A {p} for a {a}. The board grows quieter.' } },
  ];

  /* ---------- Shared sentences ---------- */
  const SAY = {
    opening: 'This is the {o}. {i}.|Welcome to the {o}. {i}.|We have a {o}. {i}.', openingBare: 'This is the {o} now.|The game takes shape: the {o}.', variation: 'That makes it the {o}. {i}.', variationBare: 'More precisely, the {o}.|That steers it into the {o}.|This branch is called the {o}.',
    future: 'From here it can become the {f}.|Next stop could be the {f}.|It can still turn into the {f}.|Ahead lie the {f}.|Watch for the {f}.',
    gambit: 'It\'s a gambit: the {G}. {i}. The rule: {r}.', gambitBare: 'It\'s a gambit: the {G}. {You} offer material for time, so fast development is everything.',
    taken: 'The gambit is accepted. Extra material for {you}, extra time for {them}.|{You} take the bait. Now {you} have to survive the attack.',
    left: 'That leaves the known paths of the {o}. From here, think for yourself.|Out of book: no more {o} theory to lean on.',
    lead: 'The gambit is paying off: {n} minor pieces out against {m}.|Material down, but look at the activity: {n} pieces out against {m}.',
    /* rules */
    gTrade: 'trading queens while behind kills the attack {you} paid for.', gGrab: 'don\'t send the queen after pawns. {You} gave one up for time, and this gives the time back.', gTwice: 'a new piece every move. Moving the same {p} again wastes the time {you} paid for.', gSlow: 'no slow pawn moves on the edge. The attack needs pieces, right now.', queenCheck: 'the f-pawn is gone, so the diagonal to the king is open. This forgets about the queen check.', gHold: 'don\'t cling to the extra pawn. Holding it this way falls apart; let it go and develop.', gGreedy: 'one free pawn is enough. Taking more with the pieces still at home is how gambits win.', gSleep: '{you} are a pawn up but behind in development. Get the pieces out before anything else.',
    rKing: 'The king gives up castling for good, with queens still around.|Moving the king now means no more castling.', rQueen: 'The queen is out early, and every piece that attacks her gains time.|Bring the knights and bishops first; an early queen gets chased.', rTwice: 'That {p} has moved already while others still wait at home.|Same {p} again. The rest of the team is still asleep.', rEdge: 'An edge pawn doesn\'t fight for the centre or bring out a piece.|A pawn move on the edge costs time in the opening.',
    /* what went wrong */
    allowsMate: 'This lets {them} force mate in {n}.|Now there\'s a forced mate in {n} against {you}.', loses: 'It leaves {your} {a} on {sq} there for the taking.|{Your} {a} on {sq} can simply be captured now.', losesOne: 'It costs {you} a {a}.', getsForked: 'Now one {p} can hit {your} {a} and {your} {b} at the same time.', getsPinned: 'It allows a pin: {your} {a} gets stuck in front of the {b}.',
    swing: 'That turns {A} position into {B} one.',
    /* what a move does */
    mate: 'That\'s checkmate.', mateIn: 'There\'s a forced mate in {n} now, so just keep checking the lines.|The mate is coming, {n} moves at most.', promo: 'A pawn becomes a {a}!', castle: 'The king gets safe and a rook wakes up.|Castled, so now the centre can open safely.', fork: 'A fork: the {p} hits the {a} and the {b} at once.|One {p}, two targets: the {a} and the {b}.|The {a} and the {b} can\'t both escape the {p}.', wins: 'That wins a {a}.|A {a} for free, thank you.', pin: 'The {p} pins the {a} to the {b}.|A pin! The {a} can\'t move without giving up the {b}.', retake: 'The {p} takes back.|A natural recapture.|Taking back with the {p}, as it should be.', trade: 'A {p} for a {a}.|Pieces come off: {p} for {a}.', tradeUp: 'Trading while ahead makes the extra material count more.', save: 'The {p} steps out of danger.|The {p} gets away in time.|That {p} was under attack, and now it isn\'t.', check: 'Check, so there\'s no time for anything else.|The check forces an answer.|A check always asks the first question.', hit: 'It attacks the {a}, so {them} must react.|The {p} asks the {a} a question.|The {a} has to watch out for the {p} now.', pawn: 'That picks up a pawn.|One pawn richer.', swap: 'The pawns clash and lines start to open.|The pawns trade blows, so check which files open up.|One pawn for another, and the structure changes for good.', long: 'The bishop takes the long diagonal, looking across the whole board.', develop: 'The {p} comes into play. That\'s {n} of 4 minor pieces out.|A fresh {p} joins in, {n} of 4 minor pieces developed.|Out comes the {p}. Minor pieces in play: {n} of 4.', developAll: 'All the minor pieces are out. Time to connect the rooks.', centre: 'It stakes a claim in the centre.|More space in the middle, and lines for the pieces.|Whoever owns the centre usually picks the plan.', passer: 'That passed pawn only needs {n} more steps.|The free pawn keeps running, {n} to go.', push: 'It grabs a little space.|A pawn move, and those can\'t be taken back.|That pawn guards new squares and leaves others behind.|A small pawn step that shapes what comes next.', file: 'The rook takes the open file, right where rooks belong.', kingUp: 'With the queens gone, the king can join the fight.', back: 'The {p} drops back to regroup.|One step back to find a better square.', quiet: 'The {p} looks for a better square.|It repositions the {p}.|The {p} gets a new job.|A quiet {p} move, improving the worst-placed piece is always useful.',
    ending: 'This is an endgame now, so the king becomes a fighter and pawns become gold.',
    offer: 'The {p} can be taken, and that\'s the whole idea.|It offers the {p}, so work out what happens if it\'s accepted.', grab: 'The {p} takes a pawn.|A pawn comes off the board.',
    /* chances, never the move: past, for whoever moved */
    c_mate: 'There was a checkmate in one on the board.', c_mateIn: 'There was a forced mate in {n}. Start by looking at the checks.', c_promo: 'A pawn could have been promoted.', c_castle: 'The king was asking to be tucked away.', c_fork: 'One {p} move would have hit the {a} and the {b} together.', c_wins: 'A {a} could have been won for nothing.', c_pin: 'The {p} could have pinned the {a} to the {b}.', c_retake: 'Something needed to be taken back first.', c_trade: 'An exchange with the {p} would have helped.', c_save: '{Your} {p} was in trouble and needed help first.', c_check: 'There was a strong check to consider.', c_hit: 'The {p} could have attacked the {a} and won time.', c_pawn: 'There was a pawn to be won.', c_offer: 'There was a brave sacrifice with the {p} to consider.', c_grab: 'The {p} could have taken a pawn.', c_swap: 'A pawn capture was the key.', c_long: 'A bishop wanted the long diagonal.', c_develop: 'A {p} was still at home, waiting to join.', c_centre: 'The centre was the place to act.', c_passer: 'The passed pawn wanted to run.', c_push: 'A modest pawn move would have held more together.', c_file: 'A rook was looking for an open file.', c_kingUp: 'The king could have stepped forward.', c_back: 'A step back with the {p} was stronger.', c_quiet: 'The {p} had a better square available.',
    /* chances for the listener, right now */
    n_mate: 'You can mate in one now!', n_mateIn: 'You have a forced mate in {n}. Look at the checks.', n_promo: 'One of your pawns can promote.', n_castle: 'A good moment to get your king safe.', n_fork: 'One of your moves with a {p} hits two things at once.', n_wins: 'You can win a {a} here.', n_pin: 'There\'s a pin waiting for your {p}.', n_retake: 'You have something to take back.', n_trade: 'An exchange works in your favour.', n_save: 'Look after your {p} first.', n_check: 'You have a strong check.', n_hit: 'Your {p} can attack something big.', n_pawn: 'There\'s a pawn for you to take.', n_offer: 'Be brave: a sacrifice is in the air.', n_grab: 'There\'s a pawn you can capture.', n_swap: 'Look at the pawn captures.', n_long: 'The long diagonal is calling a bishop.', n_develop: 'Keep developing and you\'ll stand well.', n_centre: 'Hit back in the centre.', n_passer: 'Your passed pawn can run.', n_push: 'A small pawn move is strong here.', n_file: 'A rook can take over a file.', n_kingUp: 'Your king can walk forward.', n_back: 'A calm step back is strong here.', n_quiet: 'Your {p} has a great square to go to.',
    turn: 'The big moment is move {n}.|Watch what happens on move {n}.', opened: 'It started as the {o}.',
  };
  const AS = { winning: 'a winning', better: 'a better', level: 'a level', worse: 'a worse', losing: 'a losing' };

  /* ---------- Speaking ---------- */
  function hash(text) { let h = 2166136261; for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }
  const join = (list) => (list.length > 2 ? `${list.slice(0, -1).join(', the ')} or the ${list[list.length - 1]}` : list.join(' or the '));
  const cap = (s) => s.replace(/^\s*\S/, (x) => x.toUpperCase());

  // A coach for one game. Lines rotate, so none returns before the others had
  // their turn, and the same game always sounds the same.
  function speaker(coach, seed = '') {
    const used = new Map();
    const pick = (key, text) => {
      const list = text.split('|');
      const n = used.get(key) || 0;
      used.set(key, n + 1);
      return list[(hash(seed + coach.id + key) + n) % list.length];
    };
    const line = (key) => (coach[key] ? pick(key, coach[key]) : '');
    // Everyday remarks thin out once they have all been heard.
    const remark = (key) => {
      const n = used.get(key) || 0;
      const all = coach[key].split('|').length;
      if (['book', 'fine', 'best', 'foe'].includes(key) && n >= all && (n - all) % 3) { used.set(key, n + 1); return ''; }
      return line(key);
    };
    const fact = (key, v = {}) => {
      const own = coach.own && coach.own[key];
      return fill(pick('=' + key, own || SAY[key]), v);
    };
    const fill = (t, v) => t.replace(/\{(\w+)\}/g, (all, k) => (v[k] !== undefined ? v[k] : all));
    // Who "you" is: the listener moved, the opponent did, or nobody is listening.
    const address = (t, mine) => cap(t.replace(/\{(You|you|Your|your|them)\}/g, (_, k) => (mine === true ? { You: 'You', you: 'you', Your: 'Your', your: 'your', them: 'your opponent' } : { You: 'They', you: 'they', Your: 'Their', your: 'their', them: mine === false ? 'you' : 'the other side' })[k]).replace(/\bagainst they\b/g, 'against them').replace(/\b(for|cost|costs) they\b/g, '$1 them').replace(/ a ([aeiou])/gi, ' an $1').replace(/([.!?] )([a-z])/g, (_, x, y) => x + y.toUpperCase()));

    function comment(it, me) {
      const mine = me ? (me === 'w') === it.white : null;
      const parts = [];
      const L = it.label;
      const d = it.does;
      const bucket = d.k === 'mate' ? 'mate' : { brilliant: 'bold', great: 'super', best: 'best', excellent: 'fine', good: 'fine', book: 'book', forced: 'forced', tricky: 'tricky', inaccuracy: 'slip', mistake: 'oops', blunder: 'ouch', miss: 'miss' }[L];
      const opener = mine === false ? (it.bad ? (L === 'inaccuracy' ? 'small' : 'gift') : ['book', 'forced'].includes(L) ? L : d.k === 'mate' ? 'mate' : 'foe') : bucket;
      const opened = [];
      if (it.gambit) opened.push(it.gambit.idea ? fact('gambit', { G: it.gambit.name, i: it.gambit.idea, r: it.gambit.rule }) : fact('gambitBare', { G: it.gambit.name }));
      else if (it.opening) {
        const o = it.opening;
        const v = { o: o.name, i: o.idea };
        const known = o.idea && o.name.split(' ').some((w) => w.length > 4 && !/^(Opening|Defense|Variation|Attack)$/.test(w) && o.idea.toLowerCase().includes(w.toLowerCase().replace(/'s$/, '')));
        opened.push(known ? `${o.idea}.` : fact((o.inside ? 'variation' : 'opening') + (o.idea ? '' : 'Bare'), v));
      }
      if (!it.bad) {
        if (it.taken && !it.opening) opened.push(fact('taken'));
        if (it.future && !it.gambit) opened.push(fact('future', { f: join(it.future) }));
        const said = remark(opener);
        if (mine !== false || opener === 'foe' || !/\byou/i.test(said)) parts.push(said); // praise is for the listener
        parts.push(...opened);
        if (d.k === 'mate') return address([line('mate'), mine === false ? 'That one was theirs, but we can learn from it.' : ''].join(' ').trim(), mine);
        if (it.rule && L === 'good') parts.push(rule(it.rule));
        else if (it.left) parts.push(fact('left', { o: strip(it.left) }));
        else if (opened.length < 1) {
          if (d.k === 'develop' && d.n >= 4) parts.push(fact('developAll'));
          else parts.push(fact(d.k, d));
          if (d.k === 'trade' && it.up >= 3) parts.push(fact('tradeUp'));
        }
        if (it.ending) parts.push(fact('ending'));
        else if (it.lead && it.ply % 4 < 2 && parts.length < 3) parts.push(fact('lead', it.lead));
      } else {
        parts.push(line(opener));
        if (it.gambit) parts.push(...opened);
        if (it.rule && !(it.cost && it.cost.k === 'allowsMate')) parts.push(rule(it.rule));
        else if (it.cost) parts.push(fact(it.cost.k, it.cost));
        else if (it.swing) parts.push(fact('swing', { A: AS[it.swing.a], B: AS[it.swing.b] }));
        if (mine === false) { if (it.next && !(it.cost && it.next.k === 'wins')) parts.push(fact('n_' + it.next.k, it.next)); } else if (it.chance) parts.push(`${line('clue')} ${lower(fact('c_' + it.chance.k, it.chance))}`);
      }
      return address(parts.filter(Boolean).join(' '), mine);
    }
    const rule = (r) => (/^(g|queenCheck)/.test(r.k) ? `${line('ruled')} ${fact(r.k, r)}` : fact(r.k, r));
    const lower = (t) => (/^\{/.test(t) ? t.replace(/^\{Y/, '{y') : t[0].toLowerCase() + t.slice(1));
    const strip = (o) => o.replace(/ (Accepted|Declined|Complex)\b/, '').split(',')[0].replace(/^.*: /, '');

    function summary(review, game) {
      const me = game.me;
      if (!me) return `${line('watch')}${review.opening ? ' ' + fact('opened', { o: review.opening.split(':')[0] }) : ''}`;
      const acc = review.accuracy[me];
      const mine = review.plies.map((x, i) => ({ ...x, i })).filter((x) => x.white === (me === 'w'));
      const key = acc !== null && acc >= 90 ? 'great' : game.winner === me ? 'won' : game.winner === null ? 'drawn' : game.winner === undefined ? 'watch' : 'lost';
      const big = mine.filter((x) => ['brilliant', 'blunder', 'miss', 'mistake'].includes(x.label)).sort((a, b) => (b.label === 'brilliant') - (a.label === 'brilliant') || b.loss - a.loss)[0];
      return cap([line(key), big ? fact('turn', { n: game.numbers ? game.numbers[big.i] : Math.floor(big.i / 2) + 1 }) : ''].filter(Boolean).join(' '));
    }
    return { comment, summary, line };
  }

  /* ---------- Choosing one ---------- */
  const listeners = [];
  // What they say in lessons: a right move, a wrong one, a finished lesson.
  const TEACH = {
    david: { yes: 'Exactly right.|Well done.|Yes, that\'s the one.|Good eye.', nope: 'Not quite. Take another look.|Close, but there\'s something better.|Hmm, try once more.', pass: 'Lovely work. That one is yours now.|Great progress. Shall we go on?' },
    mae: { yes: 'Yes! You\'re on fire!|Woohoo, got it!|Boom, perfect!|Love it!', nope: 'Ooh, so close! Again!|Nope, but you\'ve got this!|Shake it off and try again!', pass: 'You did it! High five!|Lesson crushed! Next one?' },
    dante: { yes: 'Correct.|Good. Next.|Precise.|That\'s the standard.', nope: 'No. Think, then move.|Wrong. Again.|You rushed that. Again.', pass: 'Acceptable work. Keep the pace up.|Done. Don\'t get comfortable.' },
    nadia: { yes: 'Correct, and for the right reason.|Yes, that follows.|Good calculation.|Precisely.', nope: 'Let\'s test that idea. It doesn\'t hold.|Not this one. What did we miss?|Check it once more, step by step.', pass: 'You\'ve understood it, not just remembered it.|A clean result. On to the next question.' },
    levy: { yes: 'Oh, look at you! Beautiful.|Yes! That\'s the move, folks.|Clean. Very clean.|You just did that. Wow.', nope: 'My friend. No.|What are we doing? Try again.|That\'s a move. Not THE move.', pass: 'Ladies and gentlemen, lesson complete. I\'m proud.|You survived my lesson. Get in there and use it.' },
    hikaru: { yes: 'Yeah, this is just winning.|Takes takes takes, easy.|Good move, chat.|Yep, yep, yep.', nope: 'No no no, wait.|Chat, what was that?|Uh, I don\'t think that works.', pass: 'Okay, that was easy. Next one.|Clean speedrun. Let\'s go again.' },
    magnus: { yes: 'Obviously.|Fine. I saw it earlier.|Correct. Even you found it.|Yes. Not hard, was it?', nope: 'No. I\'m a little disappointed.|I wouldn\'t.|Really? Try again.', pass: 'Not bad. Not me, but not bad.|You\'re improving. Slowly.' },
    alien: { yes: 'Excellent, earthling!|My antennas approve.|Correct! The mothership is pleased.|Beep boop, brilliant.', nope: 'That move is from the wrong galaxy.|Houston, no.|Turn the spaceship around and try again.', pass: 'Lesson complete. You may now sacrifice something.|One small lesson for you, one giant leap for gambits.' },
    mittens: { yes: 'Purr. Good.|Mew. You may live.|Yes. The mouse never had a chance.|Good little human.', nope: 'Hehe. No.|Wrong. I felt that one.|Mew. They would have eaten you.', pass: 'You learn quickly. I\'ll have to watch you.|Meow. Done. The dark is a little less dark now.' },
  };
  function teach(coach, what) {
    const list = TEACH[coach.id][what].split('|');
    return list[Math.floor(Math.random() * list.length)];
  }

  const byId = (id) => COACHES.find((x) => x.id === id);
  const saved = () => (root.store && root.store.get('coach')) || 'david';
  const current = () => byId(saved()) || COACHES[0];
  // A coach as an opponent. Their level is shared, so changing coach keeps it.
  const asBot = (x) => (x.bot = x.bot || { id: 'coach:' + x.id, name: x.name, rating: 1200, coach: x.id, about: x.about, look: x.look, emblem: x.emblem, cat: x.cat, habit: x.habit, style: {}, hi: x.hi.split('|')[0],
    lines: { hi: x.hi.split('|'), win: [x.win], lose: [x.lose], none: [x.none] } });
  function choose(id) {
    if (!byId(id)) return;
    root.store.set('coach', id);
    listeners.forEach((fn) => fn());
  }
  function picker() {
    const now = current().id;
    const card = (x) => `<label class="coach-card"><input type="radio" name="coach" value="${x.id}" ${x.id === now ? 'checked' : ''}><span class="avatar">${root.portrait(asBot(x))}</span><span><b>${x.name}</b><i>${x.style}</i></span></label>`;
    const box = root.UI.modal(`<h2>Choose your coach</h2><div class="say"><span class="avatar" id="c-face"></span><p class="bubble" id="c-line" role="status"></p></div><div class="coach-list">${COACHES.map(card).join('')}</div>
      <p class="fine">Levy, Hikaru, Magnus and Witty Alien are fan parodies. Chess Fun wrote every line; they never said any of it and have nothing to do with this site.</p><button class="btn green" data-pick>Choose coach</button>`, 'wide');
    const show = () => { const x = byId(box.querySelector('input:checked').value); $('c-face').innerHTML = root.portrait(asBot(x)); $('c-line').textContent = x.hi.split('|')[0]; box.querySelector('[data-pick]').textContent = `Choose ${x.name}`; };
    box.querySelector('.coach-list').onchange = show;
    box.querySelector('[data-pick]').onclick = () => { const id = box.querySelector('input:checked').value; box.close(); choose(id); };
    show();
  }
  // The coach's face, as a button that opens the list.
  const avatar = () => `<button class="avatar pick-coach" data-coach aria-label="${current().name}, change coach" title="Change coach">${root.portrait(asBot(current()))}</button>`;
  if (root.document) document.addEventListener('click', (ev) => { if (ev.target.closest('[data-coach]')) { $('settings').close(); picker(); } });

  root.Coaches = { list: COACHES, SAY, current, byId, asBot, choose, picker, avatar, speaker, teach, onChange: (fn) => listeners.push(fn) };
  if (typeof module !== 'undefined') module.exports = root.Coaches;
})(typeof self !== 'undefined' ? self : globalThis);
