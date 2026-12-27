import type { SkinId } from './skins';
import type { CardId } from './cards';
import type { Chapter } from './chapters';
import type { Says } from '../core/reveal';

export type Lang = 'de' | 'en';

interface Texts {
  ui: Record<
    'play' | 'resume' | 'newGame' | 'confirmNew' | 'subtitle' | 'cards' | 'shop' | 'close' | 'next' | 'back' | 'goBack' | 'sound' | 'music' | 'on' | 'off' |
    'language' | 'coins' | 'chests' | 'of' | 'slots' | 'noCards' | 'worn' | 'full' | 'pick' | 'hidden' | 'toWell' | 'pull' | 'thingsBack' | 'saved' | 'menu' | 'read' | 'trade' |
    'gotCard' | 'gotCoins' | 'gotSlot' | 'gotAbility' | 'skip' | 'rotate' | 'settings' | 'controls' | 'keys' | 'left' | 'right' | 'down' | 'jump' | 'guide' |
    'try' | 'chapters' | 'chapter' | 'finished' | 'here' | 'locked' | 'soon' | 'replay' | 'replayNote' | 'skins' | 'pickSkin' | 'gotSkin' | 'moreLater' | 'quit' | 'map' | 'unknown' | 'closer' | 'farther' | 'fill' | 'unfill' | 'fillHome' | 'allSold' | 'enter' | 'speech' | 'lives' |
    'searching' | 'silent' | 'notSaved' | 'inAccount' | 'onDevice' | 'earlier' | 'swapSure' | 'foundEarlier' | 'nimlings' | 'nimlingFound' | 'nimlingsAbout' | 'nimlingsAll', string>;
  forms: Record<'water' | 'ice' | 'steam', string>;
  chapters: Record<Chapter['id'], [name: string, about: string]>;
  /** What the camera shows after a switch. {n} and {m}: how much of it is done. */
  looks: Record<Says, string>;
  /** Names of the rooms that can change from afar. */
  places: Record<string, string>;
  /** Names of the rooms on the map. */
  rooms: Record<string, string>;
  /** Per form what it can do, in a few words. */
  guide: { title: string; forms: Record<'water' | 'ice' | 'steam', string>; skills: Record<'stomp' | 'jet' | 'ram' | 'hover', string> };
  steps: Record<'move' | 'jump' | 'ice' | 'steam' | 'well' | 'done', [keyboard: string, touch: string]>;
  denied: Record<'zone' | 'space' | 'air', string>;
  cards: Record<CardId, [name: string, effect: string]>;
  skins: Record<SkinId, [name: string, about: string]>;
  /** An empty card slot. */
  slot: [name: string, effect: string];
  abilities: Record<string, [name: string, effect: string]>;
  intro: string[];
  tablets: Record<string, string>;
  voices: Record<string, string>;
  /** Maddler after a wrong answer. */
  wrong: string;
  riddles: string[];
  /** The last fight. `ask` has the questions of the first phase, answered by ANSWERS in core/duel.ts, `answer` one line per round of the last. */
  duel: Record<'ask' | 'answer', string[]> & Record<'heat' | 'wind' | 'flood' | 'hunt' | 'storm' | 'storm2' | 'lost', string>;
  /** What is told after a chapter. */
  endings: Record<Chapter['id'], string[]>;
  /** What Maddler himself says in them: chapter and page. */
  spoken: Record<string, string>;
}

