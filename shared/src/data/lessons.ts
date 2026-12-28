import type { ClassId } from './progression';
import type { DeepId } from './abilities';
import type { QuestDef } from './quests';
import { CALLINGS } from './spellbook';
import { NPC_BY_ID } from './npcs';

export type LessonId = `${'t' | 'a' | 'r' | 'v'}${6 | 7 | 8}`;
type Lesson = Pick<QuestDef, 'name' | 'offer' | 'progress' | 'complete' | 'summary'> & { lends: DeepId; label: string; count: number };
/** When each lesson opens, beside the one before it. */
const WHEN = ['q4', 'q5', 'q6'] as const, LEVEL = [4, 5, 6], XP = [60, 90, 120], GOLD = [15, 25, 40];
/** A lesson lends its spell at once, and ends when the spell has been used well, not merely used. */
const lessons = (letter: 't' | 'a' | 'r' | 'v', cls: ClassId, list: Lesson[]): [LessonId, QuestDef][] => list.map(({ label, count, ...s }, i) => {
  const id = `${letter}${i + 6}` as LessonId, giver = CALLINGS[cls].teacher, n = NPC_BY_ID[giver], none: [string, number][] = [];
  return [id, { ...s, id, cls, order: 60 + i, chapter: 'deep', giver, turnIn: giver, level: LEVEL[i], requires: i ? [WHEN[i], `${letter}${i + 5}` as LessonId] : [WHEN[0]], objectives: [{ type: 'well', ability: s.lends, label, count }], rewards: { xp: XP[i], gold: GOLD[i], points: 1, items: { templar: none, arcanist: none, ranger: none, reaver: none } }, marker: { x: n.x, z: n.z, r: 6 } }];
});

