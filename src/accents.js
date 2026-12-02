// accents.js — phrases, broad transcriptions per accent, and what to listen for.
// Transcriptions are simplified, typical pronunciations — real speakers vary a lot.

export const ACCENTS = {
  mx: { name: 'Mexico City', lang: 'es', flag: 'MX', pitch: [130, 100], tune: { pre: 'L+<H*', nuc: 'circ' }, finalLen: 1.7 },
  md: { name: 'Madrid', lang: 'es', flag: 'ES', pitch: [128, 96], tune: { pre: 'L+<H*', nuc: 'L*' } },
  sd: { name: 'Santo Domingo', lang: 'es', flag: 'DO', pitch: [134, 98], tune: { pre: 'L*+H', nuc: 'H+L*' } },
  cb: { name: 'Cibao (Santiago)', lang: 'es', flag: 'DO', pitch: [134, 98], tune: { pre: 'L*+H', nuc: 'H+L*' } },
  ga: { name: 'General American', lang: 'en', flag: 'US', pitch: [125, 95], tune: { pre: 'H*', nuc: 'H*L' } },
  so: { name: 'US South', lang: 'en', flag: 'US', pitch: [125, 95], tune: { pre: 'H*', nuc: 'H*L' }, finalLen: 1.6 },
  rp: { name: 'Southern British', lang: 'rp', flag: 'GB', pitch: [125, 92], tune: { pre: 'H*', nuc: 'H*L' } },
};

