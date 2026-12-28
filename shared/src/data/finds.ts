import type { ChampionId, EnemyType } from './enemies';
import type { ItemDef } from './items';
import type { ClassId } from './progression';

/**
 * Rare finds. Each one changes a rule of the game for whoever wears it, and most of them ask for something in return.
 * What they do is in `shared/src/sim/finds.ts`; the numbers in these texts come from `at`, one for each strength.
 */
export type FindId =
  | 'quiet_door' | 'unfinished_prayer' | 'martyrs_nail'
  | 'patient_embers' | 'red_index' | 'storms_errand'
  | 'homesick' | 'long_illness' | 'far_eye'
  | 'last_course' | 'tomorrows_wound' | 'endless_howl'
  | 'back_door' | 'held_breath' | 'same_place'
  | 'pale_branch' | 'house_wager' | 'coachmans_glove'
  | 'old_tooth' | 'fourth_bed' | 'patience_of_hedges'
  | 'short_list' | 'lamp_left_on' | 'kept_breath'
  | 'second_thoughts' | 'hounds_mantle' | 'borrowed_heartbeat' | 'blind_crown' | 'thief_of_hours' | 'long_memory' | 'tollmans_coat' | 'statues_patience';
export type FindHome =
  /** A certain enemy: a boss, a champion or a rare visitor. */
  | { of: 'foe'; who: EnemyType | ChampionId }
  /** The strongest enemy of a hard room in the Deep, of any kind or of this one. */
  | { of: 'prime'; who?: EnemyType }
  /** A hidden place, where it is found for certain. */
  | { of: 'hidden'; id: HiddenId };
export interface FindDef {
  id: FindId; cls?: ClassId; home: FindHome;
  /** Chance of the first try, and how much every try without it adds. */
  chance: number; more: number;
  /** `{n}` stands for the number that grows with strength. */
  power: string; price?: string; at: [number, number, number, number];
  /** What the book says before it is found, and where the trail leads once somebody has given a clue. */
  hint: string; clue?: { from: { npc: string } | { memory: string }; says?: string; leads: string };
  item: Omit<ItemDef, 'id' | 'kind' | 'stack' | 'rarity' | 'value' | 'cls'>;
}
export type HiddenId = 'letters' | 'pedestal';
/** Hidden places are on no map. */
export const HIDDEN: Record<HiddenId, { x: number; z: number; look: 'stone' | 'satchel'; act: string; name: string; text: string }> = {
  letters: { x: -146, z: 108, look: 'satchel', act: 'Look between the roots', name: 'Between the roots', text: 'A tobacco tin, wrapped in oilcloth. In it lie two rings. One has been worn thin. The other has never been worn at all, and there is a note folded through it: "In case I am late."' },
  pedestal: { x: 74, z: -40, look: 'stone', act: 'Turn the loose stone', name: 'Behind the loose stone', text: 'The sculptor\'s own working clothes, folded as if for a journey. White with dust, and stiff at the knees. Whoever wore these could wait for a very long time.' },
};
export const HIDDEN_IDS = Object.keys(HIDDEN) as HiddenId[];

