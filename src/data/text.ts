import type { CardId } from './cards';
import type { Chapter } from './chapters';

export type Lang = 'de' | 'en';

interface Texts {
  ui: Record<
    'play' | 'resume' | 'newGame' | 'confirmNew' | 'subtitle' | 'cards' | 'shop' | 'close' | 'next' | 'back' | 'goBack' | 'sound' | 'music' | 'on' | 'off' |
    'language' | 'coins' | 'chests' | 'of' | 'slots' | 'noCards' | 'worn' | 'full' | 'pick' | 'hidden' | 'soldOut' | 'toWell' | 'menu' | 'read' | 'trade' |
    'gotCard' | 'gotCoins' | 'gotSpark' | 'gotAbility' | 'skip' | 'rotate' | 'settings' | 'controls' | 'keys' | 'left' | 'right' | 'down' | 'jump' | 'guide' |
    'sparks' | 'try' | 'chapters' | 'chapter' | 'finished' | 'here' | 'locked' | 'soon' | 'replay' | 'replayNote' | 'enter', string>;
  forms: Record<'water' | 'ice' | 'steam', string>;
  chapters: Record<Chapter['id'], [name: string, about: string]>;
  /** Per form: what it can do, what to watch out for. */
  guide: { title: string; forms: Record<'water' | 'ice' | 'steam', [can: string, but: string]>; sparksTitle: string; sparks: string };
  steps: Record<'move' | 'jump' | 'ice' | 'steam' | 'well' | 'done', [keyboard: string, touch: string]>;
  denied: Record<'energy' | 'zone' | 'space' | 'air', string>;
  cards: Record<CardId, [name: string, effect: string]>;
  shop: Record<string, [name: string, effect: string]>;
  abilities: Record<string, [name: string, effect: string]>;
  intro: string[];
  tablets: Record<string, string>;
  voices: Record<string, string>;
  /** Maddler after a wrong answer. */
  wrong: string;
  riddles: string[];
  ending: string[];
}

