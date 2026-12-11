// These four selected styles use garment-only SanMar product photography.
// Images are stored locally so the designer doesn't query SanMar or a catalog
// when it opens. Photo files are from SanMar's product pages.
const definitions = [
  {
    style: 'NL3600',
    brand: 'Next Level Apparel',
    title: 'Next Level 3600 Cotton Tee',
    category: 'T-shirts',
    image: '/sanmar/nl3600-black-front.jpg',
    views: { frontFlat: '/sanmar/nl3600-black-front.jpg', backFlat: '/sanmar/nl3600-black-back.jpg' },
  },
  {
    style: '18500',
    brand: 'Gildan',
    title: 'Gildan 18500 Heavy Blend Hooded Sweatshirt',
    category: 'Sweatshirts',
    image: '/sanmar/gildan-18500-black-front.jpg',
    views: { frontFlat: '/sanmar/gildan-18500-black-front.jpg', backFlat: '/sanmar/gildan-18500-black-back.jpg' },
  },
  {
    style: 'K500',
    brand: 'Port Authority',
    title: 'Port Authority K500 Silk Touch Polo',
    category: 'Polos',
    image: '/sanmar/k500-black-front.jpg',
    views: { frontFlat: '/sanmar/k500-black-front.jpg', backFlat: '/sanmar/k500-black-back.jpg' },
  },
  {
    style: 'C110',
    brand: 'Port Authority',
    title: 'Port Authority Flexfit 110 Mesh Cap',
    category: 'Caps, Headwear',
    image: '/sanmar/c110-black-front.jpg',
    views: { frontFlat: '/sanmar/c110-black-front.jpg', backFlat: '/sanmar/c110-black-back.jpg' },
  },
];

export const preloadedGarments = Object.fromEntries(definitions.map(item => {
  const color = {
    code: 'black',
    name: item.style === 'C110' ? 'Black/Black' : 'Black',
    image: item.image,
    sizes: [],
    views: item.views,
  };
  return [item.style, { ...item, colors: [color] }];
}));
