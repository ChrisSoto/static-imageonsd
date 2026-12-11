import pages from '../content/pages.json';
import OriginalPage from '../components/original-page';
import ShirtPricing from '../components/shirt-pricing';
import CostPricing from '../components/cost-pricing';
export {pages};
export const getPage=route=>pages.find(p=>p.route===route);
export function pageMetadata(page){if(!page)return {title:'Page not found'};return {title:{absolute:page.title},description:page.description,alternates:{canonical:page.route},...(page.socialImage?{openGraph:{title:page.title,description:page.description,images:[page.socialImage]}}:{}),...(/^(\/leads|\/x\/)/.test(page.route)?{robots:{index:false,follow:false}}:{})};}
export function OriginalDocument({page}){
 const calculator=page.route==='/x/pricing/t-shirts'?<ShirtPricing/>:page.route==='/x/pricing/cost-pricing'?<CostPricing/>:null;
 return <>{page.styles.map((css,i)=><style key={i} dangerouslySetInnerHTML={{__html:css}}/>)}{page.stylesheetLinks.map((props,i)=><link key={i} {...props}/>)}<OriginalPage html={page.html} route={page.route} bodyClass={page.bodyClass} calculator={calculator}/>{page.schemas.map((json,i)=><script key={i} type="application/ld+json" dangerouslySetInnerHTML={{__html:json.replaceAll('<','\\u003c')}}/>)}</>;
}
