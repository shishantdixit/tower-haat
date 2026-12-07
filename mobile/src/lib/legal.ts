/**
 * The privacy notice and terms, shown in the app and published by the API at /privacy and /terms
 * (the stores need public links). Fill in the operator details before launch, and have both
 * reviewed by a lawyer.
 */
export const LEGAL = {
  operator: 'KBK – Khana Banao Kamao',
  contactEmail: 'support@kbk-haat.in',
  grievanceOfficer: 'The KBK team',
  city: 'Noida, Uttar Pradesh',
  lastUpdated: '7 December 2026',
} as const;

/** A paragraph, or a list whose items may start with a bold lead-in. */
export type Block = { p: string } | { list: { lead?: string; text: string }[] };
export type Section = { heading?: string; blocks: Block[] };
export type LegalPage = { title: string; sections: Section[] };

export const PRIVACY: LegalPage = {
  title: 'Privacy notice',
  sections: [
    {
      blocks: [
        {
          p: `KBK helps residents of apartment societies order home-cooked food from home kitchens that deliver to their society, and helps home cooks sell. This notice explains what personal data we use, why, and your rights. ${LEGAL.operator} is responsible for your data.`,
        },
      ],
    },
    {
      heading: 'What we collect',
      blocks: [
        {
          list: [
            { lead: 'Your phone number', text: 'to sign you in with a one-time code.' },
            { lead: 'Your name, society, tower and flat', text: 'to deliver your orders.' },
            {
              lead: 'Your orders:',
              text: 'items, amounts, notes, delivery times, payment method and payment status, including a UPI reference number if you choose to give one.',
            },
            { lead: 'Delivery requests', text: 'you send to kitchens, so they know where residents want them.' },
            { lead: 'A notification token', text: 'for each phone where you turn on notifications.' },
            {
              lead: 'If you run a kitchen:',
              text: 'its details, photos, menu, the societies it delivers to and its UPI ID, which customers can see.',
            },
          ],
        },
      ],
    },
    {
      heading: 'Why we use it',
      blocks: [
        {
          p: 'Only to run KBK: signing you in, showing kitchens that deliver to you, placing and tracking orders, letting the kitchen you order from contact you about that order, and sending the notifications you turned on. We do not sell your data or show advertising.',
        },
      ],
    },
    {
      heading: 'Who can see it',
      blocks: [
        {
          list: [
            {
              lead: 'A kitchen you order from',
              text: 'sees your name, phone, society, tower and flat on your orders with that kitchen, and nothing else about you.',
            },
            {
              lead: 'A kitchen you ask to deliver to your society',
              text: 'sees how many residents of the society asked, not who.',
            },
            { lead: 'Other residents', text: 'see nothing about you as a customer.' },
            {
              lead: 'Customers',
              text: "see a kitchen's name, photos, menu, hours, delivery societies, WhatsApp number and UPI ID, if you run one.",
            },
            { lead: 'The KBK team', text: 'sees accounts, kitchens and orders when needed to run the service.' },
            {
              lead: 'Service providers',
              text: 'who process data for us: our hosting provider, the SMS provider that sends sign-in codes, and the notification services of Expo, Google and Apple (no phone numbers are sent in notifications).',
            },
          ],
        },
      ],
    },
    {
      heading: 'Payments',
      blocks: [
        {
          p: 'KBK never receives your money or your bank or card details. You pay the kitchen directly in your own UPI app, or in cash.',
        },
      ],
    },
    {
      heading: 'How long we keep it',
      blocks: [
        {
          p: 'Your account data stays while you have an account. Orders are kept as a record for you and the kitchen; after you delete your account they keep the name, phone and flat written on them at the time, but are no longer linked to a profile. Sign-in codes expire after five minutes, and server logs are deleted after two months.',
        },
      ],
    },
    {
      heading: 'Your rights',
      blocks: [
        {
          list: [
            { text: 'See and correct your details in Account → Edit profile.' },
            { text: 'Withdraw your consent and erase your data by deleting your account in Account → Edit profile.' },
            {
              text: `Ask a question or raise a grievance with ${LEGAL.grievanceOfficer} at ${LEGAL.contactEmail}. We reply within 7 days. If you are not satisfied, you may complain to the Data Protection Board of India.`,
            },
          ],
        },
      ],
    },
    {
      heading: 'Children',
      blocks: [{ p: 'KBK is for adults.' }],
    },
  ],
};

export const TERMS: LegalPage = {
  title: 'Terms of use',
  sections: [
    {
      heading: 'What KBK is',
      blocks: [
        {
          p: `KBK is a technology platform, run by ${LEGAL.operator}, that lets residents of apartment societies find home kitchens that deliver to their society and order from them. KBK does not cook, sell or deliver anything itself.`,
        },
      ],
    },
    {
      heading: 'Kitchens are responsible for their food',
      blocks: [
        {
          p: 'Each kitchen is responsible for its food: quality, safety, hygiene, FSSAI registration where required, prices, delivery and refunds. KBK approves kitchens before they appear but does not inspect them.',
        },
      ],
    },
    {
      heading: 'Orders',
      blocks: [
        {
          list: [
            { text: 'An order is a request to the kitchen. The kitchen may accept or reject it.' },
            { text: 'An order not accepted within 30 minutes is cancelled automatically.' },
            { text: 'You can cancel an order until the kitchen accepts it. After that, contact the kitchen.' },
            { text: 'A kitchen may cancel an accepted order with a reason, which you will see.' },
          ],
        },
      ],
    },
    {
      heading: 'Payments',
      blocks: [
        {
          p: 'You pay the kitchen directly, by UPI in your own UPI app or in cash. KBK never receives or holds your money and only records the payment status that you and the kitchen report. Any refund is settled directly between you and the kitchen.',
        },
      ],
    },
    {
      heading: 'Your account',
      blocks: [
        {
          list: [
            { text: 'One account per phone number. Keep sign-in codes to yourself.' },
            { text: 'Give your real name and flat, so orders reach you.' },
            {
              text: 'Do not place false orders, harass kitchens or residents, or misuse the service. We may suspend accounts or kitchens that do.',
            },
            { text: 'You can delete your account at any time in Account → Edit profile.' },
          ],
        },
      ],
    },
    {
      heading: 'Liability',
      blocks: [
        {
          p: `KBK is provided as it is. To the extent the law allows, ${LEGAL.operator} is not liable for the food of kitchens, for disputes between customers and kitchens, or for losses from the service being unavailable.`,
        },
      ],
    },
    {
      heading: 'Changes and contact',
      blocks: [
        {
          p: `We may update these terms and will show the new date here. Questions: ${LEGAL.contactEmail}. These terms are governed by the laws of India, and the courts of ${LEGAL.city} have jurisdiction.`,
        },
      ],
    },
  ],
};
