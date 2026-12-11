import path from 'node:path';
const config = {
  turbopack: { root: path.resolve('.') },
  async redirects() { return [
    {source:'/custom-embroidery-services',destination:'/services/embroidery',permanent:true},
    {source:'/custom-t-shirt-printing',destination:'/services/custom-t-shirts',permanent:true},
  ]; },
  async rewrites() { return [{source:'/api/leads/:path*',destination:'https://imageonsd-af038.web.app/api/leads/:path*'}]; },
};
export default config;
