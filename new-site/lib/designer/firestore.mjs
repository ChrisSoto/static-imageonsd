import {getApps,initializeApp,applicationDefault} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
export function designerFirestore(){
 const app=getApps().find(app=>app.name==='imageon-designer')||initializeApp({projectId:process.env.GOOGLE_CLOUD_PROJECT||'imageonsd-af038',credential:applicationDefault()},'imageon-designer');
 return getFirestore(app);
}
