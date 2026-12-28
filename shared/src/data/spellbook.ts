import type { AbilityId } from './abilities';
import type { ClassId } from './progression';

/** A spell's story comes in three pages: when you learn it, at rank 3 and at rank 5. The last page gives its true name. */
export interface SpellStory { trueName: string; pages: [string, string, string] }
export const PAGE_RANKS = [1, 3, 5] as const;
/** How many pages a spell of this rank has opened. */
export const pagesOpen = (rank: number) => PAGE_RANKS.filter((r) => rank >= r).length;

/** Each class has a story of its own, and one person in Hollowmere who can tell it. */
export const CALLINGS: Record<ClassId, { name: string; teacher: string; text: string }> = {
  templar: { name: 'The Borrowed Dawn', teacher: 'ysolde', text: 'The light is not yours. Sister Ysolde knows who lends it.' },
  arcanist: { name: 'The Unpaid Words', teacher: 'maren', text: 'Every spell is a word torn out of one old contract. Elder Maren has read what is left of it.' },
  ranger: { name: 'The Last Warden', teacher: 'guard1', text: 'The wood had a keeper once. Bram at the gate was meant to be the next one.' },
  nightblade: { name: 'The Thin Hand', teacher: 'milo', text: 'There are gaps in the world that a thin person can stand in. Milo sells fish now, and does not talk about it.' },
  bloodweaver: { name: "The Cook's Craft", teacher: 'dobrava', text: 'The oldest houses never did their own cooking. Dobrava\'s family did, and took notes.' },
  warden: { name: 'The Morning Promise', teacher: 'anwen', text: 'Somebody has to still be here tomorrow. Anwen\'s mother was one of those who were.' },
  soulbinder: { name: 'The Names She Keeps', teacher: 'ysolde', text: 'The dead do not want much. Sister Ysolde has a list.' },
  reaver: { name: 'The Red Ledger', teacher: 'hakon', text: 'Every blow is a debt, and every debt has a name. Hakon keeps the book.' },
};

