// Everyone you can play.
//   rating  what the player sees
//   power   how strong it really plays, when that differs; 'max' is no limit
//   style   centipawns of fondness for a kind of move (see bot.js)
//   mood    which set of remarks it uses (see TALK)
//
// Names, ratings and countries of the main cast follow chess.com's bots. The
// portraits and every line they say here are our own.
(function (root) {
  const T = (rows) => rows.trim().split('\n').map((row) => {
    const [id, name, rating, cc, mood, style, look, hi, about] = row.split('|').map((s) => s.trim());
    const s = {};
    for (const w of style.split(' ').filter(Boolean)) { const [k, v] = w.split(':'); s[k] = Number(v); }
    return { id, name, rating: Number(rating), cc, mood, style: s, look, hi, about };
  });

  const GROUPS = [
    { id: 'adaptive', name: 'Adaptive', note: 'They get stronger when you do.', bots: T(`
jimmy|Jimmy|600|US|eager|take:20|skin=light hair=quiff hc=chestnut top=#4a7fc1 wear=hoodie mood=grin freckles bg=#f0c26b|I'll match your energy. Ready when you are!|Takes risks and learns as he goes.
nisha|Nisha|900|IN|calm|castle:40|skin=olive hair=long hc=black top=#c4577a lashes rings bg=#a9cfc4|Let's take it one good move at a time.|Careful and patient, whatever your level.
tomas|Tomas|1200|CH|bold|p:10|skin=pale hair=side hc=blond top=#b03a3a wear=collar mood=smirk bg=#c7d3e3|I may offer you a pawn. You should be suspicious.|Loves a gambit.
devon|Devon|1600|JM|calm||skin=dark hair=buzz hc=black top=#2f8f5b beard=short wear=vneck bg=#f2d489|No rush. Good positions grow slowly.|Solid and steady.
natasha|Natasha|2000|BY|sharp||skin=pale hair=straight hc=auburn top=#34344e lashes mood=smirk bg=#d8b9cf|I play as well as I have to. No more.|Raises her level to beat yours.`) },
    { id: 'new', name: 'New to Chess', bots: T(`
zach|Zach|100|US|shy||skin=light hair=spiky hc=brown top=#e0853b wear=stripes freckles bg=#9fc7e8|Wait, which way do the pawns go again?|Just learned the rules.
june|June|125|KR|eager|p:20|skin=pale hair=bob hc=black top=#f0c04a cheeks lashes bg=#f3b8c4|Hi! I like the horse ones best!|Moves whatever looks fun.
pepe|Pepe|150|UY|eager|n:30|skin=tan hair=curly hc=black top=#4c9bd4 mood=grin bg=#bfe0a8|My grandpa taught me. He lets me win.|Always in a good mood.
robin|Robin|175|CA|shy||skin=light hair=pixie hc=red top=#5d9b6b wear=hoodie freckles bg=#e5d3b3|Okay. Deep breath. I can do this.|Thinks hard, then guesses.
elsa|Elsa|200|BR|eager|q:15|skin=brown hair=afro hc=brown top=#d3548a mood=grin rings bg=#ffd98a|I brought my queen out already. In my head.|Can't wait to use her queen.`) },
    { id: 'beginner', name: 'Beginner', bots: T(`
martin|Martin|250|BG|eager|p:15|skin=light hair=short hc=black top=#6d8f4e beard=full bg=#b9d7ea|My kids say I'm getting better. Let's see!|A friendly dad who plays for fun.
wayne|Wayne|250|SG|calm||skin=tan hair=side hc=black top=#30557f glasses square wear=collar bg=#d9c9a5|Lunch break is thirty minutes. Shall we?|Plays between meetings.
fabian|Fabian|250|GI|bold|take:40|skin=olive hair=waves hc=brown top=#c4573a mood=grin bg=#a6d5cf|If I can take it, I will.|Never refuses a capture.
juan|Juan|400|VE|eager|n:25|skin=tan hair=buzz hc=black top=#e5b93c hat=cap hatc=#c43b3b mood=grin bg=#9cc4e4|Batter up! I mean, your move!|Swings at everything.
filip|Filip|400|PL|shy|castle:30|skin=pale hair=quiff hc=blond top=#7c6bb0 freckles bg=#cfe3b0|Please don't do the four-move thing.|Has fallen for every trap once.
elani|Elani|400|GR|calm||skin=olive hair=waves hc=black top=#4aa0a8 lashes rings bg=#f2cfa6|A little sun, a little chess. Perfect.|Relaxed and unhurried.
noel|Noel|550|FI|calm|b:15|skin=pale hair=long hc=blond top=#4d6fa3 beard=full hat=beanie hatc=#b8433a bg=#d5e4ee|Quiet game? I like quiet games.|Says little, develops his bishops.
oliver|Oliver|550|IE|bold|check:30|skin=light hair=curly hc=red top=#3c8a4d freckles mood=grin bg=#f0dfae|I've a check with your name on it.|Checks first, thinks second.
milica|Milica|550|RS|sharp||skin=light hair=pony hc=chestnut top=#a63f58 lashes mood=smirk bg=#bcd3c9|I noticed your shoes. And your f7 square.|Spots loose pieces quickly.
aron|Aron|700|IS|calm|p:12|skin=pale hair=side hc=blond top=#6a7f8f wear=scarf scarf=#3f6fae bg=#c4dbe6|Cold outside. Good day to stay in and play.|Builds slowly, then pushes.
janjay|Janjay|700|LR|eager|n:20|skin=dark hair=buzz hc=black top=#d8533f mood=grin bg=#ffd27d|Let's go! Winner picks the music!|All energy, few brakes.
mina|Mina|700|IR|calm|castle:30|skin=olive hair=short top=#6f4a86 hat=hijab hatc=#3f8f8a lashes bg=#efd3c4|I baked for this. Have one while you think.|Safe king first, always.
zara|Zara|850|MY|sharp|q:10|skin=tan hair=short top=#c9793b hat=hijab hatc=#7a4a86 lashes glasses mood=smirk bg=#c8dba9|I read about this opening last night.|Studies more than she plays.
santiago|Santiago|850|CL|bold|take:20|skin=tan hair=waves hc=black top=#2f4f6f beard=goatee mood=smirk bg=#e9b98f|I attack. That is the whole plan.|Has never met a slow plan he liked.
karim|Karim|850|EG|calm|r:10|skin=brown hair=short hc=black top=#c9a24a beard=short wear=vneck bg=#a8c9d9|My rooks have been waiting all day for this.|Loves an open file.`) },
    { id: 'intermediate', name: 'Intermediate', bots: T(`
maria|Maria|1000|MX|eager|castle:20|skin=tan hair=braids hc=black top=#d64f6c rings lashes bg=#ffe0a0|My students are watching, so be nice!|A teacher who practices what she teaches.
maxim|Maxim|1000|CZ|sharp||skin=pale hair=side hc=brown top=#474f63 glasses wear=collar mood=flat bg=#bccfda|I have calculated this greeting carefully.|Precise, mostly.
hans|Hans|1000|GL|calm|k:5|skin=tan hair=short hc=black top=#3f6e8c hat=beanie hatc=#d9a441 beard=short bg=#dcebf2|I fish, I wait, I play chess. Same skill.|Extremely patient.
azeez|Azeez|1100|NG|bold|check:15|skin=dark hair=buzz hc=black top=#3d8f55 glasses mood=grin bg=#f6d08a|You look nervous. That's good for me.|Plays the board and the player.
laura|Laura|1100|AT|calm|b:10|skin=light hair=bun hc=chestnut top=#8a5fa8 lashes bg=#cfe0c0|Let's make something pretty.|Prefers elegant moves to greedy ones.
sven|Sven|1100|SI|bold|take:15|skin=light hair=long hc=blond top=#8d3b34 beard=full bg=#b8c9a5|I trade everything. Simple board, simple life.|Loves to swap pieces off.
emir|Emir|1200|TR|bold|check:20|skin=olive hair=quiff hc=black top=#b83a45 beard=short mood=smirk bg=#e3d2b8|I sacrifice first and find out why later.|Always looking at your king.
elena|Elena|1200|RO|sharp||skin=pale hair=bob hc=black top=#27304a lashes mood=smirk bg=#d6b6c4|Go ahead. Surprise me.|Hard to impress.
wilson|Wilson|1200|HT|calm|p:10|skin=dark hair=balding hc=gray top=#546b8c wear=collar beard=tache old bg=#efc9a0|I've been playing since before your phone was invented.|Decades of coffeehouse games.
vinh|Vinh|1300|VN|sharp||skin=tan hair=spiky hc=black top=#d2683c wear=hoodie bg=#b6d8d2|One game. Then one more. Then sleep.|Plays far too late at night.
junior|Nelson|1300|ZA|bold|q:35|skin=dark hair=afro hc=black top=#3d6fb0 mood=smirk rings bg=#f3c46a|Meet my queen. You'll be seeing a lot of her.|His queen comes out early and stays out.
jade|Jade|1300|BE|eager|n:12|skin=brown hair=curly hc=brown top=#46a18c lashes mood=grin bg=#f5c9b8|Knights are the best piece and I will not debate it.|Will do anything for a fork.
david|David|1400|PE|calm||skin=tan hair=short hc=black top=#7c4a37 wear=scarf scarf=#d9a441 bg=#a9c8b2|A good plan needs only one more move than yours.|Quiet moves, long plans.
ali|Ali|1400|ID|sharp||skin=tan hair=side hc=black top=#2c6f73 glasses square bg=#e8dcae|I saw that. And the thing after it.|Always checks one move deeper.
mateo|Mateo|1400|AR|bold|check:10|skin=olive hair=waves hc=chestnut top=#5fa3d0 wear=stripes mood=grin bg=#f2e2b2|Chess is a tango. I lead.|Style over safety.`) },
    { id: 'advanced', name: 'Advanced', bots: T(`
wendy|Wendy|1500|CA|calm||skin=pale hair=bob hc=gray top=#8b4d6b glasses old bg=#c9dcb6|Tea's ready. So is my opening.|Runs the local club.
antonio|Antonio|1500|PY|bold||skin=olive hair=quiff hc=black top=#3a3f58 beard=goatee mood=smirk bg=#e7b98b|Two kinds of players: attackers and my victims.|Goes for the king.
pierre|Pierre|1500|FR|sharp||skin=light hair=side hc=brown top=#354a7a hat=beret hatc=#b23a3a beard=tache mood=smirk bg=#d7dfe9|The French Defense? Naturally.|Refuses to rush a meal or a pawn.
pablo|Pablo|1600|CO|eager||skin=tan hair=curly hc=black top=#e2b13b beard=short mood=grin bg=#a5cdb0|Coffee first. Then I take your center.|Runs on coffee and confidence.
joel|Joel|1600|AL|calm||skin=light hair=buzz hc=brown top=#7a3338 wear=collar bg=#cdd3db|I don't get tired. You will.|Happy to play a hundred moves.
isabel|Isabel|1600|CR|calm||skin=tan hair=long hc=chestnut top=#3f8f6f lashes bg=#f3d7a7|I like a tidy position. And a tidy win.|Neat, careful, annoying to attack.
arthur|Arthur|1700|GB-WLS|calm||skin=pale hair=balding hc=white top=#5b6b4a beard=full old wear=collar bg=#d8c6a4|In my day we wrote the moves down.|Knows every endgame by heart.
jonas|Jonas|1700|DE|sharp||skin=pale hair=short hc=blond top=#4c5b66 glasses square mood=flat bg=#bfd1c5|I have prepared for this.|Never forgets a line.
isla|Isla|1700|NZ|eager||skin=light hair=pony hc=red top=#3a8fb0 freckles mood=grin bg=#cbe6d6|Race you to the kingside!|Fast, sharp and fearless.
lorenzo|Lorenzo|1800|IT|bold||skin=olive hair=waves hc=black top=#8f2f3b wear=vneck mood=smirk bg=#efdcb9|The Italian Game, of course. What else?|Plays for the beautiful finish.
wally|Wally|1800|GB-SCT|bold||skin=light hair=curly hc=red top=#3b5f8a beard=full mood=grin bg=#b7cbb0|I'll swap ye a pawn for an attack.|Throws pawns at problems.
julia|Julia|1800|NL|sharp||skin=pale hair=straight hc=blond top=#d9793f lashes bg=#c3d9e8|I only need one mistake.|Waits, then strikes.
miguel|Miguel|1900|BR|bold||skin=brown hair=short hc=black top=#e5c63f wear=stripes mood=grin bg=#8fc7a0|Let's play something people will clap for.|Sacrifices with a smile.
xavier|Xavier|1900|ES|calm||skin=olive hair=side hc=black top=#6d2f45 beard=short glasses bg=#e9d8c3|I would like to squeeze you very slowly.|Strangles positions politely.
olga|Olga|1900|UA|sharp||skin=pale hair=bun hc=white top=#4f5f8f old mood=flat bg=#d9cbe0|Sit up straight. Now lose properly.|Trained three champions. Strict with all of them.
li|Li|2000|TW|calm||skin=pale hair=long hc=black top=#b8485b lashes bg=#cfe2da|Every move is a small decision about the ending.|Turns tiny edges into wins.
charles|Charles|2000|GB-ENG|sharp||skin=pale hair=side hc=gray top=#2f3a4c wear=collar glasses old mood=smirk bg=#c9bfae|I shall be brief.|Dry humor, dry positions, no mistakes.
fatima|Fatima|2000|LB|sharp||skin=olive hair=short top=#4a4f7c hat=hijab hatc=#c06a7f lashes bg=#dfe3c0|I'll let you think you're winning.|Sets traps five moves early.
manuel|Manuel|2100|PT|calm||skin=tan hair=balding hc=black top=#2e6f6a beard=full bg=#eed3a0|Patience catches the biggest fish.|Outwaits everybody.
oscar|Oscar|2100|SE|sharp||skin=pale hair=quiff hc=blond top=#3e4f86 mood=smirk bg=#f1e3a6|Your move. I've already seen it.|Quick and a little smug about it.`) },
    { id: 'master', name: 'Master', bots: T(`
nora|Nora|2200|NO|calm||skin=pale hair=braids hc=blond top=#a83f3f lashes bg=#c6dbe8|No tricks. Just good moves.|Clean, classical chess.
noam|Noam|2200|IL|sharp||skin=olive hair=curly hc=black top=#3c4a63 glasses beard=short bg=#dcd2b4|There are three refutations. Pick one.|Calculates everything twice.
ahmed|Ahmed|2200|IQ|bold||skin=brown hair=short hc=black top=#7a5a2f beard=full bg=#b4d0c4|Come at me. My king likes company.|Defends, then counterattacks.
sakura|Sakura|2200|JP|calm||skin=pale hair=straight hc=black top=#d98aa3 lashes bg=#e6e2f0|Please, after you.|Polite until the middlegame.
arjun|Arjun|2300|IN|sharp||skin=brown hair=side hc=black top=#c0632d mood=smirk bg=#bfd9b5|I've played this position forty times.|Deeply prepared.
francis|Francis|2300|PH|bold||skin=tan hair=quiff hc=black top=#2f5fa0 mood=grin bg=#f4c98d|Speed chess rules, even if there's no clock.|Plays fast and sees faster.
sofia|Sofia|2300|DK|sharp||skin=light hair=waves hc=chestnut top=#57407a lashes mood=smirk bg=#d3e2cb|I promise this will hurt only a little.|Cool-headed attacker.
alexander|Alexander|2450|RU|calm||skin=pale hair=buzz hc=gray top=#39424f mood=flat old bg=#c5c9d1|We begin.|Fifty years of theory, no small talk.
luke|Luke|2450|US|bold||skin=dark hair=curly hc=black top=#b5373b wear=hoodie mood=smirk bg=#c9d8a8|Hope you brought your best.|Plays for a win with either color.
wei|Wei|2450|CN|calm||skin=light hair=side hc=black top=#1f6c66 glasses square mood=flat bg=#ecd9b8|The board will explain itself.|Rarely wrong. Never loud.`) },
  ];

  // What bots say. One pool per mood keeps every bot chatty without repeating.
  const TALK = {
    eager: { take: ['Got one!', 'Ooh, is this for me?', 'Yes! Thank you!'], ouch: ['Hey, I needed that!', 'Oof. Okay, okay.', 'Didn\'t see that one.'], check: ['Check! Look at that!', 'Your king is it. Tag!'], win: ['I won? I won! Good game!', 'That was so much fun. Again?'], lose: ['You got me. Nice one!', 'Wow. Teach me that?'], none: ['A tie! We both win. Sort of.'] },
    shy: { take: ['Is that okay? I\'ll just take this.', 'Oh! I can do that?'], ouch: ['I had a feeling about that one.', 'Oh no.'], check: ['Um. Check? I think?'], win: ['Did I do that?', 'I\'m as surprised as you are.'], lose: ['Good game. I learned a lot.', 'I almost had a plan that time.'], none: ['I\'ll happily take a draw.'] },
    calm: { take: ['That will help.', 'One less thing to worry about.', 'I\'ll take that, thank you.'], ouch: ['Fair enough.', 'You earned that one.', 'It happens.'], check: ['Check. No hurry.', 'Mind your king.'], win: ['Good game. You made me work.', 'Well fought.'], lose: ['Beautifully played.', 'You were better today.'], none: ['A fair result.'] },
    bold: { take: ['Mine!', 'Too easy.', 'You left the door open.'], ouch: ['I meant to do that.', 'Take it. I have more.', 'Costly, for you. Later.'], check: ['Check! Run!', 'Knock, knock.'], win: ['Never in doubt.', 'And the crowd goes wild!'], lose: ['Lucky. Rematch. Now.', 'Fine. That was good.'], none: ['A draw? I was just warming up.'] },
    sharp: { take: ['I was wondering when you\'d notice.', 'Loose pieces drop off.', 'Thank you. Next.'], ouch: ['Interesting.', 'All right, that was accurate.', 'I allowed that. Mostly.'], check: ['Check. Choose carefully.', 'Now it gets forcing.'], win: ['As expected.', 'Review that one. It will help.'], lose: ['I\'ll be studying that.', 'Precise. I respect it.'], none: ['Balanced to the end.'] },
  };
  // chess.com's advanced bots are known to play below their number, and ours
  // hand over from our own engine to Stockfish at 1500, so the step is eased.
  const EASED = { 1500: 1320, 1600: 1400, 1700: 1500, 1800: 1620, 1900: 1760, 2000: 1900, 2100: 2060 };
  for (const g of GROUPS) {
    for (const b of g.bots) {
      b.lines = { ...TALK[b.mood], hi: [b.hi] };
      b.group = g.id;
      if (EASED[b.rating] && g.id !== 'adaptive') b.power = EASED[b.rating];
    }
  }

  // Real people, so: no drawings of them and no made-up quotes. `rating` is
  // their chess.com blitz rating when this file was written; the game asks
  // chess.com for the current number whenever the bot list is opened.
  const CREATORS = [ // `id` is the chess.com username; ratings from 2026-12-29
    { id: 'samayraina', name: 'Samay Raina', mark: 'SR', rating: 1462, cc: 'IN', tint: '#b4583c', about: 'Comedian who got India watching chess.' },
    { id: 'agadmator', name: 'agadmator', mark: 'ag', rating: 2166, cc: 'HR', tint: '#4c6a80', about: 'Antonio Radić, known for calm game recaps.' },
    { id: 'annacramling', name: 'Anna Cramling', mark: 'AC', rating: 2347, cc: 'SE', tint: '#a2425c', about: 'WFM and streamer, often seen playing in parks.' },
    { id: 'alexandrabotez', name: 'Alexandra Botez', mark: 'AB', rating: 2504, cc: 'CA', tint: '#6b4c9a', about: 'WFM and co-host of BotezLive.' },
    { id: 'dinabelenkaya', name: 'Dina Belenkaya', mark: 'DB', rating: 2600, cc: 'IL', tint: '#2f7f95', about: 'WGM, streamer and commentator.' },
    { id: 'witty_alien', name: 'Witty Alien', mark: 'WA', rating: 2447, cc: 'BG', tint: '#4b2a7b', habit: 'alien', about: 'CM and streamer. Always the Alien Gambit as White and the Caro-Kann as Black.' },
    { id: 'imrosen', name: 'Eric Rosen', mark: 'ER', rating: 2803, cc: 'US', tint: '#3f7d4e', about: 'IM with a soft spot for stalemate tricks.' },
    { id: 'knvb', name: 'Aman Hambleton', mark: 'AH', rating: 2928, cc: 'CA', tint: '#8a6a2b', about: 'GM from the chessbrah channel.' },
    { id: 'gothamchess', name: 'GothamChess', mark: 'GC', rating: 2936, cc: 'US', tint: '#5a62b0', about: 'Levy Rozman, IM and chess teacher on YouTube.' },
    { id: 'penguingm1', name: 'Andrew Tang', mark: 'AT', rating: 3148, cc: 'US', tint: '#23746b', about: 'GM and speed chess specialist.' },
    { id: 'magnuscarlsen', name: 'Magnus Carlsen', mark: 'MC', rating: 3276, cc: 'NO', tint: '#2c5a8c', about: 'GM and former world champion.' },
    { id: 'hikaru', name: 'Hikaru', mark: 'HN', rating: 3401, cc: 'US', tint: '#a33b32', about: 'Hikaru Nakamura, GM and streamer.' },
  ];

  const SPECIALS = [{ id: 'mittens', name: 'Mittens', rating: 1, power: 'max', about: 'Just a tiny kitten. Please go easy on her.', hi: 'Mew? Is this the game with the little horses?', lines: {
    hi: ['Mew? Is this the game with the little horses?', 'Hehe. Hehehe. Hi.'], take: ['Mine now. Mew.', 'I put it under the sofa.', 'Oops. My paw slipped.'], ouch: ['You may keep that one. For now.', 'I let you have it. Did you wonder why?'],
    check: ['Boop.', 'Your king smells nervous.'], win: ['Purrrr. Again? You have so many games left.', 'Such a warm little king. Goodnight.'], lose: ['...Impossible. Do it again.'], none: ['A nap, then. For both of us.'] } },
  { id: 'sacalot', name: 'Sir Sacalot', rating: 1600, brilliant: 1900, about: 'Lives for brilliant moves. Will skip mate in 1 to give away a rook.', hi: 'I did not come here to win. I came here for the two exclamation marks.', lines: {
    hi: ['I did not come here to win. I came here for the two exclamation marks.', 'My queen says goodbye in advance.'],
    brilliant: ['BRILLIANT! Did you see that? Tell me you saw that!', 'Two exclamation marks. Frame it.', 'Take it. I dare you. It is art.', 'They will put this one on a poster!'],
    gamble: ['Is it sound? Who cares. Is it beautiful? Yes.', 'A gift! No receipt.', 'My piece is hanging. On purpose. I think.', 'Pieces are only borrowed anyway.'],
    skip: ['Mate in 1? Boring. Look at THIS!', 'I saw the checkmate. It lacked drama.', 'Yes, yes, that was mate. But this is a sacrifice!', 'Anyone can checkmate. Watch me give this away instead.'],
    take: ['Material. How dull.', 'I will find a way to give it back.'], ouch: ['You took it! Wonderful! Now watch.', 'Exactly as I planned. Probably.'], check: ['Check! It would look better with a sacrifice.'],
    win: ['I won? By accident, I assure you. Was it brilliant?'], lose: ['I lost, but did you see the sacrifices?'], none: ['Half a point, all of the glory.'] } },
  { id: 'genie', name: 'Genie', rating: 1000, gifts: true, about: 'Grants one wish: a brilliant move for you. Keeps arranging them until you find one.', hi: 'You have unlimited wishes, but they are all the same wish.', lines: {
    hi: ['You have unlimited wishes, but they are all the same wish.', 'Rub the board gently. Brilliant moves come out.'],
    gift: ['Psst. There is something brilliant here.', 'Your wish is granted. Look closely!', 'Poof! One brilliant move, hidden on this board.', 'Oops, how clumsy of me. *wink*', 'Think about giving something away here.'],
    wow: ['BRILLIANT! I knew you had it in you!', 'Two exclamation marks, as ordered!', 'You found it! Magic!', 'Wish granted. Beautiful!'],
    missed: ['There was a brilliant one there. No matter, I will make another.', 'So close! Your wish is still open.', 'Not quite the one I hid. Watch for the next.'],
    take: ['I am only borrowing this.', 'You will not need that one.'], ouch: ['Yes, yes, take it. Part of the magic.', 'Enjoy! There is more in the lamp.'], check: ['Only a little check. Keep looking.'],
    win: ['Oh no, I was not supposed to win. Again?'], lose: ['As you wished!'], none: ['Even magic needs a rest.'] } }];
  const STOCKFISH = { id: 'stockfish', name: 'Stockfish', rating: 1500, custom: true, about: 'The real engine. Set it as strong as you like.', hi: 'Pick a strength. I will try to look surprised.' };

  root.TALK = TALK;
  root.STOCKFISH = STOCKFISH;
  root.CREATORS = CREATORS;
  root.BOT_GROUPS = [
    ...GROUPS,
    { id: 'creators', name: 'Creators', note: 'A fan tribute: Stockfish set to each person\'s chess.com blitz rating, up to its 3190 limit. Not made or endorsed by them.', bots: CREATORS },
    { id: 'cats', name: 'One of a Kind', bots: SPECIALS },
    { id: 'originals', name: 'Chess Fun Originals', bots: root.ORIGINALS },
    { id: 'engine', name: 'Engine', bots: [STOCKFISH] },
  ];
  // Where a name exists twice, the newer cast wins; old records point to the
  // originals through their own ids.
  root.findBot = (id) => (/^coach\b/.test(id) ? root.Coaches.asBot(root.Coaches.byId(id.slice(6)) || root.Coaches.current()) : root.BOT_GROUPS.flatMap((g) => g.bots).find((b) => b.id === id));
  root.LADDER = ['new', 'beginner', 'intermediate', 'advanced', 'master'].flatMap((id) => root.BOT_GROUPS.find((g) => g.id === id).bots);
})(self);
