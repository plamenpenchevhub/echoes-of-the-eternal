import type { CharacterSave } from '../sim/types';
import { textOf, type Text } from './quests';

/** What villagers say about the path you chose. The first line that fits is used. */
const LINES: { npc: string; when: (s: CharacterSave) => boolean; text: Text }[] = [
  { npc: 'maren', when: (s) => s.quests.a5?.choice !== undefined && !s.path.curse, text: 'Good morning, twelfth. I have thought of a better word for AND. No, you may not have it before breakfast.' },
  { npc: 'ysolde', when: (s) => s.quests.t5?.choice === 0 && !s.path.curse, text: 'The little Weir boy closed a cut on his knee this morning. He asked, and somebody answered. He is six. You did that.' },
  { npc: 'ysolde', when: (s) => s.quests.t5?.choice === 1 && !s.path.curse, text: 'They saw your light from the walls last night, a mile out. The children have started to point at it and say, there we go.' },
  { npc: 'guard1', when: (s) => s.quests.r5?.choice !== undefined && !s.path.curse, text: (s) => (s.quests.r5?.choice === 0 ? 'Morning, warden. There is a bramble growing on my chair. I have not the heart to move it. It has a nest in it now.' : 'Morning, warden. The hedges have moved up to the ditch. I asked them who goes there, and I swear that they stood to attention.') },
  { npc: 'hakon', when: (s) => s.quests.v5?.choice !== undefined && !s.path.curse, text: (s) => (s.quests.v5?.choice === 0 ? 'There is a third cup on the shelf, and it is yours. Do not wash it. You will take off the flavour.' : s.quests.q8?.status === 'done' ? 'I saw the page. You pressed so hard that it went through to the next one. She would have framed it.' : 'That line is still open, I see. No hurry. He has kept for four hundred years. He will keep until you get there.') },
  { npc: 'milo', when: (s) => s.quests.m5?.choice === 1, text: 'The fish are bigger since you put that thing in the lake. And they look at you. Kindly, but they do look at you.' },
  { npc: 'milo', when: (s) => s.quests.m5?.choice === 0, text: 'Best pitch in the village, beside that stone. Always warm. The cats have formed a queue.' },
  { npc: 'maren', when: (s) => s.path.fates.king === 'power', text: 'Take that thing off when you sit at my table, champion. Please. It keeps looking at me.' },
  { npc: 'maren', when: (s) => s.path.curse?.id === 'blood', text: 'You have stopped blinking, champion. I am old and not easily shocked, but do sit where I can see your teeth.' },
  { npc: 'maren', when: (s) => s.path.curse?.id === 'moon', text: 'There were wolf tracks around the well this morning. They began as boots. We will not speak of it, you and I.' },
  { npc: 'maren', when: (s) => s.path.fates.king === 'mercy', text: 'You broke it. A whole crown, and you broke it. I have waited eighty years to meet somebody who would.' },
  { npc: 'dobrava', when: (s) => s.path.curse?.id === 'blood', text: 'I have taken the garlic soup off the board. No offence meant. It does cost me custom, though, so your prices are your prices.' },
  { npc: 'dobrava', when: (s) => s.path.curse?.id === 'moon', text: 'Beds are for people who keep one shape all night. You can buy what you like while the sun is up.' },
  { npc: 'dobrava', when: (s) => s.path.fates.varrik === 'mercy', text: 'One of the Ashfang left a sack of flour on my step. With a note. It said sorry. What did you do to them?' },
  { npc: 'hakon', when: (s) => !!s.path.curse, text: 'I do not judge. I do charge extra. Nerves cost money, and you are wearing through mine.' },
  { npc: 'hakon', when: (s) => s.path.fates.guardian === 'power', text: 'That is the old oath you are carrying. I can hear it when you walk. Mind my floor.' },
  { npc: 'ysolde', when: (s) => s.path.curse?.id === 'blood', text: 'You are cold as the stones, and they do not usually visit. I can lift it, if you want that. You would have to want it.' },
  { npc: 'ysolde', when: (s) => s.path.curse?.id === 'moon', text: 'The wolf in you is standing between us and showing me its teeth. It is quite sweet. I can send it home, if you ask.' },
  { npc: 'ysolde', when: (s) => s.path.fates.choirmaster === 'mercy', text: 'They are singing again, but only one of them, and she is happy. Did you know her name was Ansa?' },
  { npc: 'ysolde', when: (s) => s.path.fates.choirmaster === 'power', text: 'They turn to follow you when you pass. All of them. Please do not stop walking on my account.' },
  { npc: 'guard1', when: (s) => s.path.curse?.id === 'moon', text: 'If I see a wolf inside the wall I have to shoot it. So do me a kindness and be somewhere else when it happens.' },
  { npc: 'guard1', when: (s) => s.path.curse?.id === 'blood', text: 'You will want to be in before dawn, I expect. Funny. That used to be when I told people to go out.' },
  { npc: 'guard2', when: (s) => s.path.fates.varrik === 'mercy', text: 'The Ashfang wave at me now. I wave back. I hate it.' },
  { npc: 'guard2', when: (s) => s.path.fates.varrik === 'power', text: 'You hold your blade the way Varrik did. I would rather you had not picked that up from him.' },
  { npc: 'guard2', when: (s) => !!s.path.curse, text: 'Pay is the same for monsters. I checked the rules, and nobody had thought to write it down.' },
  { npc: 'milo', when: (s) => !!s.path.curse, text: 'Fresh from Mirrormere! You, ah. You do still eat fish?' },
  { npc: 'milo', when: (s) => s.path.fates.greymaw === 'mercy', text: 'There is a big grey dog waiting for you by the gate. I gave him a trout. He said thank you. I am going to lie down.' },
  { npc: 'anwen', when: (s) => s.path.curse?.id === 'blood', text: 'I could let that collar out for you. Or higher. Higher might be best, all things considered.' },
  { npc: 'anwen', when: (s) => s.path.curse?.id === 'moon', text: 'Third shirt this month. I am using stronger thread, and buttons you can lose.' },
];
export const reaction = (npc: string, s: CharacterSave) => { const l = LINES.find((v) => v.npc === npc && v.when(s)); return l ? textOf(l.text, s) : null; };
