/** Opened from the sheets for sharing a list. */
export const SHARING_QUESTION = 'How does sharing a list work?';

/** The answers on the Help screen. Keep them true to what the app does. */
export const HELP_TOPICS: readonly { title: string; questions: readonly { question: string; answer: string }[] }[] = [
  {
    title: 'Weekly flyers & location',
    questions: [
      {
        question: 'How do I see flyers near me?',
        answer:
          'Open Account, then Location. Pick a city, enter your postal code or use your current location, then tap Update.',
      },
      {
        question: 'Why is my city missing?',
        answer: 'Only cities with stores on Swippe are listed. For now, pick the city closest to you.',
      },
    ],
  },
  {
    title: 'Shopping list & watch list',
    questions: [
      {
        question: 'How do I add something to my list?',
        answer: 'Open a product and add it to your list, or type your own item on the List tab.',
      },
      {
        question: 'What is the watch list for?',
        answer:
          'It has two parts. Watch a word, such as milk, to see every current deal for it, and set a price range, an order or your favourite stores if you like. Or tap the heart on a product to follow its price at one store chain and see when it drops. Phone alerts are for products only; words show their deals in the app. To stop alerts on this phone, use Price drop alerts in Account.',
      },
      {
        question: SHARING_QUESTION,
        answer:
          'On the List tab, tap the person with a plus and send the link. When they accept, your two shopping lists become one, and everyone on it sees each other’s name and can add, change and remove items. Up to 6 people can share a list, and you all need a Swippe account. Anyone can leave at any time and keeps a copy. A link works for one person and ends after 7 days, so only send it to people you trust.',
      },
      {
        question: 'Can I see my list on another phone?',
        answer:
          'Yes, when you are signed in. Without an account, your list stays on this phone. It moves to your account when you sign in.',
      },
    ],
  },
  {
    title: 'Account & privacy',
    questions: [
      {
        question: 'I forgot my password',
        answer: 'On the sign-in screen, tap Continue with email, then Forgot password. We email you a link to choose a new one.',
      },
      {
        question: 'How do I clear my search history?',
        answer: 'Open Account and tap Clear search history. It clears your recent searches and your SwippeAI history.',
      },
      {
        question: 'How do I delete my account?',
        answer: 'Open Account and tap Delete my account. It is deleted right away and cannot be brought back.',
      },
    ],
  },
];
