// Everyone you can play.
//   rating  what the player sees
//   power   how strong it really plays, when that differs; 'max' is no limit
//   style   centipawns of fondness for a kind of move (see bot.js)
//   lines   what characters say; creators have none, since they are real people
self.CHARACTERS = [
  { id: 'mittens', name: 'Mittens', rating: 1, power: 'max', about: 'Just a tiny kitten. Please go easy on her.', lines: {
    hi: ['Mew? Is this the game with the little horses?', 'Hehe. Hehehe. Hi.'], take: ['Mine now. Mew.', 'I put it under the sofa.', 'Oops. My paw slipped.'], ouch: ['You may keep that one. For now.', 'I let you have it. Did you wonder why?'],
    check: ['Boop.', 'Your king smells nervous.'], win: ['Purrrr. Again? You have so many games left.', 'Such a warm little king. Goodnight.'], lose: ['...Impossible. Do it again.'] } },
  { id: 'pip', name: 'Pip', rating: 250, about: 'Hatched this morning. Still learning which way pawns go.', style: { p: 25 }, lines: {
    hi: ['Cheep! Which one is the horse?'], take: ['I got one! I got one!', 'Cheep! Was that allowed?'], ouch: ['Hey, I was using that!', 'Can I have it back?'], check: ['Is that a check? I did a check!'], win: ['I WON? Tell my mum!'], lose: ['That was fun! What happened?'] } },
  { id: 'bongo', name: 'Bongo', rating: 350, about: 'Moves his knights whenever he can. Usually too far.', style: { n: 80 }, lines: {
    hi: ['Ooh ooh! Knights go first!'], take: ['Yoink!', 'Finders keepers!'], ouch: ['My banana! I mean, my piece!'], check: ['Ooh! Look at your king jump!'], win: ['Bananas for everyone!'], lose: ['I blame the bishops. They cannot swing.'] } },
  { id: 'biscuit', name: 'Biscuit', rating: 400, about: 'Fetches every piece he sees, even the guarded ones.', style: { take: 90 }, lines: {
    hi: ['Hi! Hi! Hi! Throw a pawn!'], take: ['Got it! Throw another!', 'Fetch! I did a fetch!'], ouch: ['Oh. You fetched mine.'], check: ['Woof! King! Woof!'], win: ['Am I a good boy? I am!'], lose: ['Good game! Walk now?'] } },
  { id: 'milo', name: 'Milo', rating: 500, about: 'Steals anything left lying around. Forgets to lock his own door.', style: { take: 25 }, lines: {
    hi: ['Nice pieces. Anyone watching them?'], take: ['You were not using that, right?', 'Into the bag it goes.'], ouch: ['Hey! Thief!', 'That was mine. I stole it fairly.'], check: ['Psst. Your king left the window open.'], win: ['I will take the trophy too.'], lose: ['Fine. Check your pockets, though.'] } },
  { id: 'gus', name: 'Gus', rating: 600, about: 'A patient gardener. Grows pawns and waters them daily.', style: { p: 45 }, lines: {
    hi: ['Lovely day for planting pawns.'], take: ['Just a bit of weeding.', 'That one was ripe.'], ouch: ['Mind the flower beds!'], check: ['Your king is standing on my tulips.'], win: ['Good soil, that is all it was.'], lose: ['Well, there is always next season.'] } },
  { id: 'dot', name: 'Dot', rating: 700, about: 'A small robot running on two old batteries.', lines: {
    hi: ['BEEP. FUN MODE: ON.'], take: ['PIECE ACQUIRED.', 'BEEP. THANK YOU FOR YOUR DONATION.'], ouch: ['ERROR. PIECE NOT FOUND.'], check: ['ALERT. YOUR KING IS TOUCHABLE.'], win: ['VICTORY.EXE FINISHED.'], lose: ['LOW BATTERY. IT WAS THE BATTERY.'] } },
  { id: 'nora', name: 'Nora', rating: 800, about: 'A librarian who reads every move twice.', style: { check: -10 }, lines: {
    hi: ['Quiet please. The game is starting.'], take: ['That one was overdue.', 'I will file this under "mine".'], ouch: ['Hm. I skipped a page.'], check: ['Shh. Check.'], win: ['The end. A satisfying last chapter.'], lose: ['A plot twist. Well played.'] } },
  { id: 'salt', name: 'Captain Salt', rating: 900, about: 'Attacks first and looks for his map later.', style: { check: 45, take: 25 }, lines: {
    hi: ['Arr! Hand over yer queen!'], take: ['Plunder!', 'Straight to the treasure chest!'], ouch: ['Man overboard!'], check: ['Fire the cannons! Check!'], win: ['Yer ship is mine!'], lose: ['I go down with me ship. Arr.'] } },
  { id: 'yuki', name: 'Yuki', rating: 1000, about: 'Stays cool, slides her king to safety, waits.', style: { castle: 80, take: -10 }, lines: {
    hi: ['Stay frosty.'], take: ['Ice to have that.', 'Slippery, was it not?'], ouch: ['Brr. That stung.'], check: ['Cold feet, king?'], win: ['Cool game.'], lose: ['I got snowed under.'] } },
  { id: 'otto', name: 'Otto', rating: 1100, about: 'Eight arms, eight plans, very few slips.', style: { r: 10 }, lines: {
    hi: ['I will only use one arm. Promise.'], take: ['Arm three sends its regards.', 'Got a grip on that one.'], ouch: ['I have seven more plans.'], check: ['All arms on your king.'], win: ['High five! Five! Five! Five!'], lose: ['You have only two arms? Remarkable.'] } },
  { id: 'vera', name: 'Vera', rating: 1400, about: 'A countess with centuries of practice and sharp ideas.', style: { check: 15, q: 5 }, lines: {
    hi: ['Good evening. Do come in.'], take: ['Delicious.', 'One bite at a time.'], ouch: ['A scratch. It will heal by midnight.'], check: ['Your king looks pale.'], win: ['Sleep well. I will not.'], lose: ['Ugh. Sunlight.'] } },
  { id: 'rex', name: 'Rex', rating: 1600, about: 'Huge appetite, tiny arms, surprisingly good at endgames.', lines: {
    hi: ['RAWR. That means hello.'], take: ['CHOMP.', 'Tasty rook. Tastes like pawn.'], ouch: ['I could not reach it in time.'], check: ['RAWR. That means check.'], win: ['Your king is extinct.'], lose: ['Was that an asteroid?'] } },
  { id: 'luna', name: 'Luna', rating: 1800, about: 'Plays from orbit, so she sees the whole board.', lines: {
    hi: ['Houston, we have a game.'], take: ['Captured by gravity.', 'One small step for me.'], ouch: ['Losing a little pressure here.'], check: ['Your king is in my orbit.'], win: ['Mission complete.'], lose: ['Houston, you will not like this.'] } },
  { id: 'clank', name: 'Sir Clank', rating: 2000, about: 'An honorable knight. Creaks when he is thinking.', lines: {
    hi: ['En garde! *creak*'], take: ['Have at thee!', 'A fair capture, good sir or madam.'], ouch: ['Tis but a dent!'], check: ['Defend thy king!'], win: ['Honor is served.'], lose: ['I yield. Thou art worthy.'] } },
  { id: 'hoot', name: 'Professor Hoot', rating: 2200, about: 'Will explain your mistake while making you pay for it.', lines: {
    hi: ['Class is in session.'], take: ['That will be on the test.', 'Who can tell me what went wrong there?'], ouch: ['An interesting answer.'], check: ['Pop quiz: how do you get out of this?'], win: ['Homework: every move after the first.'], lose: ['Full marks. Take my hat.'] } },
  { id: 'zog', name: 'Zog', rating: 2400, about: 'Learned chess from space by watching everyone at once.', lines: {
    hi: ['Take me to your king.'], take: ['Specimen collected.', 'This one goes to the lab.'], ouch: ['You have thumbs. Unfair.'], check: ['Your king has been located.'], win: ['Earth is ours. Good game.'], lose: ['Do not tell my planet.'] } },
  { id: 'morgana', name: 'Morgana', rating: 2600, about: 'Brews trouble quietly and serves it hot.', lines: {
    hi: ['Double, double, pawns in trouble.'], take: ['Into the cauldron.', 'Just the ingredient I needed.'], ouch: ['You will be a frog for that.'], check: ['I saw this in the tea leaves.'], win: ['A little pinch of doom.'], lose: ['Who swapped my spell book?'] } },
  { id: 'ember', name: 'Baron Ember', rating: 2800, about: 'Guards a mountain of captured pieces. Adds to it often.', lines: {
    hi: ['You have come for the treasure. They all do.'], take: ['Another for the hoard.', 'Ash.'], ouch: ['You dare?'], check: ['Your king is getting warm.'], win: ['Toast.'], lose: ['Take the gold. You earned it.'] } },
];

