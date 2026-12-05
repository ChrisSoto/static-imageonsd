import {catalogResponse} from '../../../../lib/designer/catalog.mjs';
export const runtime='nodejs';
export async function GET(request){return catalogResponse(request);}