const de: Texts = {
  ui: {
    play: 'Aufwachen', resume: 'Weiterfließen', newGame: 'Neu beginnen', confirmNew: 'Wirklich? Dein Spielstand geht verloren.',
    subtitle: 'Drei Gestalten. Ein Tropfen. Kein Entkommen vor der Frage.',
    cards: 'Karten', shop: 'Die Sammlerin', close: 'Schließen', skip: 'Überspringen', next: 'Weiter', back: 'Weiterspielen', goBack: 'Zurück',
    sound: 'Ton', music: 'Musik', on: 'an', off: 'aus', language: 'Sprache', coins: 'Münzen', chests: 'Truhen', of: 'von', slots: 'Fassungen belegt',
    noCards: 'Noch keine Karten. Sie liegen in Truhen, und die Sammlerin im Markt verkauft auch welche.',
    worn: 'Getragen', full: 'Alle Fassungen sind belegt. Leg zuerst eine Karte ab.', pick: 'Wähle eine Karte, um sie zu tragen oder abzulegen.', hidden: 'Noch nicht gefunden', soldOut: 'Ausverkauft', toWell: 'Zurück zur Quelle',
    menu: 'Menü', read: 'Lesen', trade: 'Handeln', gotCard: 'Neue Karte', gotCoins: 'Münzen gefunden', gotSpark: 'Neuer Funke', gotAbility: 'Neue Fähigkeit',
    rotate: 'Dreh dein Gerät ins Querformat.', controls: 'Steuerung',
    keys: 'A/D oder Pfeile: bewegen · Leertaste: springen · 1/2/3: Wasser/Eis/Dampf · S: tauchen, stampfen · E: lesen, handeln · R: zurück zur Quelle · Esc: Menü',
    left: 'Links', right: 'Rechts', down: 'Runter', jump: 'Springen', guide: 'Gestalten', sparks: 'Funken', try: 'Ausprobieren', settings: 'Einstellungen',
    chapters: 'Kapitel', chapter: 'Kapitel', finished: 'Gelöst', here: 'Hier bist du gerade', locked: 'Verschlossen, bis das Kapitel davor gelöst ist.', soon: 'Dieser Teil der Geschichte wird noch geschrieben.',
    replay: 'Noch einmal erleben', replayNote: 'Alles Gesammelte behältst du.', enter: 'Betreten',
  },
  forms: { water: 'Wasser', ice: 'Eis', steam: 'Dampf' },
  chapters: {
    ring: ['Der angehaltene Kreis', 'Nim erwacht in einer Welt, die mitten im Fließen stehen geblieben ist.'],
    sea: ['Das stehende Meer', 'Wellen, die nie brechen. Irgendwo darunter liegt eine Erinnerung.'],
    glacier: ['Der schlafende Gletscher', 'Hier hat Maddler eingefroren, was er nicht denken wollte.'],
    clouds: ['Die hängenden Wolken', 'Kein Regen fällt. Und Maddler hört auf, in Rätseln zu sprechen.'],
    question: ['Die eine Frage', 'Was ist Wasser, wenn es alles sein kann?'],
  },
  guide: {
    title: 'Nims drei Gestalten',
    forms: {
      water: ['Springt am höchsten, passt durch Gitter, löscht Feuer und kann tauchen.', 'Dornen sind tödlich. Zu leicht für Druckplatten.'],
      ice: ['Schwer: drückt Platten, widersteht Dornen und Wind, rutscht mit Schwung.', 'Springt kaum und passt nicht durch Gitter.'],
      steam: ['Steigt von selbst auf, durch Gitter hindurch, und dreht Turbinen.', 'Hält nur gut zwei Sekunden, dann wird er kostenlos wieder zu Wasser. Feuer ist tödlich.'],
    },
    sparksTitle: 'Jeder Wechsel kostet einen Funken',
    sparks: 'Die Sterne oben links zeigen, wie oft du noch wechseln kannst. Eine Quelle füllt alle wieder auf. Hitze und Kälte verwandeln dich kostenlos.',
  },
  steps: {
    move: ['Lauf mit A und D oder den Pfeiltasten.', 'Lauf mit den Pfeilen links.'],
    jump: ['Spring mit der Leertaste.', 'Spring mit der großen Taste rechts.'],
    ice: ['Drück 2 und werde zu Eis. Achte auf die Sterne oben links: Einer erlischt.', 'Tippe den Würfel an und werde zu Eis. Achte auf die Sterne oben links: Einer erlischt.'],
    steam: ['Drück 3 und werde zu Dampf. Er steigt auf und regnet bald wieder ab.', 'Tippe die Wellen an und werde zu Dampf. Er steigt auf und regnet bald wieder ab.'],
    well: ['Berühre die leuchtende Quelle. Sie füllt deine Funken auf.', 'Berühre die leuchtende Quelle. Sie füllt deine Funken auf.'],
    done: ['Alle Funken sind zurück. Die Welt wartet rechts.', 'Alle Funken sind zurück. Die Welt wartet rechts.'],
  },
  denied: {
    energy: 'Keine Funken mehr. Eine Quelle füllt dich auf. Im Menü kommst du jederzeit zu ihr zurück.', zone: 'Hier bestimmt die Luft deine Gestalt.',
    space: 'Im Gitter kannst du nicht gefrieren.', air: 'Dampf braucht erst wieder festen Boden.',
  },
  cards: {
    spring: ['Oberflächenspannung', 'Wasser springt höher.'],
    glide: ['Schwarzeis', 'Eis rutscht schneller.'],
    fog: ['Dichter Nebel', 'Dampf hält länger.'],
    magnet: ['Sog', 'Münzen kommen von selbst.'],
    fin: ['Flosse', 'Wasser schwimmt und taucht schneller.'],
    surge: ['Springflut', 'Der Strahl trägt dich weiter.'],
    guard: ['Zweite Haut', 'Der erste Treffer macht dich zu Eis, statt dich zu zerreißen. Quellen erneuern sie.'],
    crampons: ['Raureif', 'Eis findet mehr Halt und bremst schneller.'],
    ram: ['Lawine', 'Der Gleitstoß hält länger an.'],
    leap: ['Federfrost', 'Eis springt höher.'],
    draft: ['Rückenwind', 'Dampf fliegt schneller zur Seite.'],
    breath: ['Langer Atem', 'Verdichteter Dampf steht länger still.'],
    feather: ['Nieselregen', 'Halte Springen: Wasser schwebt langsam herab.'],
  },
  shop: {
    energy: ['Funke', 'Ein Gestaltwechsel mehr, für immer.'],
    slot: ['Leere Fassung', 'Du kannst eine Karte mehr tragen.'],
    magnet: ['Karte: Sog', 'Münzen kommen von selbst.'],
  },
  abilities: {
    stomp: ['Eisschlag', 'Drücke als Eis in der Luft nach unten. Der Aufprall zerschlägt gesprungenen Stein.'],
    jet: ['Strahl', 'Drücke als Wasser noch einmal das Zeichen für Wasser. Du schießt nach vorn, auch in der Luft und gegen jede Strömung.'],
    ram: ['Gleitstoß', 'Drücke als Eis auf dem Boden noch einmal das Zeichen für Eis. Du rammst lose Wände ein und schiebst sogar Fels. Spring mitten im Stoß, und du fliegst weit.'],
    hover: ['Verdichten', 'Drücke als Dampf noch einmal das Zeichen für Dampf. Du stehst still in der Luft, ohne abzukühlen, und nichts weht dich fort.'],
  },
  intro: [
    'Früher war die Welt ein Kreis. Das Meer stieg als Nebel auf, der Nebel fiel als Schnee, der Schnee lief als Fluss zurück ins Meer.',
    'Über den Kreis wachte ein Geist, der auf jede Frage eine Antwort hatte. Bis ein Kind ihn fragte: „Was ist Wasser, wenn es alles sein kann?“',
    'Er fand keine Antwort. Also hielt er den Kreis an, um in Ruhe nachzudenken. Flüsse blieben stehen, Wolken hingen fest. Seitdem nennt er sich Maddler.',
    'Du bist Nim, der letzte Tropfen, der sich noch verwandeln kann. Und Maddler hat gerade bemerkt, dass du wach bist.',
  ],
  tablets: {
    cycle: 'In den Stein geritzt:\n„Wasser findet seinen Weg durch jedes Gitter. Dornen aber zerreißen es.“\n\nJeder Wechsel der Gestalt kostet einen Funken. Quellen geben dir alle zurück.',
    ice: '„Eis ist schwer genug für Druckplatten und fühlt keine Dornen. Es braucht Anlauf, aber dann hält es nichts mehr auf.“\n\nDarunter, in kleiner Schrift: „Dünner Stein bricht, wenn Eis tief genug fällt.“',
    steam: '„Dampf steigt, solange er warm ist. Danach fällt er als Regen zurück.“\n\nJemand hat ergänzt: „Es sei denn, er gefriert, bevor er durchs Gitter tropft.“',
    market: 'Der alte Markt. Hier trafen sich Fluss, Wolke und Schnee.\n\nIn der Mitte klafft ein Sprung im Boden. Von unten hört man jemanden murmeln, der mit sich selbst streitet.',
    heat: '„In der Schmiede hat niemand die Wahl: Hitze macht jeden zu Dampf.“\n\n„Gegen den Wind kommt nur an, wer schwer ist. Die Turbine aber dreht sich nur für Dampf.“',
    cold: '„Das Rad am Grund des Beckens öffnet die Tür, aber nicht lange. Tauche, dann beeil dich. Die Kälte hilft dir.“',
    three: 'Drei Siegel, drei Gestalten.\n„Eines wartet hinter Dornen. Eines hinter einem Gitter. Eines dort, wo der Aufwind hinträgt.“',
    gate: '„Er stellt Fragen, weil er sich vor der einen fürchtet. Berühre das Licht in der Gestalt, die seine Antwort ist.“',
  },
  voices: {
    hello: 'Ein Tropfen, der läuft? Wie unordentlich. Sag, was geht durch jede Tür, die keine ist?',
    frost: 'Was ist stärker, je kälter man es behandelt? Nein, nicht ich. Obwohl …',
    mist: 'Es steigt ohne Leiter, es fällt ohne Stolpern. Aber stehen, kleiner Nim? Stehen kann es nur, wenn es erstarrt.',
    market: 'Du bist weit gekommen. Hier haben sie früher gelacht. Ich habe es angehalten. Es war so laut beim Denken.',
    ember: 'Feuer hat Angst vor dir, Wind nicht. Wie unhöflich von beiden.',
    cold: 'Ich gebe dir vier Atemzüge. Mehr hat mir damals auch niemand gegeben.',
    deep: 'Du bist in meinen Keller gefallen. Drei Schlösser, und ich habe vergessen, warum. Lass sie zu. Bitte.',
  },
  wrong: 'Falsch. Aber ich bin noch hier, und die Frage auch.',
  riddles: [
    'Ich trage Schiffe, doch kein Fuß steht auf mir. Ich finde immer den Weg nach unten.',
    'Lass mich fallen, und ich zerbreche. Halt mich fest, und ich verschwinde.',
    'Ohne Flügel steige ich, ohne Augen weine ich, sobald mir kalt wird.',
    'Ich bin aus meinem Bruder gemacht, und doch schwimme ich auf ihm.',
  ],
  ending: [
    'Vier Fragen, vier Antworten. Maddlers Umriss flackert, als hätte jemand eine Kerze angehaucht.',
    '„Gut. Aber das waren die leichten“, sagt er. „Du hast nur mit meinem Schatten gesprochen. Ich sitze viel tiefer, bei der einen Frage.“',
    'Irgendwo über dir beginnt ein Bach zu fließen, zum ersten Mal seit langer Zeit.\n\nHier endet der erste Abschnitt. Du kannst weiter erkunden und fehlende Karten suchen.',
  ],
};