export const SPELLBOOK: Record<AbilityId, SpellStory> = {
  holy_strike: { trueName: 'I Am Here', pages: [
    'The first thing any Templar learns is to hit something and mean it. The light on the blade is only the meaning, showing.',
    'You notice it now: the glow arrives a little before the sword does. It is not following you. It has been going first, all this time, to see whether it is safe.',
    'In the old script it is three words long. The first Templar said them to a frightened child in the dark, and afterwards to everything that came through the door. I am here.'] },
  shield_bash: { trueName: 'Not This One', pages: [
    'There is no holiness in it at all. Ysolde says the old Templars were rather embarrassed about this one and used it constantly.',
    'It lands best when there is somebody behind you. You have tried it alone and you have tried it with a friend at your back, and it is not the same blow.',
    'Eleven dents in half a shield, all on the left side. You understand them now. He was never blocking for himself. He was saying, eleven times: not this one.'] },
  healing_light: { trueName: "Joan's Hands", pages: [
    'Ask, and somebody who has no more use for their own warmth will lend you a little. You have lit their candles. They remember you.',
    'It has begun to feel like particular people. A brisk one, for cuts. A slow one, with a farmer\'s hands, for anything broken. You have caught yourself saying thank you out loud.',
    'The brisk one is Joan Weir, who went back for the children. She never got to finish. Every wound you close is one more that she got to in time.'] },
  divine_shield: { trueName: 'The Left Side', pages: [
    'You found half of a shield in the grass. This is the other half. It was never made of steel.',
    'For six seconds you are standing where Ser Aldric stood, and the blows arrive tired, as if they had come thirty years to reach you.',
    'He is not protecting you. He would not be so rude. He has only taken up his old place on your left, and he is very glad of the company.'] },
  consecration: { trueName: 'Not One Step', pages: [
    'Somebody once decided, on a piece of ground no bigger than a kitchen, that this was far enough. The ground still agrees with him.',
    'Where you have used it, the grass comes back first. There are little green circles all over Eldoria now, and you could walk home along them.',
    'The first Templar said it at the crypt door, and it held for four hundred years. It was only ever a promise about his feet. Not one step.'] },

  arcane_bolt: { trueName: 'And', pages: [
    'The smallest word there is, thrown hard. Maren says that every reader starts with it and that most of them should have stopped there.',
    'It never runs out, and lately you have wondered why. A word that costs nothing is a word that someone else has already paid for.',
    'It means AND. The contract is full of it: his crown, AND their breath, AND their names. You tore out the joints first. No wonder it has started to come apart.'] },
  fireball: { trueName: 'Hearth', pages: [
    'In the common tongue it is a spell for burning men alive. In the old one it is a noun, and a homely one.',
    'You held it back for a moment today, in your palm, before you let it go. It smelled of bread.',
    'HEARTH. Every fireplace in Vael was signed away on one line, four thousand of them, and they have been trying to get home ever since. You cannot give them back. You can at least let them burn for something.'] },
  frost_nova: { trueName: 'Cold Keeps What Is', pages: [
    'Three scratches on three old walls, and a village that by rights should have fallen down a century ago. You have only borrowed the sentence. Put it back when you are done.',
    'It does not freeze them. You saw it clearly today. It persuades them, for five seconds, that it is still a moment ago.',
    'Maren\'s grandmother wrote it on the walls the night the first winter came with no harvest. Cold keeps what is. Everyone she loved is in that sentence, and it has not melted yet.'] },
  arcane_shield: { trueName: 'Skin', pages: [
    'He wrote it on himself because the page would not hold it. It itches. That is how you know it is working.',
    'When it breaks, you feel it flinch. You have started to thank it, and to choose which blows are worth its trouble.',
    'SKIN was in the contract too, as an item, with a quantity. You have taken it out of the list and put it back where it belongs, around somebody who is alive.'] },
  lightning_strike: { trueName: 'Paid In Full', pages: [
    'The sky keeps accounts as well, and it is much quicker to settle them. You point. It pays.',
    'There is a moment before it falls when everything around you holds its breath. It is not fear. It is the silence of a room in which a signature is drying.',
    'The gods sent it on the last night of Vael, at the king, and it struck the school instead, because that was where the ink was. It has been trying to deliver that bolt ever since. PAID IN FULL. You will know him when you see him.'] },

  swift_shot: { trueName: 'Go And See', pages: [
    'Draw, breathe, let go. Bram taught it to you in a minute, and said that the next thirty years were for the breathing.',
    'You no longer look at the arrow. You look at the place, and the arrow, which is curious by nature, goes to find out.',
    'Wardens never called it shooting. In their talk the word for it was the one they used for young dogs. Go and see.'] },
  venom_arrow: { trueName: 'What Is Owed To Foxes', pages: [
    'Nightshade, pressed at new moon. The wood will always lend you its teeth. It will not ask what for, so you had better ask yourself.',
    'You found the plant it comes from, growing thick on an old grave, with fox tracks all around. They come and sit there. They seem to be keeping something company.',
    'It is not a poison. It is a memory, of every trap and snare and winter, given to one creature at a time so that it knows. The foxes asked for it. Sorrel only wrote it down.'] },
  bramble_snare: { trueName: 'Please Wait', pages: [
    'You untied one thorn, and the wood noticed. Now, when you ask, it ties the knot for you.',
    'Today it let a hare go. The roots opened, politely, and closed again on the thing that had been chasing it. You had not asked it to. You had only been thinking it.',
    'The wood does not hold on in anger. It is very old, and everything goes by it so quickly. The word is not HOLD. It is closer to: please, wait a little.'] },
  winds_grace: { trueName: "Sorrel's Coat", pages: [
    'Her cloak was still warm. Put it on your shoulders without touching it, and run.',
    'Blows slide off it. Not because it is strong, but because it is never quite where you are. You have begun to smell rain and pipe smoke whenever it settles.',
    'She was the fastest thing in the Gloamwood, and she stopped only once, to go back for a boy with a twisted ankle. Bram has never told you that. The coat has.'] },
  rain_of_arrows: { trueName: 'Forty And One', pages: [
    'Forty arrows, straight up. After that it is out of your hands, which is rather the point.',
    'You have counted. You send up forty, and forty-one come down.',
    'The last arrow is hers. She loosed it on her last evening, and it has been up there ever since, waiting for thirty years to fall beside somebody who trusted the sky as much as she did.'] },

  cleave: { trueName: 'Good Morning', pages: [
    'Hakon says there is no secret to it. Stand wide, swing wide, and apologise to nobody.',
    'The Red Ledger opened every fight with this one. You have the rhythm of it now: not a blow so much as a door being pushed open for other people.',
    'Runa used to say it as she swung. It was a joke, then it was a habit, then it was what the whole company shouted. Forty voices, over the shields: GOOD MORNING.'] },
  rend: { trueName: 'Interest', pages: [
    'A small cut that goes on asking. It is the cheapest thing in the book, and the most expensive.',
    'Everything bleeds at its own pace. You have learned to walk away and let the sum work itself out.',
    'Varrik kept the accounts, and he named it. A debt that you do not pay today, he said, is only a wound with manners. He had a great many of them by the end.'] },
  blood_howl: { trueName: 'All Our Names', pages: [
    'Three tallies on three posts, and you read them aloud. That was all it took. Something in your chest stood up to be counted.',
    'It is not one voice. If you listen while it leaves you, there is a low one and a cracked one in it, and a woman laughing.',
    'It is the roll call. Before each fight the Red Ledger shouted every name in the company, the dead ones first. As long as somebody is shouting, nobody has been struck off.'] },
  crimson_feast: { trueName: 'My Round', pages: [
    'Runa cut a man down on the west road with one arm, while bleeding to death out of the other, and then walked nine miles. Hakon has only now told you how.',
    'It gives you back what you are owed, and no more. You tried being greedy once. It closed its hand.',
    'She would never let anybody else pay. Not for ale, not for bread, not in the end. When your wounds close, and you hear a coin ring on a table that is not there, that is Runa. My round.'] },
  whirlwind: { trueName: 'Nobody Behind Me', pages: [
    'One heel mark in a clean circle, and forty broken men around it. Put your heel there. Turn.',
    'You found out today that it only works with your eyes open. You have to see each one of them. That is the price, and it is a fair price.',
    'She did it so that two fools could get clear. Turning like that, you cannot run and you cannot look back, and you never learn whether it worked. It worked. One of them mends pots in Hollowmere.'] },

  verdict: { trueName: 'Think Again', pages: [
    'The oldest prayer in the book, and the only one that begins with a question. Three, in fact. It waits politely while you answer them.',
    'You tried to hurry it today. It gave you a small, sad flicker, like a candle being tactful. Then you did it properly, and the chapel bell rang, a mile away.',
    'The first Templar never meant it for enemies. He said it to himself, every evening, before he judged anyone. Held? Blessed? Guarded? And if the answer was no: think again.'] },
  answering_shield: { trueName: 'I Heard You', pages: [
    'Everything that wants to hurt you has to tell you so first. It is a sort of manners. The shield has been listening all along.',
    'Your hands have stopped shaking in the moment before it lands. You have begun to hear what is in the blow: mostly fear, and in the big ones, mostly loneliness.',
    'Ser Aldric stood on the north road, and sixty people ran, and he gave back every single thing the dead had to say to him. Not in anger. It was just that somebody ought to answer. I heard you.'] },
  road_of_light: { trueName: 'This Way Home', pages: [
    'A lantern, a walk, and a look over your shoulder. What was dark between here and there is not dark any more.',
    'You noticed that the light runs from the lantern to you, and not the other way. It is not you who lights the road. Somebody at the far end is holding up a lamp, to see who is coming.',
    'It was never a weapon. On the night of the sixty, Ysolde ran down this road in the pitch black, and there was a light behind her all the way, though the man who held it had fallen an hour before. This way. This way home.'] },

  final_sentence: { trueName: 'Therefore', pages: [
    'One word is a noise. Two words are an opinion. Three words, in the right order, and even the dead have to sit down and listen.',
    'You have started to hear the sentence before you write it. That is not talent, says Maren. It is what other people call thinking, and she is delighted that you have taken it up.',
    'The last line of the contract was never signed. It says THEREFORE, and then there is a space. For four hundred years every reader has been too frightened to fill it in. You do it several times a day now, on wolves.'] },
  mirror_page: { trueName: 'Your Own Words', pages: [
    'A blank page is the strongest thing a reader owns. It has not agreed to anything yet.',
    'You have a little pile of them now, covered in other people\'s violence. The handwriting is dreadful. They all say more or less the same thing, and they all dot it with the same hard stop.',
    'The tenth reader held one up to the King himself, once, at Vael. It is why he had to leave. The King read what was on it, and it was only what he had just said. He has not been able to look into a mirror since.'] },
  falling_star: { trueName: 'Look Up', pages: [
    'There are several thousand of them, and nobody was using this one. It is on its way. You might like to move.',
    'It does not fall because you are strong. It falls because you asked, and it has been so very bored. It would come down for a child. Please do not tell any children.',
    'South of the village there is a hollow where one came down before anyone was born. The oldest word in the language is scratched on a stone there. It is not a spell, and it is not a prayer. It is just what one person shouted to another, in time. LOOK UP.'] },

  forty_first_arrow: { trueName: 'The One You Keep', pages: [
    'You carry forty. You have used forty. Put your hand back all the same, slowly, and do not look.',
    'It has never come when you were in a hurry. You tried to trick it, by being in a hurry quietly. It knew.',
    'It is always the same arrow. There is a nick in the shaft, where a boy with a twisted ankle once dropped it, and she told him that it did not matter. She has kept it for you ever since. She keeps it for anybody who takes the time.'] },
  fox_step: { trueName: 'Some Leaves', pages: [
    'The fox does not run away. The fox is simply no longer part of the conversation.',
    'Today you watched one do it, on purpose, twice, looking at you the whole time. You are nearly sure that it was a lesson. You are quite sure that it was laughing.',
    'Greymaw never caught her. In the end he used to bring her things, and leave them where she had been: a bone, a glove, half a fish. He is still doing it. That is what some of those leaves are for.'] },
  briar_line: { trueName: 'Mind The Step', pages: [
    'From here to there. The briars do the rest. They like to be given a job with a beginning and an end.',
    'You have started to see the lines that are there already: where deer go, where water goes, where frightened people go. You hardly need to tie anything. You only have to agree with one.',
    'Sorrel tied one across the wood on her last evening, from the big oak to the falls, and then she stood in front of it instead of behind. The black did get past her. It never got past the line. Somebody has been mending it. The knots are very small, and very neat, and there is fox hair in them.'] },

  red_reckoning: { trueName: 'Do The Sum', pages: [
    'It takes from you first. Hakon says that is how you can tell an honest weapon.',
    'You know the feeling now, just before it is worth it: a sort of click, like a purse closing. You have also learned what it feels like when it was not worth it. That one is quieter.',
    'On the last page Runa did a sum. On one side it says: me. On the other side it says: Hakon, Varrik. She has underlined it twice, and next to it, in very small writing, there is one word. Cheap.'] },
  open_guard: { trueName: 'Go On, Then', pages: [
    'Put your arms down. No, all the way down. Now smile. It is astonishing what people will do when you smile at them.',
    'Half of it is yours. You no longer mind that. It is the half that tells you that you were there.',
    'Varrik did it for the last time on the north road, with a broken man over his shoulder, in front of forty of the dead, and he was crying so hard that he could not see them. He was still grinning. They hesitated. It was long enough.'] },
  shared_debt: { trueName: 'All Of Us', pages: [
    'There is a red thread between any people who stand close together. All that you have done is pull it tight.',
    'When you cut one, the rest look down at themselves, surprised. You remember that look. You have worn it.',
    'There were three of them, and they swore it over bad ale: what is done to one is done to all of us. Then one died, and the other two have been dying of it for thirty years. It is the truest spell in the book. Do be careful whom you are standing next to.'] },

  shadow_strike: { trueName: 'Both At Once', pages: [
    'You go left, and your shadow goes right, and they can only watch one of you.',
    'It has stopped copying you. It waits for you to move, and then it does the sensible thing.',
    'You asked Milo which of the two cuts is yours. He said that Fen used to ask that. Both at once, that is the trick. You were never only one person.'] },
  umbral_daggers: { trueName: 'Three Small Regrets', pages: [
    'They are not made of anything. They are only the places where light had been going to be.',
    'You have never once had to pick them up again. They come back at dusk, with everything else.',
    'The Thin Hand threw one for each of them: one for the thing they took, one for leaving, one for not saying so. Three small regrets. They always find somebody.'] },
  crippling_cut: { trueName: 'You May Stay Here', pages: [
    'It is not a killing cut. It is a cut for getting home.',
    'They look down, and then they look at the distance between you, and you can see them do the sum.',
    'Fen used it on a watchman once, and sat with him till he had stopped being frightened, and then ran. You may stay here, she said. It hurts because she meant it.'] },
  veil_of_shadows: { trueName: 'Hold Your Breath', pages: [
    'Step sideways. Not that way. The other sideways.',
    'It is quiet in there, and never quite empty. Once, you heard someone trying not to laugh.',
    'Fen is four steps to the left. She has been there for thirty years, and she thinks that it has been a minute. Next time, you mean to tell her that it is safe. Hold your breath. Take her hand.'] },
  sanguine_bolt: { trueName: 'A Little Of Yours', pages: [
    'A needle and a thread. The needle goes out, the thread comes home, and it is not empty.',
    'You used to aim for the heart. Now you aim for wherever they are not using it.',
    'Marta wrote it on the side of a spice box: A LITTLE OF YOURS. It was how she asked to borrow a cup of sugar. She always gave it back.'] },
  siphon_life: { trueName: 'Down To The Last Guest', pages: [
    'Tie it on, and lean back. The houses drink. A cook decants.',
    'You have learned to feel when somebody is nearly empty. It feels like the end of a party.',
    'House Carrow taught that a guest should be finished. Marta taught that you stop at the last glass and walk him to his coach. Whichever of those you do, it is the same thread.'] },
  crimson_chains: { trueName: 'Before The Soup', pages: [
    'One length of his own thread, tied before the soup. He will not notice until he wants to get up.',
    'They strain against it, and it only gets warmer. It is their own strength that you are holding them with.',
    'For nine generations the cooks of House Carrow could have ended it on any evening. They had every one of them tied to his chair. They were waiting for somebody to be the first to stand up.'] },
  blood_pact: { trueName: 'You First', pages: [
    'The only rule in the craft that is worth anything. You start with your own.',
    'It stings less than it did. That worries you a little, and it ought to.',
    'The coachman signed it with his thumb, on the box, in the snow, and then he took his hat off after three hundred years and walked the other way. YOU FIRST. No house has ever been able to use this spell.'] },
  wild_cleave: { trueName: 'Mind Your Backs', pages: [
    'A low, wide sweep, as if you were clearing nettles from a path that somebody else will want to use.',
    'The grass bends before the blade gets there. It has seen this before.',
    'It is what a Warden shouts, before the swing. Not at the enemy. At the wrens. Mind your backs.'] },
  thornbind: { trueName: 'A Word With You', pages: [
    'The thorns were going that way already. You have only told them which ankles.',
    'They hold on to people very much like a child who does not want you to leave.',
    'A WORD WITH YOU, says the hedge. It has been trodden on by every army that has ever come through here, and it has remembered all of the boots.'] },
  natures_embrace: { trueName: 'Stop Hurrying', pages: [
    'You put your hand on the ground, and the ground, after thinking about it, puts its hand on you.',
    "Your heart slows down to something else's. It beats perhaps four times in an hour. It is not worried.",
    "Anwen's mother never called it a spell. She called it sitting down. Everything heals if it is let. STOP HURRYING. There will be a morning."] },
  spirit_companion: { trueName: 'One Of The Grandchildren', pages: [
    'It has moon in its coat, and it does not leave tracks, and it has already decided that you are its person.',
    "Other people's dogs lie down when it goes by. It is very gracious about it.",
    'Four women sat up all night with something old and tired, and it never forgot. ONE OF THE GRANDCHILDREN comes, when you whistle. The Beast has a great many. She sends you the one who asked.'] },
  soul_lance: { trueName: 'Tell Them From Me', pages: [
    'Somebody has something to say. You are only holding the door.',
    'They are getting better at it. One of them has begun to rhyme.',
    'It is everything that they did not have time to say, and it goes straight through armour because it was never meant for whoever is wearing it. TELL THEM FROM ME. You always do, afterwards, under your breath.'] },
  wraithcall: { trueName: 'Stay For Supper', pages: [
    'You ask, and one of them gets up. That is really all that there is to it. It is surprising how seldom anybody asks.',
    'They have started to argue about whose turn it is.',
    'Ysolde does it every evening with two extra bowls. STAY FOR SUPPER. Nobody dead has ever needed the soup. They need to be somebody who might have wanted it.'] },
  spirit_ward: { trueName: 'Behind Us, Dear', pages: [
    'They stand in front of you, shoulder to shoulder, in their good clothes.',
    'The blows go into them like stones into a lake. You can feel them wince, and close up again.',
    'Joan is always at the front, and she always says the same thing over her shoulder, brisk as a nurse: BEHIND US, DEAR. She has done this before.'] },
  soul_chains: { trueName: 'Everyone Who Ever Said It', pages: [
    'A name is a rope. You throw one end.',
    'You do not know their names, any of these poor furious things. It works all the same. Somebody knew them once.',
    'You are tied to EVERYONE WHO EVER SAID IT. It is the heaviest thing in the world, and it is the only thing that has ever pulled anyone out.'] },
  quiet_work: { trueName: 'You Were Never Here', pages: [
    'One cut. If it needs two, it was not quiet.',
    'You spend most of it walking. Round the light, round the noise, round whichever way it is looking.',
    'Milo says that Fen once robbed a man who was looking straight at her, and he thanked her for the company. YOU WERE NEVER HERE. You say it before you begin, and then you only have to make it true.'] },
  other_side: { trueName: 'After You', pages: [
    'There is a gap in front of every blow. It is exactly as wide as you are.',
    'You step in on one side of it and out on the other, and in between there is a very quiet room. You do not look round.',
    'It is a matter of manners, really. The blow wishes to be where you are, and so you say AFTER YOU, and let it go through first.'] },
  two_places: { trueName: 'Neither Of Them', pages: [
    'Take off your shadow and leave it standing. It knows what to do. It has watched you for years.',
    'For a moment there are two of you, and each of them is quite sure about the other.',
    'Whoever sewed up the world was in a hurry, and there are places where one side of the seam lies over the other. They ask which of the two is you. NEITHER OF THEM. That is why it works.'] },
  boiling_point: { trueName: 'Take It Off The Fire', pages: [
    'Everything has a heat at which it stops being polite.',
    'A thread to draw it out, a chain to hold it still, and a little of your own to show that you mean it. Then you turn up the flame.',
    'Marta wrote this one on the inside of a cupboard, where the family would not look. The recipe is one line long. TAKE IT OFF THE FIRE, it says, or do not, and stand well back.'] },
  red_cup: { trueName: 'For Whoever Needs It', pages: [
    'An empty cup, held out to somebody who means you harm. They never know what to do.',
    'It fills. You can feel the weight of what they wanted for you, and it is only a drink now.',
    'There are two hands on the cup, on the oldest crest of the house, before they filed one of them off. FOR WHOEVER NEEDS IT. Drink it or give it back. But never, ever leave it on the table.'] },
  even_trade: { trueName: 'What It Costs', pages: [
    'You put your wounds on the counter. It puts down its own. Somebody has a poor memory for prices.',
    'It has to be worse for you than for them, or the whole thing runs the wrong way. You found that out yourself. Nobody could have told you.',
    'The houses say that everything can be bought. The coachman knew better, and left his hat on the box. You say WHAT IT COSTS, out loud, and then you are the one who has to pay it. It is astonishing how few people will bid against you.'] },
  closing_hedge: { trueName: 'Mind Your Fingers', pages: [
    'A hedge does not attack anybody. It only grows, and does not see why it should stop.',
    'Roots for the feet, teeth for the heels, and you in the gap, being hit. It hates it when somebody hits you.',
    "Anwen's mother sewed the last gap by the gate in one winter, with the wolves on the other side. She used to sing to it. MIND YOUR FINGERS, it goes. That is the whole song."] },
  standing_stone: { trueName: 'You First', pages: [
    'You are a stone. It is very restful. Something large is about to discover it.',
    'The blow goes in at the shoulder and down through the boots. The ground thinks about it. Then it comes up somewhere else.',
    'There are stones in the Gloamwood that nobody put there. Children run round them, and wolves go the long way. YOU FIRST, they say, to anything that wants them to move. Nothing has ever gone first.'] },
  hold_ground: { trueName: 'Here', pages: [
    'Put the spear in. Stand next to it. That is all of it, and it is the hardest one in the book.',
    'With every breath you stay, there is a little more of you there. You begin to feel the edges of the hill.',
    'There are two footprints in the rock in the east, worn by a great many boots. Nobody carved a word over them. They thought that anyone who stood there would know it. HERE.'] },
  true_name: { trueName: 'I Know Who You Were', pages: [
    'Somewhere under all that noise it is a person, or was one, and somebody used to call it in for supper.',
    'You have to get close. Not with your feet. Two who knew it have to stand beside it, and it has to stop pulling for a moment, and listen.',
    'Ysolde has a face for this, when somebody shouts at her across a grave. She looks at them as if they had just come in out of the rain. I KNOW WHO YOU WERE. They nearly always sit down.'] },
  stand_in: { trueName: 'Let Me', pages: [
    'You look round for help, and somebody already has their hand on your arm, moving you to one side.',
    'It costs them nothing, they say. It costs them a little. You have learned to tell.',
    'Piet held a gate with no other name than that, and he has been waiting ever since for somebody to need a gate held. LET ME, he says. He is so pleased. You make sure to thank him by name.'] },
  quiet_field: { trueName: 'Good Evening', pages: [
    'Three candles. Inside them, nobody is in a hurry any more.',
    'They stop. They look about them, like people who have walked into a room and forgotten why.',
    'For four hundred years the stones have faced the crypt, and somebody has gone round at dusk and said GOOD EVENING to each. It is not a spell, Ysolde says. It is a habit. That is why it holds.'] },
  rift_step: { trueName: 'See Over', pages: [
    'Turn the page. You were on this side of it. Now you are on the other.',
    "For an instant there is a margin, and you are in it, and it is full of other people's notes.",
    'Somebody has written in the margin, over and over, in eleven hands: SEE OVER. You turn, and you see. The contract has a back.'] },
  arcane_nova: { trueName: 'In So Many Words', pages: [
    'All of them at once. They were never meant to be read together, and they do not like it either.',
    'You said it a little more slowly today, and it was twice as loud.',
    'A twelfth reader read the whole of it out, IN SO MANY WORDS, and it turned out that it did not amount to very much. That is the thing about contracts. They depend on nobody reading them aloud.'] },
  divine_reckoning: { trueName: 'All Of Them, All Together', pages: [
    'You ask who is there, and it is everybody. Every candle, every name, every hand that ever held a gate.',
    'It does not feel like power. It feels like a door opening on a warm room full of people who have just stopped talking and turned round.',
    'The first Templar said I. It took four hundred years for somebody to notice that it could be said as WE. All of them, all together. Not one step.'] },
  cataclysm: { trueName: 'And Therefore Nothing', pages: [
    'The last clause. Maren kept it from you for a while, and then she said that you may as well know what it was all for.',
    'Fire, for the hearths. Frost, for the winter that came after. Storm, for the bill. You read them in order. Order matters.',
    'AND THEREFORE NOTHING. That is how it ends. Eleven clever people wrote that at the bottom of the page and thought that it was a formality.'] },
  wild_hunt: { trueName: 'Every One Who Ever Drew', pages: [
    'You draw, and you hear forty other bows being drawn behind you. You know better than to look round.',
    'One of them always looses a moment after the rest. You have started to wait for it.',
    'Sorrel carried forty arrows. She counted forty-one. The last one is yours, and it has been in the air for thirty years, and EVERY ONE WHO EVER DREW is watching where it lands.'] },
  final_account: { trueName: 'Settled', pages: [
    'Everything that was ever taken from you, added up. It takes you about a second. You have been keeping count.',
    'The worse things are, the more there is to collect. Hakon says that this is no way to live. He says it quite fondly.',
    'You strike one line, right across the page, through all of it: the forty silver, the mule, the nine miles, the one who stayed. SETTLED. It has never been true yet. It is a little truer every time.'] },
  deaths_embrace: { trueName: 'There You Are', pages: [
    'You do not go to them. They have a shadow, and you were in it.',
    'They always turn round. They always look almost relieved.',
    'It is what Fen says when somebody finally takes her hand in the dark. THERE YOU ARE. Death says it too. It is only a matter of who gets there first.'] },
  crimson_dominion: { trueName: 'Nobody Leaves The Table', pages: [
    'For as long as you can hold it, every heart in the room is beating to your time.',
    'You can hear who had breakfast. You can hear who is sorry.',
    'The Blood Sovereigns ruled for an age with this, and it was never strength. They only knew that a whole room can be held by a cook who has locked the door. NOBODY LEAVES THE TABLE. Afterwards, do wash up.'] },
  wrath_of_the_ancients: { trueName: 'Good Morning', pages: [
    'It does not roar. It only looks up, a very long way off, and everything between you and it goes flat.',
    'Your footprints are too large. You try not to look back at them.',
    'A promise was made that somebody would be here in the morning. It has been a long night. The First Beast opens one eye, sees you, and says the only word that it has ever cared to learn. GOOD MORNING.'] },
  army_of_the_forgotten: { trueName: 'The Whole List', pages: [
    'You read it out from the top. You have hardly started, and they are already getting up.',
    'There is one at the end of the line who looks at you with such attention. You have no name for him. You nod. He nods.',
    'Nine hands wrote it, and yours is the tenth. THE WHOLE LIST, and those I could not find out, and those I got wrong. Nobody is forgotten who is on a list like that. That is why they come.'] },
};
