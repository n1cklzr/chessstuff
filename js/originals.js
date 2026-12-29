// The first cast of this game, kept as its own group.
self.ORIGINALS = [
  { id: 'o-pip', name: 'Pip', rating: 250, about: 'Hatched this morning. Still learning which way pawns go.', style: { p: 25 }, lines: {
    hi: ['Cheep! Which one is the horse?'], take: ['I got one! I got one!', 'Cheep! Was that allowed?'], ouch: ['Hey, I was using that!', 'Can I have it back?'], check: ['Is that a check? I did a check!'], win: ['I WON? Tell my mum!'], lose: ['That was fun! What happened?'] } },
  { id: 'o-bongo', name: 'Bongo', rating: 350, about: 'Moves his knights whenever he can. Usually too far.', style: { n: 80 }, lines: {
    hi: ['Ooh ooh! Knights go first!'], take: ['Yoink!', 'Finders keepers!'], ouch: ['My banana! I mean, my piece!'], check: ['Ooh! Look at your king jump!'], win: ['Bananas for everyone!'], lose: ['I blame the bishops. They cannot swing.'] } },
  { id: 'o-biscuit', name: 'Biscuit', rating: 400, about: 'Fetches every piece he sees, even the guarded ones.', style: { take: 90 }, lines: {
    hi: ['Hi! Hi! Hi! Throw a pawn!'], take: ['Got it! Throw another!', 'Fetch! I did a fetch!'], ouch: ['Oh. You fetched mine.'], check: ['Woof! King! Woof!'], win: ['Am I a good boy? I am!'], lose: ['Good game! Walk now?'] } },
  { id: 'o-milo', name: 'Milo', rating: 500, about: 'Steals anything left lying around. Forgets to lock his own door.', style: { take: 25 }, lines: {
    hi: ['Nice pieces. Anyone watching them?'], take: ['You were not using that, right?', 'Into the bag it goes.'], ouch: ['Hey! Thief!', 'That was mine. I stole it fairly.'], check: ['Psst. Your king left the window open.'], win: ['I will take the trophy too.'], lose: ['Fine. Check your pockets, though.'] } },
  { id: 'o-gus', name: 'Gus', rating: 600, about: 'A patient gardener. Grows pawns and waters them daily.', style: { p: 45 }, lines: {
    hi: ['Lovely day for planting pawns.'], take: ['Just a bit of weeding.', 'That one was ripe.'], ouch: ['Mind the flower beds!'], check: ['Your king is standing on my tulips.'], win: ['Good soil, that is all it was.'], lose: ['Well, there is always next season.'] } },
  { id: 'o-dot', name: 'Dot', rating: 700, about: 'A small robot running on two old batteries.', lines: {
    hi: ['BEEP. FUN MODE: ON.'], take: ['PIECE ACQUIRED.', 'BEEP. THANK YOU FOR YOUR DONATION.'], ouch: ['ERROR. PIECE NOT FOUND.'], check: ['ALERT. YOUR KING IS TOUCHABLE.'], win: ['VICTORY.EXE FINISHED.'], lose: ['LOW BATTERY. IT WAS THE BATTERY.'] } },
  { id: 'o-nora', name: 'Miss Page', rating: 800, about: 'A librarian who reads every move twice.', style: { check: -10 }, lines: {
    hi: ['Quiet please. The game is starting.'], take: ['That one was overdue.', 'I will file this under "mine".'], ouch: ['Hm. I skipped a page.'], check: ['Shh. Check.'], win: ['The end. A satisfying last chapter.'], lose: ['A plot twist. Well played.'] } },
  { id: 'o-salt', name: 'Captain Salt', rating: 900, about: 'Attacks first and looks for his map later.', style: { check: 45, take: 25 }, lines: {
    hi: ['Arr! Hand over yer queen!'], take: ['Plunder!', 'Straight to the treasure chest!'], ouch: ['Man overboard!'], check: ['Fire the cannons! Check!'], win: ['Yer ship is mine!'], lose: ['I go down with me ship. Arr.'] } },
  { id: 'o-yuki', name: 'Yuki', rating: 1000, about: 'Stays cool, slides her king to safety, waits.', style: { castle: 80, take: -10 }, lines: {
    hi: ['Stay frosty.'], take: ['Ice to have that.', 'Slippery, was it not?'], ouch: ['Brr. That stung.'], check: ['Cold feet, king?'], win: ['Cool game.'], lose: ['I got snowed under.'] } },
  { id: 'o-otto', name: 'Otto', rating: 1100, about: 'Eight arms, eight plans, very few slips.', style: { r: 10 }, lines: {
    hi: ['I will only use one arm. Promise.'], take: ['Arm three sends its regards.', 'Got a grip on that one.'], ouch: ['I have seven more plans.'], check: ['All arms on your king.'], win: ['High five! Five! Five! Five!'], lose: ['You have only two arms? Remarkable.'] } },
  { id: 'o-vera', name: 'Vera', rating: 1400, about: 'A countess with centuries of practice and sharp ideas.', style: { check: 15, q: 5 }, lines: {
    hi: ['Good evening. Do come in.'], take: ['Delicious.', 'One bite at a time.'], ouch: ['A scratch. It will heal by midnight.'], check: ['Your king looks pale.'], win: ['Sleep well. I will not.'], lose: ['Ugh. Sunlight.'] } },
  { id: 'o-rex', name: 'Rex', rating: 1600, about: 'Huge appetite, tiny arms, surprisingly good at endgames.', lines: {
    hi: ['RAWR. That means hello.'], take: ['CHOMP.', 'Tasty rook. Tastes like pawn.'], ouch: ['I could not reach it in time.'], check: ['RAWR. That means check.'], win: ['Your king is extinct.'], lose: ['Was that an asteroid?'] } },
  { id: 'o-luna', name: 'Luna', rating: 1800, about: 'Plays from orbit, so she sees the whole board.', lines: {
    hi: ['Houston, we have a game.'], take: ['Captured by gravity.', 'One small step for me.'], ouch: ['Losing a little pressure here.'], check: ['Your king is in my orbit.'], win: ['Mission complete.'], lose: ['Houston, you will not like this.'] } },
  { id: 'o-clank', name: 'Sir Clank', rating: 2000, about: 'An honorable knight. Creaks when he is thinking.', lines: {
    hi: ['En garde! *creak*'], take: ['Have at thee!', 'A fair capture, good sir or madam.'], ouch: ['Tis but a dent!'], check: ['Defend thy king!'], win: ['Honor is served.'], lose: ['I yield. Thou art worthy.'] } },
  { id: 'o-hoot', name: 'Professor Hoot', rating: 2200, about: 'Will explain your mistake while making you pay for it.', lines: {
    hi: ['Class is in session.'], take: ['That will be on the test.', 'Who can tell me what went wrong there?'], ouch: ['An interesting answer.'], check: ['Pop quiz: how do you get out of this?'], win: ['Homework: every move after the first.'], lose: ['Full marks. Take my hat.'] } },
  { id: 'o-zog', name: 'Zog', rating: 2400, about: 'Learned chess from space by watching everyone at once.', lines: {
    hi: ['Take me to your king.'], take: ['Specimen collected.', 'This one goes to the lab.'], ouch: ['You have thumbs. Unfair.'], check: ['Your king has been located.'], win: ['Earth is ours. Good game.'], lose: ['Do not tell my planet.'] } },
  { id: 'o-morgana', name: 'Morgana', rating: 2600, about: 'Brews trouble quietly and serves it hot.', lines: {
    hi: ['Double, double, pawns in trouble.'], take: ['Into the cauldron.', 'Just the ingredient I needed.'], ouch: ['You will be a frog for that.'], check: ['I saw this in the tea leaves.'], win: ['A little pinch of doom.'], lose: ['Who swapped my spell book?'] } },
  { id: 'o-ember', name: 'Baron Ember', rating: 2800, about: 'Guards a mountain of captured pieces. Adds to it often.', lines: {
    hi: ['You have come for the treasure. They all do.'], take: ['Another for the hoard.', 'Ash.'], ouch: ['You dare?'], check: ['Your king is getting warm.'], win: ['Toast.'], lose: ['Take the gold. You earned it.'] } },
];
for (const b of self.ORIGINALS) { b.hi = b.lines.hi[0]; b.lines.none = ['Well. Nobody saw that coming.']; }
