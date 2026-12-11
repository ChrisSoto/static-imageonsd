import Script from 'next/script';

export const metadata={
  metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://imageonsd.com'),
  title:'Image On',
  icons:{icon:[{url:'/favicon-32x32.png',sizes:'32x32'},{url:'/favicon-16x16.png',sizes:'16x16'}],apple:'/apple-touch-icon.png'},
  manifest:'/site.webmanifest',
  other:{'ahrefs-site-verification':'20d7dc01d49948b43262b9e6711ac192f21e8a07165f7fd7bb52f04399eaad59'},
};
export const viewport={width:'device-width',initialScale:1,themeColor:'#ffffff'};
export default function RootLayout({children}){return <html lang="en" className="scroll-smooth"><body>{children}{process.env.NODE_ENV==='production'&&<Script id="original-gtm" strategy="afterInteractive">{`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-KB2XJ8GH');`}</Script>}</body></html>}
