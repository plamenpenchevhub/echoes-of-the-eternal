/** What becomes of a named enemy the first time you defeat it. The choice stays with the character for good. */
export type FateId = 'greymaw' | 'varrik' | 'choirmaster' | 'guardian' | 'king';
export type Verdict = 'mercy' | 'power';
export interface FateDef { id: FateId; name: string; scene: string; mercy: FateChoice; power: FateChoice }
export interface FateChoice { action: string; after: string; gift: string; text: string }
export const FATES: Record<FateId, FateDef> = {
  greymaw: { id: 'greymaw', name: 'Old Greymaw', scene: 'The old wolf is on his side, breathing in short clouds. The black has gone out of his eyes. He looks at you as a dog looks at a door.',
    mercy: { action: 'Let him go', after: 'He limps into the trees. That night, and every night after, something grey walks a little behind you.', gift: 'The Grey Shadow', text: "Every 10 seconds in a fight, Greymaw's shade savages your target." },
    power: { action: 'Finish it', after: 'It is quick. The wood goes silent, and then, one by one, the wolves bow their heads and move off the road.', gift: 'Alpha', text: 'Your first hit in every fight deals double damage.' } },
  varrik: { id: 'varrik', name: 'Captain Varrik', scene: 'He has dropped his sword. The black veins are fading from his hands. "I have a girl in Vael," he says. Then he remembers what happened to Vael.',
    mercy: { action: 'Spare him', after: 'He walks back to his camp and says one word to his men. They will remember your face.', gift: "Captain's Debt", text: 'Ashfang bandits leave you alone unless you attack them, and you find 25% more gold.' },
    power: { action: 'Take his command', after: 'He nods, as if you had answered a question. His last breath is an order, and your arms obey it.', gift: 'Forced March', text: 'Your basic attacks are 20% faster.' } },
  choirmaster: { id: 'choirmaster', name: 'The Choirmaster', scene: 'The hands are still conducting. Without him the choir would stop, he tells you. They would be so quiet. They would be nobody.',
    mercy: { action: 'Let the song end gently', after: 'He lowers his hands. A hundred voices breathe out together, and one of them, very softly, stays with you.', gift: 'The Last Note', text: 'Your mana returns twice as fast while you fight, and healing on you is 10% stronger.' },
    power: { action: 'Take the baton', after: 'The dead turn their heads to you, all at once, and wait for the beat.', gift: 'Conductor', text: 'Your stuns and roots last 35% longer, and stunned enemies take 15% more damage from you.' } },
  guardian: { id: 'guardian', name: 'The Crypt Guardian', scene: 'The armour kneels. There has been nobody inside it for centuries, only the oath, and the oath is asking you what to do now.',
    mercy: { action: 'Release him from his oath', after: 'The armour comes apart as gently as a sigh. You feel lighter, and you cannot say why.', gift: 'Unburdened', text: 'You take 10% less damage.' },
    power: { action: 'Take up his oath', after: 'The words are in a language you never learned. You say every one of them. They are heavy.', gift: 'The Watch Is Mine', text: 'You deal 8% more damage and have 10% more health, but enemies notice you from further away.' } },
  king: { id: 'king', name: 'The Hollow King', scene: 'The crown rolls to your feet and stops, right way up. It is cold and light, and it would fit.',
    mercy: { action: 'Break the crown', after: 'It breaks like ice. Somewhere under the ruins, a great many people are finally allowed to be dead.', gift: 'Dawn on Vael', text: 'All healing on you is 25% stronger, and you regain 3% of your health with each kill.' },
    power: { action: 'Wear the crown', after: 'It fits. For a moment you hear every one of them, all of Vael, and they are kneeling.', gift: 'Hollow Majesty', text: 'You deal 15% more damage, but have 10% less health.' } },
};
export const FATE_IDS = Object.keys(FATES) as FateId[];