export const PHRASES = [
  {
    id: 'comer', lang: 'es', text: 'Voy a comer por la tarde', gloss: "I'm going to eat in the afternoon",
    say: {
      mx: 'b ˈo j a | k o m ˈe ɾ | p o ɾ | l a | t̪ ˈa ɾ ð e',
      md: 'b ˈo j a | k o m ˈe ɾ | p o ɾ | l a | t̪ ˈa ɾ ð e',
      sd: 'b ˈo j a | k o m ˈe l | p o l | l a | t̪ ˈa l d̪ e',
      cb: 'b ˈo j a | k o m ˈe i̯ | p o i̯ | l a | t̪ ˈa i̯ d̪ e',
    },
    notes: {
      sd: 'An r at the end of a syllable becomes an l: "comel pol la talde". The tongue tip keeps resting against the ridge instead of tapping it.',
      cb: 'In the Cibao, that same r turns into an i-glide: "comei poi la taide". The tongue tip drops and the tongue body rises toward the palate.',
      mx: 'Each syllable-final r is a quick tap: the tongue tip strikes the ridge for about 25 milliseconds.',
      md: 'Same quick tap as Mexico. In this sentence, the two capitals sound almost the same.',
    },
  },
  {
    id: 'cansados', lang: 'es', text: 'Los dos están cansados', gloss: 'The two of them are tired',
    say: {
      mx: 'l o s | ð ˈo s | e s t̪ ˈa n | k a n s ˈa ð o s',
      md: 'l o s̺ | ð ˈo s̺ | e s̺ t̪ ˈa n | k a n s̺ ˈa o s̺',
      sd: 'l o | ð ˈo h | e h t̪ ˈa n | k a n s ˈa o',
      cb: 'l o | ð ˈo | e h t̪ ˈa n | k a n s ˈa o',
    },
    notes: {
      sd: 'An s at the end of a syllable weakens to a breathy h or disappears: "lo doh ehtán cansao". The tongue tip never climbs to the ridge, so only air passes the open vocal folds.',
      cb: 'S-dropping goes further here: "lo do ehtán cansao". Listeners tell plurals apart from context.',
      md: 'The Madrid s is apical: made with the very tip of the tongue, a little further back. That gives it a lower hiss, close to "sh". Casual speech also drops the d in -ado.',
      mx: 'Mexico keeps every s crisp and high, and keeps the soft d in "cansados".',
    },
  },
  {
    id: 'gracias', lang: 'es', text: 'Gracias, hace calor', gloss: "Thanks, it's hot",
    say: {
      mx: 'ɡ ɾ ˈa s j a s | , | ˈa s e | k a l ˈo ɾ',
      md: 'ɡ ɾ ˈa θ j a s̺ | , | ˈa θ e | k a l ˈo ɾ',
      sd: 'ɡ ɾ ˈa s j a | , | ˈa s e | k a l ˈo l',
      cb: 'ɡ ɾ ˈa s j a | , | ˈa s e | k a l ˈo i̯',
    },
    notes: {
      md: 'Madrid uses θ (the "th" in "think") for c and z: the tongue tip slips between the teeth, and the hiss is flatter and softer.',
      mx: 'In Mexico, and in most of Latin America, c and z are just s.',
      sd: 'Final s drops ("gracia") and final r becomes l ("calol").',
      cb: 'Final s drops and final r glides to i: "calói".',
    },
  },
  {
    id: 'trabajo', lang: 'es', text: 'Trabajo mucho', gloss: 'I work a lot',
    say: {
      mx: 't̪ ɾ a β ˈa x o | m ˈu tʃ o',
      md: 't̪ ɾ a β ˈa χ o | m ˈu tʃ o',
      sd: 't̪ ɾ a β ˈa h o | m ˈu tʃ o',
      cb: 't̪ ɾ a β ˈa h o | m ˈu tʃ o',
    },
    notes: {
      md: 'The Madrid j is a strong, rough friction made far back, near the uvula.',
      mx: 'Mexico uses a gentler j, made at the soft palate.',
      sd: 'The Caribbean j is just breath, an h: the back of the tongue stays down and the air comes from the vocal folds.',
      cb: 'Same as Santo Domingo: the j is a breathy h.',
    },
  },
  {
    id: 'ride', lang: 'en', text: 'I like my ride', gloss: '',
    say: {
      ga: 'ˈɑ ɪ | l ˈɑ ɪ k | m ˈɑ ɪ | ɹ ˈɑ ɪ d',
      so: 'ˈaː | l ˈɑ ɪ k | m ˈaː | ɹ ˈaː d',
      rp: 'ˈʌ ɪ | l ˈʌ ɪ k | m ˈʌ ɪ | ɹ ˈʌ ɪ d',
    },
    notes: {
      so: 'The Southern US smooths "I" into one long vowel ("Ah") before voiced sounds: the tongue stays low and never glides up. Before a voiceless k, as in "like", the glide usually survives.',
      ga: 'General American glides: the tongue starts low and rises toward the palate in every "I".',
      rp: 'Southern British starts the glide from a slightly higher, more central vowel.',
    },
  },
  {
    id: 'car', lang: 'en', text: 'Park the car', gloss: '',
    say: {
      ga: 'pʰ ˈɑ ɹ k | ð ə | kʰ ˈɑ ɹ',
      so: 'pʰ ˈɑ ɹ k | ð ə | kʰ ˈɑ ɹ',
      rp: 'pʰ ˈɑː k | ð ə | kʰ ˈɑː',
    },
    notes: {
      rp: 'Non-rhotic: the r after a vowel is not pronounced, and the vowel gets longer instead. The tongue never bunches for r.',
      ga: 'Rhotic: the tongue bunches and the lips round slightly for r, which pulls the third formant way down.',
      so: 'The US South is rhotic here too, just like General American.',
    },
  },
  {
    id: 'water', lang: 'en', text: 'A bottle of water', gloss: '',
    say: {
      ga: 'ə | b ˈɑ ɾ ə ɫ | ə v | w ˈɑ ɾ ɚ',
      so: 'ə | b ˈɑ ɾ ə ɫ | ə v | w ˈɔ ɾ ɚ',
      rp: 'ə | b ˈɒ ʔ ə ɫ | ə v | w ˈɔː t ə',
    },
    notes: {
      ga: 'The t between vowels turns into a quick tap, like a Spanish r: "baddle", "wadder".',
      rp: 'Southern British often swaps the t in "bottle" for a glottal stop: the vocal folds snap shut for a moment. "Water" keeps a real t and ends on a plain vowel.',
      so: 'The US South rounds the first vowel of "water" ("wawter") and keeps the tap.',
    },
  },
];

// how each accent's sentence melody is described (shown in the app)
export const TUNE_NOTES = {
  sd: 'Melody: the pitch stays low through each stressed syllable and rises just after it, then falls sharply through the last stressed syllable (Willis 2003, 2010).',
  cb: 'Melody: modeled with the same Dominican pattern as Santo Domingo. Studies of Cibao melody specifically are scarce.',
  md: 'Melody: rises peak just after each stressed syllable, and the sentence ends on a low, flat tone (Estebas-Vilaplana & Prieto 2010).',
  mx: 'Melody: the last stressed syllable rises and then falls (the circumflex), and the final syllable is drawn out (de-la-Mota, Martín Butragueño & Prieto 2010).',
  ga: 'Melody: peaks land inside stressed syllables, and the sentence falls to the bottom of the range.',
  so: 'Melody: same basic tune as General American here, with a longer final vowel.',
  rp: 'Melody: same basic falling tune as General American.',
};

export const LANG_ACCENTS = { es: ['mx', 'md', 'sd', 'cb'], en: ['ga', 'so', 'rp'] };
