// The course: chapters of lessons, and lessons made of steps. `learn.js` plays
// them. Kinds of step, told apart by what they carry:
//   text     { t, fen, arrows }                 just talk; Next moves on
//   stars    { t, fen, stars }                  walk a piece over every star
//   take     { t, fen, take: true }             capture everything; nobody hits back
//   goal     { t, fen, goal }                   any move that gives check, mates, castles or gets out of check
//   find     { t, fen, play, or, lead, done }   the right moves, with replies in between
//   win      { t, fen, win: true }              play it out until checkmate
//   drill    { drill, n }                       practice positions from drills.js
//   line     { line, side }                     an opening: [move, why] pairs, first with help, then from memory
// Moves are written as squares ("e2e4"), except in opening lines.
(function (root) {
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const at = (rows, more = 'w - - 0 1') => `${rows} ${more}`;
  // Opening lines: "e4 Why this move. | e5 | Nf3 Because."
  const line = (text) => text.split('|').map((s) => { const [, san, why] = /^\s*(\S+)\s*([^]*?)\s*$/.exec(s); return [san, why]; });

  const COURSE = [
    { id: 'pieces', name: 'How the pieces move', about: 'Start here if chess is new to you.', lessons: [
      { id: 'rook', name: 'The Rook', piece: 'R', about: 'Straight lines, as far as it likes', steps: [
        { t: 'This is a rook. It moves in straight lines: forward, back, left and right, as far as it likes. Collect both stars.', fen: at('8/8/8/8/8/8/8/R7'), stars: 'a7 g7' },
        { t: 'A rook can\'t jump. Your own pawn is in the way, so go around it.', fen: at('8/8/8/3P4/8/8/8/3R4'), stars: 'h1 h8 d8' },
        { t: 'Pieces capture by landing on an enemy piece. Take both pawns.', fen: at('8/1p4p1/8/8/8/8/8/1R6'), take: true },
      ] },
      { id: 'bishop', name: 'The Bishop', piece: 'B', about: 'Diagonals only', steps: [
        { t: 'The bishop moves diagonally, as far as it likes. Collect both stars.', fen: at('8/8/8/8/8/8/8/2B5'), stars: 'g5 d8' },
        { t: 'A bishop never leaves the colour it starts on. That\'s why you have two. Use both.', fen: at('8/8/8/8/8/8/8/2B2B2'), stars: 'h6 b5' },
        { t: 'Now capture both pawns.', fen: at('8/8/1p6/8/8/4p3/8/2B5'), take: true },
      ] },
      { id: 'queen', name: 'The Queen', piece: 'Q', about: 'Rook and bishop in one', steps: [
        { t: 'The queen moves like a rook and a bishop together. She\'s your strongest piece. Collect the stars.', fen: at('8/8/8/8/8/8/8/3Q4'), stars: 'd8 h4' },
        { t: 'Three stars, three moves. Can you do it?', fen: at('8/8/8/8/8/8/8/3Q4'), stars: 'a4 e8 h5' },
        { t: 'Capture all three pieces.', fen: at('3n4/8/8/r7/8/8/8/3Q3b'), take: true },
      ] },
      { id: 'king', name: 'The King', piece: 'K', about: 'One step, and never into danger', steps: [
        { t: 'The king moves one square in any direction. He\'s slow, but if he falls, the game is over. Collect the stars.', fen: at('8/8/8/8/8/8/8/4K3'), stars: 'e2 d3 e4' },
        { t: 'The king may never step onto a square that\'s under attack. The rook guards the whole d-file, so you can\'t cross it. Walk up to it and take it.', fen: at('8/8/8/3r4/8/8/8/2K5'), take: true },
      ] },
      { id: 'knight', name: 'The Knight', piece: 'N', about: 'The jumper', steps: [
        { t: 'The knight moves in an L: two squares one way, then one to the side. Collect both stars.', fen: at('8/8/8/8/8/8/8/1N6'), stars: 'c3 e4' },
        { t: 'It\'s the only piece that can jump over others. Hop out.', fen: at('8/8/8/2PPP3/2PNP3/2PPP3/8/8'), stars: 'e6' },
        { t: 'Three stars. Every jump lands on the other colour.', fen: at('8/8/8/8/8/8/8/6N1'), stars: 'f3 g5 e6' },
        { t: 'Take all three pawns.', fen: at('8/8/2p5/8/3p4/8/2p5/N7'), take: true },
      ] },
      { id: 'pawn', name: 'The Pawn', piece: 'P', about: 'Small steps, big dreams', steps: [
        { t: 'A pawn moves one square forward. On its first move it may go two. It never goes back. Collect the stars.', fen: at('8/8/8/8/8/8/4P3/8'), stars: 'e4 e5' },
        { t: 'A pawn moves straight but captures diagonally. Take all three.', fen: at('8/8/3p4/2p5/3p4/4P3/8/8'), take: true },
        { t: 'A pawn that reaches the far end becomes any piece you like. Nearly always, choose a queen.', fen: at('8/4P3/8/8/8/8/8/8'), stars: 'e8' },
      ] },
    ] },

    { id: 'rules', name: 'The rules', about: 'Check, checkmate, castling and the odd ones.', lessons: [
      { id: 'values', name: 'What pieces are worth', piece: 'q', about: 'Good trades and bad ones', steps: [
        { t: 'Count pawns: a knight or a bishop is worth 3, a rook 5, a queen 9. The king has no price. If you give less than you get, it\'s a good trade.', fen: START },
        { t: 'Your queen can take two pieces for free. Which one is worth more?', fen: at('6k1/3r1pp1/7p/7n/8/7P/5PP1/3Q2K1'), play: 'd1d7', near: ['d1h5'], nearly: 'A free knight is nice, but the other one is worth more.', done: 'A whole rook for nothing.' },
      ] },
      { id: 'check', name: 'Check', piece: 'K', about: 'Attack the king, and answer an attack', steps: [
        { t: 'When a king is under attack, that\'s check. Give check with the rook.', fen: at('4k3/8/8/8/8/8/8/R3K3'), goal: 'check' },
        { t: 'Now give check with the knight. There are two ways.', fen: at('4k3/8/8/8/4N3/8/8/4K3'), goal: 'check' },
        { t: 'You\'re in check, and you must answer it right away. The first way out: move the king.', fen: at('4r2k/8/8/8/8/8/8/4K3'), goal: 'escape' },
        { t: 'The second way: put something in between.', fen: at('4r2k/8/8/8/8/8/3P1P2/3QKB2'), goal: 'escape' },
        { t: 'The third way: capture the attacker.', fen: at('7k/8/8/8/1b6/P7/8/4K3'), play: 'a3b4', done: 'Take the attacker when you can. It\'s usually the best way.' },
      ] },
      { id: 'mate', name: 'Checkmate', piece: 'k', about: 'The end of the game', steps: [
        { t: 'If the king is in check and has no way out, that\'s checkmate, and you win. Find it here: the king is shut in by his own pawns.', fen: at('6k1/5ppp/8/8/8/8/8/R3K3'), goal: 'mate' },
        { t: 'The queen can mate up close if something protects her. Your king is ready to help.', fen: at('7k/8/5K2/8/8/8/8/6Q1'), goal: 'mate' },
        { t: 'Here the bishop protects the queen. Where does she go?', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', goal: 'mate' },
      ] },
      { id: 'draws', name: 'Stalemate and draws', piece: 'K', about: 'When nobody wins', steps: [
        { t: 'Black to move, but there\'s no legal move and no check. That\'s stalemate, and it\'s a draw. So be careful when you\'re winning!', fen: at('7k/5Q2/6K1/8/8/8/8/8', 'b - - 0 1') },
        { t: 'Give checkmate. One tempting move is stalemate.', fen: at('7k/8/6K1/8/8/8/8/5Q2'), goal: 'mate' },
        { t: 'It\'s also a draw if the same position comes up three times, if fifty moves pass without a capture or a pawn move, if nobody has enough pieces left to give mate, or if both players agree.', fen: at('4k3/8/8/8/8/8/8/4KB2') },
      ] },
      { id: 'castling', name: 'Castling', piece: 'R', about: 'King to safety in one move', steps: [
        { t: 'Castling moves two pieces at once: the king goes two squares sideways and the rook hops over him. Neither may have moved before. Move your king two squares.', fen: 'r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 1', goal: 'castle' },
        { t: 'You can\'t castle out of check, into check, or across a square that\'s attacked. The rook guards f1, so one side is closed. Castle on the other.', fen: at('5rk1/8/8/8/8/8/8/R3K2R', 'w KQ - 0 1'), goal: 'castle' },
      ] },
      { id: 'enpassant', name: 'En passant', piece: 'P', about: 'The strangest rule in chess', steps: [
        { t: 'Black\'s pawn just jumped two squares to slip past yours. For one move only, you may take it as if it had gone one square. Capture it.', fen: at('4k3/3p4/8/4P3/8/8/8/4K3', 'b - - 0 1'), lead: 'd7d5', play: 'e5d6', done: 'That\'s en passant, French for "in passing". Wait a move and the chance is gone.' },
      ] },
      { id: 'promotion', name: 'Promotion', piece: 'P', about: 'A pawn becomes something great', steps: [
        { t: 'Your pawn is one step away. Make it a queen.', fen: at('8/P6k/8/8/8/8/8/K7'), play: 'a7a8q' },
        { t: 'Once in a while a queen isn\'t best. Look at Black\'s king and queen. Which piece attacks both from f8?', fen: at('8/3q1P1k/8/8/8/8/7P/K7'), play: 'f7f8n h7g8 f8d7', done: 'A knight! Choosing something other than a queen is called underpromotion.' },
      ] },
    ] },

    { id: 'habits', name: 'Good habits', about: 'Win more games without knowing any theory.', lessons: [
      { id: 'centre', name: 'Take the centre', piece: 'P', about: 'The four squares that matter', steps: [
        { t: 'The four squares in the middle are the most important on the board. Pieces there reach everywhere.', fen: START, arrows: ['e2e4', 'd2d4'] },
        { t: 'Start the game by claiming the centre with a pawn.', fen: START, play: 'e2e4', or: ['d2d4'], done: 'Good. That also opens a path for the bishop and the queen.' },
      ] },
      { id: 'develop', name: 'Bring your pieces out', piece: 'N', about: 'Knights and bishops first', steps: [
        { t: 'Pieces at home do nothing. Bring out a knight or a bishop on every move you can. Try one that also attacks something.', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', play: 'g1f3', near: ['b1c3', 'f1c4'], nearly: 'That\'s a fine move. Now find the one that also attacks a pawn.', done: 'It develops and attacks e5 at once.' },
        { t: 'The knight is out. Bring your bishop to its most active square, aiming at f7. Only the king guards that pawn.', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', play: 'f1c4', near: ['f1b5'], nearly: 'Also a famous move! But now aim at f7.' },
        { t: 'Try not to move the same piece twice in the opening, and don\'t push pawns for no reason. Each move should bring out something new.', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4' },
      ] },
      { id: 'kingsafe', name: 'Keep your king safe', piece: 'K', about: 'Castle early', steps: [
        { t: 'The centre opens up fast, and the king doesn\'t want to be there. Get him to safety.', fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', play: 'e1g1', done: 'Safe king, active rook, one move. Aim to castle within your first ten moves.' },
        { t: 'After castling, leave the pawns in front of your king alone. They are his wall.', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQ1RK1 b kq - 0 5' },
      ] },
      { id: 'scholars', name: 'Stop the four-move mate', piece: 'q', about: 'Beat the trick everyone tries', steps: [
        { t: 'You\'re Black. White\'s queen and bishop both aim at f7, and mate is coming. Stop it and hit the queen at the same time.', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', play: 'g7g6 h5f3 g8f6', done: 'The attack is over, and your pieces are out while the queen has to run. That\'s why an early queen is a bad idea.' },
      ] },
      { id: 'checklist', name: 'Look before you move', piece: 'Q', about: 'Checks, captures, threats', steps: [
        { t: 'Before every move ask three things. Can I give check? Can I take something? What does my opponent want? Try it: something here is free.', drill: 'hangingPiece', n: 3 },
        { t: 'Now the other side of it: you\'re under fire. Find the move that keeps you alive.', drill: 'defensiveMove', n: 3 },
      ] },
    ] },

    { id: 'tactics', name: 'Tactics', about: 'Forks, pins, skewers and all the other tricks.', lessons: [
      { id: 'hanging', name: 'Free pieces', piece: 'n', about: 'Take what isn\'t protected', steps: [
        { t: 'A piece nobody protects is "hanging". Most games between beginners are decided by who spots them. Find the free one.', drill: 'hangingPiece', n: 6 },
      ] },
      { id: 'fork', name: 'The fork', piece: 'N', about: 'One piece attacks two', steps: [
        { t: 'A fork attacks two things at once, and only one can get away. Knights are masters of it. Hit the king and the rook together.', fen: at('r3k3/8/8/3N4/8/8/8/4K3'), play: 'd5c7 e8d7 c7a8', done: 'The king has to move, and the rook is yours.' },
        { t: 'Even a pawn can do it.', fen: at('4k3/8/8/2n1n3/8/8/3P4/7K'), play: 'd2d4', done: 'One little pawn against two knights, and it wins one of them.' },
        { t: 'Now in real games. Look for a square that hits two targets.', drill: 'fork', n: 8 },
      ] },
      { id: 'pin', name: 'The pin', piece: 'B', about: 'Stuck in front of something bigger', steps: [
        { t: 'The knight can\'t move, because the king stands behind it. It\'s pinned. A pinned piece is a target, so attack it again with something cheap.', fen: at('3k4/2p5/3n4/8/2P5/8/8/3R2K1'), play: 'c4c5', done: 'It can\'t run, so you win it.' },
        { t: 'You can also make a pin yourself. Queen and king are on the same line.', fen: at('4k3/pp3ppp/8/4q3/8/8/5PPP/3R1K2'), play: 'd1e1', done: 'The queen can\'t leave the line. A rook for a queen is a great deal.' },
        { t: 'Now from real games.', drill: 'pin', n: 6 },
      ] },
      { id: 'skewer', name: 'The skewer', piece: 'R', about: 'A pin turned around', steps: [
        { t: 'In a skewer the big piece is in front. It has to move, and you take what\'s behind it. Check the king.', fen: at('8/8/8/3k3q/8/8/8/R5K1'), play: 'a1a5 d5d4 a5h5' },
        { t: 'Bishops do it along diagonals.', fen: at('7r/8/8/4k3/8/8/6P1/2B3K1'), play: 'c1b2 e5e4 b2h8' },
        { t: 'Now from real games.', drill: 'skewer', n: 6 },
      ] },
      { id: 'discovered', name: 'Discovered attack', piece: 'R', about: 'Step aside and surprise them', steps: [
        { t: 'Your knight stands in front of your rook. Move the knight and the rook gives check, so the knight gets a free move. Use it on something valuable.', fen: at('1q2k3/8/8/4N3/8/8/8/4R1K1'), play: 'e5c6 e8f7 c6b8', done: 'Two threats with one move. Hard to defend against.' },
        { t: 'Now from real games.', drill: 'discoveredAttack', n: 6 },
      ] },
      { id: 'double', name: 'Double check', piece: 'K', about: 'Only the king can answer', steps: [
        { t: 'In a double check two pieces give check at once. Blocking or capturing can\'t stop both, so the king must move. This finish was played in 1910. First, give up your queen!', fen: 'rnb1kb1r/pp3ppp/2p5/4q3/4n3/3Q4/PPPB1PPP/2KR1BNR w kq - 0 9', play: 'd3d8 e8d8 d2g5 d8c7 g5d8', done: 'Réti beat Tartakower with it in eleven moves.' },
        { t: 'Now from real games.', drill: 'doubleCheck', n: 5 },
      ] },
      { id: 'defender', name: 'Remove the defender', piece: 'R', about: 'Take the guard, then the prize', steps: [
        { t: 'If a piece is protected, look at who protects it. Get rid of the guard first.', drill: 'capturingDefender', n: 6 },
      ] },
      { id: 'deflection', name: 'Deflection', piece: 'Q', about: 'Pull a piece off its job', steps: [
        { t: 'A piece with an important job can be lured away from it. Ask what each defender is doing, then give it something else to do.', drill: 'deflection', n: 6 },
      ] },
      { id: 'attraction', name: 'Attraction', piece: 'k', about: 'Drag a piece to a bad square', steps: [
        { t: 'Sometimes you give up a piece just to pull the king or queen onto a worse square. What happens after they take?', drill: 'attraction', n: 6 },
      ] },
      { id: 'trapped', name: 'Trapped pieces', piece: 'b', about: 'Nowhere to go', steps: [
        { t: 'A piece with no safe squares is as good as lost. Find the one that can\'t escape and attack it.', drill: 'trappedPiece', n: 6 },
      ] },
      { id: 'between', name: 'The in-between move', piece: 'N', about: 'Not so fast', steps: [
        { t: 'Everyone expects you to take back. First look for something stronger, like a check, and take back later.', drill: 'intermezzo', n: 5 },
      ] },
      { id: 'sacrifice', name: 'Sacrifices', piece: 'Q', about: 'Give something, get more', steps: [
        { t: 'A real sacrifice isn\'t a gamble. You give up material because you\'ve seen what comes next. Look at the forcing moves first.', drill: 'sacrifice', n: 5 },
      ] },
    ] },

    { id: 'mates', name: 'Checkmates', about: 'Patterns that finish the game.', lessons: [
      { id: 'mate1', name: 'Mate in one', piece: 'Q', about: 'Finish it now', steps: [
        { t: 'There\'s a checkmate in one move. Look at every check.', drill: 'mateIn1', n: 8 },
      ] },
      { id: 'backrank', name: 'Back rank mate', piece: 'R', about: 'Shut in by their own pawns', steps: [
        { t: 'A castled king with no way out behind his pawns is weak on the last row. That\'s where rooks and queens strike.', drill: 'backRankMate', n: 6 },
        { t: 'To avoid it yourself, give your king some air with one quiet pawn move.', fen: at('6k1/5ppp/8/8/8/8/r4PPP/1R4K1'), arrows: ['h2h3'] },
      ] },
      { id: 'smothered', name: 'Smothered mate', piece: 'N', about: 'The knight\'s masterpiece', steps: [
        { t: 'When a king is surrounded by his own pieces, a knight can mate all alone.', drill: 'smotheredMate', n: 5 },
      ] },
      { id: 'ladder', name: 'The ladder', piece: 'R', about: 'Two rooks, step by step', steps: [
        { t: 'Two rooks push the king to the edge like climbing a ladder. One holds a row, the other checks on the next. If the king comes close, slide a rook to the far side. Play it out.', fen: at('8/8/8/4k3/8/8/R7/1R4K1'), win: true },
      ] },
      { id: 'queenmate', name: 'King and queen', piece: 'Q', about: 'The mate you\'ll need most', steps: [
        { t: 'The queen can\'t mate alone. Use her to make the king\'s box smaller, bring your king over to help, and watch out for stalemate. Play it out.', fen: at('8/8/8/4k3/8/8/8/3QK3'), win: true },
      ] },
      { id: 'mate2', name: 'Mate in two', piece: 'N', about: 'One move deeper', steps: [
        { t: 'Mate in two. The first move is forcing, so there\'s only a little to work out. See the end before you start.', drill: 'mateIn2', n: 6 },
      ] },
    ] },

    { id: 'endings', name: 'Endgames', about: 'Fewer pieces, and every move counts.', lessons: [
      { id: 'square', name: 'Can the king catch it?', piece: 'P', about: 'The square of the pawn', steps: [
        { t: 'You\'re Black. Draw a square from the pawn to the last row. If your king can step into it, he catches the pawn. Step in!', fen: at('8/8/8/8/P4k2/8/8/7K', 'b - - 0 1'), play: 'f4e5', or: ['f4e4'], done: 'You\'re inside the square, so the pawn never makes it.' },
      ] },
      { id: 'opposition', name: 'The opposition', piece: 'K', about: 'Kings face to face', steps: [
        { t: 'You\'re White. Your king is ahead of the pawn, on the sixth row, and that always wins. Step to the side and escort the pawn home.', fen: at('4k3/8/4K3/4P3/8/8/8/8'), play: 'e6d6 e8d8 e5e6 d8e8 e6e7 e8f7 d6d7', or: ['e6f6'], done: 'The pawn can\'t be stopped any more.' },
        { t: 'Now you\'re Black and want a draw. When kings face each other with one square between them, whoever has to move gives way. Make it White\'s problem.', fen: at('4k3/8/8/4K3/4P3/8/8/8', 'b - - 0 1'), play: 'e8e7', done: 'That\'s called having the opposition. It saves half a point, every time.' },
      ] },
      { id: 'breakthrough', name: 'Pawn breakthrough', piece: 'P', about: 'Give two to queen one', steps: [
        { t: 'Three pawns face three. Somebody is getting a queen. Push the one in the middle!', fen: at('8/ppp5/8/PPP5/6k1/8/8/6K1'), play: 'b5b6 a7b6 c5c6 b7c6 a5a6', done: 'Nothing can stop that pawn. In pawn endings, look for this trick first.' },
        { t: 'Now from real games.', drill: 'pawnEndgame', n: 5 },
      ] },
      { id: 'queening', name: 'Making a queen', piece: 'P', about: 'Get that last step', steps: [
        { t: 'Your pawn is close. Clear the way, or use the threat of a new queen.', drill: 'promotion', n: 5 },
      ] },
      { id: 'rookmate', name: 'King and rook', piece: 'R', about: 'Slow, but certain', steps: [
        { t: 'Shut the king in a box with your rook, then bring your king up. When the kings stand face to face, a check pushes him back a row. You have fifty moves. Take your time.', fen: at('8/8/8/8/4k3/8/8/R3K3'), win: true },
      ] },
      { id: 'lucena', name: 'Build a bridge', piece: 'R', about: 'The most famous rook ending', steps: [
        { t: 'Your king is stuck in front of his own pawn. First chase Black\'s king away, then bring your rook to the fourth row. It will be a shield later.', fen: at('1K6/1P1k4/8/8/8/8/r7/2R5'), play: 'c1d1 d7e7 d1d4 a2a1 b8c7 a1c1 c7b6 c1b1 b6c6 b1c1 c6b5 c1b1 d4b4', done: 'The rook blocks the last check, and the pawn queens. This is the Lucena position. Everybody who plays chess for long needs it one day.' },
      ] },
    ] },

    { id: 'openings', name: 'Openings', about: 'Learn a line with your coach, then play it from memory.', lessons: [
      { id: 'italian', name: 'Italian Game', side: 'w', about: 'Simple, active, great to start with', steps: [{ side: 'w', line: line(`e4 Take the centre and open the way for your bishop. | e5
        | Nf3 Develop and attack e5. | Nc6 | Bc4 The Italian bishop. It looks straight at f7, the weakest square Black has. | Bc5
        | c3 Quiet, but it prepares d4 with a big centre. | Nf6 | d3 Protect e4 first. This slow setup is what strong players use today. | d6
        | O-O King safe, rook ready. | O-O | Re1 Support the e-pawn. Next, bring the b1 knight around by d2 and f1 to g3.`) }] },
      { id: 'ruy', name: 'Ruy Lopez', side: 'w', about: 'Five hundred years old and still the best', steps: [{ side: 'w', line: line(`e4 The centre, as always. | e5 | Nf3 Attack e5. | Nc6
        | Bb5 The Spanish bishop. It leans on the knight that protects e5. | a6 | Ba4 Step back and keep the pressure. | Nf6
        | O-O You can leave e4 hanging, because you'll win the pawn back. | Be7 | Re1 Now e4 really is protected. | b5
        | Bb3 The bishop finds a new line, towards f7. | d6 | c3 Make a home for the bishop on c2 and prepare d4.`) }] },
      { id: 'scotch', name: 'Scotch Game', side: 'w', about: 'Open the centre at once', steps: [{ side: 'w', line: line(`e4 Start in the centre. | e5 | Nf3 Attack e5. | Nc6 | d4 No waiting. Open the position on move three. | exd4
        | Nxd4 Your knight sits proudly in the middle. | Nf6 | Nxc6 Trade, so your e-pawn can run. | bxc6 | e5 Chase the knight. | Qe7
        | Qe2 Protect the pawn. It looks odd, but Black's queen is just as much in the way. | Nd5 | c4 Hit the knight again and gain space.`) }] },
      { id: 'kingsgambit', name: 'King\'s Gambit', side: 'w', about: 'Old-school attacking chess', steps: [{ side: 'w', line: line(`e4 You know this one. | e5 | f4 The gambit! Offer a pawn to open the f-file and take over the centre. | exf4
        | Nf3 First stop the queen check on h4. | g5 | h4 Break up the pawns before they settle. | g4 | Ne5 Jump into the centre and eye f7 and g4. | Nf6
        | Bc4 Everything points at f7. | d5 | exd5 Open lines are what you paid for. | Bd6 | d4 A strong centre, and your bishop on c1 wakes up. Never slow down in a gambit.`) }] },
      { id: 'queensgambit', name: 'Queen\'s Gambit', side: 'w', about: 'The solid way to play for a win', steps: [{ side: 'w', line: line(`d4 The other great first move. This pawn is protected from the start. | d5 | c4 Offer a pawn on the side to win the centre. It's not a real gambit, because you get it back. | e6
        | Nc3 More pressure on d5. | Nf6 | Bg5 Pin the knight that guards d5. | Be7 | e3 Solid. Your bishop on f1 can come out now. | O-O | Nf3 Develop. | Nbd7
        | Rc1 Rooks belong on files that will open, and the c-file will.`) }] },
      { id: 'london', name: 'London System', side: 'w', about: 'The same easy setup every time', steps: [{ side: 'w', line: line(`d4 Start with the queen's pawn. | d5 | Bf4 The London bishop. Bring it out before the pawns lock it in. | Nf6 | e3 A little pyramid of pawns. | c5
        | c3 The pyramid is complete, and d4 is rock solid. | Nc6 | Nd2 This knight heads for f3 or helps with e4. | e6 | Ngf3 Now the other one. | Bd6
        | Bg3 Let them trade if they want. It opens the h-file for you.`) }] },
      { id: 'vienna', name: 'Vienna Gambit', side: 'w', about: 'A surprise with real bite', steps: [{ side: 'w', line: line(`e4 Centre. | e5 | Nc3 The Vienna. It looks quiet, but f4 is coming. | Nf6 | f4 Now! If Black takes, e5 kicks the knight all the way home. | d5
        | fxe5 Take. | Nxe4 | Nf3 Develop and cover h4. | Be7 | d4 Build the big centre. | O-O | Bd3 Point at the king and challenge the knight.`) }] },
      { id: 'caro', name: 'Caro-Kann', side: 'b', about: 'Black against e4: solid as a rock', steps: [{ side: 'b', line: line(`e4 | c6 Prepare d5. If they take, you take back with a pawn. | d4 | d5 Challenge the centre. | Nc3 | dxe4 Trade off their centre pawn. | Nxe4
        | Bf5 The whole point of the Caro-Kann: this bishop gets out, and it does it with an attack on the knight. | Ng3 | Bg6 Step back, still on the good diagonal. | h4 | h6 Make a hole for the bishop, or h5 would trap it. | Nf3
        | Nd7 Stop a knight from landing on e5. | h5 | Bh7 Safe and sound. | Bd3 | Bxd3 Trade it off. | Qxd3 | e6 A solid wall. Finish with Ngf6, Be7 and castle.`) }] },
      { id: 'sicilian', name: 'Sicilian Defence', side: 'b', about: 'Black against e4: play to win', steps: [{ side: 'b', line: line(`e4 | c5 Fight for d4 from the side. The game won't be symmetrical, and that means chances for both. | Nf3 | d6 Cover e5 and open the way for the bishop. | d4
        | cxd4 Trade a side pawn for a centre pawn. That's a good deal for you. | Nxd4 | Nf6 Develop and attack e4. | Nc3 | a6 The Najdorf. This small move keeps everything off b5 and prepares b5 yourself. | Be2
        | e5 Kick the knight out of the centre. | Nb3 | Be7 Develop and get ready to castle. | O-O | O-O King safe. Now play on the c-file and with b5.`) }] },
      { id: 'french', name: 'French Defence', side: 'b', about: 'Black against e4: let them come', steps: [{ side: 'b', line: line(`e4 | e6 Prepare d5 with support. | d4 | d5 Hit the centre. | e5 | c5 They've locked the middle, so attack the bottom of the chain. That's the French plan in one move. | c3
        | Nc6 More pressure on d4. | Nf3 | Qb6 The queen joins in and looks at b2 too. | Be2 | cxd4 Open the file. | cxd4 | Nge7 The knight goes to f5 next, and d4 is attacked again.`) }] },
      { id: 'kingsindian', name: 'King\'s Indian', side: 'b', about: 'Black against d4: castle, then attack', steps: [{ side: 'b', line: line(`d4 | Nf6 Stop e4 for a moment. | c4 | g6 Make room for the bishop. | Nc3 | Bg7 This bishop is the soul of the opening. | e4 | d6 Let them have the centre. You'll hit it soon. | Nf3
        | O-O King first. | Be2 | e5 Now strike! | O-O | Nc6 Attack d4 and ask them to decide. | d5 | Ne7 The knight goes round to the kingside. Next come Nd7 and f5, and then you attack the king.`) }] },
      { id: 'alien', name: 'Alien Gambit', side: 'w', coach: 'alien', about: 'Witty Alien\'s home planet', steps: [{ side: 'w', line: line(`e4 Launch sequence started. | c6 | d4 Own the centre. | d5 | Nc3 Protect e4 and wait for them to take. | dxe4 | Nxe4 Take back. So far it's a normal Caro-Kann. Not for long. | Nf6
        | Ng5 Everybody trades on f6. We don't. Look at f7. | h6 | Nxf7 There it goes! A whole knight, just to drag the king out. The computer hates it. Humans hate defending it. | Kxf7
        | Nf3 Reinforcements. e5 with check is the next stop. | Bf5 | Ne5+ Check! The king has to walk again. | Kg8 | Bc4+ Every piece comes with a threat. Material doesn't matter if their king never sleeps.`) }] },
    ] },
  ];

  const LESSONS = COURSE.flatMap((c) => c.lessons.map((l) => Object.assign(l, { chapter: c })));
  root.Course = { chapters: COURSE, lessons: LESSONS, byId: (id) => LESSONS.find((l) => l.id === id), START };
  if (typeof module !== 'undefined') module.exports = root.Course;
})(typeof self !== 'undefined' ? self : globalThis);