const F = (id: FindId, cls: ClassId | null, home: FindHome, chance: number, more: number, rest: Omit<FindDef, 'id' | 'cls' | 'home' | 'chance' | 'more'>): FindDef => ({ id, ...(cls ? { cls } : null), home, chance, more, ...rest });
const foe = (who: EnemyType | ChampionId): FindHome => ({ of: 'foe', who });
/** The numbers on the items are for level 8. See `growAt`. */
export const FINDS: Record<FindId, FindDef> = {
  /* ---------- Templar ---------- */
  quiet_door: F('quiet_door', 'templar', foe('captain'), 0.25, 0.12, {
    power: 'Stop a heavy blow with Answering Shield, or any blow in the first second of Aegis of Dawn, and your next spell is free and {n}% stronger.', price: 'Nothing heals you while you fight.', at: [30, 45, 60, 80],
    hint: 'Somebody shut a door and never came out from behind it.', clue: { from: { npc: 'guard1' }, says: 'My great-great-uncle was a captain down in the Deep, they say. He shut the door on the whole lot of it, with himself on the wrong side. We still have the bill for the door.', leads: 'The Captain Who Shut the Door carries it, in the Restless Deep.' },
    item: { name: 'The Quiet Door', description: 'There are knocks on the inside. Do not answer them.', slot: 'offhand', armor: 22, str: 3, sta: 7, icon: 'shield', color: '#6a4a34', accent: '#d8b25a' },
  }),
  unfinished_prayer: F('unfinished_prayer', 'templar', foe('guardian'), 0.15, 0.08, {
    power: 'Consecration does not end while you stand on it, and burns {n}% hotter every second, up to twice as hot. You can have one at a time. A Walking Sun still sets.', price: 'On your own holy ground, dodging does not keep you from harm.', at: [5, 7, 9, 12],
    hint: 'A sword for someone who was told to stand still, and did.', clue: { from: { npc: 'ysolde' }, says: 'The knight in the crypt began a prayer when they closed the stone. A thousand years, champion, and he has not come to the end of it. I should like to know what he is asking for.', leads: 'The Crypt Guardian has it. He comes back, and so can you.' },
    item: { name: 'The Unfinished Prayer', description: 'The last word is missing. You can feel it looking for you.', slot: 'mainhand', weapon: 26, str: 10, sta: 8, icon: 'sword', color: '#fff3d0', accent: '#5a7f96' },
  }),
  martyrs_nail: F('martyrs_nail', 'templar', { of: 'prime' }, 0.12, 0.06, {
    power: 'Shield Bash nails the enemy to you for 8 seconds. It feels {n}% of every blow that lands on you.', price: 'Shield Bash no longer stuns.', at: [70, 90, 110, 140],
    hint: 'The strongest in a hard room wears it, and does not know why everything hurts.',
    item: { name: "Martyr's Nail", description: 'Bent into a ring by someone who was sorry.', slot: 'ring', str: 5, sta: 6, icon: 'ring', color: '#c8ccd8', accent: '#7a1f2c' },
  }),
  /* ---------- Arcanist ---------- */
  patient_embers: F('patient_embers', 'arcanist', foe('king'), 0.25, 0.15, {
    power: 'Fireballs do not burst. They stick to the enemy for 20 seconds, up to 6 at a time. Lightning Strike sets them all off, wherever they are, and each burns {n}% hotter for every other.', price: 'Until then they do no harm at all.', at: [12, 16, 20, 26],
    hint: 'A king who cannot stop counting would know what to do with something that waits.', clue: { from: { npc: 'maren' }, says: 'There was a reader in Vael who never finished a spell. She left them everywhere, lit. In the curtains, in the soup. And one evening she clapped her hands. The king kept her staff. He said it was the only honest thing in the palace.', leads: 'The Hollow King has it. After his story is over he can be called back.' },
    item: { name: 'Patience, With Embers', description: 'It is humming something under its breath, and has not yet come to the good part.', slot: 'mainhand', weapon: 26, int: 10, sta: 8, icon: 'staff', color: '#3a1f1a', accent: '#ff8a35' },
  }),
  red_index: F('red_index', 'arcanist', foe('mason'), 0.25, 0.12, {
    power: 'Your spells need no casting time and no mana.', price: 'They take health instead: {n}% of what they would have cost in mana.', at: [90, 75, 60, 45],
    hint: 'A blind man built with it, feeling for the red words with his thumb.',
    item: { name: 'The Red Index', description: 'Everything you want is in here. Look under your own name.', slot: 'offhand', int: 7, sta: 6, icon: 'tome', color: '#7a1f2c', accent: '#f4e6c0' },
  }),
  storms_errand: F('storms_errand', 'arcanist', { of: 'prime' }, 0.12, 0.06, {
    power: 'Lightning Strike strikes every slowed, rooted or stunned enemy within 30 metres at once, seen or unseen, each with its full force.', price: 'A target that is none of these takes only {n}% of it.', at: [40, 50, 60, 75],
    hint: 'It was sent down into the Deep with a message, and has forgotten for whom. Look among the strongest.',
    item: { name: "The Storm's Errand", description: 'Your hair will not be the same.', slot: 'head', armor: 10, int: 6, sta: 5, icon: 'hood', color: '#22315e', accent: '#ffe27a' },
  }),
  /* ---------- Ranger ---------- */
  homesick: F('homesick', 'ranger', foe('teeth'), 0.25, 0.12, {
    power: 'Your Swift Shots and plain arrows stay in the enemy, up to 8 at a time. Dodge calls them all back to you. Each deals {n}% of its hit again to whoever it was in, and to everyone in its way.', price: 'On the way in they deal 30% less.', at: [70, 85, 100, 120],
    hint: 'She has swallowed more archers than she can remember. One of the bows is still trying to leave.', clue: { from: { npc: 'milo' }, says: 'My cousin shot a pike once, and the arrow came home on its own. Through the pike. And through my cousin\'s boat. He sold the bow to a man who was going down that stair. Something with a great many teeth has it now, I should think.', leads: 'The Mother of Teeth swallowed it, in the Restless Deep.' },
    item: { name: 'Homesick', description: 'It has never once aimed at anything. It only points away from home, and waits.', slot: 'mainhand', weapon: 26, str: 10, sta: 8, icon: 'bow', color: '#c98a5a', accent: '#8fd8ff' },
  }),
  long_illness: F('long_illness', 'ranger', { of: 'prime' }, 0.12, 0.06, {
    power: 'Your Venom Arrow never stops working, and grows {n}% worse every second, up to twice as bad.', price: 'Only one enemy at a time can carry it.', at: [4, 5, 7, 9],
    hint: 'The strongest in a hard room has been feeling a little unwell for three hundred years.',
    item: { name: 'The Long Illness', description: 'Do not lick the arrows. It should not need saying, and yet here is the label.', slot: 'offhand', str: 7, sta: 5, icon: 'quiver', color: '#3f5a2f', accent: '#c6ff7a' },
  }),
  far_eye: F('far_eye', 'ranger', foe('choirmaster'), 0.2, 0.1, {
    power: 'You always strike critically at {n} metres or more.', price: 'Closer than that, you never do.', at: [15, 14, 13, 11],
    hint: 'The one who leads the singing likes to see the back row.', clue: { from: { npc: 'anwen' }, says: 'My mother mended a coat for the choirmaster once, long ago. He had an eye on a chain, under his collar. A real one. It winked at her. She charged him double.', leads: 'The Choirmaster wears it, at the Broken Choir.' },
    item: { name: 'The Far Eye', description: 'It is long-sighted, and rather rude about it.', slot: 'amulet', str: 5, sta: 5, icon: 'amulet', color: '#8fe3ff', accent: '#2a2440' },
  }),
  /* ---------- Reaver ---------- */
  last_course: F('last_course', 'reaver', foe('teeth'), 0.25, 0.12, {
    power: 'Crimson Feast swallows any enemy below {n}% of its health whole. Bosses take three times the damage instead.', price: 'On anything healthier it bites you as well, for 8% of your health.', at: [22, 26, 30, 35],
    hint: 'There is one down there who has never left the table.', clue: { from: { npc: 'dobrava' }, says: 'A guest left an axe here once, instead of paying. I hung it over the bar. In the morning the ham was gone, and the hook, and a good part of the wall. I gave it to the first person who was going down that stair.', leads: 'The Mother of Teeth has it, in the Restless Deep. They get on well.' },
    item: { name: 'The Last Course', description: 'Somebody has engraved the handle: "Please wait to be seated."', slot: 'mainhand', weapon: 26, str: 10, sta: 8, icon: 'axe', color: '#d8d0d8', accent: '#a81f3a' },
  }),
  tomorrows_wound: F('tomorrows_wound', 'reaver', { of: 'prime' }, 0.12, 0.06, {
    power: 'Blows take nothing from you at once. What you owe is paid over {n} seconds, and any kill wipes out the rest.', price: 'You owe 15% more than you were dealt.', at: [5, 6, 7, 9],
    hint: 'The strongest in a hard room should have fallen long ago, and keeps putting it off.',
    item: { name: "Tomorrow's Wound", description: 'There is a hole in it, over the heart. It was made next year.', slot: 'chest', armor: 28, str: 7, sta: 8, icon: 'chest', color: '#5a2030', accent: '#e0d0a8' },
  }),
  endless_howl: F('endless_howl', 'reaver', foe('greymaw'), 0.2, 0.1, {
    power: 'Blood Howl does not end while you strike something at least every 2.5 seconds.', price: 'It takes {n}% of your health every second.', at: [2.5, 2, 1.5, 1],
    hint: 'An old grey throat has been keeping one breath for a long time.', clue: { from: { npc: 'guard2' }, says: 'You have heard Greymaw at night? Listen to when he breathes in. He does not. I have sat up three nights with an hourglass. I pay bounties, not doctors, so do not ask me.', leads: 'Old Greymaw has it, in his boneyard.' },
    item: { name: 'The Endless Howl', description: 'The other end of it is still ringing somewhere.', slot: 'offhand', str: 7, sta: 6, icon: 'horn', color: '#8a8f9c', accent: '#c22a3a' },
  }),
  /* ---------- Nightblade ---------- */
  back_door: F('back_door', 'nightblade', foe('captain'), 0.25, 0.12, {
    power: 'Shadow Strike deals {n}% more damage to an enemy that has its back to you.', price: 'To one that is looking at you, it deals 40% less.', at: [50, 65, 80, 100],
    hint: 'Somebody shut the front door for ever. He forgot that there are always two.', clue: { from: { npc: 'milo' }, says: 'Osk made one knife in his life. He said that it was not a knife, it was a key, and that every person has a lock, and it is never at the front. He left it in a door down in the Deep, for a captain who would not come out. I expect that he has found it by now. In his back.', leads: 'The Captain Who Shut the Door carries it, in the Restless Deep.' },
    item: { name: 'The Back Door', description: 'It is a very small knife. It says "Tradesmen" on the handle.', slot: 'mainhand', weapon: 26, str: 10, sta: 8, icon: 'dagger', color: '#3a3448', accent: '#c9a24d' },
  }),
  held_breath: F('held_breath', 'nightblade', foe('choirmaster'), 0.2, 0.1, {
    power: 'When an enemy falls to you, nothing can see or hurt you for {n} seconds, and your next hit deals double damage.', price: 'Veil of Shadows takes twice as long to be ready again.', at: [1, 1.3, 1.6, 2],
    hint: 'In any choir, somebody only moves their lips.', clue: { from: { npc: 'ysolde' }, says: 'There was a girl in that choir who never sang a note. She moved her lips, and she held her breath, and nobody noticed for eleven years. The choirmaster wears it round his neck, now that he has found out. He was dreadfully hurt.', leads: 'The Choirmaster wears it, at the Broken Choir.' },
    item: { name: 'The Held Breath', description: 'If you put it to your ear, you can hear somebody trying not to laugh.', slot: 'amulet', str: 5, sta: 5, icon: 'amulet', color: '#8c7ab8', accent: '#e4dcff' },
  }),
  same_place: F('same_place', 'nightblade', { of: 'prime' }, 0.12, 0.06, {
    power: 'Shadow Strike opens your Crippling Cut again: it starts afresh and hurts {n}% more each time, up to 5 times.', price: 'Crippling Cut no longer slows.', at: [30, 40, 50, 65],
    hint: 'The strongest in a hard room has a scar, and does not like it to be touched.',
    item: { name: 'The Same Place Twice', description: 'The left glove is for finding it. The right one is for finding it again.', slot: 'hands', armor: 12, str: 6, sta: 5, icon: 'gloves', color: '#2c2838', accent: '#a83a5a' },
  }),
  /* ---------- Bloodweaver ---------- */
  pale_branch: F('pale_branch', 'bloodweaver', foe('mason'), 0.25, 0.12, {
    power: 'Below half of your health, your blood magic deals {n}% more damage.', price: 'In a fight, nothing heals you above half of it.', at: [25, 32, 40, 50],
    hint: 'It grew behind a wall, in the dark, and somebody built the wall around it without looking.', clue: { from: { npc: 'dobrava' }, says: 'There was a vine in the cellars of Carrow that was never watered. With water it grew leaves, and that was all. Without, it grew thorns as long as your hand, and wine that you could stand a spoon in. They walled it up in the end. The mason was blind, poor man. He put his hand on it, and kept a piece.', leads: 'The Blind Mason has it, in the Restless Deep.' },
    item: { name: 'The Pale Branch', description: 'It would like you to skip dinner.', slot: 'mainhand', weapon: 26, int: 10, sta: 8, icon: 'staff', color: '#e6dcd4', accent: '#c22a3a' },
  }),
  house_wager: F('house_wager', 'bloodweaver', foe('bellkeeper'), 0.25, 0.12, {
    power: 'Blood Pact makes you deal {n}% more damage. The first enemy that falls while it lasts gives back what you paid, and renews it.', price: 'You pay 40% of the health you have left.', at: [45, 55, 65, 80],
    hint: 'He rings when the time is up. Somebody made a bet on when that would be.', clue: { from: { npc: 'dobrava' }, says: 'They used to bet on us, in the big house. How long will the new maid last? It was all written down in a red book. My grandmother found her own page, and she had been given a week. She stayed for forty years, only to annoy them. The book went to the bell-keeper, to settle an argument about the time.', leads: 'The Bell-Keeper has it, in the Restless Deep.' },
    item: { name: 'The House Wager', description: 'Your name is on the last page, in very fresh ink. The odds are flattering.', slot: 'offhand', int: 7, sta: 6, icon: 'tome', color: '#6a0f20', accent: '#ffd76a' },
  }),
  coachmans_glove: F('coachmans_glove', 'bloodweaver', { of: 'prime' }, 0.12, 0.06, {
    power: 'Crimson Chains hold for as long as you stand still, up to {n} seconds. On bosses, less than half of that.', price: 'Blows that find you holding them hurt 25% more.', at: [6, 7, 8, 10],
    hint: 'Six black horses, and one old man who never once raised his voice. The strongest have his reins.',
    item: { name: "The Coachman's Glove", description: 'It closes by itself, gently, round anything that wishes to leave.', slot: 'hands', armor: 10, int: 6, sta: 6, icon: 'gloves', color: '#1c181c', accent: '#d8d2c8' },
  }),
  /* ---------- Warden ---------- */
  old_tooth: F('old_tooth', 'warden', foe('greymaw'), 0.2, 0.1, {
    power: 'Your wolf bites whenever you strike with Wild Cleave, wherever it is, for {n}% of its usual bite.', price: 'It no longer bites unless you do.', at: [140, 170, 200, 240],
    hint: 'He has one tooth left that he did not break on anybody.', clue: { from: { npc: 'anwen' }, says: 'Mother had a spear with a tooth for a point. She did not take it, it was lent. She said that when she lifted it, something in the wood lifted its head as well. She gave it back when she grew old, for that was the arrangement. He was quite a young wolf, then. He was not even grey.', leads: 'Old Greymaw has it, in his boneyard.' },
    item: { name: 'Old Tooth', description: 'On loan.', slot: 'mainhand', weapon: 26, str: 10, sta: 8, icon: 'spear', color: '#6a5a44', accent: '#f0ead8' },
  }),
  fourth_bed: F('fourth_bed', 'warden', foe('teeth'), 0.25, 0.12, {
    power: 'While your wolf is with you, it takes half of every blow for you.', price: 'Each {n} health that it takes sends it home a second sooner.', at: [6, 8, 10, 14],
    hint: 'She has eaten nearly everything that ever lay down to sleep in that wood. One bed was not empty enough.', clue: { from: { npc: 'anwen' }, says: 'There were four of them who slept out there, and only three coats came home. Mother said that they had left one behind for the wolf, since it was cold. Then something with teeth came up out of the ground, that winter, and took the coat, and the wolf went after it as far as the stair. It has never gone further.', leads: 'The Mother of Teeth has it, in the Restless Deep.' },
    item: { name: 'The Fourth Bed', description: 'A warm coat, with room in it for one more, if they do not mind the hair.', slot: 'chest', armor: 28, str: 6, sta: 9, icon: 'chest', color: '#5a6a48', accent: '#d8dcec' },
  }),
  patience_of_hedges: F('patience_of_hedges', 'warden', { of: 'prime' }, 0.12, 0.06, {
    power: 'Thornbind stays in whoever it catches for 6 seconds, and then gives them {n}% of everything you did to them in that time, all at once.', price: 'It no longer holds anybody.', at: [40, 50, 60, 75],
    hint: 'The strongest in a hard room walked through a hedge once, a long time ago, and thought that it had got away with it.',
    item: { name: 'The Patience of Hedges', description: 'You cannot get it off without help, and you cannot get help without somebody bleeding.', slot: 'legs', armor: 18, str: 6, sta: 6, icon: 'legs', color: '#3f5a2f', accent: '#c8a070' },
  }),
  /* ---------- Soulbinder ---------- */
  short_list: F('short_list', 'soulbinder', foe('captain'), 0.25, 0.12, {
    power: 'The wraith you call stays with you for good, and throws every Soul Lance along with you, for {n}% of its damage.', price: 'You can only ever have the one.', at: [60, 75, 90, 110],
    hint: 'There was one man on his list whom he could not bring himself to cross off.', clue: { from: { npc: 'ysolde' }, says: 'When the captain shut that door he had a list of his company with him, and he crossed them off as they fell. All but the last. He has been carrying that last name about for three hundred years, dear, in the dark, on a blade, because if he were to put it down there would be nobody on it.', leads: 'The Captain Who Shut the Door carries it, in the Restless Deep.' },
    item: { name: 'The Short List', description: 'One name. It has been cut over and over again, so as not to wear away.', slot: 'mainhand', weapon: 26, int: 10, sta: 8, icon: 'scythe', color: '#4a5a6a', accent: '#bffff0' },
  }),
  lamp_left_on: F('lamp_left_on', 'soulbinder', foe('guardian'), 0.15, 0.08, {
    power: 'Your wraiths no longer leave, and you can have 5 of them.', price: 'In a fight, each eats one Soul Fragment every {n} seconds. When you have none left, it takes 3% of your health instead.', at: [5, 6, 7, 9],
    hint: 'A lamp stands beside someone who was told that he would be relieved in the morning.', clue: { from: { npc: 'guard1' }, says: 'You leave a lamp for the man on the gate. Always. So that he knows that somebody is coming to take over. My old captain said that there is one still burning down in that crypt, by the big knight. It has been a thousand years. I would not have the heart to tell him either.', leads: 'The Crypt Guardian has it. He comes back, and so can you.' },
    item: { name: 'The Lamp Left On', description: 'They all think that it is for them.', slot: 'offhand', int: 7, sta: 6, icon: 'lantern', color: '#5a5040', accent: '#a8ffe8' },
  }),
  kept_breath: F('kept_breath', 'soulbinder', { of: 'prime' }, 0.12, 0.06, {
    power: 'Every blow that lands on your Spirit Ward frees a Soul Fragment. When the ward ends, the dead give back {n}% of what it took to everyone within 7 metres.', price: 'It lasts only 4 seconds.', at: [80, 100, 120, 150],
    hint: 'The strongest in a hard room has not breathed out since it got here.',
    item: { name: 'Shoulders to Stand On', description: 'There is a hand on each. You will get used to it. They will not let go in any case.', slot: 'shoulders', armor: 14, int: 6, sta: 6, icon: 'pauldron', color: '#48606a', accent: '#7dffe0' },
  }),
  /* ---------- Anyone ---------- */
  second_thoughts: F('second_thoughts', null, foe('nobody'), 0.45, 0.25, {
    power: 'When you dodge, a copy of you stays behind for {n} seconds. Enemies go for the copy.', price: 'You have to think of it first: once every 8 seconds.', at: [2.5, 3, 3.5, 4.5],
    hint: 'People say they met nobody on the road, and then they check their pockets.', clue: { from: { npc: 'guard2' }, says: 'Three travellers this week were robbed by nobody. I wrote it down like that, and Bram laughed. But they all said the same thing. By day, on the lonely roads. By the farm, by the shut gate, by the fallen king. And they were still looking at him when he was already gone.', leads: 'Nobody in Particular walks the lonely roads by day: near the Withered Farm, the Shut Gate or the Fallen King.' },
    item: { name: 'Second Thoughts', description: 'Two left boots. One of them has already gone.', slot: 'feet', armor: 12, str: 4, int: 4, sta: 5, icon: 'boots', color: '#5a5a7a', accent: '#bfe0ff' },
  }),
  hounds_mantle: F('hounds_mantle', null, foe('snowmother'), 0.45, 0.25, {
    power: 'The first enemy you strike becomes your quarry. You deal {n}% more damage to it until it falls.', price: 'You deal 40% less to everyone else.', at: [40, 48, 56, 70],
    hint: 'She only comes out when nobody can see how white she is.', clue: { from: { npc: 'hakon' }, says: 'White wolf, in the west woods. Only ever at night. My father followed her for a year and looked at nothing else, and my mother left him. He said that it was worth it. She had a point, mind you.', leads: 'The Snowmother walks the western woods at night, from the Heartwood to the Weeping Falls.' },
    item: { name: "The Hound's Mantle", description: 'It turns to look, now and then. Always at the same thing.', slot: 'shoulders', armor: 14, str: 5, int: 5, sta: 5, icon: 'pauldron', color: '#e6ecf6', accent: '#5a6a8a' },
  }),
  borrowed_heartbeat: F('borrowed_heartbeat', null, foe('bellkeeper'), 0.25, 0.12, {
    power: 'A blow that would kill you does not, once every 60 seconds. You fight on for {n} seconds and cannot fall. Kill something in that time and you live, with 30% of your health.', price: 'If you do not, you die. Nothing heals you until then.', at: [6, 7, 8, 10],
    hint: 'It ticks, and somebody who rings bells has been counting along.', clue: { from: { memory: 'ferry' }, leads: 'The Bell-Keeper has it, in the Restless Deep. He rang for the village under the lake, and he is still late.' },
    item: { name: 'Borrowed Heartbeat', description: 'To be returned. It does not say to whom, and that ought to worry you.', slot: 'amulet', str: 4, int: 4, sta: 6, icon: 'amulet', color: '#ff6a7a', accent: '#c9a24d' },
  }),
  blind_crown: F('blind_crown', null, { of: 'prime', who: 'listener' }, 0.35, 0.2, {
    power: 'Roll through a heavy blow, and every enemy within 9 metres stands stunned for {n} seconds.', price: 'You no longer see marks on the ground where blows will land. Watch their arms instead.', at: [2, 2.4, 2.8, 3.4],
    hint: 'There is one who hears everything, because it gave up on the rest.', clue: { from: { memory: 'rehearsal' }, leads: 'The One Who Heard wears it. Look for it in the hard rooms of the Restless Deep.' },
    item: { name: 'The Blind Crown', description: 'It has no holes for the eyes. That is not a mistake.', slot: 'head', armor: 14, str: 5, int: 5, sta: 5, icon: 'helm', color: '#d8cfe0', accent: '#7a5cb0' },
  }),
  thief_of_hours: F('thief_of_hours', null, foe('mason'), 0.25, 0.12, {
    power: 'When an enemy falls to you, all your spells are ready again.', price: 'They need {n}% longer to become ready by themselves.', at: [60, 50, 40, 30],
    hint: 'He builds without looking, and is never late. Ask yourself whose time he is using.', clue: { from: { memory: 'mason' }, leads: 'The Blind Mason wears them, in the Restless Deep. He counted the stones, and then he went on counting.' },
    item: { name: 'Thief of Hours', description: 'Take them off before you shake hands with anybody old.', slot: 'hands', armor: 12, str: 5, int: 5, sta: 4, icon: 'gloves', color: '#c8b88a', accent: '#3a5b78' },
  }),
  long_memory: F('long_memory', null, { of: 'hidden', id: 'letters' }, 1, 0, {
    power: 'The first blow that each enemy lands on you is forgiven, and does nothing.', price: 'Every later blow from the same enemy hurts {n}% more.', at: [25, 20, 15, 8],
    hint: 'Two people made a promise in the oldest wood there is, and one of them was careful.', clue: { from: { memory: 'lovers' }, leads: 'Behind the great oak of the Heartwood, away from the path, something is wrapped in oilcloth between the roots.' },
    item: { name: 'Long Memory', description: 'It is engraved on the inside. "I forgive you." And below it: "This time."', slot: 'ring', str: 5, int: 5, sta: 5, icon: 'ring', color: '#a8e0b0', accent: '#c9a24d' },
  }),
  tollmans_coat: F('tollmans_coat', null, foe('varrik'), 0.2, 0.1, {
    power: 'Half of every blow is paid by your purse. One coin covers {n} health.', price: 'It is your gold. When the purse is empty, so is the promise.', at: [1, 1.4, 1.8, 2.5],
    hint: 'A captain who has been paid far too much for something keeps it close to his skin.', clue: { from: { npc: 'hakon' }, says: 'Varrik never took a wound that he could buy off. He had a coat for it, with coins sewn into the lining. When it hit him, it rang. I asked him once what it was like. "Expensive," he said.', leads: 'Captain Varrik wears it, at Harrow Keep.' },
    item: { name: "The Tollman's Coat", description: 'It jingles when you are afraid.', slot: 'chest', armor: 24, str: 5, int: 5, sta: 7, icon: 'chest', color: '#7a5a2c', accent: '#ffd76a' },
  }),
  statues_patience: F('statues_patience', null, { of: 'hidden', id: 'pedestal' }, 1, 0, {
    power: 'Stand still for {n} seconds, and your spells cost nothing for as long as you do not move.', price: 'Blows that find you standing like that hurt 25% more.', at: [1.2, 1, 0.8, 0.5],
    hint: 'Whoever carved the king had to stand still for longer than the king did.', clue: { from: { memory: 'sculptor' }, leads: 'North-east of the Fallen King, a short walk from the path, one stone sits loose.' },
    item: { name: "The Statue's Patience", description: 'Pigeons like you now.', slot: 'legs', armor: 18, str: 4, int: 4, sta: 6, icon: 'legs', color: '#b8b4ac', accent: '#6a6670' },
  }),
};
export const FIND_IDS = Object.keys(FINDS) as FindId[];
export const isFind = (id: string | null | undefined): id is FindId => !!id && Object.hasOwn(FINDS, id);
export const findsFor = (cls: ClassId) => FIND_IDS.filter((id) => !FINDS[id].cls || FINDS[id].cls === cls);
/** How many can be worn at once. */
export const FINDS_WORN = 2;
/** Spare copies, of any kind, and gold that Hakon wants for each step of strength. */
export const TEMPER = [{ spares: 1, gold: 60 }, { spares: 2, gold: 120 }, { spares: 3, gold: 200 }] as const;
export const FIND_RANKS = TEMPER.length + 1;
/** From this floor down, any boss of the Deep may carry any find that is not in a hidden place. */
export const ANY_FROM_FLOOR = 2;
export const anyChance = (floor: number) => (floor < ANY_FROM_FLOOR ? 0 : Math.min(0.4, 0.1 + (floor - ANY_FROM_FLOOR) * 0.05));
/** Chance of the next try after so many without luck. Deeper floors help. */
export const findChance = (id: FindId, dry: number, floor = 0) => Math.min(1, FINDS[id].chance + FINDS[id].more * dry + Math.max(0, floor - 1) * 0.05);
/** Finds keep pace with whoever wears them, a little behind the best ordinary gear. */
export const growAt = (level: number) => (level + 2) / 10;
export const findText = (id: FindId, rank: number) => { const f = FINDS[id], put = (s: string) => s.replace('{n}', String(f.at[Math.max(1, rank) - 1])); return { power: put(f.power), price: f.price ? put(f.price) : null }; };
export const FIND_COLOR = '#ff9d5c';