const de: Texts = {
  ui: {
    play: 'Aufwachen', resume: 'Weiterfließen', newGame: 'Neu beginnen', confirmNew: 'Wirklich? Dein Spielstand geht verloren.',
    searching: 'Spielstand wird gesucht …', silent: 'Dein gesicherter Spielstand ist gerade nicht erreichbar. Beginnst du trotzdem, bleibt er erhalten.',
    notSaved: 'Hier lässt sich nichts speichern. Beim Schließen geht der Fortschritt verloren.', inAccount: 'Dein Spielstand ist in deinem Claude-Konto gesichert.', onDevice: 'Dein Spielstand liegt nur auf diesem Gerät.',
    earlier: 'Früherer Spielstand', swapSure: 'Tauschen? Noch einmal tippen', foundEarlier: 'Früherer Spielstand gefunden, siehe Einstellungen',
    subtitle: 'Drei Gestalten. Ein Tropfen. Kein Entkommen vor der Frage.',
    cards: 'Karten', shop: 'Die Sammlerin', close: 'Schließen', skip: 'Überspringen', next: 'Weiter', back: 'Weiterspielen', goBack: 'Zurück',
    quit: 'Spiel beenden', map: 'Landkarte', unknown: 'Noch nicht erkundet', closer: 'Näher heran', farther: 'Ganze Karte', fill: 'Vollbild', unfill: 'Vollbild beenden', fillHome: 'Vollbild auf dem iPhone: Tippe in Safari auf Teilen, dann auf „Zum Home-Bildschirm“. Öffne maddler von dort. Der Spielstand beginnt dort neu.',
    sound: 'Ton', music: 'Musik', speech: 'Maddlers Stimme', lives: 'Leben', on: 'an', off: 'aus', language: 'Sprache', coins: 'Münzen', chests: 'Truhen', of: 'von', slots: 'Fassungen belegt',
    noCards: 'Noch keine Karten. Sie liegen in Truhen, und die Sammlerin im Markt verkauft auch welche.',
    worn: 'Getragen', full: 'Alle Fassungen sind belegt. Leg zuerst eine Karte ab.', pick: 'Wähle eine Karte, um sie zu tragen oder abzulegen.', hidden: 'Noch nicht gefunden', toWell: 'Zurück zum Speicherpunkt', pull: 'Klemmt? Runter hält fest, dann zieh sie weg.', thingsBack: 'In diesem Raum liegt alles wieder am Anfang.', saved: 'Zwischengespeichert',
    menu: 'Menü', read: 'Lesen', trade: 'Handeln', gotCard: 'Neue Karte', gotCoins: 'Münzen gefunden', gotSlot: 'Neue Fassung', gotAbility: 'Neue Fähigkeit',
    rotate: 'Dreh dein Gerät ins Querformat.', controls: 'Steuerung',
    keys: 'A/D oder Pfeile: bewegen · Leertaste: springen · 1/2/3: Wasser/Eis/Dampf · noch einmal: Fähigkeit der Gestalt · S: tauchen, stampfen · E: lesen, handeln · R: zurück zum Speicherpunkt · M: Landkarte · F: Vollbild · Esc: Menü',
    nimlings: 'Nimlinge', nimlingFound: 'Nimling gefunden', nimlingsAbout: 'Kleine Tropfen, die verloren gingen, als alles stehen blieb. Sie sitzen, wo niemand hinsieht, manche sogar im Fels. Ab und zu verrät sie ein Glitzern.', nimlingsAll: 'Alle sind wieder da. Drei von ihnen gehen jetzt mit dir.',
    left: 'Links', right: 'Rechts', down: 'Runter', jump: 'Springen', guide: 'Gestalten', try: 'Ausprobieren', settings: 'Einstellungen',
    chapters: 'Kapitel', chapter: 'Kapitel', finished: 'Gelöst', here: 'Hier bist du gerade', locked: 'Verschlossen, bis das Kapitel davor gelöst ist.', soon: 'Dieser Teil der Geschichte wird noch geschrieben.',
    replay: 'Noch einmal erleben', replayNote: 'Karten, Fassungen und Gewänder behältst du. Die Münzen liegen wieder da.', skins: 'Gewänder', pickSkin: 'Nur fürs Auge. Nims Kräfte ändern sich nicht.', gotSkin: 'Neues Gewand', moreLater: 'Nach dem nächsten Kapitel bringt sie neue Ware mit.', allSold: 'Du hast alles, was sie je gefunden hat.', enter: 'Betreten',
  },
  forms: { water: 'Wasser', ice: 'Eis', steam: 'Dampf' },
  looks: {
    open: 'Die Tür ist offen', shut: 'Die Tür schließt sich', part: 'Die Tür wartet noch: {n} von {m}', thaw: 'Das Eis taut: {n} von {m}', thawed: 'Der See ist aufgetaut',
    lift: 'Der Lift setzt sich in Bewegung', lever: 'Ein neuer Hebel ist da', rise: 'Das Wasser steigt', sink: 'Das Wasser sinkt', light: 'Sonnenlicht fällt herein', dark: 'Das Licht erlischt',
    mirror: 'Ein Spiegel dreht sich', heat: 'Es wird heiß', cool: 'Die Hitze ist fort', cold: 'Es wird eisig', mild: 'Die Kälte ist fort', flow: 'Die Strömung setzt ein', still: 'Die Strömung ruht', wind: 'Der Wind dreht auf', calm: 'Der Wind legt sich',
  },
  rooms: {
    quelle: 'Die Quelle', frost: 'Frostraum', nebel: 'Nebelraum', markt: 'Markt', schmiede: 'Schmiede', kaelte: 'Kältekammer', tiefe: 'Keller', tor: 'Maddlers Tor', strand: 'Strand', mole: 'Mole',
    hafen: 'Hafen', wrack: 'Wrack', zisterne: 'Zisterne', strahl: 'Kammer des Strahls', garten: 'Garten', pumpwerk: 'Pumpwerk', leuchtturm: 'Leuchtturm', riff: 'Riff', grotte: 'Rauchhöhle', erinnerung: 'Erinnerung',
    moraene: 'Moräne', see: 'Gefrorener See', stollen: 'Stollen', kluft: 'Kluft', rutsche: 'Rutsche', gipfel: 'Gipfel', spiegel: 'Spiegelsaal', kammer: 'Lichtkammer', tiefeis: 'Unter dem See', schmelze: 'Schmelzwasser-Halle',
    lichtspiel: 'Lichtspiel', herz: 'Herz des Gletschers', aufstieg: 'Aufstieg', warte: 'Wolkenwarte', windkanal: 'Windkanal', rohre: 'Kupferrohre', nest: 'Nest', insel: 'Insel', lichtweg: 'Lichtweg', gewitter: 'Gewitter',
    amboss: 'Amboss', auge: 'Auge des Sturms', wort: 'Das Wort', tiefgang: 'Tiefgang', stufen: 'Stufen', kreuzweg: 'Kreuzweg', becken: 'Wasserprüfung', esse: 'Dampfprüfung', firn: 'Eisprüfung', frage: 'Die eine Frage',
  },
  places: {
    strand: 'Am Strand', mole: 'An der Mole', hafen: 'Im Hafen', wrack: 'Im Wrack', riff: 'Am Riff', moraene: 'In der Moräne', see: 'Am gefrorenen See', spiegel: 'Im Spiegelsaal', kammer: 'In der Lichtkammer',
    schmelze: 'In der Schmelzwasser-Halle', warte: 'In der Wolkenwarte', windkanal: 'Im Windkanal', lichtweg: 'Auf dem Lichtweg', kreuzweg: 'Am Kreuzweg', becken: 'Im Beckenraum',
  },
  chapters: {
    ring: ['Der angehaltene Kreis', 'Nim erwacht in einer Welt, die mitten im Fließen stehen geblieben ist.'],
    sea: ['Das stehende Meer', 'Wellen, die nie brechen. Irgendwo darunter liegt eine Erinnerung.'],
    glacier: ['Der schlafende Gletscher', 'Hier hat Maddler eingefroren, was er nicht denken wollte.'],
    clouds: ['Die hängenden Wolken', 'Kein Regen fällt. Und Maddler hört auf, in Rätseln zu sprechen.'],
    question: ['Die eine Frage', 'Was ist Wasser, wenn es alles sein kann?'],
  },
  guide: {
    title: 'Nims drei Gestalten',
    forms: { water: 'Springt und schwimmt', ice: 'Ist schwer und rutscht', steam: 'Steigt nach oben' },
    skills: { stomp: 'in der Luft nach unten', jet: 'noch einmal Wasser', ram: 'noch einmal Eis', hover: 'noch einmal Dampf' },
  },
  steps: {
    move: ['Lauf mit A und D oder den Pfeiltasten.', 'Lauf mit den Pfeilen links.'],
    jump: ['Spring mit der Leertaste.', 'Spring mit der großen Taste rechts.'],
    ice: ['Drück 2 und werde zu Eis. Es ist schwer und rutscht weit.', 'Tippe den Würfel an und werde zu Eis. Es ist schwer und rutscht weit.'],
    steam: ['Drück 3 und werde zu Dampf. Er steigt auf und regnet bald wieder ab.', 'Tippe die Wellen an und werde zu Dampf. Er steigt auf und regnet bald wieder ab.'],
    well: ['Berühre das zerbrochene Ringstück.', 'Berühre das zerbrochene Ringstück.'],
    done: ['Es fließt wieder. Stößt dir etwas zu, geht es hier weiter.', 'Es fließt wieder. Stößt dir etwas zu, geht es hier weiter.'],
  },
  denied: {
    zone: 'Hier bestimmen Hitze, Kälte oder Licht deine Gestalt.',
    space: 'Hier ist kein Platz, um dich zu verwandeln.', air: 'Dampf braucht erst wieder festen Boden.',
  },
  cards: {
    spring: ['Oberflächenspannung', 'Wasser springt höher.'],
    glide: ['Schwarzeis', 'Eis rutscht schneller.'],
    fog: ['Dichter Nebel', 'Dampf hält länger.'],
    magnet: ['Sog', 'Münzen kommen von selbst.'],
    fin: ['Flosse', 'Wasser schwimmt und taucht schneller.'],
    surge: ['Springflut', 'Der Strahl trägt dich weiter.'],
    guard: ['Zweite Haut', 'Der erste Treffer macht dich nur zu Eis. Speicherpunkte erneuern sie.'],
    crampons: ['Raureif', 'Eis findet mehr Halt und bremst schneller.'],
    ram: ['Lawine', 'Der Gleitstoß hält länger an.'],
    leap: ['Federfrost', 'Eis springt höher.'],
    draft: ['Rückenwind', 'Dampf fliegt schneller zur Seite.'],
    breath: ['Langer Atem', 'Verdichteter Dampf steht länger still.'],
    feather: ['Nieselregen', 'Halte Springen: Wasser schwebt langsam herab.'],
    luck: ['Glücksmünze', 'Manche Münze zählt doppelt.'],
    scent: ['Spürnase', 'Goldstaub führt dich zu Münzen.'],
    hourglass: ['Wasseruhr', 'Türen bleiben länger offen.'],
    swift: ['Eile', 'Strahl und Stoß laden schneller.'],
    heart: ['Zweites Herz', 'Ein Treffer mehr im letzten Kampf.'],
  },
  skins: {
    dew: ['Tau', 'So bist du gefallen.'], honey: ['Honig', 'Zäh, warm und golden.'], rose: ['Rosenwasser', 'Blüten treiben darin.'], ink: ['Tinte', 'Ein Brief, nie geschrieben.'],
    moss: ['Moosachat', 'Feine Adern wie in einem Blatt.'], silver: ['Quecksilber', 'Die ganze Welt spiegelt sich darin.'], ember: ['Glut', 'Unter der Kruste brennt es noch.'],
    aurora: ['Polarlicht', 'Ein Himmel, der nicht stillhält.'], stars: ['Sternennacht', 'Jeder Tropfen war einmal Himmel.'], smoke: ['Maddlers Rauch', 'Ein Geschenk. Er braucht ihn nicht mehr.'], source: ['Kreislauf', 'Der Dank der Nimlinge. Drei kommen mit.'],
  },
  slot: ['Leere Fassung', 'Du kannst eine Karte mehr tragen.'],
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
    cycle: 'In den Stein geritzt:\n„Wasser findet seinen Weg durch jedes Gitter. Dornen aber zerreißen es.“\n\nDarunter: „Sein Ring zerbrach in viele Stücke. Wo ein Tropfen eins berührt, fließt es wieder und merkt sich ihn.“',
    ice: '„Eis ist schwer genug für Druckplatten und fühlt keine Dornen. Es braucht Anlauf, aber dann hält es nichts mehr auf.“\n\nDarunter, in kleiner Schrift: „Dünner Stein bricht, wenn Eis tief genug fällt.“',
    steam: '„Dampf steigt, solange er warm ist. Danach fällt er als Regen zurück.“\n\nJemand hat ergänzt: „Es sei denn, er gefriert, bevor er durchs Gitter tropft.“',
    market: 'Der alte Markt. Hier trafen sich Fluss, Wolke und Schnee.\n\nIn der Mitte klafft ein Sprung im Boden. Von unten hört man jemanden murmeln, der mit sich selbst streitet.',
    heat: '„In der Schmiede hat niemand die Wahl: Hitze macht jeden zu Dampf.“\n\n„Gegen den Wind kommt nur an, wer schwer ist. Die Turbine aber dreht sich nur für Dampf.“',
    cold: '„Das Rad am Grund des Beckens öffnet die Tür, aber nicht lange. Tauche, dann beeil dich. Die Kälte hilft dir.“',
    three: 'Drei Siegel, drei Gestalten.\n„Eines wartet hinter Dornen. Eines hinter einem Gitter. Eines dort, wo der Aufwind hinträgt.“',
    gate: '„Er stellt Fragen, weil er sich vor der einen fürchtet. Berühre das Licht in der Gestalt, die seine Antwort ist.“',
    // Kapitel 2
    gate2: 'Ein Tor, und darin drei dunkle Siegel: ein Leuchtturm, eine Pumpe, ein Mond.\n\n„Weck alle drei. Das Meer beginnt rechts hinter der Mole.“',
    crate: '„Kisten sind leicht. Wasser schiebt sie vor sich her, auch wenn sie schwimmen. Eis schiebt sie schneller.“\n\n„Klemmt eine, dann halt sie mit Runter fest und zieh. Noch einmal Runter oder ein Sprung lässt sie los. Und ist alles verbaut: Zurück zum Speicherpunkt, dann liegt im Raum alles wieder am Anfang.“\n\n„Und eine Kiste hält eine Druckplatte länger als du.“',
    tide: '„Dieser Hebel hebt und senkt den Hafen. Und nicht nur den.“\n\nDarunter: „Was schwimmt, steigt mit. Was unter der Mauer durch soll, muss gehen, solange Ebbe ist.“',
    flow: 'Drei Kanäle, übereinander:\n„Den ersten Strom hält das Rad kurz an. Der zweite packt alles, was ihn berührt, doch Dampf spürt keine Strömung. Im dritten wohnen Lichter, die stechen. Eis fühlt sie nicht.“',
    sponge: '„Ein nasser Schwamm ist eine Säule, ein trockener nur eine Stufe. Eis presst ihn aus. Ein Strahl macht ihn wieder voll, und er hebt, was auf ihm liegt.“',
    lock: '„Eine Schleuse ist eine Treppe für alles, was schwimmt. Erst steigen, dann hinüber, dann sinken.“',
    lift: '„Aufzüge folgen ihrem Schalter. Schick die Kiste hinauf, nicht dich.“',
    reef: '„Der Brunnen am Riff steigt erst, wenn die Pumpe läuft. Der Kanal darüber trägt nur bei Flut.“',
    smoke: 'Hastig eingeritzt:\n„Er schläft hier. Wenn er dich bemerkt, steigt der Rauch von unten. Dann gibt es nur einen Weg: nach oben. Bleib nicht stehen.“',
    // Kapitel 3
    blocks: '„Eisblöcke gleiten, bis etwas sie aufhält: eine Wand, eine Grube oder ein anderer Block.“\n\n„Wer einen zu weit stößt, geht hinaus und kommt wieder. Dann liegt alles am alten Platz.“',
    lake: '„Unter diesem See liegt, was er vergessen wollte. Drei Zweifel halten das Eis zusammen. Sie schmelzen nur im Licht, und Licht gibt es nur am Gipfel.“',
    melt: '„Hitze nimmt jeden Block. Die Räder halten sie an, aber nur für ein paar Atemzüge. Stoß erst, dann denk nach.“\n\nJemand hat ergänzt: „Andersherum.“',
    ram: '„Fels weicht nur dem Gleitstoß, und lose Wände auch.“\n\n„Zwei Platten, zwei Lasten. Was zuerst kommt, liegt hinten.“',
    leap: '„Unter niedrigen Decken hilft kein hoher Sprung. Stoß dich ab und spring mitten im Stoß.“',
    light: '„Dampf, der im Licht bleibt, kühlt nicht ab. Eis, das ins Licht gerät, ist keins mehr.“\n\n„Dreh das Rad, und die Sonne fällt durch den ganzen Gletscher. Auch dorthin, wo du schon warst.“',
    mirrors: '„Spiegel lassen sich schieben wie Kisten. Das Licht geht gerade, bis ihm etwas im Weg steht: Räum weg, was dir im Weg steht, dann steht es auch ihm nicht im Weg.“',
    tunnel: '„Zwei Gruben, zwei Blöcke und ein Fels, der falsch fallen kann. Denk nach, bevor du ihn stößt.“',
    float: '„Eis schwimmt. Aber es schmilzt im Licht, noch bevor es ankommt. Stell den Spiegel dazwischen.“\n\n„Das Wasser kommt erst, wenn unten die Quelle taut. Mit dem Strahl stößt du an, was schwimmt.“',
    sweep: '„Der Wind schiebt den Spiegel, und sein Strahl wandert über drei Gläser. Sie leuchten nur kurz nach. Sei an der Tür, wenn alle drei brennen.“\n\n„Räum vorher den Weg frei: seinen unten und den des Lichts oben.“',
    // Kapitel 4
    clouds: '„Wolken tragen nur Wasser. Eis bricht hindurch, Dampf steigt hindurch.“\n\n„Blitze verschonen nur, wer gefroren ist. Sie halten ihren Takt. Zähl mit.“',
    pipe: '„In ein Rohr passt nur Dampf. Darin kühlt er nicht ab, so lang es auch ist.“',
    wind: '„Der Hebel dreht den Wind am ganzen Himmel. Westwind trägt dich zum Licht, Ostwind ins Gewitter.“\n\n„Drei Herzen wecken den großen Aufwind. Er führt ins Auge des Sturms.“',
    gust: '„Der Ostwind schiebt, was du nicht tragen kannst. Der Westwind bringt dich dorthin zurück, wo du etwas übersehen hast.“',
    pipes: '„Hinauf geht es von allein. Hinunter nur mit dem Wind, und der hat seinen Schalter am anderen Ende.“',
    hover: 'Neben dem leeren Nest:\n„Sie stand einfach in der Luft und wartete, bis der Blitz vorbei war.“',
    ride: '„Der Aufwind trägt Kisten. Und wer auf der Kiste steht, reist mit, in jeder Gestalt.“',
    ray: '„Ein Strahl unter der Decke ist eine Straße für Dampf. Aber erst muss der Regen die Kiste zum Schalter heben.“',
    storm: '„Auf den Wolken steht nur Wasser. Auf dem Fels überlebt nur Eis. Dazwischen zählst du bis drei.“',
    eye: '„Der Hebel macht den Wind. Der Wind bewegt die Kiste. Die Kiste öffnet den Weg. Und du musst längst unterwegs sein.“',
    // Kapitel 5
    last: '„Dieser Weg fragt alles ab, was du gelernt hast. Danach fragt nur noch er.“',
    trials: '„Drei Kammern bewachen seine Tür, eine für jede Gestalt. Keine lässt sich allein lösen: Was du in der einen bewegst, verändert die nächste.“',
    becken: '„Ein Hebel, zwei Schächte: Steigt das Wasser im einen, sinkt es im anderen. Kisten schwimmen dorthin, wo du sie brauchst.“\n\n„Rechts wartet ein Glas auf die Sonne. Sie scheint hier erst, wenn das Siegel aus Eis gebrochen ist.“',
    esse: '„Licht hält Dampf warm. Räum ihm den Weg frei, stell den Spiegel unter den Kamin und steig darin auf. Vor den Blitzen musst du stillstehen.“',
    firn: '„Ein Fels füllt die Grube, ein Block ruft den Aufzug. Oben liegen zwei Mulden, und dazwischen Glut. Ein Atemzug Kälte reicht für einen Block.“',
    door: '„Hinter dieser Tür sitzt er. Wenn der Ring um ihn sich schließt, musst du die Antwort schon sein.“\n\n„Drei Treffer verzeiht er dir in jeder Runde. Danach beginnt diese Runde von vorn, nicht alles.“',
  },
  voices: {
    hello: 'Ein Tropfen, der läuft? Wie unordentlich. Sag, was geht durch jede Tür, die keine ist?',
    frost: 'Was ist stärker, je kälter man es behandelt? Nein, nicht ich. Obwohl …',
    mist: 'Es steigt ohne Leiter, es fällt ohne Stolpern. Aber stehen, kleiner Nim? Stehen kann es nur, wenn es erstarrt.',
    market: 'Du bist weit gekommen. Hier haben sie früher gelacht. Ich habe es angehalten. Es war so laut beim Denken.',
    ember: 'Feuer hat Angst vor dir, Wind nicht. Wie unhöflich von beiden.',
    cold: 'Ich gebe dir vier Atemzüge. Mehr hat mir damals auch niemand gegeben.',
    deep: 'Du bist in meinen Keller gefallen. Drei Schlösser, und ich habe vergessen, warum. Lass sie zu. Bitte.',
    sea1: 'Du bist also bis ans Meer gelaufen. Ich habe es mitten in der Welle angehalten. Hör hin. Nichts. Herrlich.',
    sea2: 'Was kommt zweimal am Tag und bleibt doch nie? Die Flut. Ich habe sie an die Leine gelegt. Fass den Hebel nicht an.',
    sea3: 'Dieses Schiff wollte nur nach Hause. Ich habe ihm gesagt, es soll warten. Es wartet sehr gut.',
    sea4: 'Du bringst zum Fließen, was ich mühsam angehalten habe. Weißt du, was hinter dem Tor am Strand liegt? Nein. Und so soll es bleiben.',
    sea5: 'Halt. Nicht hier. Dieser Ort gehört mir allein. Lauf, kleiner Nim. Lauf nach oben, solange du noch Atem hast.',
    ice1: 'Kalt genug? Hier oben bewahre ich auf, was ich nicht denken will. Gefrorene Gedanken machen keinen Lärm.',
    ice2: 'Drei Zweifel liegen unter diesem Eis. Einer von ihnen flüstert: Du hast dich geirrt. Rate, welcher am lautesten ist.',
    ice3: 'Was zeigt dir jeden Tag ein anderes Gesicht und hat selbst keines? Ich mag keine Spiegel. Sie fragen zurück.',
    ice4: 'Nicht tiefer. Dort unten liegt der Tag, an dem ich zum ersten Mal sagte: Ich weiß es nicht.',
    ice5: 'Hörst du es tropfen? So klingt ein Gedanke, der auftaut. Einer nach dem anderen. Und ich kann keinen davon aufhalten.',
    cloud1: 'Du gibst nicht auf. Dann diesmal kein Rätsel. Nur eine Bitte: Dreh um.',
    cloud2: 'Früher fiel hier jeden Abend Regen. Das Kind hat darunter getanzt. Ich höre seine Schritte noch, wenn der Wind dreht.',
    cloud3: 'Siehst du die Blitze? Das bin ich, wenn ich nachdenke. Es hört nicht auf, Nim. Es hört niemals auf.',
    cloud4: 'Wenn alles wieder fließt, vergeht auch alles wieder. Willst du das? Ich halte die Welt nicht gefangen. Ich halte sie fest.',
    end1: 'Nun gut. Komm herunter. Ganz unten sitze ich, neben der einen Frage. Und sie lässt mich nicht los.',
    end2: 'Jede Tür, die ich geschlossen habe, hast du geöffnet. Nur eine habe ich selbst nie gefunden: die Antwort.',
    end3: 'Drei Kammern, drei Siegel. Jede hält die andere fest. So wollte ich es: Nichts bewegt sich, weil sich nichts bewegt.',
    end4: 'Alle drei gebrochen. Dann komm herein, Nim. Ich bin müde. Aber leicht mache ich es dir nicht.',
  },
  wrong: 'Falsch. Aber ich bin noch hier, und die Frage auch.',
  riddles: [
    'Ich trage Schiffe, doch kein Fuß steht auf mir. Ich finde immer den Weg nach unten.',
    'Lass mich fallen, und ich zerbreche. Halt mich fest, und ich verschwinde.',
    'Ohne Flügel steige ich, ohne Augen weine ich, sobald mir kalt wird.',
    'Ich bin aus meinem Bruder gemacht, und doch schwimme ich auf ihm.',
  ],
  duel: {
    ask: [
      'Ich bin Wasser, das stehen geblieben ist.', 'Ich fülle jeden Raum und wiege nichts.', 'Ich habe ein Bett und schlafe nie.',
      'Der Kessel schreit nach mir, das Fenster weint um mich.', 'Im Winter bin ich das Dach der Fische.', 'Ich bin weich und höhle doch den Stein.',
      'Ich wachse am Dachrand nach unten und fürchte den Mittag.', 'Man sieht dich durch mich nur halb, und wer mich greift, hält nichts.', 'Ich spiegle den Himmel, bis ein Kiesel ihn in Ringe schlägt.',
      'Bei Kälte komme ich aus deinem Mund und sage doch kein Wort.', 'Ich sprenge den Fels, in den ich geschlichen bin.', 'Ich trage dich, wenn du liegst, und verschlinge dich, wenn du stehst.',
      'Ich zog die schwersten Züge und war doch leichter als die Luft.', 'Ich baue Brücken über Nacht, und kein Hammer hat geschlagen.',
    ],
    heat: 'Dann verbrenne!', wind: 'Halt dich fest, wenn du kannst!', flood: 'Alles ertrinkt. Auch du.', hunt: 'Meine Geister vergessen niemanden.',
    storm: 'Genug gefragt. Jetzt antworte dem Sturm!', storm2: 'Du stehst noch? Dann alles noch einmal, und schlimmer!',
    answer: ['Nur noch die eine. Was ist Wasser, wenn es alles sein kann?', 'Noch einmal! Was ist es?', 'Sag es mir. Bitte.'],
    lost: 'Wieder keine Antwort. Diese Runde beginnt von vorn.',
  },
  endings: {
    ring: [
      'Vier Fragen, vier Antworten. Maddlers Umriss flackert, als hätte jemand eine Kerze angehaucht.',
      '„Gut. Aber das waren die leichten“, sagt er. „Du hast nur mit meinem Schatten gesprochen. Ich sitze viel tiefer, bei der einen Frage.“',
      'Irgendwo über dir beginnt ein Bach zu fließen, zum ersten Mal seit langer Zeit.\n\nDahinter rauscht etwas, das einmal ein Meer war.',
    ],
    sea: [
      'Über dem Rauch ist es still. Ein Ufer, warmes Licht, ein Kind mit nassen Füßen. Es lacht, als hätte es auf dich gewartet.',
      '„Geist“, ruft es ins Wasser, „du weißt doch alles. Was ist Wasser, wenn es alles sein kann?“ Und der Geist öffnet den Mund und findet darin, zum ersten Mal, nichts.',
      'Das Kind hat ihn nicht ausgelacht. Es hat sich zu ihm gesetzt und mit ihm aufs Meer gesehen. Das hat er vergessen.\n\nHinter dir bricht endlich eine Welle und rollt ans Land.',
    ],
    glacier: [
      'Im Herzen des Gletschers brennt ein kleines Licht. Darin sitzt Maddler, noch ohne Rauch, über die eine Frage gebeugt.',
      '„Wenn ich es nicht weiß“, sagt er leise, „wozu bin ich dann da?“ Niemand war da, um ihm zu antworten. Also hat er den Satz eingefroren und einen ganzen Winter daraufgelegt.',
      'Der Satz taut in deinen Händen. Er wiegt fast nichts.\n\nÜber dir knackt das Eis, und ein Bach macht sich auf den Weg ins Tal.',
    ],
    clouds: [
      'Er steht vor dir, und diesmal ist es kein Schatten. „Ich bin müde, Nim“, sagt er. „Kein Rätsel mehr. Ich bitte dich nur: Lass es gut sein.“',
      '„Solange nichts fließt, geht nichts verloren. Kein Sommer. Kein Kind, das groß wird und nicht mehr wiederkommt.“',
      'Du sagst nichts. Du wirst zur Wolke, dann zum Tropfen, und fällst ihm in die offene Hand. Er sieht dich lange an und weicht zurück, hinunter ins Dunkel.\n\nDann fängt es an zu regnen.',
    ],
    question: [
      'Eis. Wasser. Dampf. Du hältst nicht mehr an, du wechselst immer weiter, bis niemand sagen kann, wo das eine aufhört und das andere beginnt.',
      '„Ach so“, sagt Maddler. „Es ist nicht das eine und nicht das andere. Es ist das, was sich verwandelt und dabei es selbst bleibt.“ Der Rauch fällt von ihm ab wie ein zu schwerer Mantel.',
      '„Und ich?“, fragt er. „Was bin ich, wenn ich etwas nicht weiß?“ Du setzt dich neben ihn. Der Ring über ihm schließt sich, ruckt und beginnt sich zu drehen.',
      'Das Meer steigt als Nebel auf. Der Nebel fällt als Schnee. Der Schnee läuft als Fluss zurück ins Meer. Und wer am Ufer eine Frage stellt, hört manchmal jemanden lachen und sagen: „Das weiß ich nicht. Komm, wir sehen nach.“',
      'Der Kreis fließt wieder.\n\nDanke, dass du Nim begleitet hast. Alle Kapitel stehen dir offen, falls irgendwo noch eine Karte auf dich wartet.',
    ],
  },
  spoken: {
    ring1: 'Gut. Aber das waren die leichten. Du hast nur mit meinem Schatten gesprochen. Ich sitze viel tiefer, bei der einen Frage.',
    glacier1: 'Wenn ich es nicht weiß, wozu bin ich dann da?',
    clouds0: 'Ich bin müde, Nim. Kein Rätsel mehr. Ich bitte dich nur: Lass es gut sein.',
    clouds1: 'Solange nichts fließt, geht nichts verloren. Kein Sommer. Kein Kind, das groß wird und nicht mehr wiederkommt.',
    question1: 'Ach so. Es ist nicht das eine und nicht das andere. Es ist das, was sich verwandelt und dabei es selbst bleibt.',
    question2: 'Und ich? Was bin ich, wenn ich etwas nicht weiß?',
    question3: 'Das weiß ich nicht. Komm, wir sehen nach.',
  },
};