// Real people, so: no drawings of them and no made-up quotes. `rating` is
// their chess.com blitz rating when this file was written; the game asks
// chess.com for the current number whenever the bot list is opened.
self.CREATORS = [ // `id` is the chess.com username; ratings from 2026-12-29
  { id: 'samayraina', name: 'Samay Raina', mark: 'SR', rating: 1462, tint: '#b4583c', about: 'Comedian who got India watching chess.' },
  { id: 'agadmator', name: 'agadmator', mark: 'ag', rating: 2166, tint: '#4c6a80', about: 'Antonio Radić, known for calm game recaps.' },
  { id: 'annacramling', name: 'Anna Cramling', mark: 'AC', rating: 2347, tint: '#a2425c', about: 'WFM and streamer, often seen playing in parks.' },
  { id: 'alexandrabotez', name: 'Alexandra Botez', mark: 'AB', rating: 2504, tint: '#6b4c9a', about: 'WFM and co-host of BotezLive.' },
  { id: 'dinabelenkaya', name: 'Dina Belenkaya', mark: 'DB', rating: 2600, tint: '#2f7f95', about: 'WGM, streamer and commentator.' },
  { id: 'imrosen', name: 'Eric Rosen', mark: 'ER', rating: 2803, tint: '#3f7d4e', about: 'IM with a soft spot for stalemate tricks.' },
  { id: 'knvb', name: 'Aman Hambleton', mark: 'AH', rating: 2928, tint: '#8a6a2b', about: 'GM from the chessbrah channel.' },
  { id: 'gothamchess', name: 'GothamChess', mark: 'GC', rating: 2936, tint: '#5a62b0', about: 'Levy Rozman, IM and chess teacher on YouTube.' },
  { id: 'penguingm1', name: 'Andrew Tang', mark: 'AT', rating: 3148, tint: '#23746b', about: 'GM and speed chess specialist.' },
  { id: 'magnuscarlsen', name: 'Magnus Carlsen', mark: 'MC', rating: 3276, tint: '#2c5a8c', about: 'GM and former world champion.' },
  { id: 'hikaru', name: 'Hikaru', mark: 'HN', rating: 3401, tint: '#a33b32', about: 'Hikaru Nakamura, GM and streamer.' },
];

self.STOCKFISH = { id: 'stockfish', name: 'Stockfish', rating: 1500, custom: true, about: 'The real engine. Set it as strong as you like.' };
self.findBot = (id) => [...CHARACTERS, ...CREATORS, STOCKFISH].find((b) => b.id === id);
