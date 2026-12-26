const tint = { marigold: '#FFC533', aqua: '#7FD6C2', sky: '#8CCBF0', lilac: '#C9B3F5', pink: '#FFA9C4', coral: '#FF9A6B' };

/** Everything someone can say they like. Each keeps its own colour on every screen. */
export const interests = [
  { id: 'technology', name: 'Technology', color: tint.marigold },
  { id: 'phones', name: 'Phones', color: tint.aqua },
  { id: 'cars', name: 'Cars', color: tint.sky },
  { id: 'fashion', name: 'Fashion', color: tint.pink },
  { id: 'beauty', name: 'Beauty', color: tint.lilac },
  { id: 'food', name: 'Food', color: tint.coral },
  { id: 'education', name: 'Education', color: tint.aqua },
  { id: 'gaming', name: 'Gaming', color: tint.marigold },
  { id: 'money', name: 'Money', color: tint.sky },
  { id: 'property', name: 'Property', color: tint.lilac },
  { id: 'travel', name: 'Travel', color: tint.pink },
  { id: 'wellness', name: 'Wellness', color: tint.coral },
  { id: 'household', name: 'Household', color: tint.marigold },
  { id: 'film', name: 'Film and TV', color: tint.aqua },
  { id: 'business', name: 'Business', color: tint.sky },
] as const;

export type InterestId = (typeof interests)[number]['id'];

export const isInterestId = (value: unknown): value is InterestId => interests.some((i) => i.id === value);

export const interestById = (id: InterestId) => interests.find((i) => i.id === id)!;
