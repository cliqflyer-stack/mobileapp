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
          'It follows the price of a product at one store chain, so you can see when the price drops below what it was when you added it.',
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
