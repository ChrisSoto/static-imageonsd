import {getPage,pageMetadata,OriginalDocument} from '../lib/original-site';
export const metadata=pageMetadata(getPage('/'));
export default function Home(){return <OriginalDocument page={getPage('/')}/>;}
