import {load} from 'cheerio';
import {getPage,OriginalDocument} from '../../lib/original-site';
import '../../styles/designer.css';
import '../../styles/designer-theme.css';
export const metadata={title:{absolute:'T-Shirt Designer | Image On'},description:'Create your custom shirt with artwork, text, garment colors, and front and back previews.',alternates:{canonical:'/designer'}};
export default function DesignerPage(){
 const home=getPage('/');const $=load(home.html);
 $('main').html('<div class="imageon-designer"><div id="designer-root"></div></div>');
 return <OriginalDocument page={{...home,route:'/designer',html:$('body').html(),schemas:[]}}/>;
}
