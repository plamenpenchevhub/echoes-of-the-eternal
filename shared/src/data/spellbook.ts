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
};