const en: Texts = {
  ui: {
    play: 'Wake up', resume: 'Keep flowing', newGame: 'Start over', confirmNew: 'Are you sure? Your progress will be lost.',
    subtitle: 'Three forms. One drop. No escaping the question.',
    cards: 'Cards', shop: 'The Collector', close: 'Close', skip: 'Skip', next: 'Next', back: 'Continue', goBack: 'Back',
    sound: 'Sound', music: 'Music', on: 'on', off: 'off', language: 'Language', coins: 'Coins', chests: 'Chests', of: 'of', slots: 'sockets filled',
    noCards: 'No cards yet. Look for chests, or ask the Collector at the market.',
    worn: 'Worn', full: 'All sockets are filled. Take a card off first.', pick: 'Choose a card to wear it or take it off.', hidden: 'Not found yet', soldOut: 'Sold out', toWell: 'Back to the well',
    menu: 'Menu', read: 'Read', trade: 'Trade', gotCard: 'New card', gotCoins: 'Coins found', gotSpark: 'New spark', gotAbility: 'New ability',
    rotate: 'Turn your device sideways.', controls: 'Controls',
    keys: 'A/D or arrows: move · Space: jump · 1/2/3: water/ice/steam · S: dive, slam · E: read, trade · R: back to the well · Esc: menu',
    left: 'Left', right: 'Right', down: 'Down', jump: 'Jump', guide: 'Forms', sparks: 'Sparks', try: 'Try it', settings: 'Settings',
    chapters: 'Chapters', chapter: 'Chapter', finished: 'Solved', here: 'You are here', locked: 'Closed until the chapter before it is solved.', soon: 'This part of the story is still being written.',
    replay: 'Live it again', replayNote: 'You keep everything you collected.', enter: 'Enter',
  },
  forms: { water: 'Water', ice: 'Ice', steam: 'Steam' },
  chapters: {
    ring: ['The Halted Circle', 'Nim wakes in a world that stopped in the middle of flowing.'],
    sea: ['The Standing Sea', 'Waves that never break. Somewhere below lies a memory.'],
    glacier: ['The Sleeping Glacier', 'This is where Maddler froze what he did not want to think.'],
    clouds: ['The Hanging Clouds', 'No rain falls. And Maddler stops speaking in riddles.'],
    question: ['The One Question', 'What is water, if it can be everything?'],
  },
  guide: {
    title: 'Nim’s three forms',
    forms: {
      water: ['Jumps highest, slips through grates, puts out fire and can dive.', 'Thorns are deadly. Too light for pressure plates.'],
      ice: ['Heavy: presses plates, ignores thorns and wind, slides with momentum.', 'Barely jumps and does not fit through grates.'],
      steam: ['Rises by itself, straight through grates, and turns turbines.', 'Lasts just over two seconds, then turns back into water for free. Fire is deadly.'],
    },
    sparksTitle: 'Every change costs one spark',
    sparks: 'The stars at the top left show how many changes you have left. A well refills them all. Heat and cold change you for free.',
  },
  steps: {
    move: ['Move with A and D or the arrow keys.', 'Move with the arrows on the left.'],
    jump: ['Jump with the space bar.', 'Jump with the large button on the right.'],
    ice: ['Press 2 to become ice. Watch the stars at the top left: one goes out.', 'Tap the cube to become ice. Watch the stars at the top left: one goes out.'],
    steam: ['Press 3 to become steam. It rises and soon rains back down.', 'Tap the waves to become steam. It rises and soon rains back down.'],
    well: ['Touch the glowing well. It refills your sparks.', 'Touch the glowing well. It refills your sparks.'],
    done: ['All sparks are back. The world is waiting to the right.', 'All sparks are back. The world is waiting to the right.'],
  },
  denied: {
    energy: 'No sparks left. A well will refill you. The menu always takes you back to one.', zone: 'Here the air decides your form.',
    space: 'You cannot freeze inside a grate.', air: 'Steam needs solid ground first.',
  },
  cards: {
    spring: ['Surface Tension', 'Water jumps higher.'],
    glide: ['Black Ice', 'Ice slides faster.'],
    fog: ['Dense Fog', 'Steam lasts longer.'],
    magnet: ['Undertow', 'Coins come to you.'],
    fin: ['Fin', 'Water swims and dives faster.'],
    surge: ['Spring Tide', 'The jet carries you further.'],
    guard: ['Second Skin', 'The first hit turns you to ice instead of tearing you apart. Wells renew it.'],
    crampons: ['Hoarfrost', 'Ice has more grip and brakes sooner.'],
    ram: ['Avalanche', 'The ram lasts longer.'],
    leap: ['Feather Frost', 'Ice jumps higher.'],
    draft: ['Tailwind', 'Steam drifts sideways faster.'],
    breath: ['Long Breath', 'Condensed steam stands still for longer.'],
    feather: ['Drizzle', 'Hold jump: water floats down slowly.'],
  },
  shop: {
    energy: ['Spark', 'One more change of form, for good.'],
    slot: ['Empty Setting', 'One more card slot.'],
    magnet: ['Card: Undertow', 'Coins come to you.'],
  },
  abilities: {
    stomp: ['Ice Slam', 'Press down in mid-air as ice. The impact shatters cracked stone.'],
    jet: ['Jet', 'As water, press the sign for water again. You shoot forward, even in mid-air and against any current.'],
    ram: ['Ram', 'As ice on the ground, press the sign for ice again. You break loose walls and push even boulders. Jump during the ram and you fly far.'],
    hover: ['Condense', 'As steam, press the sign for steam again. You stand still in mid-air without cooling down, and no wind can move you.'],
  },
  intro: [
    'The world used to be a circle. The sea rose as mist, the mist fell as snow, and the snow ran back to the sea as a river.',
    'A spirit watched over the circle and had an answer to every question. Until a child asked: “What is water, if it can be anything?”',
    'He found no answer. So he stopped the circle to think in peace. Rivers stood still, clouds hung in place. Since then he has called himself Maddler.',
    'You are Nim, the last drop that can still change. And Maddler has just noticed that you are awake.',
  ],
  tablets: {
    cycle: 'Scratched into the stone:\n“Water finds its way through any grate. But thorns tear it apart.”\n\nEvery change of form costs a spark. Wells give them all back.',
    ice: '“Ice is heavy enough for pressure plates and feels no thorns. It needs a run-up, but then nothing stops it.”\n\nBelow, in small letters: “Thin stone breaks when ice falls far enough.”',
    steam: '“Steam rises while it is warm. Then it falls back as rain.”\n\nSomeone has added: “Unless it freezes before it drips through the grate.”',
    market: 'The old market. River, cloud and snow used to meet here.\n\nA crack runs through the middle of the floor. Below it, someone is muttering and arguing with himself.',
    heat: '“In the forge, nobody has a choice: heat turns everyone to steam.”\n\n“Only the heavy make headway against the wind. But the turbine turns for steam alone.”',
    cold: '“The wheel at the bottom of the pool opens the door, but not for long. Dive, then hurry. The cold will help you.”',
    three: 'Three seals, three forms.\n“One waits behind thorns. One behind a grate. One where the updraft leads.”',
    gate: '“He asks questions because he fears the one. Touch the light in the form that is his answer.”',
  },
  voices: {
    hello: 'A drop that walks? How untidy. Tell me, what passes through every door that is not a door?',
    frost: 'What grows stronger the colder you treat it? No, not me. Although …',
    mist: 'It climbs without a ladder and falls without a stumble. But stand, little Nim? It can only stand once it stiffens.',
    market: 'You have come far. They used to laugh here. I stopped it. It was so loud while I was thinking.',
    ember: 'Fire is afraid of you, wind is not. How rude of them both.',
    cold: 'I will give you four breaths. Nobody gave me more than that, back then.',
    deep: 'You fell into my cellar. Three locks, and I forget why. Leave them shut. Please.',
  },
  wrong: 'Wrong. But I am still here, and so is the question.',
  riddles: [
    'I carry ships, yet no foot stands on me. I always find the way down.',
    'Drop me and I shatter. Hold me tight and I vanish.',
    'I rise without wings and weep without eyes as soon as I grow cold.',
    'I am made of my brother, and yet I float on him.',
  ],
  ending: [
    'Four questions, four answers. Maddler’s outline flickers as if someone had breathed on a candle.',
    '“Good. But those were the easy ones,” he says. “You have only spoken to my shadow. I sit much deeper, beside the one question.”',
    'Somewhere above you a stream begins to run, for the first time in ages.\n\nThis is the end of the first chapter. You can keep exploring and look for missing cards.',
  ],
};

export const TEXT: Record<Lang, Texts> = { de, en };
