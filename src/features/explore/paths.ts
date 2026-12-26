const explore = '/app/explore';

export const explorePaths = {
  explore,
  compare: `${explore}/compare`,
  search: (words = '') => `${explore}/search${words ? `?q=${encodeURIComponent(words)}` : ''}`,
};
