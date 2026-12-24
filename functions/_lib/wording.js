// Wording sold in the evidence pack. Served by /api/pack only after payment.
// The browser fills in {placeholders}, so order and customer details never reach the server.
// A line is dropped when one of its placeholders is empty.

export const WORDING = {
  statement: {
    intro: [
      'This statement concerns order {order}.',
      'Sold through: {platform}.',
      'Item: {item}.',
      'Order value: {value}.',
      'Dispatched: {dispatched}.',
      'The buyer reported a problem on {claimed}.',
      '',
      'The buyer supplied the photo examined in this document in support of the claim.',
    ],
    high: [
      'An automated examination found signs that it may not be an unedited, original photo of the item I delivered:',
      '{findings}',
    ],
    mid: [
      'An automated examination found points that should be explained before the photo is relied on:',
      '{findings}',
    ],
    low: [
      'An automated examination did not find strong signs of editing. I ask for the photo to be considered together with the other evidence I have supplied.',
    ],
    outro: [
      '',
      'These findings are indicators, not proof, and I am not accusing the buyer of wrongdoing.',
      'I asked the buyer for further evidence on {asked}.',
      '{reply}',
      '',
      'I ask that the claim is not decided on this photo alone. Before any refund is made, please ask the buyer for the original photo file, a short video showing the item and the parcel label, and the return of the item.',
    ],
  },
  reply: {
    none: 'I have not received a reply.',
    refused: 'The buyer declined to provide it.',
    partial: 'The buyer replied but did not provide what I asked for.',
  },
  messages: {
    ask: [
      'Hello,',
      '',
      'I am sorry to hear there is a problem with your order {order}. I would like to sort this out for you quickly.',
      '',
      'So that I can look into it properly, please could you send me:',
      '- the original photo file by email (not a screenshot or a copy sent through a messaging app)',
      '- a short video showing the item, the damage and the parcel label',
      '- a photo of the packaging, inside and out',
      '',
      'I will reply as soon as I have these.',
      '',
      'Kind regards,',
      '{shop}',
    ],
    returns: [
      'Hello,',
      '',
      'Thank you for the photo of your order {order}. The next step is for me to see the item itself.',
      '',
      'Please could you send it back in its original packaging if you still have it? I will send you a prepaid label, so there is nothing for you to pay.',
      '',
      'Once it arrives I will check it and confirm the outcome with you.',
      '',
      'Kind regards,',
      '{shop}',
    ],
    hold: [
      'Hello,',
      '',
      'Thank you for your patience while I looked into order {order}.',
      '',
      'I am not able to agree a refund from the photo alone. I have not closed your request: if you can return the item, or send the original photo file and a short video, I will look at it again straight away.',
      '',
      'This does not affect your legal rights.',
      '',
      'Kind regards,',
      '{shop}',
    ],
  },
};
