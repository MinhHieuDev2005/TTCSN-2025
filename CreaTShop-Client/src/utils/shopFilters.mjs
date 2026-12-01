export const shopPageSizes = [8, 12, 24, 40];

export function readShopFilters(params) {
  const page = Number(params.get('page'));
  const size = Number(params.get('size'));
  const sort = params.get('sort');
  const categoryIds = [...new Set((params.get('categoryIds') || '').split(',')
    .filter(value => /^\d+$/.test(value) && Number(value) > 0 && Number(value) <= 2147483647)
    .map(Number))];
  const prices = {minPrice: params.get('minPrice') || '', maxPrice: params.get('maxPrice') || ''};
  return {
    currentPage: Number.isSafeInteger(page) && page > 0 && page <= 2147483647 ? page : 1,
    pageSize: shopPageSizes.includes(size) ? size : 12,
    sortOrder: sort === 'asc' || sort === 'desc' ? sort : '',
    categoryIds,
    ...(priceRangeError(prices) ? {minPrice: '', maxPrice: ''} : {
      minPrice: prices.minPrice.trim(), maxPrice: prices.maxPrice.trim(),
    }),
  };
}

export function priceRangeError(prices) {
  const values = [prices.minPrice.trim(), prices.maxPrice.trim()];
  if (values.some(value => value !== '' && (!/^\d+$/.test(value) || Number(value) > 999999999999999))) return 'shop.invalidPrice';
  return values.every(value => value !== '') && Number(values[0]) > Number(values[1]) ? 'shop.invalidPriceRange' : '';
}

export function categorySections(categories) {
  const sections = {productTypes: [], collections: [], general: []};
  for (const category of categories) {
    const name = category.name.trim().toLocaleLowerCase('vi');
    const section = ['hunter', 'gosto', 'êmbrace'].includes(name) ? 'collections'
      : /^(giày|dép|sandal)(\s|$)/u.test(name) ? 'productTypes' : 'general';
    sections[section].push(category);
  }
  return Object.entries(sections).filter(([, items]) => items.length).map(([label, items]) => ({label, items}));
}
