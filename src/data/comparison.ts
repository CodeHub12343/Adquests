/** SAMPLE: facts two brands have approved for a side-by-side. */
export const comparison = {
  left: { ad: 'nubo', name: 'Nubo', bar: '#5BA4D8' },
  right: { ad: 'kiva', name: 'Kiva', bar: '#EE6C48' },
  facts: [
    { name: 'Battery', left: 48, right: 36, show: (n: number) => `${n} h`, says: 'Nubo lasts about 12 hours longer on one charge.' },
    { name: 'Weight', left: 198, right: 164, show: (n: number) => `${n} g`, says: 'Kiva is 34 grams lighter.' },
    { name: 'Storage', left: 128, right: 256, show: (n: number) => `${n} GB`, says: 'Kiva holds twice as much.' },
    { name: 'Price', left: 499, right: 549, show: (n: number) => `$${n}`, says: 'Nubo costs $50 less.' },
  ],
} as const;
