import {notFound} from 'next/navigation';
import {pages,getPage,pageMetadata,OriginalDocument} from '../../lib/original-site';
export function generateStaticParams(){return pages.filter(p=>p.route!=='/').map(p=>({slug:p.route.slice(1).split('/')}));}
export async function generateMetadata({params}){const {slug}=await params;return pageMetadata(getPage('/'+slug.join('/')));}
export default async function Page({params}){const {slug}=await params;const page=getPage('/'+slug.join('/'));if(!page)notFound();return <OriginalDocument page={page}/>;}
