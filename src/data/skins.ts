/** What Nim can wear. Only looks: water, ice and steam behave the same in every one of them. */
export interface Skin {
  /** Water from the bright middle to the rim, then its outline and the light along the edge. */
  water: [string, string, string, string]; line: string; rim: string;
  /** Ice: body, bright face, dark face. */
  ice: [string, string, string];
  /** Steam: middle, body, two shimmering tints. */
  steam: [string, string, string, string];
  /** Colour of the eyes, if the body is too dark for dark ones. */
  eyes?: string;
  /** How much of the room is mirrored, 1 as usual. */
  mirror?: number;
  /** Something painted inside the body. */
  inside?: 'stars' | 'veins' | 'cracks' | 'bands' | 'swirl' | 'petals' | 'drops';
  /** This many Nimlings follow him. */
  followers?: number;
}

export const SKINS = {
  dew: { water: ['#8ff0e4', '#3fb6b6', '#1a7787', '#0c4457'], line: '#0a3a4a', rim: '#d6fffa', ice: ['#8fc4e2', '#f6fdff', '#a6d3ec'], steam: ['#ffe9e2', '#f7cdc3', '#d9c8ff', '#c5f2ea'] },
  honey: { water: ['#fff0ae', '#f2b843', '#bd6d17', '#6d3509'], line: '#4e2506', rim: '#fff3c4', ice: ['#e0a044', '#fff4d0', '#f0c06a'], steam: ['#fff6da', '#f6d488', '#ffc9a0', '#fff0b8'], mirror: 0.6 },
  rose: { water: ['#ffe0e6', '#f190a8', '#b8476f', '#6b1f47'], line: '#541736', rim: '#ffeef2', ice: ['#eaa3bd', '#fff5f8', '#f5c3d4'], steam: ['#fff0f4', '#f7b9cb', '#ffd9c0', '#e6c4ff'], mirror: 0.7, inside: 'petals' },
  ink: { water: ['#5c78b8', '#2b3f78', '#151f46', '#080c22'], line: '#8fa6e0', rim: '#c3d3ff', ice: ['#3d5390', '#c9d8ff', '#6f88c8'], steam: ['#a9b8e6', '#5d6fae', '#8f7ac8', '#7fb0d8'], eyes: '#f0f4ff', mirror: 0.5, inside: 'swirl' },
  moss: { water: ['#dcf5b0', '#7dbb58', '#3a7a42', '#17432c'], line: '#0f3322', rim: '#efffd0', ice: ['#86bd8c', '#f3ffe9', '#b2dba6'], steam: ['#f2ffe0', '#bfe0a4', '#fff0b0', '#a6e0cc'], mirror: 0.6, inside: 'veins' },
  silver: { water: ['#ffffff', '#c3ccd6', '#78848f', '#2f3942'], line: '#1d252c', rim: '#ffffff', ice: ['#aab6c2', '#ffffff', '#c9d3dc'], steam: ['#ffffff', '#ccd4dc', '#b8c4e0', '#e8e0d0'], mirror: 1.25, inside: 'bands' },
  ember: { water: ['#ffd27a', '#c4401c', '#5a1618', '#210a10'], line: '#ff9a52', rim: '#ffd9a0', ice: ['#5c2a2c', '#ffc890', '#a34a34'], steam: ['#ffe2b8', '#e08a5a', '#ff9a70', '#ffd27a'], eyes: '#fff0c8', mirror: 0.3, inside: 'cracks' },
  aurora: { water: ['#d8fff0', '#52d6a8', '#5a5cc4', '#3a1f78'], line: '#291458', rim: '#e4fff6', ice: ['#79c8c8', '#f2fffb', '#b0a6f0'], steam: ['#f0fff8', '#a6ecd0', '#c0a8ff', '#8fe8ff'], mirror: 0.45, inside: 'bands' },
  stars: { water: ['#5a62b0', '#2a2f78', '#14164a', '#070820'], line: '#a9b2f5', rim: '#d6dcff', ice: ['#3a4090', '#dfe4ff', '#6e76c8'], steam: ['#c0c6f4', '#6a70c0', '#a688e0', '#80a8e8'], eyes: '#fff6d4', mirror: 0.25, inside: 'stars' },
  // not for sale: a present from Maddler once his question is answered
  smoke: { water: ['#8d84b8', '#4c4478', '#272048', '#120e26'], line: '#b7a8f0', rim: '#e3dafc', ice: ['#5b5290', '#efe8ff', '#8f84c4'], steam: ['#c6bce8', '#6c6298', '#ffcf8a', '#9a8cd0'], eyes: '#ffc266', mirror: 0.35, inside: 'swirl' },
  // not for sale either: thanks from all the Nimlings
  source: { water: ['#ffffff', '#ffe9a6', '#5fc9d6', '#1c5f8c'], line: '#124468', rim: '#fffbe0', ice: ['#8fd3ea', '#ffffff', '#ffeab0'], steam: ['#ffffff', '#ffe8b8', '#a8f0ea', '#ffc9de'], mirror: 0.3, inside: 'drops', followers: 3 },
} satisfies Record<string, Skin>;

export type SkinId = keyof typeof SKINS;