export const LESSON_QUESTS = Object.fromEntries([
  ...lessons('t', 'templar', [
    { name: 'Weigh It First', lends: 'verdict', label: 'Use Verdict with two or three omens', count: 2,
      offer: 'You are quick now. I have watched you from the chapel steps, and you are very quick, and I wonder if you have had a thought in weeks. There is an older prayer. It does nothing for people in a hurry. The light will ask you three things: is it held, does it stand on ground you have blessed, and are you guarded? Say yes to two of them, at least, before you ask it for a judgement.',
      summary: 'Use Verdict on an enemy with two omens or more: stunned, on your Consecration, or with Divine Shield on you.',
      progress: 'Bless the ground, then knock it silly, then ask. In that order, I should think, since a stunned thing does not stay stunned for long. The straw men by the north gate are very patient.',
      complete: 'There. You stopped and thought, and you were not even late. Ser Aldric used to stand quite still in the middle of a fight, with a face like a man doing sums. We thought that he was praying. He was. It is the same thing.' },
    { name: 'Let It Come', lends: 'answering_shield', label: 'Answer heavy attacks with Answering Shield', count: 2,
      offer: 'Everyone wants to know how to hit. Nobody asks me how to be hit. Look at the big ones: the dead, the bandits, that dreadful knight. Every third blow or so they put their whole back into it, and the ground turns red where it will fall. That is not a threat, you know. That is a gift, badly wrapped. Stand there. Wait. Then give it back.',
      summary: 'Raise Answering Shield just before a heavy attack lands, the kind that marks the ground in red. Skeletons, bandits, archers, champions and bosses have one. Wolves do not.',
      progress: 'Not when the red appears. Just before it lands. You will feel foolish for standing there, and then you will not.',
      complete: 'It is horrid, is it not, the waiting? And then it is wonderful. Eleven dents in half a shield, and I had always thought that they were the ones he failed to stop. They were the ones he answered.' },
    { name: 'The Long Way Round', lends: 'road_of_light', label: 'Burn enemies with a long Road of Light', count: 2,
      offer: 'Do you know why there are lanterns on the crypt road? It is so that you can look back from the far end, and see how far you have come, and everything that was on the way. Put one down. Walk. Let them follow you, they always do. And when they are all strung out between you and the lamp, light the road.',
      summary: 'Set a lantern, walk away, and light the road through two enemies at once, or through one with 9 metres of road or more.',
      progress: 'Lantern first, then walk, then turn round. If nobody is between you and the lamp, then you have only lit up some grass.',
      complete: 'Every enemy you have ever had, in a neat line, with a light at each end. He would have been insufferable about it. Go on. I have nothing left to teach you, except how to sit down.' },
  ]),
  ...lessons('a', 'arcanist', [
    { name: 'Grammar', lends: 'final_sentence', label: 'Use Final Sentence with two or three signs', count: 2,
      offer: 'You have three good words, and you shout them in whatever order they occur to you. It is like listening to a goose. Words leave a mark, child. Fire leaves an ember, frost a rime, thunder a stain. Write two of them on the same enemy, and then read out what you have written. It matters which two. If you can manage three, stand back.',
      summary: 'Mark one enemy with two of Fireball, Frost Nova and Lightning Strike, then use Final Sentence on it.',
      progress: 'Ember and rime, and it breaks. Ember and storm, and it spreads. Rime and storm, and nothing moves. Choose the sentence first, and then the words. The dummies by the north gate will not interrupt you.',
      complete: 'You paused. I saw you. You had two, and you wondered whether to wait for the third. That pause is the whole art. Everything before it was only noise, though I will allow that it was impressive noise.' },
    { name: 'Read It Back', lends: 'mirror_page', label: 'Catch heavy attacks with Mirror Page', count: 2,
      offer: 'An attack is a sentence too. A short one, usually, and badly spelled. The heavy ones take longer to say, and they mark the ground where they mean to end. Hold up a blank page at the last moment, and it will write itself down. Then you simply read it back, in a clear voice, to whoever said it.',
      summary: 'Raise Mirror Page just before a heavy attack lands, the kind that marks the ground in red. Skeletons, bandits, archers, champions and bosses have one. Wolves do not.',
      progress: 'The page stays blank for less than a second. Too early and you are holding up paper. Too late, and you are paper.',
      complete: 'Did you notice that it left a sign on them, one that you had not written yet? You did not? Then notice it next time. A careful reader could finish a sentence with that.' },
    { name: 'Mind Your Head', lends: 'falling_star', label: 'Bring down a Falling Star well, and be elsewhere', count: 2,
      offer: 'I was asked, when I was your age, to call down a star. I called it beautifully. I was standing underneath it at the time. That is the only reason I walk with a staff, and if you tell Dobrava so I shall deny it. Call it down where you stand. Then arrange for them to be there, and for you not to be.',
      summary: 'Call a Falling Star onto two enemies, or squarely onto one, without being under it yourself.',
      progress: 'Two and a half seconds. It is longer than you think, and also much shorter. Something has to keep them there when you leave. You have a word for that already.',
      complete: 'And you still have both eyebrows. Then you are better than I was, and I shall say so once, now, while nobody else is listening. Let us not make a habit of it.' },
  ]),
  ...lessons('r', 'ranger', [
    { name: 'The One You Keep', lends: 'forty_first_arrow', label: 'Use the Forty-First Arrow with two or three omens', count: 2,
      offer: 'I have been thinking about that arrow. Sorrel carried forty. Everyone carries forty. But she told me once that a warden always has one more than she has, and that you only find it when everything else is already done. Poison in it. Feet held. And you a good long way off, with nothing left to do but breathe. Then you look down, and there it is in your hand.',
      summary: 'Use the Forty-First Arrow on an enemy with two omens or more: 14 metres away, rooted, slowed or stunned, or with your Venom Arrow in it. Stand still while you draw.',
      progress: 'Do not take a step while you draw, or it is gone. It hates a stamper, like the wood does. Try it on the straw men from the far side of the square, if you like.',
      complete: 'You did all the work first, and then you took the shot. Most folk do it the other way about, and then they do the work running. Forty-one. Well, well.' },
    { name: 'Not There', lends: 'fox_step', label: 'Slip heavy attacks with Fox Step', count: 2,
      offer: 'There was a fox that came to our camp, and Greymaw could never catch it. He was faster. He was much bigger. She sat there and washed, and he jumped, and then there were some leaves. "She does not run," Sorrel said. "She waits until he has decided." So wait until they have decided.',
      summary: 'Use Fox Step just before a heavy attack lands, the kind that marks the ground in red. Skeletons, bandits, archers, champions and bosses have one. Wolves do not.',
      progress: 'When the ground goes red they have started to decide. When it is nearly full, they have decided. That is when.',
      complete: 'And there you are, far away, and there he is, with his feet in a bramble. Now what does that remind you of? Far off. Held still. I would start looking for an arrow, if I were you.' },
    { name: 'A Line in the Leaves', lends: 'briar_line', label: 'Catch enemies on a Briar Line', count: 3,
      offer: 'Last thing, and then I am out of things. A warden does not chase. She looks at the ground, and asks it who comes this way, and it tells her. Then she ties a bit of briar from here to there, and goes and stands on the other side, and coughs.',
      summary: 'Set a stake, walk 3 to 14 metres, and tie the line. Then make enemies run into it.',
      progress: 'Across their path, not along it. And do stand on the far side. I once tied a beauty and then waited on the wrong side of it. We do not talk about that.',
      complete: 'Three of them, and you never took a step. That is not shooting, that is housekeeping. She would have been unbearable about you, you know. She would have told everybody.' },
  ]),
  ...lessons('v', 'reaver', [
    { name: 'Before You Collect', lends: 'red_reckoning', label: 'Use Red Reckoning with two or three omens, or to kill', count: 2,
      offer: 'You swing like you are late for something. Listen. There is a stroke in the book that costs you to use, so Runa only used it when she had done the sum. Is it bleeding? Have we called the roll? Is it nearly done? If the sum was right she got everything back, and then some. If it was wrong, well. She was never wrong twice.',
      summary: 'Use Red Reckoning on an enemy with two omens or more: bleeding from your Rend, Blood Howl on you, or below 40% health. Or kill with it.',
      progress: 'Do the sum, then swing. If it does not kill, you have paid for nothing but a loud noise.',
      complete: 'You counted. I saw your lips move. Do not be ashamed of it, hers did as well. Any fool can hit a thing until it stops. A company has to eat afterwards.' },
    { name: 'Go On, Then', lends: 'open_guard', label: 'Repay heavy attacks with Open Guard', count: 2,
      offer: 'Varrik could do this one better than any of us. He would drop his arms and grin at them. They would go red in the face and wind up the biggest blow of their lives, and he would take half of it, and give them all of it back, and half as much again on top. The trick is that you have to live through your half. He was good at that. It is what he was best at.',
      summary: 'Use Open Guard just before a heavy attack lands, the kind that marks the ground in red. Skeletons, bandits, archers, champions and bosses have one. Wolves do not.',
      progress: 'Only for the big ones. The little ones will hurt you just as much as ever, and you will get nothing back for them but bruises.',
      complete: 'Ha! And it is bleeding now, too, did you see? That is one line of your next sum written for you. Put some water on that shoulder. Then put some ale on it.' },
    { name: 'All In It Together', lends: 'shared_debt', label: 'Bind three or more, or make a bound enemy\'s death count', count: 2,
      offer: 'The last page. The Ledger never took a contract alone. If one of us owed, we all owed, and it worked, because each of us was more afraid of letting down the other two than of dying. Do it to them. Tie them together in the book, and then pick one. Pick well. When he goes, the bill goes to the rest of the table.',
      summary: 'Bind three enemies or more with Shared Debt, or kill one of the enemies you have bound.',
      progress: 'Wait until they bunch up. Then find the weakest, or the softest, and let the others watch.',
      complete: 'One falls and they all fall down. I always hoped that it only worked on us because we were fond of each other. Never mind. Close the book, you have read it all. It is a good book. It has you in it now.' },
  ]),
]) as Record<LessonId, QuestDef>;