const en: Texts = {
  ui: {
    play: 'Wake up', resume: 'Keep flowing', newGame: 'Start over', confirmNew: 'Are you sure? Your progress will be lost.',
    searching: 'Looking for your progress …', silent: 'Your saved progress cannot be reached right now. If you begin anyway, it is kept.',
    notSaved: 'Nothing can be saved here. Closing the page loses your progress.', inAccount: 'Your progress is saved in your Claude account.', onDevice: 'Your progress is only on this device.',
    earlier: 'Earlier progress', swapSure: 'Swap? Tap once more', foundEarlier: 'Earlier progress found, see settings',
    subtitle: 'Three forms. One drop. No escaping the question.',
    cards: 'Cards', shop: 'The Collector', close: 'Close', skip: 'Skip', next: 'Next', back: 'Continue', goBack: 'Back',
    quit: 'Quit game', map: 'Map', unknown: 'Not explored yet', closer: 'Closer', farther: 'Whole map', fill: 'Full screen', unfill: 'Leave full screen', fillHome: 'Full screen on iPhone: tap Share in Safari, then “Add to Home Screen”. Open maddler from there. Progress starts anew there.',
    sound: 'Sound', music: 'Music', speech: 'Maddler’s voice', lives: 'Lives', on: 'on', off: 'off', language: 'Language', coins: 'Coins', chests: 'Chests', of: 'of', slots: 'sockets filled',
    noCards: 'No cards yet. Look for chests, or ask the Collector at the market.',
    worn: 'Worn', full: 'All sockets are filled. Take a card off first.', pick: 'Choose a card to wear it or take it off.', hidden: 'Not found yet', toWell: 'Back to the save point', pull: 'Stuck? Down takes hold, then pull it away.', thingsBack: 'Everything in that room is back in its first place.', saved: 'Progress saved',
    menu: 'Menu', read: 'Read', trade: 'Trade', gotCard: 'New card', gotCoins: 'Coins found', gotSlot: 'New setting', gotAbility: 'New ability',
    rotate: 'Turn your device sideways.', controls: 'Controls',
    keys: 'A/D or arrows: move · Space: jump · 1/2/3: water/ice/steam · again: ability of the form · S: dive, slam · E: read, trade · R: back to the save point · M: map · F: full screen · Esc: menu',
    nimlings: 'Nimlings', nimlingFound: 'Nimling found', nimlingsAbout: 'Little drops that got lost when everything stood still. They sit where nobody looks, some even inside the rock. Now and then a glint gives them away.', nimlingsAll: 'All of them are back. Three of them now walk with you.',
    left: 'Left', right: 'Right', down: 'Down', jump: 'Jump', guide: 'Forms', try: 'Try it', settings: 'Settings',
    chapters: 'Chapters', chapter: 'Chapter', finished: 'Solved', here: 'You are here', locked: 'Closed until the chapter before it is solved.', soon: 'This part of the story is still being written.',
    replay: 'Live it again', replayNote: 'You keep cards, settings and guises. The coins lie there again.', skins: 'Guises', pickSkin: 'Only for the eye. Nim’s powers stay the same.', gotSkin: 'New guise', moreLater: 'After the next chapter she brings something new.', allSold: 'You own everything she ever found.', enter: 'Enter',
  },
  forms: { water: 'Water', ice: 'Ice', steam: 'Steam' },
  looks: {
    open: 'The door is open', shut: 'The door closes', part: 'The door still waits: {n} of {m}', thaw: 'The ice is melting: {n} of {m}', thawed: 'The lake has thawed',
    lift: 'The lift starts moving', lever: 'A new lever has appeared', rise: 'The water rises', sink: 'The water falls', light: 'Sunlight shines in', dark: 'The light goes out',
    mirror: 'A mirror turns', heat: 'It gets hot', cool: 'The heat is gone', cold: 'It gets freezing cold', mild: 'The cold is gone', flow: 'The current starts', still: 'The current rests', wind: 'The wind picks up', calm: 'The wind dies down',
  },
  rooms: {
    quelle: 'The Spring', frost: 'Frost Room', nebel: 'Mist Room', markt: 'Market', schmiede: 'Forge', kaelte: 'Cold Chamber', tiefe: 'Cellar', tor: 'Maddler’s Gate', strand: 'Beach', mole: 'Pier',
    hafen: 'Harbour', wrack: 'Wreck', zisterne: 'Cistern', strahl: 'Chamber of the Jet', garten: 'Garden', pumpwerk: 'Pump House', leuchtturm: 'Lighthouse', riff: 'Reef', grotte: 'Smoke Cave', erinnerung: 'Memory',
    moraene: 'Moraine', see: 'Frozen Lake', stollen: 'Tunnel', kluft: 'Cleft', rutsche: 'Slide', gipfel: 'Summit', spiegel: 'Hall of Mirrors', kammer: 'Chamber of Light', tiefeis: 'Under the Lake', schmelze: 'Meltwater Hall',
    lichtspiel: 'Play of Light', herz: 'Heart of the Glacier', aufstieg: 'Ascent', warte: 'Cloud Watch', windkanal: 'Wind Tunnel', rohre: 'Copper Pipes', nest: 'Nest', insel: 'Island', lichtweg: 'Path of Light', gewitter: 'Thunderstorm',
    amboss: 'Anvil', auge: 'Eye of the Storm', wort: 'The Word', tiefgang: 'Undertow', stufen: 'Steps', kreuzweg: 'Crossroads', becken: 'Trial of Water', esse: 'Trial of Steam', firn: 'Trial of Ice', frage: 'The One Question',
  },
  places: {
    strand: 'On the shore', mole: 'At the pier', hafen: 'In the harbour', wrack: 'In the wreck', riff: 'At the reef', moraene: 'In the moraine', see: 'At the frozen lake', spiegel: 'In the hall of mirrors', kammer: 'In the chamber of light',
    schmelze: 'In the meltwater hall', warte: 'At the cloud watch', windkanal: 'In the wind tunnel', lichtweg: 'On the path of light', kreuzweg: 'At the crossroads', becken: 'In the room of pools',
  },
  chapters: {
    ring: ['The Halted Circle', 'Nim wakes in a world that stopped in the middle of flowing.'],
    sea: ['The Standing Sea', 'Waves that never break. Somewhere below lies a memory.'],
    glacier: ['The Sleeping Glacier', 'This is where Maddler froze what he did not want to think.'],
    clouds: ['The Hanging Clouds', 'No rain falls. And Maddler stops speaking in riddles.'],
    question: ['The One Question', 'What is water, if it can be everything?'],
  },
  guide: {
    title: 'Nim’s three forms',
    forms: { water: 'Jumps and swims', ice: 'Heavy, and slides', steam: 'Rises up' },
    skills: { stomp: 'down in mid-air', jet: 'water once more', ram: 'ice once more', hover: 'steam once more' },
  },
  steps: {
    move: ['Move with A and D or the arrow keys.', 'Move with the arrows on the left.'],
    jump: ['Jump with the space bar.', 'Jump with the large button on the right.'],
    ice: ['Press 2 to become ice. It is heavy and slides far.', 'Tap the cube to become ice. It is heavy and slides far.'],
    steam: ['Press 3 to become steam. It rises and soon rains back down.', 'Tap the waves to become steam. It rises and soon rains back down.'],
    well: ['Touch the broken piece of the ring.', 'Touch the broken piece of the ring.'],
    done: ['It flows again. If something happens to you, you go on from here.', 'It flows again. If something happens to you, you go on from here.'],
  },
  denied: {
    zone: 'Here heat, cold or light decides your form.',
    space: 'There is no room to change here.', air: 'Steam needs solid ground first.',
  },
  cards: {
    spring: ['Surface Tension', 'Water jumps higher.'],
    glide: ['Black Ice', 'Ice slides faster.'],
    fog: ['Dense Fog', 'Steam lasts longer.'],
    magnet: ['Undertow', 'Coins come to you.'],
    fin: ['Fin', 'Water swims and dives faster.'],
    surge: ['Spring Tide', 'The jet carries you further.'],
    guard: ['Second Skin', 'The first hit only turns you to ice. Save points renew it.'],
    crampons: ['Hoarfrost', 'Ice has more grip and brakes sooner.'],
    ram: ['Avalanche', 'The ram lasts longer.'],
    leap: ['Feather Frost', 'Ice jumps higher.'],
    draft: ['Tailwind', 'Steam drifts sideways faster.'],
    breath: ['Long Breath', 'Condensed steam stands still for longer.'],
    feather: ['Drizzle', 'Hold jump: water floats down slowly.'],
    luck: ['Lucky Coin', 'Some coins count twice.'],
    scent: ['Keen Nose', 'Golden dust leads you to coins.'],
    hourglass: ['Water Clock', 'Doors stay open longer.'],
    swift: ['Haste', 'Jet and ram reload faster.'],
    heart: ['Second Heart', 'One more hit in the last fight.'],
  },
  skins: {
    dew: ['Dew', 'This is how you fell.'], honey: ['Honey', 'Thick, warm and golden.'], rose: ['Rose Water', 'Petals drift in it.'], ink: ['Ink', 'A letter never written.'],
    moss: ['Moss Agate', 'Fine veins, as in a leaf.'], silver: ['Quicksilver', 'The whole world is mirrored in it.'], ember: ['Embers', 'Below the crust it still burns.'],
    aurora: ['Northern Lights', 'A sky that will not hold still.'], stars: ['Starry Night', 'Every drop was once a sky.'], smoke: ['Maddler’s Smoke', 'A gift. He no longer needs it.'], source: ['Full Circle', 'Thanks from the Nimlings. Three come along.'],
  },
  slot: ['Empty Setting', 'One more card slot.'],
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
    cycle: 'Scratched into the stone:\n“Water finds its way through any grate. But thorns tear it apart.”\n\nBelow: “His ring broke into many pieces. Where a drop touches one, it flows again and remembers the drop.”',
    ice: '“Ice is heavy enough for pressure plates and feels no thorns. It needs a run-up, but then nothing stops it.”\n\nBelow, in small letters: “Thin stone breaks when ice falls far enough.”',
    steam: '“Steam rises while it is warm. Then it falls back as rain.”\n\nSomeone has added: “Unless it freezes before it drips through the grate.”',
    market: 'The old market. River, cloud and snow used to meet here.\n\nA crack runs through the middle of the floor. Below it, someone is muttering and arguing with himself.',
    heat: '“In the forge, nobody has a choice: heat turns everyone to steam.”\n\n“Only the heavy make headway against the wind. But the turbine turns for steam alone.”',
    cold: '“The wheel at the bottom of the pool opens the door, but not for long. Dive, then hurry. The cold will help you.”',
    three: 'Three seals, three forms.\n“One waits behind thorns. One behind a grate. One where the updraft leads.”',
    gate: '“He asks questions because he fears the one. Touch the light in the form that is his answer.”',
    gate2: 'A gate with three dark seals: a lighthouse, a pump, a moon.\n\n“Wake all three. The sea begins to the right, beyond the pier.”',
    crate: '“Crates are light. Water pushes them along, even while they float. Ice pushes them faster.”\n\n“If one is stuck, take hold of it with down and pull. Down again or a jump lets it go. And if nothing works any more: back to the save point, and everything in the room is in its first place again.”\n\n“And a crate holds a pressure plate longer than you can.”',
    tide: '“This lever raises and lowers the harbour. And more than the harbour.”\n\nBelow: “What floats, rises with it. What must pass under the wall has to go while the tide is out.”',
    flow: 'Three channels, one above the other:\n“The wheel holds the first current for a while. The second grabs all it touches, but steam feels no current. In the third live lights that sting. Ice does not feel them.”',
    sponge: '“A wet sponge is a pillar, a dry one just a step. Ice squeezes it out. A jet fills it again, and it lifts whatever lies on it.”',
    lock: '“A lock is a staircase for everything that floats. First rise, then cross, then sink.”',
    lift: '“Lifts follow their switch. Send the crate up, not yourself.”',
    reef: '“The fountain at the reef only rises once the pump runs. The canal above it only carries at high tide.”',
    smoke: 'Scratched in haste:\n“He sleeps here. When he notices you, the smoke rises from below. Then there is only one way: up. Do not stand still.”',
    blocks: '“Blocks of ice glide until something stops them: a wall, a pit or another block.”\n\n“If you push one too far, leave and come back. Everything will lie where it was.”',
    lake: '“Under this lake lies what he wanted to forget. Three doubts hold the ice together. They only melt in light, and the only light is at the summit.”',
    melt: '“Heat takes every block. The wheels hold it back, but only for a few breaths. Push first, then think.”\n\nSomeone has added: “The other way round.”',
    ram: '“Boulders only yield to the ram, and so do loose walls.”\n\n“Two plates, two loads. What comes first lies at the back.”',
    leap: '“Under low ceilings a high jump is no use. Push off, and jump in the middle of the ram.”',
    light: '“Steam that stays in the light does not cool down. Ice that meets the light is ice no more.”\n\n“Turn the wheel, and the sun falls through the whole glacier. Even to places you have already been.”',
    mirrors: '“Mirrors can be pushed like crates. Light travels straight until something is in its way. Clear what is in yours, and you clear what is in its way, too.”',
    tunnel: '“Two pits, two blocks, and a boulder that can fall the wrong way. Think before you push it.”',
    float: '“Ice floats. But it melts in the light before it arrives. Put the mirror in between.”\n\n“The water only comes once the spring below has thawed. Your jet pushes what floats.”',
    sweep: '“The wind pushes the mirror, and its ray wanders over three lenses. They glow only for a while. Be at the door when all three are lit.”\n\n“Clear the way first: for the mirror below, and for the light above.”',
    clouds: '“Clouds carry only water. Ice breaks through, steam rises through.”\n\n“Lightning spares only the frozen. It keeps its rhythm. Count along.”',
    pipe: '“Only steam fits into a pipe. Inside, it does not cool down, however long the pipe is.”',
    wind: '“The lever turns the wind across the whole sky. West wind carries you to the light, east wind into the storm.”\n\n“Three hearts wake the great updraft. It leads into the eye of the storm.”',
    gust: '“The east wind pushes what you cannot carry. The west wind takes you back to where you missed something.”',
    pipes: '“Up is easy. Down only goes with the wind, and its switch is at the other end.”',
    hover: 'Next to the empty nest:\n“She simply stood in the air and waited until the lightning had passed.”',
    ride: '“The updraft carries crates. And whoever stands on the crate travels along, in any form.”',
    ray: '“A ray under the ceiling is a road for steam. But first the rain has to lift the crate to the switch.”',
    storm: '“Only water stands on the clouds. Only ice survives on the rock. In between, count to three.”',
    eye: '“The lever makes the wind. The wind moves the crate. The crate opens the way. And you had better be on it by then.”',
    last: '“This path asks for everything you have learned. After that, only he will ask.”',
    trials: '“Three chambers guard his door, one for every form. None can be solved alone: what you move in one changes the next.”',
    becken: '“One lever, two shafts: when the water rises in one, it sinks in the other. Crates float to where you need them.”\n\n“On the right a lens waits for the sun. It only shines here once the seal of ice is broken.”',
    esse: '“Light keeps steam warm. Clear its path, put the mirror below the chimney and rise in it. Stand still before the lightning.”',
    firn: '“A boulder fills the pit, a block calls the lift. Above are two hollows with embers in between. One breath of cold is enough for one block.”',
    door: '“Behind this door he sits. When the ring around him closes, you must already be the answer.”\n\n“He forgives you three hits in every round. After that, this round starts again, not everything.”',
  },
  voices: {
    hello: 'A drop that walks? How untidy. Tell me, what passes through every door that is not a door?',
    frost: 'What grows stronger the colder you treat it? No, not me. Although …',
    mist: 'It climbs without a ladder and falls without a stumble. But stand, little Nim? It can only stand once it stiffens.',
    market: 'You have come far. They used to laugh here. I stopped it. It was so loud while I was thinking.',
    ember: 'Fire is afraid of you, wind is not. How rude of them both.',
    cold: 'I will give you four breaths. Nobody gave me more than that, back then.',
    deep: 'You fell into my cellar. Three locks, and I forget why. Leave them shut. Please.',
    sea1: 'So you walked all the way to the sea. I stopped it in the middle of a wave. Listen. Nothing. Wonderful.',
    sea2: 'What comes twice a day and never stays? The tide. I have put it on a leash. Do not touch the lever.',
    sea3: 'This ship only wanted to go home. I told it to wait. It waits very well.',
    sea4: 'You set flowing what I took such pains to stop. Do you know what lies behind the gate on the beach? No. And so it shall remain.',
    sea5: 'Stop. Not here. This place is mine alone. Run, little Nim. Run upwards, while you still have breath.',
    ice1: 'Cold enough? Up here I keep what I do not want to think. Frozen thoughts make no noise.',
    ice2: 'Three doubts lie under this ice. One of them whispers: you were wrong. Guess which one is the loudest.',
    ice3: 'What shows you a different face every day and has none of its own? I do not like mirrors. They ask back.',
    ice4: 'No deeper. Down there lies the day on which I first said: I do not know.',
    ice5: 'Do you hear it dripping? That is the sound of a thought thawing. One after another. And I cannot hold back a single one.',
    cloud1: 'You do not give up. Then no riddle this time. Only a request: turn back.',
    cloud2: 'Rain used to fall here every evening. The child danced beneath it. I still hear the footsteps when the wind turns.',
    cloud3: 'Do you see the lightning? That is me, thinking. It does not stop, Nim. It never stops.',
    cloud4: 'When everything flows again, everything fades again. Do you want that? I do not hold the world captive. I hold it tight.',
    end1: 'Very well. Come down. At the very bottom I sit, beside the one question. And it will not let me go.',
    end2: 'Every door I closed, you have opened. Only one I never found myself: the answer.',
    end3: 'Three chambers, three seals. Each one holds the others still. That is how I wanted it: nothing moves, because nothing moves.',
    end4: 'All three are broken. Then come in, Nim. I am tired. But I will not make it easy for you.',
  },
  wrong: 'Wrong. But I am still here, and so is the question.',
  riddles: [
    'I carry ships, yet no foot stands on me. I always find the way down.',
    'Drop me and I shatter. Hold me tight and I vanish.',
    'I rise without wings and weep without eyes as soon as I grow cold.',
    'I am made of my brother, and yet I float on him.',
  ],
  duel: {
    ask: [
      'I am water that stood still.', 'I fill every room and weigh nothing.', 'I have a bed and never sleep.',
      'The kettle screams for me, the window weeps for me.', 'In winter I am the roof of the fish.', 'I am soft, and yet I hollow out the stone.',
      'I grow downward from the roof and fear the noon.', 'Through me you are only half seen, and whoever grasps me holds nothing.', 'I mirror the sky until a pebble breaks it into rings.',
      'In the cold I come out of your mouth, and yet I say no word.', 'I split the rock I crept into.', 'I carry you when you lie down and swallow you when you stand.',
      'I pulled the heaviest trains and was still lighter than air.', 'I build bridges overnight, and no hammer has struck.',
    ],
    heat: 'Then burn!', wind: 'Hold on, if you can!', flood: 'Everything drowns. You too.', hunt: 'My ghosts forget no one.',
    storm: 'Enough questions. Now answer the storm!', storm2: 'Still standing? Then all of it again, and worse!',
    answer: ['Only the one is left. What is water, if it can be everything?', 'Again! What is it?', 'Tell me. Please.'],
    lost: 'No answer again. This round begins anew.',
  },
  endings: {
    ring: [
      'Four questions, four answers. Maddler’s outline flickers as if someone had breathed on a candle.',
      '“Good. But those were the easy ones,” he says. “You have only spoken to my shadow. I sit much deeper, beside the one question.”',
      'Somewhere above you a stream begins to run, for the first time in ages.\n\nBehind it, something murmurs that was once a sea.',
    ],
    sea: [
      'Above the smoke it is quiet. A shore, warm light, a child with wet feet. It laughs as if it had been waiting for you.',
      '“Spirit,” it calls into the water, “you know everything. What is water, if it can be everything?” And the spirit opens his mouth and, for the first time, finds nothing in it.',
      'The child did not laugh at him. It sat down beside him and looked out to sea. He has forgotten that.\n\nBehind you a wave breaks at last and rolls ashore.',
    ],
    glacier: [
      'In the heart of the glacier burns a small light. In it sits Maddler, still without his smoke, bent over the one question.',
      '“If I do not know,” he says softly, “what am I here for?” Nobody was there to answer. So he froze the sentence and laid a whole winter on top of it.',
      'The sentence thaws in your hands. It weighs almost nothing.\n\nAbove you the ice cracks, and a stream sets out for the valley.',
    ],
    clouds: [
      'He stands before you, and this time it is no shadow. “I am tired, Nim,” he says. “No more riddles. I only ask you: let it be.”',
      '“As long as nothing flows, nothing is lost. No summer. No child that grows up and does not come back.”',
      'You say nothing. You become a cloud, then a drop, and fall into his open hand. He looks at you for a long time and draws back, down into the dark.\n\nThen it begins to rain.',
    ],
    question: [
      'Ice. Water. Steam. You no longer stop, you keep changing, until nobody can say where one ends and the other begins.',
      '“I see,” says Maddler. “It is not the one and not the other. It is what changes and still remains itself.” The smoke falls from him like a coat that was too heavy.',
      '“And I?” he asks. “What am I, if there is something I do not know?” You sit down beside him. The ring above him closes, jolts, and begins to turn.',
      'The sea rises as mist. The mist falls as snow. The snow runs back to the sea as a river. And whoever asks a question on the shore sometimes hears someone laugh and say: “I do not know. Come, let us find out.”',
      'The circle flows again.\n\nThank you for keeping Nim company. All chapters are open to you, in case a card is still waiting somewhere.',
    ],
  },
  spoken: {
    ring1: 'Good. But those were the easy ones. You have only spoken to my shadow. I sit much deeper, beside the one question.',
    glacier1: 'If I do not know, what am I here for?',
    clouds0: 'I am tired, Nim. No more riddles. I only ask you: let it be.',
    clouds1: 'As long as nothing flows, nothing is lost. No summer. No child that grows up and does not come back.',
    question1: 'I see. It is not the one and not the other. It is what changes and still remains itself.',
    question2: 'And I? What am I, if there is something I do not know?',
    question3: 'I do not know. Come, let us find out.',
  },
};

export const TEXT: Record<Lang, Texts> = { de, en };
